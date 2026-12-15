"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Loader2,
  UploadCloud,
  X,
} from "lucide-react"
import { toast } from "sonner"

import { getSupplierQuotation, submitSupplierQuotation, Quotation } from "@/lib/api/quotations"
import { getApiBaseUrl, getMediaUrl } from "@/lib/api/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  appendQuoteResponseToFormData,
  exportQuoteLineItemsToExcel,
  getQuoteCurrencySymbol,
  importQuoteLineItemsFromFile,
  initQuoteLineDrafts,
  type QuoteLineDraft,
} from "@/lib/supplier-quote"

function formatDate(value?: string | null) {
  if (!value) return "—"
  try {
    return new Date(value).toLocaleDateString("en-GB")
  } catch {
    return value
  }
}

export default function SupplierQuotePage() {
  const { token } = useParams() as { token: string }
  const [quotation, setQuotation] = useState<Quotation | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)

  const [drafts, setDrafts] = useState<Record<string, QuoteLineDraft>>({})
  const [file, setFile] = useState<File | null>(null)
  const [draggingItemId, setDraggingItemId] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return

    getSupplierQuotation(token)
      .then((data) => {
        setQuotation(data)
        setDrafts(initQuoteLineDrafts(data.line_items))
      })
      .catch((error) => {
        console.error(error)
        toast.error("Failed to load quotation details. The link may be invalid or expired.")
      })
      .finally(() => setLoading(false))
  }, [token])

  const updateDraft = (id: string, patch: Partial<QuoteLineDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        price: prev[id]?.price ?? "",
        discount: prev[id]?.discount ?? "",
        comment: prev[id]?.comment ?? "",
        file: prev[id]?.file ?? null,
        ...patch,
      },
    }))
  }

  const handleItemFile = (id: string, selectedFile: File | null) => {
    if (!selectedFile) return
    const ok =
      selectedFile.type.startsWith("image/") ||
      selectedFile.type === "application/pdf" ||
      /\.(pdf|jpe?g|png|webp|gif|bmp|heic|svg)$/i.test(selectedFile.name)
    if (!ok) {
      toast.error("Please attach a PDF or image file.")
      return
    }
    updateDraft(id, { file: selectedFile })
  }

  const handleAcceptTargetRates = () => {
    if (!quotation?.line_items) return
    setDrafts((prev) => {
      const next = { ...prev }
      quotation.line_items?.forEach((item) => {
        if (!item.id) return
        const id = String(item.id)
        next[id] = {
          price: String(item.each ?? 0),
          discount: next[id]?.discount ?? (Number(item.discount) ? String(item.discount) : ""),
          comment: next[id]?.comment ?? (item.supplier_comment || ""),
          file: next[id]?.file ?? null,
        }
      })
      return next
    })
    toast.success("All line items set to target rates.")
  }

  const handleExport = async () => {
    if (!quotation) return
    try {
      await exportQuoteLineItemsToExcel(quotation, drafts)
      toast.success("Items exported. Fill in your values and upload the sheet back.")
    } catch (err) {
      console.error(err)
      toast.error("Failed to export quote items.")
    }
  }

  const handleImport = async (selectedFile: File | null) => {
    if (!selectedFile || !quotation) return
    try {
      const imported = await importQuoteLineItemsFromFile(selectedFile, quotation.line_items)
      if (Object.keys(imported).length === 0) {
        toast.error("No matching line items found in the uploaded sheet.")
        return
      }
      setDrafts((prev) => {
        const next = { ...prev }
        Object.entries(imported).forEach(([id, values]) => {
          const existing = next[id] || { price: "", discount: "", comment: "", file: null }
          next[id] = {
            ...existing,
            price: values.price !== undefined ? values.price : existing.price,
            discount: values.discount !== undefined ? values.discount : existing.discount,
            comment: values.comment !== undefined ? values.comment : existing.comment,
          }
        })
        return next
      })
      toast.success(`Imported pricing for ${Object.keys(imported).length} line item(s).`)
    } catch (err) {
      console.error(err)
      toast.error("Failed to import the pricing sheet.")
    }
  }

  const calculateTotal = () => {
    if (!quotation?.line_items) return 0
    return quotation.line_items.reduce((acc, item) => {
      const draft = drafts[String(item.id)]
      const entered = draft?.price
      const price = entered !== undefined && entered !== "" ? parseFloat(entered) || 0 : item.each || 0
      const qty = Number(item.qty) || 1
      const discount =
        draft?.discount !== undefined && draft?.discount !== ""
          ? parseFloat(draft.discount) || 0
          : Number(item.discount) || 0
      return acc + qty * price * (1 - discount / 100)
    }, 0)
  }

  const handleSubmit = async () => {
    if (!token || !quotation) return

    setSubmitting(true)
    const formData = new FormData()
    if (file) formData.append("supplier_quote_pdf", file)

    const { hasPayload, hasNewAttachments } = appendQuoteResponseToFormData(
      formData,
      quotation.line_items,
      drafts
    )

    if (!hasPayload && !hasNewAttachments && !file) {
      toast.error("Please enter at least one price/comment, attach a line file, or upload a quote PDF.")
      setSubmitting(false)
      return
    }

    try {
      await submitSupplierQuotation(token, formData)
      setIsSubmitted(true)
      toast.success("Quotation submitted successfully!")
    } catch (error) {
      console.error(error)
      toast.error("An error occurred while submitting. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070d18] text-white">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
      </div>
    )
  }

  if (!quotation) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070d18] p-4 text-white">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0d1527] p-8 text-center">
          <h1 className="text-xl font-bold text-rose-400">Quotation Not Found</h1>
          <p className="mt-2 text-sm text-slate-400">
            This quotation link is invalid or has expired.
          </p>
        </div>
      </div>
    )
  }

  if (isSubmitted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070d18] p-4 text-white">
        <div className="w-full max-w-md rounded-2xl border border-emerald-500/20 bg-[#0d1527] p-8 text-center">
          <div className="mb-4 flex justify-center">
            <CheckCircle2 className="h-16 w-16 text-emerald-500" />
          </div>
          <h1 className="text-2xl font-bold">Submission Successful</h1>
          <p className="mt-2 text-sm text-slate-400">
            Thank you! Your quotation has been successfully submitted and received by{" "}
            {quotation.requesting_company_name || "the client"}.
          </p>
          <p className="mt-4 text-xs text-slate-500">
            You may now safely close this window or tab.
          </p>
        </div>
      </div>
    )
  }

  const currencySymbol = getQuoteCurrencySymbol(quotation)
  const canSubmit = quotation.status === "Pending"
  const isExistingResponse =
    Boolean(quotation.supplier_quote_pdf) ||
    Boolean(quotation.line_items?.some((i) => i.supplier_price !== null && i.supplier_price !== undefined))

  return (
    <div className="min-h-screen bg-[#070d18] text-white">
      <header className="border-b border-white/10 bg-[#0d1527]/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600/20 text-blue-400 ring-1 ring-blue-500/30">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <div className="font-bold tracking-tight">Request for Quotation</div>
              <div className="text-xs text-slate-400">
                {quotation.requesting_company_name || "Client"} · {quotation.quote_ref}
              </div>
            </div>
          </div>
          {quotation.supplier_quote_pdf && (
            <a
              href={
                quotation.supplier_quote_pdf.startsWith("http")
                  ? quotation.supplier_quote_pdf
                  : getMediaUrl(quotation.supplier_quote_pdf) || "#"
              }
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:underline"
            >
              <Download className="h-3.5 w-3.5" />
              View Uploaded Quote
            </a>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Submit Quotation Pricing</h1>
          <p className="mt-1 text-sm text-slate-400">
            Review the requested items below, enter your unit price, discount, and comments, and attach any
            alternative product datasheets (PDF or images).
          </p>
        </div>

        {/* Quotation Details — mirrors the procurement RFQ layout */}
        <section className="rounded-2xl border border-white/10 bg-[#0d1527]/90 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Quotation Ref
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-white">{quotation.quote_ref}</div>
            </div>
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
              {quotation.status}
            </span>
          </div>
          <div className="my-4 h-px bg-white/10" />
          <div className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="text-xs font-medium text-slate-500">Client Company</div>
              <div className="mt-1 text-slate-100">{quotation.requesting_company_name || "—"}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Project</div>
              <div className="mt-1 text-slate-100">{quotation.project_name || "—"}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Main Folder</div>
              <div className="mt-1 text-slate-100">{quotation.main_folder_name || "—"}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Sub Folder</div>
              <div className="mt-1 text-slate-100">{quotation.sub_folder_name || "—"}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Variation Ref</div>
              <div className="mt-1 text-slate-100">{quotation.variation_ref || "—"}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Date Issued</div>
              <div className="mt-1 text-slate-100">{formatDate(quotation.date_of_quote)}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Supplier</div>
              <div className="mt-1 text-slate-100">{quotation.supplier_name || "—"}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Currency</div>
              <div className="mt-1 text-slate-100">{quotation.project_currency || "GBP"}</div>
            </div>
            {quotation.procurement_comments && (
              <div className="sm:col-span-2 lg:col-span-4">
                <div className="text-xs font-medium text-slate-500">Procurement Comments</div>
                <div className="mt-1 whitespace-pre-wrap text-slate-200">{quotation.procurement_comments}</div>
              </div>
            )}
          </div>
        </section>

        {quotation.requote_comments && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs">
            <div className="font-semibold text-amber-300">Procurement Re-quote Feedback</div>
            <div className="mt-1 whitespace-pre-wrap text-slate-200">{quotation.requote_comments}</div>
          </div>
        )}

        {/* Line Items */}
        <section className="rounded-2xl border border-white/10 bg-[#0d1527]/90 p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Line Items</h2>
              <p className="text-xs text-slate-400">
                Enter your unit price, discount and any relevant comment per line.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExport}
                className="h-8 border-blue-500/30 bg-blue-500/10 text-xs font-semibold text-blue-300 hover:bg-blue-500/20"
              >
                <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
                Export Items
              </Button>
              <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-3 text-xs font-semibold text-indigo-300 transition-colors hover:bg-indigo-500/20">
                <UploadCloud className="h-3.5 w-3.5" />
                Import Filled Sheet
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) handleImport(f)
                    e.target.value = ""
                  }}
                />
              </label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAcceptTargetRates}
                className="h-8 border-emerald-500/30 bg-emerald-500/10 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
              >
                Accept All Target Rates
              </Button>
            </div>
          </div>

          {quotation.line_items && quotation.line_items.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-white/[0.02]">
              <table className="w-full min-w-[1100px] text-left text-xs">
                <thead className="border-b border-white/10 bg-[#121c33] text-slate-400">
                  <tr>
                    <th className="p-3 font-semibold">No.</th>
                    <th className="p-3 font-semibold">Description</th>
                    <th className="p-3 text-center font-semibold">Qty</th>
                    <th className="p-3 text-center font-semibold">Per</th>
                    <th className="p-3 text-right font-semibold">Target Rate</th>
                    <th className="p-3 text-right font-semibold">Your Unit Price ({currencySymbol})</th>
                    <th className="p-3 text-right font-semibold">Discount (%)</th>
                    <th className="p-3 text-right font-semibold">Line Total ({currencySymbol})</th>
                    <th className="p-3 font-semibold">Comment / Alternative</th>
                    <th className="p-3 font-semibold">Attachment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {quotation.line_items.map((item, index) => {
                    const id = String(item.id ?? index)
                    const draft = drafts[id] || { price: "", discount: "", comment: "", file: null }
                    const unitPrice =
                      draft.price !== "" && draft.price !== undefined
                        ? parseFloat(draft.price) || 0
                        : item.each || 0
                    const qty = Number(item.qty) || 1
                    const discount =
                      draft.discount !== "" && draft.discount !== undefined
                        ? parseFloat(draft.discount) || 0
                        : Number(item.discount) || 0
                    const lineTotal = qty * unitPrice * (1 - discount / 100)

                    return (
                      <tr key={id} className="align-top hover:bg-white/[0.02]">
                        <td className="p-3 text-slate-400">{index + 1}</td>
                        <td className="p-3 max-w-xs font-medium text-white">
                          <div>{item.description}</div>
                          {item.comments && (
                            <div className="mt-0.5 text-[11px] text-slate-400">{item.comments}</div>
                          )}
                          {item.procurement_attachment_url && (
                            <a
                              href={item.procurement_attachment_url.startsWith("http") ? item.procurement_attachment_url : getMediaUrl(item.procurement_attachment_url) || "#"}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-1 inline-flex items-center gap-1 text-[11px] text-blue-400 hover:underline"
                            >
                              <ExternalLink className="h-3 w-3" /> Procurement data sheet
                            </a>
                          )}
                        </td>
                        <td className="p-3 text-center text-slate-300">{item.qty}</td>
                        <td className="p-3 text-center text-slate-400">{item.per || "Each"}</td>
                        <td className="p-3 text-right text-slate-400">
                          {Number(item.each) > 0 ? `${currencySymbol}${Number(item.each).toFixed(2)}` : "—"}
                        </td>
                        <td className="p-3 text-right">
                          <Input
                            type="text"
                            placeholder="0.00"
                            value={draft.price ?? ""}
                            onChange={(e) => {
                              const val = e.target.value
                              if (val === "" || /^\d*\.?\d*$/.test(val)) {
                                updateDraft(id, { price: val })
                              }
                            }}
                            disabled={!item.id}
                            className="inline-block h-8 w-24 border-white/10 bg-white/5 text-right font-mono text-xs text-white"
                          />
                        </td>
                        <td className="p-3 text-right">
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            step="0.01"
                            placeholder="0"
                            value={draft.discount ?? ""}
                            onChange={(e) => {
                              const val = e.target.value
                              if (val === "" || /^\d*\.?\d*$/.test(val)) {
                                updateDraft(id, { discount: val })
                              }
                            }}
                            disabled={!item.id}
                            className="inline-block h-8 w-20 border-white/10 bg-white/5 text-right font-mono text-xs text-white"
                          />
                        </td>
                        <td className="p-3 text-right font-mono font-semibold text-white">
                          {currencySymbol}{lineTotal.toFixed(2)}
                        </td>
                        <td className="p-3">
                          <Textarea
                            rows={2}
                            placeholder="Add note / alternative product..."
                            value={draft.comment ?? ""}
                            onChange={(e) => updateDraft(id, { comment: e.target.value })}
                            disabled={!item.id}
                            className="min-h-[52px] w-44 resize-y border-white/10 bg-white/5 text-[11px] text-white"
                          />
                        </td>
                        <td className="p-3">
                          <div
                            onDragOver={(e) => {
                              e.preventDefault()
                              setDraggingItemId(id)
                            }}
                            onDragLeave={(e) => {
                              e.preventDefault()
                              setDraggingItemId((curr) => (curr === id ? null : curr))
                            }}
                            onDrop={(e) => {
                              e.preventDefault()
                              setDraggingItemId(null)
                              const f = e.dataTransfer.files?.[0]
                              if (f) handleItemFile(id, f)
                            }}
                            className={`w-40 rounded-md border border-dashed p-2 text-center transition-colors ${
                              draggingItemId === id
                                ? "border-blue-500 bg-blue-500/10"
                                : "border-white/15 bg-white/[0.02]"
                            }`}
                          >
                            <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-slate-300 hover:text-white">
                              <UploadCloud className="h-3 w-3" />
                              {draft.file ? "Change file" : "Drop / attach"}
                              <input
                                type="file"
                                accept="image/*,.pdf,application/pdf"
                                className="hidden"
                                disabled={!item.id}
                                onChange={(e) => {
                                  const f = e.target.files?.[0] || null
                                  handleItemFile(id, f)
                                  e.target.value = ""
                                }}
                              />
                            </label>
                            <div className="mt-0.5 text-[10px] text-slate-500">PDF or image</div>
                            {draft.file && (
                              <div className="mt-1 flex items-center justify-center gap-1 text-[10px] text-emerald-300">
                                <span className="max-w-[100px] truncate">{draft.file.name}</span>
                                <button
                                  type="button"
                                  onClick={() => updateDraft(id, { file: null })}
                                  className="text-slate-400 hover:text-rose-400"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            )}
                            {!draft.file && item.supplier_attachment_url && (
                              <a
                                href={
                                  item.supplier_attachment_url.startsWith("http")
                                    ? item.supplier_attachment_url
                                    : getMediaUrl(item.supplier_attachment_url) || "#"
                                }
                                target="_blank"
                                rel="noreferrer"
                                className="mt-1 inline-flex items-center gap-1 text-[10px] text-blue-400 hover:underline"
                              >
                                <ExternalLink className="h-3 w-3" /> View uploaded
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-slate-400">
              No line items found for this quotation.
            </p>
          )}

          <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
            <span className="text-xs text-slate-400">Total Quoted Value (estimated):</span>
            <span className="font-mono text-base font-bold text-emerald-400">
              {currencySymbol}{calculateTotal().toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </div>
        </section>

        {/* Quote PDF upload */}
        <section className="rounded-2xl border border-white/10 bg-[#0d1527]/90 p-6">
          <Label className="text-sm font-semibold text-white">
            Upload Official Quotation Proposal (PDF)
          </Label>
          <p className="mt-1 text-xs text-slate-400">
            Optional if you have entered line-item pricing. PDF only.
          </p>
          <div className="mt-3 grid w-full max-w-sm items-center gap-1.5">
            <Input
              id="quote_pdf"
              type="file"
              accept="application/pdf"
              onChange={(e) => {
                const selectedFile = e.target.files?.[0]
                if (!selectedFile) return
                if (selectedFile.type !== "application/pdf") {
                  toast.error("Please select a PDF file.")
                  e.target.value = ""
                  return
                }
                setFile(selectedFile)
              }}
              className="border-white/10 bg-white/5 text-xs text-slate-400 file:mr-3 file:rounded-md file:border-0 file:bg-blue-600 file:px-2.5 file:py-1 file:text-xs file:text-white hover:file:bg-blue-500"
            />
          </div>
          {file && (
            <p className="mt-2 flex items-center gap-1 text-sm text-emerald-400">
              <UploadCloud className="h-4 w-4" /> Selected: {file.name}
            </p>
          )}
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0d1527]/90 p-6">
          <div className="text-xs text-slate-400">
            {isExistingResponse
              ? "You can update and resubmit your pricing until the quotation is processed."
              : "Review your pricing carefully before submitting."}
          </div>
          <div className="flex items-center gap-3">
            {quotation.history && quotation.history.length > 0 && (
              <span className="text-xs text-slate-400">
                Previous submissions: {quotation.history.length}
              </span>
            )}
            <Button
              onClick={handleSubmit}
              disabled={submitting || !canSubmit}
              className="bg-blue-600 font-semibold text-white hover:bg-blue-500"
            >
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {!canSubmit ? "Quotation is already processed" : "Submit Quote"}
            </Button>
          </div>
        </div>

        {quotation.history && quotation.history.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold tracking-tight">Re-quote History</h2>
            <p className="text-sm text-slate-400">
              Previous feedback and submissions for this quotation.
            </p>
            <div className="space-y-4">
              {quotation.history.map((h: any, i: number) => (
                <div key={h.id || i} className="rounded-2xl border border-white/10 bg-[#0d1527]/90 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-400">
                      {new Date(h.date_recorded).toLocaleString(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </span>
                    <span className="text-xs font-semibold text-amber-400">
                      Previous Total: {currencySymbol}
                      {Number(h.previous_total).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  {h.message && (
                    <div className="mt-3">
                      <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-amber-400">
                        Procurement Feedback
                      </div>
                      <div className="whitespace-pre-wrap rounded-md border border-white/10 bg-white/5 p-3.5 text-sm text-slate-300">
                        {h.message}
                      </div>
                    </div>
                  )}
                  {h.previous_pdf && (
                    <div className="mt-3">
                      <a
                        href={
                          h.previous_pdf.startsWith("http")
                            ? h.previous_pdf
                            : `${getApiBaseUrl().replace("/api/v1", "")}${h.previous_pdf}`
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md border border-blue-500/20 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-400 hover:bg-blue-500/20 hover:text-blue-300"
                      >
                        <Download className="h-4 w-4" />
                        View Previous PDF Submission
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
