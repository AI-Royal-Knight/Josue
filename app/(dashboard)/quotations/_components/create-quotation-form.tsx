"use client"

import { useEffect, useMemo, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { format } from "date-fns"
import {
  Plus,
  Send,
  Trash2,
  ChevronDown,
  Search as SearchIcon,
  X,
} from "lucide-react"

import { getProcurementProjects, ProcurementProject, createQuotation } from "@/lib/api/quotations"
import { getSuppliers } from "@/lib/api/suppliers"
import { useAuthStore } from "@/lib/auth-store"

import { Button } from "@/components/ui/button"
import { Field, FieldContent, FieldLabel } from "@/components/ui/field"
import Search from "@/components/ui/search"
import ErrorMessage from "@/components/shared/form-error-message"
import { Input } from "@/components/ui/input"
import { LineItemTable } from "./LineItemTable"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import FileUpload from "@/components/ui/file-uploader"

// ─── Static data ───────────────────────────────────────────────────────────────

// Folder structure now comes dynamically from projects

const VARIATION_REFS = [
  "VAR-001",
  "VAR-002",
  "VAR-003",
  "VAR-004",
  "VAR-005",
  "VAR-006",
  "VAR-007",
  "VAR-008",
  "VAR-009",
  "VAR-010",
  "VAR-011",
  "VAR-012",
]

// ─── Helpers ───────────────────────────────────────────────────────────────────

function generateQuoteRef() {
  const year = new Date().getFullYear()
  const rand = Math.floor(1000 + Math.random() * 9000)
  return `QR-${year}-${rand}`
}

// ─── Types ─────────────────────────────────────────────────────────────────────

export type LineItem = {
  id: string
  description: string
  qty: string
  discount: string
  per: string
  each: string
  comments: string
  attachment?: File | null
}

export function makeRow(): LineItem {
  return {
    id: crypto.randomUUID(),
    description: "",
    qty: "",
    discount: "",
    per: "",
    each: "",
    comments: "",
    attachment: null,
  }
}

const createQuotationSchema = z.object({
  project: z.string().min(1, "Please select a project"),
  name: z.string().min(1, "Name is required"),
  variationRef: z.string().optional(),
  supplier: z.string().optional().or(z.literal("")),
  supplierName: z.string().optional().or(z.literal("")),
  supplierEmail: z.string().optional().or(z.literal("")),
  quoteTotal: z.any().optional(),
  date: z.union([z.date(), z.string()]).optional(),
  attachments: z.any().optional(),
})

type CreateQuotationFormInput = z.input<typeof createQuotationSchema>
type CreateQuotationFormOutput = z.output<typeof createQuotationSchema>

interface CreateQuotationFormProps {
  initialProjectId?: string
  onSuccess?: (data: any) => void
  onCancel?: () => void
}

// Variation Ref searchable dropdown

function VariationRefSearch({
  value,
  onChange,
}: {
  value: string
  onChange: (v: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  const filtered = VARIATION_REFS.filter((r) =>
    r.toLowerCase().includes(query.toLowerCase())
  )

  return (
    <div className="relative">
      {/* Trigger */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex h-9 w-full items-center justify-between rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs",
          "ring-offset-background focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-none",
          !value && "text-muted-foreground"
        )}
      >
        <span>{value || "Search variation reference…"}</span>
        <ChevronDown className="size-4 shrink-0 opacity-50" />
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-md border border-input bg-popover shadow-md">
          {/* Search input */}
          <div className="flex items-center border-b border-input px-3">
            <SearchIcon className="mr-2 size-4 shrink-0 text-muted-foreground" />
            <input
              autoFocus
              className="flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-muted-foreground"
              placeholder="Search…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button type="button" onClick={() => setQuery("")}>
                <X className="size-3.5 text-muted-foreground" />
              </button>
            )}
          </div>

          {/* Options */}
          <div className="max-h-48 overflow-y-auto py-1">
            {/* None / clear option */}
            <button
              type="button"
              className="w-full px-3 py-1.5 text-left text-xs text-muted-foreground hover:bg-accent"
              onClick={() => {
                onChange("")
                setOpen(false)
                setQuery("")
              }}
            >
              — None —
            </button>

            {filtered.length === 0 ? (
              <p className="px-3 py-2 text-xs text-muted-foreground">
                No results
              </p>
            ) : (
              filtered.map((ref) => (
                <button
                  key={ref}
                  type="button"
                  onClick={() => {
                    onChange(ref)
                    setOpen(false)
                    setQuery("")
                  }}
                  className={cn(
                    "w-full px-3 py-1.5 text-left text-sm hover:bg-accent",
                    value === ref && "bg-accent font-medium"
                  )}
                >
                  {ref}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Main form ─────────────────────────────────────────────────────────────────

export default function CreateQuotationForm({
  initialProjectId,
  onSuccess,
  onCancel,
}: CreateQuotationFormProps) {
  const user = useAuthStore((s) => s.user)
  const loggedInUserName = user
    ? `${user.first_name || ""} ${user.last_name || ""}`.trim() || user.email
    : "Current User"

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<CreateQuotationFormInput, unknown, CreateQuotationFormOutput>({
    resolver: zodResolver(createQuotationSchema),
    defaultValues: {
      name: loggedInUserName,
      quoteTotal: 0,
      date: new Date(),
      project: initialProjectId || "",
      supplier: "",
      supplierName: "",
    },
  })

  // ── Data state ──
  const [projects, setProjects] = useState<ProcurementProject[]>([])
  const [suppliers, setSuppliers] = useState<any[]>([])
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>("")
  const [selectedSuppliers, setSelectedSuppliers] = useState<any[]>([])
  const [manualSupplierName, setManualSupplierName] = useState<string>("")

  useEffect(() => {
    getProcurementProjects()
      .then((data) => {
        setProjects(data)
        if (data.length > 0 && !selectedProjectVal) {
          const firstId = String(data[0].id)
          setSelectedProjectVal(firstId)
          setValue("project", firstId, { shouldValidate: true })
        }
      })
      .catch(console.error)
    getSuppliers().then(setSuppliers).catch(console.error)
  }, [])

  // ── Folder state ──
  const [selectedProjectVal, setSelectedProjectVal] = useState<string>(initialProjectId || "")
  const [mainFolder, setMainFolder] = useState<string>("")
  const [subFolder, setSubFolder] = useState<string>("")

  useEffect(() => {
    if (initialProjectId) {
      setSelectedProjectVal(initialProjectId)
      setValue("project", initialProjectId, { shouldValidate: true })
    }
  }, [initialProjectId, setValue])

  const activeProject = projects.find(p => String(p.id) === selectedProjectVal)
  const mainFolders = activeProject?.folders || []
  const activeMainFolder = mainFolders.find(f => String(f.id) === mainFolder)
  const subFolders = activeMainFolder?.subfolders || []

  // ── Variation ref state ──
  const [variationRef, setVariationRef] = useState("")

  // ── Multi-email state ──
  const [supplierEmails, setSupplierEmails] = useState<string[]>([""])

  const addEmail = () => {
    setSupplierEmails((prev) => [...prev, ""])
  }
  const removeEmail = (idx: number) => {
    setSupplierEmails((prev) => prev.filter((_, i) => i !== idx))
  }
  const updateEmail = (idx: number, val: string) => {
    setSupplierEmails((prev) => prev.map((e, i) => (i === idx ? val : e)))
  }
  const addRegisteredSupplier = (id: string) => {
    const found = suppliers.find((s) => String(s.id) === id)
    if (!found) return
    setSelectedSuppliers((prev) =>
      prev.some((s) => String(s.id) === String(found.id)) ? prev : [...prev, found]
    )
    const supplierEmailsToAdd = [
      found.supplier?.email,
      ...(found.supplier?.additional_emails || []),
    ].filter(Boolean) as string[]
    setSupplierEmails((prev) => {
      const next = [...prev]
      supplierEmailsToAdd.forEach((email) => {
        if (!next.some((e) => e.trim().toLowerCase() === email.toLowerCase())) {
          const emptyIdx = next.findIndex((e) => e.trim() === "")
          if (emptyIdx >= 0) next[emptyIdx] = email
          else next.push(email)
        }
      })
      return next
    })
    if (!manualSupplierName) {
      const name = found.supplier?.company_name || ""
      setManualSupplierName(name)
      setValue("supplierName", name)
    }
  }
  const removeRegisteredSupplier = (id: string) => {
    setSelectedSuppliers((prev) => prev.filter((s) => String(s.id) !== String(id)))
  }

  // ── Line items ──
  const [lineItems, setLineItems] = useState<LineItem[]>(() => [
    makeRow(),
    makeRow(),
    makeRow(),
    makeRow(),
    makeRow(),
    makeRow(),
    makeRow(),
    makeRow(),
  ])

  const [submitError, setSubmitError] = useState<string | null>(null)

  const onSubmit = async (data: CreateQuotationFormOutput) => {
    try {
      setSubmitError(null)

      const validEmails = supplierEmails.map(e => e.trim()).filter(Boolean)
      const registeredEmailSet = new Set<string>()
      const recipients: { supplierId: string | null; supplierName: string; email: string }[] = []
      selectedSuppliers.forEach((s) => {
        const emails = [
          s.supplier?.email,
          ...(s.supplier?.additional_emails || []),
        ].filter(Boolean) as string[]
        emails.forEach((email) => {
          const key = email.trim().toLowerCase()
          if (registeredEmailSet.has(key)) return
          registeredEmailSet.add(key)
          recipients.push({
            supplierId: String(s.id),
            supplierName: s.supplier?.company_name || "",
            email: email.trim(),
          })
        })
      })
      validEmails.forEach((email) => {
        const key = email.toLowerCase()
        if (registeredEmailSet.has(key)) return
        registeredEmailSet.add(key)
        recipients.push({
          supplierId: null,
          supplierName: manualSupplierName.trim(),
          email,
        })
      })

      if (recipients.length === 0) {
        setSubmitError("Please add a registered supplier or at least one supplier email address to request a quotation.")
        return
      }

      const filteredLineItems = lineItems.filter(item => item.description.trim() !== "")
      const computedTotal = filteredLineItems.reduce((acc, row) => {
        const qty = parseFloat(row.qty) || 0
        const each = parseFloat(row.each) || 0
        const discount = parseFloat(row.discount) || 0
        return acc + qty * each * (1 - discount / 100)
      }, 0)

      let formattedDate: string
      if (data.date instanceof Date && !isNaN(data.date.getTime())) {
        formattedDate = format(data.date, "yyyy-MM-dd")
      } else if (typeof data.date === "string" && data.date) {
        formattedDate = data.date.slice(0, 10)
      } else {
        formattedDate = format(new Date(), "yyyy-MM-dd")
      }

      const linePayload = filteredLineItems.map(item => ({
        description: item.description,
        qty: Number(item.qty) || 1,
        discount: Number(item.discount) || 0,
        per: item.per,
        each: Number(item.each) || 0,
        comments: item.comments
      }))
      const lineFiles: Record<number, File> = {}
      filteredLineItems.forEach((item, idx) => {
        if (item.attachment) lineFiles[idx] = item.attachment
      })

      let lastPayload: any = null
      for (const recipient of recipients) {
        const derivedSupplierName =
          recipient.supplierName ||
          manualSupplierName.trim() ||
          recipient.email
            .split("@")[0]
            .replace(/[._-]/g, " ")
            .replace(/\b\w/g, (l) => l.toUpperCase())

        const payload = {
          quote_total: computedTotal,
          project: data.project,
          supplier: recipient.supplierId,
          supplier_name: derivedSupplierName,
          supplier_email: recipient.email,
          date_of_quote: formattedDate,
          main_folder: mainFolder || undefined,
          sub_folder: subFolder || undefined,
          variation_ref: variationRef || undefined,
          line_items: linePayload,
          _line_files: Object.keys(lineFiles).length > 0 ? lineFiles : undefined,
        }
        await createQuotation(payload as any)
        lastPayload = payload
      }
      onSuccess?.(lastPayload)
      reset()
      setMainFolder("")
      setSubFolder("")
      setVariationRef("")
      setSelectedSupplierId("")
      setSelectedSuppliers([])
      setManualSupplierName("")
      setSupplierEmails([""])
      setLineItems([
        makeRow(),
        makeRow(),
        makeRow(),
        makeRow(),
        makeRow(),
        makeRow(),
        makeRow(),
        makeRow(),
      ])
    } catch (error: any) {
      let errorMessage = "Failed to create quotation. Please try again."
      if (error && typeof error === "object" && "data" in error && error.data) {
        if (typeof error.data === "object" && error.data !== null) {
          const errs = Object.entries(error.data)
            .map(([key, val]) => `${key}: ${Array.isArray(val) ? val.map(v => typeof v === 'object' ? JSON.stringify(v) : v).join(", ") : val}`)
            .join(" | ")
          if (errs) errorMessage = errs
        } else if (typeof error.data === "string") {
          errorMessage = error.data
        }
      } else if (error instanceof Error) {
        errorMessage = error.message
      }
      setSubmitError(errorMessage)
    }
  }

  const onInvalid = (formErrors: any) => {
    console.warn("Quotation form validation errors:", formErrors)
    const firstErr = Object.values(formErrors)[0] as any
    if (firstErr?.message) {
      setSubmitError(String(firstErr.message))
    } else {
      setSubmitError("Please complete all required fields.")
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-4">
      {/* ── Quote Ref ── */}
      <div className="flex items-center justify-between rounded-md border border-input bg-muted/40 px-4 py-2">
        <p className="text-xs text-muted-foreground">Quote Ref : <span className="italic">(Auto-generated upon save)</span></p>
      </div>

      {/* ── Row 1: Project + Name ── */}
      <div className="grid grid-cols-2 gap-4">
        <Field>
          <FieldLabel htmlFor="project">Project</FieldLabel>
          <FieldContent>
            <Select
              value={selectedProjectVal}
              onValueChange={(v) => {
                setSelectedProjectVal(v)
                setMainFolder("")
                setSubFolder("")
                setValue("project", v, { shouldValidate: true })
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select project" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {p.project_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <input type="hidden" {...register("project")} value={selectedProjectVal} />
            {errors.project && (
              <ErrorMessage message={errors.project.message} />
            )}
          </FieldContent>
        </Field>

        <Field>
          <FieldLabel htmlFor="name">Name</FieldLabel>
          <FieldContent>
            <Input
              id="name"
              {...register("name")}
              placeholder="Your name"
              readOnly
              className="cursor-default bg-muted/40 text-muted-foreground"
              title="Auto-filled from your profile when requesting a quote"
            />
            {errors.name && <ErrorMessage message={errors.name.message} />}
          </FieldContent>
        </Field>
      </div>

      {/* ── Row 2: Main Folder + Sub Folder ── */}
      <div className="grid grid-cols-2 gap-4">
        <Field>
          <FieldLabel>Main Folder</FieldLabel>
          <FieldContent>
            <Select
              value={mainFolder}
              onValueChange={(v) => {
                setMainFolder(v)
                setSubFolder("")
              }}
              disabled={!activeProject || mainFolders.length === 0}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select main folder" />
              </SelectTrigger>
              <SelectContent>
                {mainFolders.map((f) => (
                  <SelectItem key={f.id} value={String(f.id)}>
                    {f.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FieldContent>
        </Field>

        <Field>
          <FieldLabel>Sub Folder</FieldLabel>
          <FieldContent>
            <Select
              value={subFolder}
              onValueChange={setSubFolder}
              disabled={!mainFolder || subFolders.length === 0}
            >
              <SelectTrigger>
                <SelectValue
                  placeholder={
                    mainFolder
                      ? "Select sub folder"
                      : "Select main folder first"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {subFolders.map((sf) => (
                  <SelectItem key={sf.id} value={String(sf.id)}>
                    {sf.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FieldContent>
        </Field>
      </div>

      {/* ── Row 3: Variation Ref + Date ── */}
      <div className="grid grid-cols-2 gap-4">
        <Field>
          <FieldLabel>Variation Ref</FieldLabel>
          <FieldContent>
            <VariationRefSearch
              value={variationRef}
              onChange={setVariationRef}
            />
          </FieldContent>
        </Field>

        <Field>
          <FieldLabel htmlFor="date">Date</FieldLabel>
          <FieldContent>
            <div className="relative">
              <Input
                id="date"
                type="date"
                value={
                  watch("date")
                    ? (watch("date") instanceof Date
                        ? format(watch("date") as Date, "yyyy-MM-dd")
                        : String(watch("date")).slice(0, 10))
                    : format(new Date(), "yyyy-MM-dd")
                }
                onChange={(e) => {
                  const val = e.target.value
                  if (val) {
                    setValue("date", new Date(val), { shouldValidate: true })
                  }
                }}
                className="w-full border-input bg-transparent text-sm cursor-pointer [&::-webkit-calendar-picker-indicator]:invert"
              />
            </div>
            {errors.date && <ErrorMessage message={errors.date.message} />}
          </FieldContent>
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Field>
          <FieldLabel htmlFor="supplier">
            Registered Supplier <span className="text-xs font-normal text-muted-foreground">(Optional)</span>
          </FieldLabel>
          <FieldContent>
            {suppliers.length > 0 ? (
              <Select
                value={selectedSupplierId}
                onValueChange={(v) => {
                  if (v === "unregistered") {
                    setSelectedSupplierId("")
                    return
                  }
                  setSelectedSupplierId("")
                  addRegisteredSupplier(v)
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="+ Add registered supplier" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unregistered">— None / Enter Manually Below —</SelectItem>
                  {suppliers.map((s) => (
                    <SelectItem
                      key={s.id}
                      value={String(s.id)}
                      disabled={selectedSuppliers.some((sel) => String(sel.id) === String(s.id))}
                    >
                      {s.supplier.company_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <div className="flex h-9 items-center rounded-md border border-input bg-muted/40 px-3 text-xs text-muted-foreground">
                No registered suppliers — enter supplier email below
              </div>
            )}
            {selectedSuppliers.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selectedSuppliers.map((s) => (
                  <span
                    key={s.id}
                    className="inline-flex items-center gap-1 rounded-full border border-blue-500/30 bg-blue-500/10 px-2 py-0.5 text-[11px] text-blue-300"
                  >
                    {s.supplier?.company_name || "Supplier"}
                    <button
                      type="button"
                      onClick={() => removeRegisteredSupplier(s.id)}
                      className="text-blue-300 hover:text-white"
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            {errors.supplier && <ErrorMessage message={errors.supplier.message} />}
          </FieldContent>
        </Field>

        <Field>
          <FieldLabel htmlFor="supplierName">
            Supplier / Company Name <span className="text-xs font-normal text-muted-foreground">(Optional)</span>
          </FieldLabel>
          <FieldContent>
            <Input
              id="supplierName"
              placeholder="e.g. Acme Supplies (or auto-named from email)"
              value={manualSupplierName}
              onChange={(e) => {
                setManualSupplierName(e.target.value)
                setValue("supplierName", e.target.value)
              }}
            />
            {errors.supplierName && <ErrorMessage message={errors.supplierName.message} />}
          </FieldContent>
        </Field>
      </div>
      {/* ── Supplier Emails (multi) ── */}
      <Field>
        <div className="flex items-center justify-between">
          <FieldLabel>
            Supplier Email Address(es) <span className="text-xs text-amber-400 font-normal">*</span>
          </FieldLabel>
          <button
            type="button"
            onClick={addEmail}
            className="flex items-center gap-1 text-xs text-primary hover:underline"
          >
            <Plus className="size-3.5" />
            Add another email
          </button>
        </div>
        <FieldContent>
          <div className="space-y-2">
            {supplierEmails.map((email, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <Input
                  type="email"
                  placeholder={`supplier${idx + 1}@example.com`}
                  value={email}
                  onChange={(e) => updateEmail(idx, e.target.value)}
                  className="flex-1"
                />
                {supplierEmails.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeEmail(idx)}
                    className="shrink-0 rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    title="Remove"
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </FieldContent>
      </Field>

      <FileUpload />

      {/* ── Line items table ── */}
      <LineItemTable items={lineItems} onChange={setLineItems} />

      {submitError && <p className="text-sm text-destructive">{submitError}</p>}

      <div className="flex items-center justify-end gap-3 pt-2">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          <Send className="size-4" />
          Submit Quotation
        </Button>
      </div>
    </form>
  )
}
