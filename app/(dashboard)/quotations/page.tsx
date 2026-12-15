"use client"

import { useState, useEffect } from "react"
import type { ColDef } from "ag-grid-community"
import { BellRing, CheckCircle2, FileText, Plus, RotateCcw, Loader2 } from "lucide-react"
import { AgTable } from "@/components/common/AgTable"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import ViewQuoteDialog, { type QuotePreviewData } from "./_components/ViewQuoteDialog"
import ReQuoteDialog, { type ReQuoteTarget } from "./_components/ReQuoteDialog"
import CreateQuotationForm from "./_components/create-quotation-form"
import TableStat from "@/components/common/table-stat"
import SelectProject from "@/components/shared/select-project"
import {
  approveQuotation,
  getQuotations,
  patchQuotation,
  remindQuotation,
  requestRequote,
  sendQuotationToEmail,
} from "@/lib/api/quotations"
import { getMediaUrl } from "@/lib/api/client"
import { toast } from "sonner"
import { useRoleStore } from "@/lib/role-store"

type ApprovalStatus = "Approved" | "Rejected" | "Pending"

type QuotationRow = {
  id?: string | number
  no: number
  quotesRef: string
  project: string
  requestingCompanyName?: string
  projectCurrency?: string
  mainFolder: string
  subFolder: string
  variationRef: string
  supplierName: string
  supplierEmailAddress: string
  dateOfQuote?: string
  dateOfQuoteApproved: string
  quoteTotal: string
  poCreated: boolean
  datePoWasCreated: string
  procurementComments: string
  approveQuotesStatus: ApprovalStatus
  quoteApprovalReasons: string
  supplierQuotePdf?: string | null
  lineItems?: any[]
  history?: any[]
}

type PendingAction =
  | { type: "approve" | "reject"; row: QuotationRow }

export default function Page() {
  const [selectedProject, setSelectedProject] = useState<string>("")
  const [rows, setRows] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [viewQuote, setViewQuote] = useState<QuotePreviewData | null>(null)
  const [reQuoteTarget, setReQuoteTarget] = useState<ReQuoteTarget | null>(null)
  const [newQuoteOpen, setNewQuoteOpen] = useState(false)
  const [remindingId, setRemindingId] = useState<string | null>(null)
  const [pending, setPending] = useState<PendingAction | null>(null)
  const [sendEmailQuoteId, setSendEmailQuoteId] = useState<string | null>(null)
  const [sendEmailValue, setSendEmailValue] = useState("")
  const [sendEmailSending, setSendEmailSending] = useState(false)

  const role = useRoleStore((s) => s.role)
  const isProcurement = role === "procurement_department"

  const fetchQuotations = async (projectId?: string) => {
    try {
      setLoading(true)
      setErrorMsg(null)
      const targetProject = projectId !== undefined ? projectId : selectedProject
      if (!targetProject) {
        setRows([])
        setLoading(false)
        return
      }
      const data = await getQuotations(targetProject === "all" ? undefined : targetProject)
      const formatted = data.map((q: any, i: number) => ({
        id: q.id,
        no: i + 1,
        quotesRef: q.quote_ref,
        project: q.project_name,
        mainFolder: q.main_folder_name || "-",
        subFolder: q.sub_folder_name || "-",
        variationRef: q.variation_ref || "-",
        supplierName: q.supplier_name || "Unregistered Supplier",
        supplierEmailAddress: q.supplier_email || "-",
        dateOfQuote: q.date_of_quote || "-",
        dateOfQuoteApproved: q.status === "Approved" ? q.date_of_quote : "-",
        requestingCompanyName: q.requesting_company_name || "",
        projectCurrency: q.project_currency || "GBP",
        quoteTotal: `£${Number(q.quote_total).toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
        poCreated: q.po_created,
        datePoWasCreated: q.date_po_created || "-",
        procurementComments: q.procurement_comments || "",
        approveQuotesStatus: q.status,
        quoteApprovalReasons: q.quote_approval_reasons || "-",
        requoteComments: q.requote_comments || "",
        supplierQuotePdf: q.supplier_quote_pdf || null,
        lineItems: q.line_items || [],
        history: q.history || [],
      }))
      setRows(formatted)
    } catch (err: any) {
      console.error(err)
      if (err.status === 403 || err.message?.includes("access given") || err.data?.detail?.includes("access given")) {
        setErrorMsg("No project access given.")
      } else {
        setErrorMsg("Failed to load quotations.")
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (selectedProject) {
      fetchQuotations(selectedProject)
    }
  }, [selectedProject])

  const handleReQuote = async (comments: string) => {
    if (!reQuoteTarget) return
    try {
      await requestRequote(reQuoteTarget.id, comments)
      toast.success("Re-quote requested successfully. An email has been sent to the supplier.")
      fetchQuotations(selectedProject) // Reload quotations
    } catch (err) {
      console.error(err)
      toast.error("Failed to request re-quote. Please try again.")
    } finally {
      setReQuoteTarget(null)
    }
  }

  const handleConfirm = async () => {
    if (!pending) return
    const row = pending.row
    if (!row.id) {
      toast.error("This quotation has no server id. Please refresh and try again.")
      setPending(null)
      return
    }

    try {
      if (pending.type === "approve") {
        await approveQuotation(String(row.id))
        toast.success("Quotation approved. The supplier has been notified.")
      } else if (pending.type === "reject") {
        await patchQuotation(String(row.id), { status: "Rejected" })
        toast.success("Quotation rejected.")
      }
      await fetchQuotations(selectedProject)
    } catch (err: unknown) {
      console.error(err)
      toast.error(err instanceof Error ? err.message : "Failed to update quotation.")
    } finally {
      setPending(null)
    }
  }

  const handleSendReminder = async (row: QuotationRow) => {
    if (!row.id) return
    setRemindingId(String(row.id))
    try {
      await remindQuotation(String(row.id))
      toast.success(`Reminder sent to ${row.supplierName || "the supplier"}.`)
    } catch (err: unknown) {
      console.error(err)
      toast.error(err instanceof Error ? err.message : "Failed to send reminder.")
    } finally {
      setRemindingId(null)
    }
  }

  const handleSendToAnotherEmail = async () => {
    if (!sendEmailQuoteId) return
    const email = sendEmailValue.trim()
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      toast.error("Please enter a valid email address.")
      return
    }
    setSendEmailSending(true)
    try {
      await sendQuotationToEmail(sendEmailQuoteId, { email })
      toast.success(`Quotation request sent to ${email}.`)
      setSendEmailQuoteId(null)
      setSendEmailValue("")
      await fetchQuotations(selectedProject)
    } catch (err: any) {
      toast.error(err?.message || "Failed to send quotation request.")
    } finally {
      setSendEmailSending(false)
    }
  }

  const columns: ColDef<QuotationRow>[] = [
    {
      headerName: "Quotes Ref",
      field: "quotesRef",
      minWidth: 140,
      cellRenderer: (params: { data?: QuotationRow }) => {
        const row = params.data
        if (!row) return null
        return (
          <button
            onClick={() => setViewQuote(row as unknown as QuotePreviewData)}
            className="text-[#3467df] hover:underline"
          >
            {row.quotesRef}
          </button>
        )
      },
    },
    { headerName: "Project", field: "project" },
    { headerName: "Main Folder", field: "mainFolder" },
    { headerName: "Sub Folder", field: "subFolder" },
    { headerName: "Variation Ref", field: "variationRef" },
    { headerName: "Supplier Name", field: "supplierName" },
    {
      headerName: "Supplier Contact",
      field: "supplierEmailAddress",
      minWidth: 200,
    },
    {
      headerName: "Date Quote Approved",
      field: "dateOfQuoteApproved",
      minWidth: 200,
    },
    {
      headerName: "Quote Total",
      field: "quoteTotal",
      cellStyle: { textAlign: "right" },
      minWidth: 140,
    },
    {
      headerName: "Supplier Reply",
      field: "supplierQuotePdf",
      minWidth: 150,
      cellRenderer: (params: { data?: QuotationRow }) => {
        const row = params.data
        if (!row || !row.supplierQuotePdf) return <span className="text-slate-500 text-xs italic">-</span>
        return (
          <a
            href={getMediaUrl(row.supplierQuotePdf) as string}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[#3467df] hover:underline text-xs font-medium"
          >
            <FileText className="size-3.5" /> View PDF
          </a>
        )
      },
    },
    // ── Approve / Reject ────────────────────────────────────────────────────
    {
      headerName: "Approve Quote",
      field: "approveQuotesStatus",
      minWidth: 190,
      cellRenderer: (params: { data?: QuotationRow }) => {
        const row = params.data
        if (!row) return null
        const status = row.approveQuotesStatus

        if (status === "Approved") {
          return (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-1 text-xs text-emerald-300">
              <CheckCircle2 className="size-3" /> Approved
            </span>
          )
        }
        if (status === "Rejected") {
          return (
            <span className="inline-flex rounded-full bg-red-500/20 px-2 py-1 text-xs text-red-300">
              Rejected
            </span>
          )
        }
        if (!isProcurement) {
          return <span className="text-amber-400 font-medium text-sm">Pending</span>
        }

        const hasResponse = Boolean(
          row.supplierQuotePdf ||
            row.lineItems?.some(
              (item: any) =>
                item.supplier_price !== null &&
                item.supplier_price !== undefined &&
                item.supplier_price !== ""
            )
        )

        return (
          <div className="flex gap-1">
            <Button
              className="h-7 rounded-none bg-emerald-600 px-2 text-xs text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={!hasResponse}
              title={hasResponse ? "Approve this quotation" : "Cannot approve until the supplier submits a quotation"}
              onClick={() => setPending({ type: "approve", row })}
            >
              Approve
            </Button>
            <Button
              className="h-7 rounded-none bg-red-600 px-2 text-xs text-white hover:bg-red-500"
              onClick={() => setPending({ type: "reject", row })}
            >
              Reject
            </Button>
          </div>
        )
      },
    },
    {
      headerName: "Approval Reasons",
      field: "quoteApprovalReasons",
      minWidth: 220,
    },
    {
      headerName: "Send Reminder",
      sortable: false,
      filter: false,
      cellRenderer: (params: { data?: QuotationRow }) => {
        const row = params.data
        if (!row) return null
        const isSending = remindingId === String(row.id)
        return (
          <Button
            variant="outline"
            disabled={isSending || !row.id}
            onClick={() => handleSendReminder(row)}
            className="h-7 rounded-none border-white/10 bg-transparent px-2 text-xs text-slate-200 hover:bg-white/5"
          >
            {isSending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <BellRing className="size-3.5" />
            )}
            Reminder
          </Button>
        )
      },
    },
    {
      headerName: "Procurement Comments",
      field: "procurementComments",
      minWidth: 200,
    },
    {
      headerName: "Request Re-quote",
      sortable: false,
      filter: false,
      cellRenderer: (params: { data?: QuotationRow }) => {
        const row = params.data
        if (!row) return null
        return (
          <Button
            variant="outline"
            className="h-7 rounded-none border-white/10 bg-slate-700 px-2 text-xs text-slate-200 hover:bg-slate-600"
            onClick={() => setReQuoteTarget({
              id: String(row.id),
              no: row.no,
              quotesRef: row.quotesRef,
              supplierName: row.supplierName,
              quoteTotal: row.quoteTotal
            })}
          >
            <RotateCcw className="size-3.5" />
            Re-quote
          </Button>
        )
      },
    },
  ]

  // Confirmation dialog copy
  const dialogCopy = pending
    ? {
      approve: {
        title: "Approve this quote?",
        description: `Approving "${pending.row.quotesRef}" will approve the quotation and notify the supplier. You can convert it to a Purchase Order from the Purchase Order List.`,
        confirm: "Approve",
        confirmClass: "",
      },
      reject: {
        title: "Reject this quote?",
        description: `Rejecting "${pending.row.quotesRef}" cannot be undone.`,
        confirm: "Reject",
        confirmClass: "bg-red-600 hover:bg-red-500",
      },
    }[pending.type]
    : null

  return (
    <div className="w-full min-w-0 space-y-4 px-6 py-4">
      <h2>Quotations</h2>

      <SelectProject
        value={selectedProject}
        onChange={(val) => {
          setSelectedProject(val)
          fetchQuotations(val)
        }}
        onProjectSelect={(p) => {
          if (p) {
            setSelectedProject(String(p.id))
            fetchQuotations(String(p.id))
          }
        }}
      />

      <div className="flex items-center justify-between">
        <TableStat
          summaryRows={[
            { label: "Quotes Requested", qty: rows.length.toString() },
            {
              label: "Approved Quotes",
              qty: rows.filter((r) => r.approveQuotesStatus === "Approved").length.toString(),
            },
            {
              label: "Awaiting Quotes",
              qty: rows.filter((r) => r.approveQuotesStatus === "Pending").length.toString(),
            },
          ]}
        />
        <Button onClick={() => setNewQuoteOpen(true)}>
          <Plus className="size-4" />
          Create New Quotation
        </Button>
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="size-6 animate-spin text-slate-400" />
          <span className="ml-2 text-slate-400">Loading quotations…</span>
        </div>
      ) : errorMsg ? (
        <div className="flex h-64 flex-col items-center justify-center gap-2 text-center">
          <p className="text-base font-medium text-slate-300">{errorMsg}</p>
          <p className="text-xs text-slate-500">You must be assigned to at least one project to view quotations.</p>
        </div>
      ) : (
        <AgTable
          rowData={rows}
          columnDefs={columns}
          suppressCellClickAction
          height="auto"
          defaultColDef={{ flex: 1, minWidth: 150 }}
          gridOptions={{ rowHeight: 48 }}
        />
      )}

      {/* New quotation form */}
      <Dialog open={newQuoteOpen} onOpenChange={setNewQuoteOpen}>
        <DialogContent
          className="max-h-[90vh] max-w-5xl overflow-y-auto"
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>Create New Quotation</DialogTitle>
          </DialogHeader>
          <CreateQuotationForm
            initialProjectId={selectedProject}
            onSuccess={() => {
              fetchQuotations(selectedProject)
              setNewQuoteOpen(false)
            }}
            onCancel={() => setNewQuoteOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Confirmation dialog for approve / reject / create PO */}
      <AlertDialog
        open={!!pending}
        onOpenChange={(open) => !open && setPending(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{dialogCopy?.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {dialogCopy?.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPending(null)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirm}
              className={dialogCopy?.confirmClass}
            >
              {dialogCopy?.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Detail and Re-quote dialogs */}
      <ViewQuoteDialog
        open={!!viewQuote}
        onOpenChange={(open) => !open && setViewQuote(null)}
        quote={viewQuote}
        onSendToAnotherEmail={(quoteId) => {
          setSendEmailQuoteId(quoteId)
          setSendEmailValue("")
          setViewQuote(null)
        }}
      />

      {/* Send quotation request to another email */}
      <Dialog open={Boolean(sendEmailQuoteId)} onOpenChange={(open) => !open && setSendEmailQuoteId(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Send Quote Request to Another Email</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-xs text-muted-foreground">
              This creates a new quotation request for the same scope and sends it to the email below.
            </p>
            <Input
              type="email"
              placeholder="supplier@example.com"
              value={sendEmailValue}
              onChange={(e) => setSendEmailValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  handleSendToAnotherEmail()
                }
              }}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setSendEmailQuoteId(null)} disabled={sendEmailSending}>
              Cancel
            </Button>
            <Button onClick={handleSendToAnotherEmail} disabled={sendEmailSending}>
              {sendEmailSending ? "Sending..." : "Send Quote Request"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <ReQuoteDialog
        open={!!reQuoteTarget}
        onOpenChange={(open) => !open && setReQuoteTarget(null)}
        target={reQuoteTarget}
        onSubmit={handleReQuote}
      />

    </div>
  )
}
