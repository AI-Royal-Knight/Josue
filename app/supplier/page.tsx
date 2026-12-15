"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import {
  AlertCircle,
  ArrowLeftRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Loader2,
  LogOut,
  Plus,
  Receipt,
  RotateCcw,
  RotateCw,
  Search,
  UploadCloud,
  X,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  getSupplierCompanies,
  getSupplierInvoices,
  getSupplierCallOffs,
  submitSupplierInvoice,
  updateSupplierInvoiceComment,
  getSupplierQuotations,
  submitSupplierQuotationById,
  type SupplierCompanyRelationship,
  type SupplierInvoice,
  type SupplierCallOffGroup,
  type SupplierCallOff,
  type Quotation,
  type QuotationLineItem,
} from "@/lib/api/suppliers"
import { getMediaUrl } from "@/lib/api/client"
import { useAuthStore } from "@/lib/auth-store"
import { useSupplierStore } from "@/lib/supplier-store"
import {
  appendQuoteResponseToFormData,
  exportQuoteLineItemsToExcel,
  getQuoteCurrencySymbol,
  importQuoteLineItemsFromFile,
  initQuoteLineDrafts,
  type QuoteLineDraft,
} from "@/lib/supplier-quote"

export default function SupplierPortalPage() {
  const router = useRouter()
  const { user, logout } = useAuthStore()
  const { activeCompanyId, activeCompanyName, setActiveCompany } = useSupplierStore()

  // Navigation tab: "quotations" | "invoices"
  const [activeTab, setActiveTab] = useState<"quotations" | "invoices">("quotations")

  const [loading, setLoading] = useState(true)
  const [companies, setCompanies] = useState<SupplierCompanyRelationship[]>([])

  // Quotations State
  const [quotations, setQuotations] = useState<Quotation[]>([])
  const [quotationsLoading, setQuotationsLoading] = useState(false)
  const [quotationSearch, setQuotationSearch] = useState("")
  const [quotationStatusFilter, setQuotationStatusFilter] = useState<string>("all")

  // Invoices State
  const [invoices, setInvoices] = useState<SupplierInvoice[]>([])
  const [invoicesLoading, setInvoicesLoading] = useState(false)
  const [invoiceSearch, setInvoiceSearch] = useState("")
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<string>("all")
  const [selectedInvoice, setSelectedInvoice] = useState<SupplierInvoice | null>(null)
  const [invoiceCommentDraft, setInvoiceCommentDraft] = useState("")
  const [savingInvoiceComment, setSavingInvoiceComment] = useState(false)

  // Quote Review & Pricing Modal State
  const [selectedQuote, setSelectedQuote] = useState<Quotation | null>(null)
  const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false)
  const [quoteDrafts, setQuoteDrafts] = useState<Record<string, QuoteLineDraft>>({})
  const [quotePdfFile, setQuotePdfFile] = useState<File | null>(null)
  const [isSubmittingQuote, setIsSubmittingQuote] = useState(false)
  const [copiedRef, setCopiedRef] = useState<string | null>(null)
  const [draggingQuoteItemId, setDraggingQuoteItemId] = useState<string | null>(null)

  // Invoice Upload Modal State
  const [isUploadOpen, setIsUploadOpen] = useState(false)
  const [isSubmittingInvoice, setIsSubmittingInvoice] = useState(false)
  const [invoiceNumber, setInvoiceNumber] = useState("")
  const [invoiceDate, setInvoiceDate] = useState(
    new Date().toISOString().split("T")[0]
  )
  const [amount, setAmount] = useState("")
  const [vatAmount, setVatAmount] = useState("")
  const [description, setDescription] = useState("")
  const [selectedInvoiceFile, setSelectedInvoiceFile] = useState<File | null>(null)
  const [isDraggingInvoiceFile, setIsDraggingInvoiceFile] = useState(false)

  // PO / Call-Off selector state for invoice submission
  const [callOffGroups, setCallOffGroups] = useState<SupplierCallOffGroup[]>([])
  const [callOffsLoading, setCallOffsLoading] = useState(false)
  const [selectedPoRef, setSelectedPoRef] = useState("")
  const [selectedCallOffId, setSelectedCallOffId] = useState("")
  const [manualPoRef, setManualPoRef] = useState("")
  const [manualCallOffRef, setManualCallOffRef] = useState("")
  const [useManualRefs, setUseManualRefs] = useState(false)

  // 1. Validate auth & resolve active company
  useEffect(() => {
    const token = localStorage.getItem("tresta:accessToken")
    if (!token) {
      router.push("/supplier/login")
      return
    }

    async function initPortal() {
      try {
        const companyList = await getSupplierCompanies()
        setCompanies(companyList)

        const activeList = companyList.filter((c) => c.relationship_status === "active")

        if (activeList.length === 0) {
          setLoading(false)
          return
        }

        // If no active company is set, or current set company is not active:
        if (!activeCompanyId || !activeList.some((c) => c.company_id === activeCompanyId)) {
          if (activeList.length === 1) {
            setActiveCompany(activeList[0].company_id, activeList[0].company_name)
          } else {
            // Multiple active companies -> redirect to selector
            router.push("/supplier/companies")
            return
          }
        }
      } catch (err) {
        console.error("Failed to initialize supplier portal:", err)
      } finally {
        setLoading(false)
      }
    }

    initPortal()
  }, [activeCompanyId, setActiveCompany, router])

  // 2. Fetch quotations
  const loadQuotations = useCallback(async () => {
    if (!activeCompanyId) return
    setQuotationsLoading(true)
    try {
      const data = await getSupplierQuotations(activeCompanyId)
      setQuotations(data)
    } catch (err: any) {
      toast.error(err.message || "Failed to load quotations.")
    } finally {
      setQuotationsLoading(false)
    }
  }, [activeCompanyId])

  // 3. Fetch invoices
  const loadInvoices = useCallback(async () => {
    if (!activeCompanyId) return
    setInvoicesLoading(true)
    try {
      const data = await getSupplierInvoices(activeCompanyId)
      setInvoices(data)
    } catch (err: any) {
      toast.error(err.message || "Failed to load invoices.")
    } finally {
      setInvoicesLoading(false)
    }
  }, [activeCompanyId])

  // 4. Fetch call-offs (PO groups) for invoice submission selector
  const loadCallOffs = useCallback(async () => {
    if (!activeCompanyId) return
    setCallOffsLoading(true)
    try {
      const data = await getSupplierCallOffs(activeCompanyId)
      setCallOffGroups(data)
    } catch (err: any) {
      // Non-fatal — fall back to manual entry
      console.warn("Could not load call-offs:", err.message)
    } finally {
      setCallOffsLoading(false)
    }
  }, [activeCompanyId])

  useEffect(() => {
    if (activeCompanyId) {
      loadQuotations()
      loadInvoices()
      loadCallOffs()
    }
  }, [activeCompanyId, loadQuotations, loadInvoices, loadCallOffs])

  // Handle open quote modal
  const handleOpenQuoteModal = (quote: Quotation) => {
    setSelectedQuote(quote)
    setQuoteDrafts(initQuoteLineDrafts(quote.line_items))
    setQuotePdfFile(null)
    setDraggingQuoteItemId(null)
    setIsQuoteModalOpen(true)
  }

  const updateQuoteDraft = (id: string, patch: Partial<QuoteLineDraft>) => {
    setQuoteDrafts((prev) => ({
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

  const handleQuoteItemFile = (id: string, file: File | null) => {
    if (!file) return
    const ok =
      file.type.startsWith("image/") ||
      file.type === "application/pdf" ||
      /\.(pdf|jpe?g|png|webp|gif|bmp|heic|svg)$/i.test(file.name)
    if (!ok) {
      toast.error("Please attach a PDF or image file.")
      return
    }
    updateQuoteDraft(id, { file })
  }

  // Calculate live total in modal
  const calculateModalTotal = () => {
    if (!selectedQuote || !selectedQuote.line_items) return 0
    return selectedQuote.line_items.reduce((acc, item) => {
      const draft = quoteDrafts[String(item.id)]
      const enteredPrice = draft?.price
      const price =
        enteredPrice !== undefined && enteredPrice !== ""
          ? parseFloat(enteredPrice) || 0
          : (item.each || 0)
      const qty = Number(item.qty) || 1
      const discount =
        draft?.discount !== undefined && draft?.discount !== ""
          ? parseFloat(draft.discount) || 0
          : Number(item.discount) || 0
      return acc + (qty * price * (1 - discount / 100))
    }, 0)
  }

  // Calculate target total
  const calculateTargetTotal = () => {
    if (!selectedQuote || !selectedQuote.line_items) return 0
    return selectedQuote.line_items.reduce((acc, item) => {
      const price = Number(item.each) || 0
      const qty = Number(item.qty) || 1
      const discount = Number(item.discount) || 0
      return acc + (qty * price * (1 - discount / 100))
    }, 0)
  }

  // Set all line items to target rates
  const handleAcceptTargetRates = () => {
    if (!selectedQuote || !selectedQuote.line_items) return
    setQuoteDrafts((prev) => {
      const updated: Record<string, QuoteLineDraft> = { ...prev }
      selectedQuote.line_items?.forEach((item) => {
        if (!item.id) return
        const id = String(item.id)
        updated[id] = {
          price: String(item.each || "0"),
          discount: updated[id]?.discount ?? (Number(item.discount) ? String(item.discount) : ""),
          comment: updated[id]?.comment ?? (item.supplier_comment || ""),
          file: updated[id]?.file ?? null,
        }
      })
      return updated
    })
    toast.success("All line items set to Target Rates!")
  }

  // 1-Click Agree to Target Price and submit
  const handleAcceptAndSubmit = async () => {
    if (!activeCompanyId || !selectedQuote || !selectedQuote.line_items) return
    const itemsData = selectedQuote.line_items.map((item) => {
      const draft = quoteDrafts[String(item.id)]
      const entry: any = {
        id: item.id,
        supplier_price: parseFloat(String(item.each || "0")),
      }
      if (draft?.discount !== undefined && draft.discount !== "") {
        entry.discount = parseFloat(draft.discount)
      }
      if (draft?.comment) entry.supplier_comment = draft.comment
      return entry
    })

    setIsSubmittingQuote(true)
    try {
      const formData = new FormData()
      formData.append("line_items", JSON.stringify(itemsData))
      selectedQuote.line_items.forEach((item) => {
        const draft = quoteDrafts[String(item.id)]
        if (item.id && draft?.file) {
          formData.append(`item_file_${item.id}`, draft.file)
        }
      })
      if (quotePdfFile) {
        formData.append("supplier_quote_pdf", quotePdfFile)
      }
      await submitSupplierQuotationById(activeCompanyId, selectedQuote.id, formData)
      toast.success(`Target prices accepted and submitted for ${selectedQuote.quote_ref}!`)
      setIsQuoteModalOpen(false)
      loadQuotations()
    } catch (err: any) {
      toast.error(err.message || "Failed to submit quote.")
    } finally {
      setIsSubmittingQuote(false)
    }
  }

  // Submit quote pricing
  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeCompanyId || !selectedQuote) return

    const formData = new FormData()
    const { hasPayload, hasNewAttachments } = appendQuoteResponseToFormData(
      formData,
      selectedQuote.line_items,
      quoteDrafts
    )

    if (quotePdfFile) {
      formData.append("supplier_quote_pdf", quotePdfFile)
    }

    if (!hasPayload && !hasNewAttachments && !quotePdfFile) {
      toast.error("Please enter at least one price/comment, attach a line file, or attach your quote PDF.")
      return
    }

    setIsSubmittingQuote(true)
    try {
      await submitSupplierQuotationById(activeCompanyId, selectedQuote.id, formData)
      toast.success(`Pricing submitted for quote ${selectedQuote.quote_ref}!`)
      setIsQuoteModalOpen(false)
      loadQuotations()
    } catch (err: any) {
      toast.error(err.message || "Failed to submit quote.")
    } finally {
      setIsSubmittingQuote(false)
    }
  }

  const handleExportQuoteSheet = async () => {
    if (!selectedQuote) return
    try {
      await exportQuoteLineItemsToExcel(selectedQuote, quoteDrafts)
      toast.success("Quote items exported. Fill in your prices and upload the sheet back.")
    } catch (err) {
      console.error(err)
      toast.error("Failed to export quote items.")
    }
  }

  const handleImportQuoteSheet = async (file: File | null) => {
    if (!file || !selectedQuote) return
    try {
      const imported = await importQuoteLineItemsFromFile(file, selectedQuote.line_items)
      if (Object.keys(imported).length === 0) {
        toast.error("No matching line items found in the uploaded sheet.")
        return
      }
      setQuoteDrafts((prev) => {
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

  // Handle invoice submission
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!activeCompanyId) {
      toast.error("No company selected.")
      return
    }

    if (!invoiceNumber.trim()) {
      toast.error("Invoice number is required.")
      return
    }

    const numAmount = parseFloat(amount)
    if (isNaN(numAmount) || numAmount <= 0) {
      toast.error("Please enter a valid amount greater than 0.")
      return
    }

    // Resolve PO and call-off references
    const resolvedPoRef = useManualRefs ? manualPoRef.trim() : selectedPoRef
    const resolvedCallOffId = useManualRefs ? null : selectedCallOffId || null
    const resolvedCallOffRef = useManualRefs
      ? manualCallOffRef.trim()
      : callOffGroups
          .find((g) => g.po_ref === selectedPoRef)
          ?.call_offs.find((c) => c.id === selectedCallOffId)?.call_off_ref || ""

    const formData = new FormData()
    formData.append("invoice_number", invoiceNumber.trim())
    formData.append("invoice_date", invoiceDate)
    formData.append("amount", amount.trim())
    formData.append("vat_amount", (parseFloat(vatAmount) || 0).toString())
    if (description.trim()) {
      formData.append("description", description.trim())
    }
    if (resolvedPoRef) {
      formData.append("po_reference", resolvedPoRef)
    }
    if (resolvedCallOffId) {
      formData.append("call_off", resolvedCallOffId)
    } else if (resolvedCallOffRef) {
      formData.append("call_off_reference", resolvedCallOffRef)
    }
    if (selectedInvoiceFile) {
      formData.append("file", selectedInvoiceFile)
    }

    setIsSubmittingInvoice(true)
    try {
      await submitSupplierInvoice(activeCompanyId, formData)
      toast.success("Invoice submitted successfully!")
      setIsUploadOpen(false)

      // Reset form
      setInvoiceNumber("")
      setAmount("")
      setVatAmount("")
      setDescription("")
      setSelectedInvoiceFile(null)
      setSelectedPoRef("")
      setSelectedCallOffId("")
      setManualPoRef("")
      setManualCallOffRef("")
      setUseManualRefs(false)

      // Reload list
      loadInvoices()
    } catch (err: any) {
      toast.error(err.message || "Failed to submit invoice.")
    } finally {
      setIsSubmittingInvoice(false)
    }
  }

  const handleSaveInvoiceComment = async () => {
    if (!activeCompanyId || !selectedInvoice) return
    setSavingInvoiceComment(true)
    try {
      const updated = await updateSupplierInvoiceComment(
        activeCompanyId,
        selectedInvoice.id,
        invoiceCommentDraft
      )
      setInvoices((prev) => prev.map((inv) => (inv.id === updated.id ? updated : inv)))
      setSelectedInvoice(updated)
      toast.success("Comment saved.")
    } catch (err: any) {
      toast.error(err.message || "Failed to save comment.")
    } finally {
      setSavingInvoiceComment(false)
    }
  }

  const handleLogout = () => {
    logout()
    router.push("/supplier/login")
  }

  const copyQuoteRef = (ref: string) => {
    navigator.clipboard.writeText(ref)
    setCopiedRef(ref)
    toast.success(`Copied ${ref} to clipboard`)
    setTimeout(() => setCopiedRef(null), 2000)
  }

  // Quotation Filtering & Metrics
  const filteredQuotations = quotations.filter((q) => {
    const matchesSearch =
      q.quote_ref.toLowerCase().includes(quotationSearch.toLowerCase()) ||
      (q.project_name && q.project_name.toLowerCase().includes(quotationSearch.toLowerCase())) ||
      (q.variation_ref && q.variation_ref.toLowerCase().includes(quotationSearch.toLowerCase()))

    if (!matchesSearch) return false

    const hasPricing = Boolean(q.supplier_quote_pdf || q.line_items?.some((i) => i.supplier_price != null))
    const isApproved = q.status === "Approved"
    const isRejected = q.status === "Rejected"
    const isRequote = Boolean(q.requote_comments && q.status === "Pending")

    if (quotationStatusFilter === "action_required") {
      return (q.status === "Pending" && !hasPricing) || isRequote
    }
    if (quotationStatusFilter === "submitted") {
      return hasPricing && !isApproved && !isRejected && !isRequote
    }
    if (quotationStatusFilter === "approved") {
      return isApproved
    }
    if (quotationStatusFilter === "rejected") {
      return isRejected
    }
    return true
  })

  const totalRfqCount = quotations.length
  const actionRequiredCount = quotations.filter(
    (q) =>
      (q.status === "Pending" &&
        !q.supplier_quote_pdf &&
        !q.line_items?.some((i) => i.supplier_price != null)) ||
      Boolean(q.requote_comments && q.status === "Pending")
  ).length
  const submittedCount = quotations.filter(
    (q) =>
      (q.supplier_quote_pdf || q.line_items?.some((i) => i.supplier_price != null)) &&
      q.status !== "Approved" &&
      q.status !== "Rejected" &&
      !q.requote_comments
  ).length
  const approvedRfqCount = quotations.filter((q) => q.status === "Approved").length

  // Invoice Filtering & Metrics
  const filteredInvoices = invoices.filter((inv) => {
    const matchesSearch =
      inv.invoice_number.toLowerCase().includes(invoiceSearch.toLowerCase()) ||
      inv.description.toLowerCase().includes(invoiceSearch.toLowerCase()) ||
      (inv.po_reference || "").toLowerCase().includes(invoiceSearch.toLowerCase()) ||
      (inv.call_off_reference || "").toLowerCase().includes(invoiceSearch.toLowerCase())
    const matchesStatus =
      invoiceStatusFilter === "all" ||
      inv.status.toLowerCase() === invoiceStatusFilter.toLowerCase()
    return matchesSearch && matchesStatus
  })

  const invoiceTotalOf = (inv: SupplierInvoice) => {
    if (inv.total_amount !== undefined && inv.total_amount !== null && inv.total_amount !== "") {
      return parseFloat(inv.total_amount) || 0
    }
    return (parseFloat(inv.amount || "0") || 0) + (parseFloat(inv.vat_amount || "0") || 0)
  }

  const totalInvoiceAmount = invoices.reduce(
    (sum, inv) => sum + invoiceTotalOf(inv),
    0
  )
  const approvedInvoiceCount = invoices.filter((i) => i.status === "approved").length
  const rejectedInvoiceCount = invoices.filter((i) => i.status === "rejected").length
  const paidInvoiceCount = invoices.filter((i) => i.status === "paid").length

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070d18] text-white">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
      </div>
    )
  }

  const activeCount = companies.filter((c) => c.relationship_status === "active").length
  const quoteCurrencySymbol = getQuoteCurrencySymbol(selectedQuote)

  return (
    <div className="min-h-screen bg-[#070d18] text-white">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0d1527]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600/20 text-blue-400 ring-1 ring-blue-500/30">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-tight text-white">Trust.Cloud</span>
                <span className="rounded-full bg-blue-500/10 px-2 py-0.5 text-[11px] font-semibold text-blue-400">
                  Supplier Portal
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Company Switcher Pill */}
            {activeCompanyName && (
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs">
                <span className="text-slate-400">Client:</span>
                <span className="font-semibold text-white">{activeCompanyName}</span>
                {activeCount > 1 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    asChild
                    className="h-6 px-2 text-[11px] text-blue-400 hover:text-blue-300"
                  >
                    <Link href="/supplier/companies">
                      <ArrowLeftRight className="mr-1 h-3 w-3" />
                      Switch
                    </Link>
                  </Button>
                )}
              </div>
            )}

            <div className="hidden sm:block text-right text-xs">
              <div className="font-medium text-slate-200">{user?.email}</div>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="border-white/10 bg-white/5 text-xs text-slate-300 hover:bg-rose-500/10 hover:text-rose-400"
            >
              <LogOut className="mr-1.5 h-3.5 w-3.5" />
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto max-w-6xl px-6 py-8">
        {!activeCompanyId ? (
          /* Empty State: No active company */
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.01] p-12 text-center">
            <Building2 className="mx-auto h-12 w-12 text-slate-600" />
            <h2 className="mt-4 text-xl font-bold text-white">
              No Active Company Relationship
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
              You don&apos;t currently have an active client company selected. If you were recently
              invited, please accept the invitation link from your email.
            </p>
            <div className="mt-6">
              <Button asChild className="bg-blue-600 hover:bg-blue-500">
                <Link href="/supplier/companies">View Company Status</Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Top Navigation Tabs */}
            <div className="flex items-center gap-2 border-b border-white/10 pb-4">
              <button
                type="button"
                onClick={() => setActiveTab("quotations")}
                className={`group flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all ${
                  activeTab === "quotations"
                    ? "bg-blue-600 text-white shadow-lg shadow-blue-600/25 ring-1 ring-blue-400/30"
                    : "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white"
                }`}
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Quotations (RFQs)</span>
                <span
                  className={`ml-1 rounded-full px-2 py-0.5 text-xs font-bold ${
                    activeTab === "quotations"
                      ? "bg-white/20 text-white"
                      : "bg-white/10 text-slate-300"
                  }`}
                >
                  {quotations.length}
                </span>
                {actionRequiredCount > 0 && (
                  <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("invoices")}
                className={`group flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all ${
                  activeTab === "invoices"
                    ? "bg-blue-600 text-white shadow-lg shadow-blue-600/25 ring-1 ring-blue-400/30"
                    : "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Receipt className="h-4 w-4" />
                <span>Invoices</span>
                <span
                  className={`ml-1 rounded-full px-2 py-0.5 text-xs font-bold ${
                    activeTab === "invoices"
                      ? "bg-white/20 text-white"
                      : "bg-white/10 text-slate-300"
                  }`}
                >
                  {invoices.length}
                </span>
              </button>
            </div>

            {/* TAB 1: QUOTATIONS / RFQs */}
            {activeTab === "quotations" && (
              <div className="space-y-6">
                {/* Header with Title and Refresh */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight text-white">
                      Requests for Quotation (RFQs)
                    </h1>
                    <p className="mt-1 text-sm text-slate-400">
                      Review quotation requests from{" "}
                      <span className="text-white font-medium">{activeCompanyName}</span>, enter
                      line item pricing, and submit your quotes.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => loadQuotations()}
                      disabled={quotationsLoading}
                      className="border-white/10 bg-white/5 text-xs text-slate-300 hover:bg-white/10"
                    >
                      <RotateCw
                        className={`mr-1.5 h-3.5 w-3.5 ${
                          quotationsLoading ? "animate-spin text-blue-400" : ""
                        }`}
                      />
                      Refresh
                    </Button>
                  </div>
                </div>

                {/* Quotation Metrics */}
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="rounded-xl border border-white/10 bg-[#0d1527]/80 p-4">
                    <div className="text-xs text-slate-400">Total RFQs</div>
                    <div className="mt-1 text-2xl font-bold text-white">{totalRfqCount}</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0d1527]/80 p-4">
                    <div className="text-xs text-slate-400">Action Required</div>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="text-2xl font-bold text-amber-400">
                        {actionRequiredCount}
                      </span>
                      {actionRequiredCount > 0 && (
                        <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-400 ring-1 ring-amber-500/30">
                          Pending Quote
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0d1527]/80 p-4">
                    <div className="text-xs text-slate-400">Pricing Submitted</div>
                    <div className="mt-1 text-2xl font-bold text-blue-400">{submittedCount}</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0d1527]/80 p-4">
                    <div className="text-xs text-slate-400">Approved Quotes</div>
                    <div className="mt-1 text-2xl font-bold text-emerald-400">
                      {approvedRfqCount}
                    </div>
                  </div>
                </div>

                {/* Quotations List Table */}
                <div className="rounded-2xl border border-white/10 bg-[#0d1527]/90 p-6 shadow-xl backdrop-blur-xl">
                  <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                      {[
                        { id: "all", label: "All RFQs" },
                        { id: "action_required", label: `Action Required (${actionRequiredCount})` },
                        { id: "submitted", label: `Submitted (${submittedCount})` },
                        { id: "approved", label: "Approved" },
                        { id: "rejected", label: "Rejected" },
                      ].map((filter) => (
                        <button
                          key={filter.id}
                          onClick={() => setQuotationStatusFilter(filter.id)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                            quotationStatusFilter === filter.id
                              ? "bg-blue-600 text-white shadow-sm"
                              : "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-slate-200"
                          }`}
                        >
                          {filter.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative w-full sm:w-64">
                      <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                      <Input
                        placeholder="Search quote ref, project..."
                        value={quotationSearch}
                        onChange={(e) => setQuotationSearch(e.target.value)}
                        className="border-white/10 bg-white/5 pl-9 text-xs text-white"
                      />
                    </div>
                  </div>

                  {quotationsLoading ? (
                    <div className="flex h-48 items-center justify-center">
                      <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
                    </div>
                  ) : filteredQuotations.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/10 p-12 text-center">
                      <FileSpreadsheet className="mx-auto h-10 w-10 text-slate-600" />
                      <h3 className="mt-3 text-sm font-semibold text-white">
                        No Quotations Found
                      </h3>
                      <p className="mt-1 text-xs text-slate-400">
                        {quotationSearch
                          ? "No quotations match your search query."
                          : `There are currently no quotation requests from ${activeCompanyName}.`}
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-white/10 text-xs text-slate-400">
                            <th className="pb-3 font-semibold">Quote Ref</th>
                            <th className="pb-3 font-semibold">Project</th>
                            <th className="pb-3 font-semibold">Date of RFQ</th>
                            <th className="pb-3 font-semibold">Line Items</th>
                            <th className="pb-3 font-semibold">Quote Total</th>
                            <th className="pb-3 font-semibold">Status</th>
                            <th className="pb-3 font-semibold">Quote PDF</th>
                            <th className="pb-3 text-right font-semibold">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {filteredQuotations.map((quote) => {
                            const hasPricing = Boolean(
                              quote.supplier_quote_pdf ||
                                quote.line_items?.some((i) => i.supplier_price != null)
                            )
                            const isRequote = Boolean(
                              quote.requote_comments && quote.status === "Pending"
                            )
                            const isApproved = quote.status === "Approved"
                            const isRejected = quote.status === "Rejected"
                            const itemCount = quote.line_items?.length || 0

                            const pdfUrl = quote.supplier_quote_pdf
                              ? quote.supplier_quote_pdf.startsWith("http")
                                ? quote.supplier_quote_pdf
                                : getMediaUrl(quote.supplier_quote_pdf)
                              : null
                            const quoteCurrency = getQuoteCurrencySymbol(quote)

                            return (
                              <tr
                                key={quote.id}
                                className="transition-colors hover:bg-white/[0.02]"
                              >
                                <td className="py-3.5">
                                  <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-white">
                                    <span>{quote.quote_ref}</span>
                                    <button
                                      type="button"
                                      onClick={() => copyQuoteRef(quote.quote_ref)}
                                      className="text-slate-500 transition-colors hover:text-slate-300"
                                      title="Copy Quote Ref"
                                    >
                                      {copiedRef === quote.quote_ref ? (
                                        <Check className="h-3 w-3 text-emerald-400" />
                                      ) : (
                                        <Copy className="h-3 w-3" />
                                      )}
                                    </button>
                                  </div>
                                  {quote.variation_ref && (
                                    <div className="text-[11px] text-slate-400">
                                      Var: {quote.variation_ref}
                                    </div>
                                  )}
                                </td>

                                <td className="py-3.5 text-xs">
                                  <div className="font-medium text-slate-200">
                                    {quote.project_name || "Project"}
                                  </div>
                                  {(quote.main_folder_name || quote.sub_folder_name) && (
                                    <div className="text-[11px] text-slate-400 truncate max-w-[160px]">
                                      {[quote.main_folder_name, quote.sub_folder_name]
                                        .filter(Boolean)
                                        .join(" / ")}
                                    </div>
                                  )}
                                </td>

                                <td className="py-3.5 text-xs text-slate-300">
                                  {quote.date_of_quote
                                    ? new Date(quote.date_of_quote).toLocaleDateString()
                                    : "—"}
                                </td>

                                <td className="py-3.5 text-xs text-slate-300">
                                  <span className="rounded bg-white/5 px-2 py-0.5 font-mono text-[11px]">
                                    {itemCount} {itemCount === 1 ? "item" : "items"}
                                  </span>
                                </td>

                                <td className="py-3.5 text-xs font-semibold text-white">
                                  {Number(quote.quote_total) > 0 ? (
                                    `${quoteCurrency}${Number(quote.quote_total).toLocaleString(undefined, {
                                      minimumFractionDigits: 2,
                                    })}`
                                  ) : (
                                    <span className="text-slate-500 italic text-[11px]">
                                      Pending Pricing
                                    </span>
                                  )}
                                </td>

                                <td className="py-3.5">
                                  {isApproved ? (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400 ring-1 ring-emerald-500/30">
                                      <CheckCircle2 className="h-3 w-3" />
                                      Approved
                                    </span>
                                  ) : isRejected ? (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2.5 py-0.5 text-[11px] font-medium text-rose-400 ring-1 ring-rose-500/30">
                                      Rejected
                                    </span>
                                  ) : isRequote ? (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-400 ring-1 ring-amber-500/30">
                                      <RotateCcw className="h-3 w-3" />
                                      Re-quote Requested
                                    </span>
                                  ) : hasPricing ? (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-medium text-blue-400 ring-1 ring-blue-500/30">
                                      <Check className="h-3 w-3" />
                                      Pricing Submitted
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-400 ring-1 ring-amber-500/30">
                                      <Clock className="h-3 w-3" />
                                      Action Required
                                    </span>
                                  )}
                                </td>

                                <td className="py-3.5 text-xs">
                                  {pdfUrl ? (
                                    <a
                                      href={pdfUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 transition-colors"
                                    >
                                      <Download className="h-3.5 w-3.5" />
                                      <span>Quote PDF</span>
                                    </a>
                                  ) : (
                                    <span className="text-slate-600">—</span>
                                  )}
                                </td>

                                <td className="py-3.5 text-right">
                                  <div className="inline-flex items-center gap-2">
                                    <Button
                                      size="sm"
                                      onClick={() => handleOpenQuoteModal(quote)}
                                      className={`text-xs font-semibold ${
                                        !hasPricing || isRequote
                                          ? "bg-blue-600 text-white hover:bg-blue-500 shadow-md shadow-blue-600/20"
                                          : "bg-white/5 text-slate-300 hover:bg-white/10"
                                      }`}
                                    >
                                      <FileText className="mr-1.5 h-3.5 w-3.5" />
                                      {!hasPricing || isRequote ? "Submit Pricing" : "View / Edit"}
                                    </Button>

                                    {quote.supplier_token && (
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        asChild
                                        className="h-7 w-7 p-0 text-slate-400 hover:text-white"
                                        title="Open Standalone Quotation Link"
                                      >
                                        <Link
                                          href={`/supplier-quote/${quote.supplier_token}`}
                                          target="_blank"
                                        >
                                          <ExternalLink className="h-3.5 w-3.5" />
                                        </Link>
                                      </Button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: INVOICES */}
            {activeTab === "invoices" && (
              <div className="space-y-6">
                {/* Header with Title and Submit Invoice CTA */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight text-white">
                      Supplier Invoices
                    </h1>
                    <p className="mt-1 text-sm text-slate-400">
                      Managing invoices for{" "}
                      <span className="text-white font-medium">{activeCompanyName}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <Button
                      onClick={() => setIsUploadOpen(true)}
                      className="bg-blue-600 font-semibold text-white shadow-lg transition-all hover:bg-blue-500 hover:shadow-blue-500/20"
                    >
                      <Plus className="mr-1.5 h-4 w-4" />
                      Upload Invoice
                    </Button>
                  </div>
                </div>

                {/* Quick Metrics */}
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
                  <div className="rounded-xl border border-white/10 bg-[#0d1527]/80 p-4">
                    <div className="text-xs text-slate-400">Total Invoices</div>
                    <div className="mt-1 text-2xl font-bold text-white">{invoices.length}</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0d1527]/80 p-4">
                    <div className="text-xs text-slate-400">Total Billed</div>
                    <div className="mt-1 text-2xl font-bold text-emerald-400">
                      £{totalInvoiceAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0d1527]/80 p-4">
                    <div className="text-xs text-slate-400">Approved</div>
                    <div className="mt-1 text-2xl font-bold text-blue-400">
                      {approvedInvoiceCount}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0d1527]/80 p-4">
                    <div className="text-xs text-slate-400">Rejected</div>
                    <div className="mt-1 text-2xl font-bold text-rose-400">
                      {rejectedInvoiceCount}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0d1527]/80 p-4">
                    <div className="text-xs text-slate-400">Paid</div>
                    <div className="mt-1 text-2xl font-bold text-emerald-300">
                      {paidInvoiceCount}
                    </div>
                  </div>
                </div>

                {/* Invoices List Table */}
                <div className="rounded-2xl border border-white/10 bg-[#0d1527]/90 p-6 shadow-xl backdrop-blur-xl">
                  <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="mr-2 text-sm font-semibold uppercase tracking-wider text-slate-400">
                        Submitted Invoices
                      </div>
                      {[
                        { id: "all", label: "All" },
                        { id: "submitted", label: "Submitted" },
                        { id: "approved", label: "Approved" },
                        { id: "rejected", label: "Rejected" },
                        { id: "paid", label: "Paid" },
                      ].map((filter) => (
                        <button
                          key={filter.id}
                          type="button"
                          onClick={() => setInvoiceStatusFilter(filter.id)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                            invoiceStatusFilter === filter.id
                              ? "bg-blue-600 text-white shadow-sm"
                              : "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-slate-200"
                          }`}
                        >
                          {filter.label}
                        </button>
                      ))}
                    </div>
                    <div className="relative w-full sm:w-64">
                      <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                      <Input
                        placeholder="Search invoice #, PO, call-off..."
                        value={invoiceSearch}
                        onChange={(e) => setInvoiceSearch(e.target.value)}
                        className="border-white/10 bg-white/5 pl-9 text-xs text-white"
                      />
                    </div>
                  </div>

                  {invoicesLoading ? (
                    <div className="flex h-48 items-center justify-center">
                      <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
                    </div>
                  ) : filteredInvoices.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/10 p-12 text-center">
                      <Receipt className="mx-auto h-10 w-10 text-slate-600" />
                      <h3 className="mt-3 text-sm font-semibold text-white">No Invoices Found</h3>
                      <p className="mt-1 text-xs text-slate-400">
                        {invoiceSearch
                          ? "No invoices match your search query."
                          : `You have not submitted any invoices for ${activeCompanyName} yet.`}
                      </p>
                      {!invoiceSearch && (
                        <Button
                          size="sm"
                          onClick={() => setIsUploadOpen(true)}
                          className="mt-4 bg-blue-600 hover:bg-blue-500 text-xs"
                        >
                          <Plus className="mr-1.5 h-3.5 w-3.5" />
                          Submit Your First Invoice
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-white/10 text-xs text-slate-400">
                            <th className="pb-3 font-semibold">Invoice #</th>
                            <th className="pb-3 font-semibold">PO Reference</th>
                            <th className="pb-3 font-semibold">Call-Off Ref</th>
                            <th className="pb-3 font-semibold">Invoice Date</th>
                            <th className="pb-3 font-semibold">Description</th>
                            <th className="pb-3 text-right font-semibold">Value</th>
                            <th className="pb-3 text-right font-semibold">VAT</th>
                            <th className="pb-3 text-right font-semibold">Total Invoice</th>
                            <th className="pb-3 font-semibold">Status</th>
                            <th className="pb-3 font-semibold">Attachment</th>
                            <th className="pb-3 font-semibold">Comments</th>
                            <th className="pb-3 font-semibold">Submitted On</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {filteredInvoices.map((inv) => {
                            const value = parseFloat(inv.amount || "0") || 0
                            const vat = parseFloat(inv.vat_amount || "0") || 0
                            const total = invoiceTotalOf(inv)
                            const fileUrl = getMediaUrl(inv.file_url)
                            return (
                              <tr key={inv.id} className="transition-colors hover:bg-white/[0.02]">
                                <td className="py-3.5 font-mono text-xs font-semibold text-white">
                                  <button
                                    type="button"
                                    className="text-blue-400 hover:underline"
                                    onClick={() => {
                                      setSelectedInvoice(inv)
                                      setInvoiceCommentDraft(inv.supplier_comments || "")
                                    }}
                                  >
                                    {inv.invoice_number}
                                  </button>
                                </td>
                                <td className="py-3.5 text-xs text-slate-300">
                                  {inv.po_reference || "—"}
                                </td>
                                <td className="py-3.5 text-xs font-mono text-slate-300">
                                  {inv.call_off_reference || "—"}
                                </td>
                                <td className="py-3.5 text-xs text-slate-300">
                                  {new Date(inv.invoice_date).toLocaleDateString()}
                                </td>
                                <td className="py-3.5 text-xs text-slate-300 max-w-xs truncate">
                                  {inv.description || "—"}
                                </td>
                                <td className="py-3.5 text-right text-xs font-medium text-slate-200">
                                  £{value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </td>
                                <td className="py-3.5 text-right text-xs text-slate-300">
                                  £{vat.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </td>
                                <td className="py-3.5 text-right text-xs font-semibold text-white">
                                  £{total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </td>
                                <td className="py-3.5">
                                  <span
                                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                                      inv.status === "approved" || inv.status === "paid"
                                        ? "bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/30"
                                        : inv.status === "processing"
                                        ? "bg-amber-500/10 text-amber-400 ring-1 ring-amber-500/30"
                                        : inv.status === "rejected"
                                        ? "bg-rose-500/10 text-rose-400 ring-1 ring-rose-500/30"
                                        : "bg-blue-500/10 text-blue-400 ring-1 ring-blue-500/30"
                                    }`}
                                  >
                                    {inv.status}
                                  </span>
                                </td>
                                <td className="py-3.5 text-xs">
                                  {fileUrl ? (
                                    <a
                                      href={fileUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      download
                                      className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 transition-colors"
                                    >
                                      <Download className="h-3.5 w-3.5" />
                                      <span>Download</span>
                                    </a>
                                  ) : (
                                    <span className="text-slate-600">—</span>
                                  )}
                                </td>
                                <td className="py-3.5 text-xs">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedInvoice(inv)
                                      setInvoiceCommentDraft(inv.supplier_comments || "")
                                    }}
                                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] transition-colors ${
                                      inv.procurement_comments
                                        ? "border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                                        : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
                                    }`}
                                  >
                                    <FileText className="h-3 w-3" />
                                    {inv.procurement_comments ? "View / Reply" : "Add Comment"}
                                  </button>
                                </td>
                                <td className="py-3.5 text-xs text-slate-400">
                                  {new Date(inv.created_at).toLocaleDateString()}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Review & Submit Quote Modal */}
      <Dialog open={isQuoteModalOpen} onOpenChange={setIsQuoteModalOpen}>
        <DialogContent className="max-w-6xl border-white/10 bg-[#0d1527] text-white">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-lg font-bold flex items-center gap-2">
                  <span>RFQ Pricing — {selectedQuote?.quote_ref}</span>
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-400 mt-1">
                  {selectedQuote?.requesting_company_name && (
                    <span>Client: <span className="text-white font-medium">{selectedQuote.requesting_company_name}</span> | </span>
                  )}
                  Project: <span className="text-white font-medium">{selectedQuote?.project_name}</span>
                  {selectedQuote?.main_folder_name && ` | Folder: ${selectedQuote.main_folder_name}`}
                  {selectedQuote?.sub_folder_name && ` / ${selectedQuote.sub_folder_name}`}
                  {selectedQuote?.variation_ref && ` | Variation: ${selectedQuote.variation_ref}`}
                </DialogDescription>
              </div>
              {selectedQuote?.supplier_token && (
                <Button
                  variant="outline"
                  size="sm"
                  asChild
                  className="border-white/10 bg-white/5 text-xs text-slate-300 hover:text-white"
                >
                  <Link
                    href={`/supplier-quote/${selectedQuote.supplier_token}`}
                    target="_blank"
                  >
                    <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                    Open Standalone Page
                  </Link>
                </Button>
              )}
            </div>
          </DialogHeader>

          {/* Requote Feedback Alert if applicable */}
          {selectedQuote?.requote_comments && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-amber-300">
                    Procurement Re-quote Feedback
                  </div>
                  <div className="mt-1 text-slate-300 whitespace-pre-wrap">
                    {selectedQuote.requote_comments}
                  </div>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmitQuote} className="space-y-4 pt-1">
            {/* Line Items Pricing Table */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-xs font-semibold text-slate-300">
                  Quotation Line Items & Unit Pricing
                </Label>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleExportQuoteSheet}
                    className="h-7 border-blue-500/30 bg-blue-500/10 text-[11px] font-semibold text-blue-300 hover:bg-blue-500/20"
                  >
                    <FileSpreadsheet className="mr-1 h-3 w-3" />
                    Export Items
                  </Button>
                  <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 text-[11px] font-semibold text-indigo-300 transition-colors hover:bg-indigo-500/20">
                    <UploadCloud className="h-3 w-3" />
                    Import Filled Sheet
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) handleImportQuoteSheet(f)
                        e.target.value = ""
                      }}
                    />
                  </label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAcceptTargetRates}
                    className="h-7 border-emerald-500/30 bg-emerald-500/10 text-[11px] font-semibold text-emerald-400 hover:bg-emerald-500/20 hover:text-emerald-300 transition-colors"
                  >
                    <Check className="mr-1 h-3 w-3" />
                    Accept All Target Rates
                  </Button>
                </div>
              </div>
              <div className="max-h-80 overflow-auto rounded-xl border border-white/10 bg-white/[0.02]">
                <table className="w-full min-w-[1050px] text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-[#121c33] border-b border-white/10 text-slate-400">
                    <tr>
                      <th className="p-2.5 font-semibold">Description</th>
                      <th className="p-2.5 font-semibold text-center">Qty</th>
                      <th className="p-2.5 font-semibold text-center">Per</th>
                      <th className="p-2.5 font-semibold text-right">Target Rate</th>
                      <th className="p-2.5 font-semibold text-right">Your Unit Price ({quoteCurrencySymbol})</th>
                      <th className="p-2.5 font-semibold text-right">Discount (%)</th>
                      <th className="p-2.5 font-semibold text-right">Line Total ({quoteCurrencySymbol})</th>
                      <th className="p-2.5 font-semibold">Comment / Alternative</th>
                      <th className="p-2.5 font-semibold">Attachment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {selectedQuote?.line_items?.map((item) => {
                      const id = String(item.id)
                      const draft = quoteDrafts[id] || { price: "", discount: "", comment: "", file: null }
                      const enteredVal = draft.price ?? ""
                      const unitPrice = enteredVal !== "" ? parseFloat(enteredVal) || 0 : (item.each || 0)
                      const qty = Number(item.qty) || 1
                      const discount =
                        draft.discount !== "" && draft.discount !== undefined
                          ? parseFloat(draft.discount) || 0
                          : Number(item.discount) || 0
                      const lineTotal = qty * unitPrice * (1 - discount / 100)

                      return (
                        <tr key={item.id} className="hover:bg-white/[0.02] align-top">
                          <td className="p-2.5 font-medium text-white max-w-xs">
                            <div>{item.description}</div>
                            {item.comments && (
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                {item.comments}
                              </div>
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
                          <td className="p-2.5 text-center text-slate-300">{item.qty}</td>
                          <td className="p-2.5 text-center text-slate-400">{item.per || "item"}</td>
                          <td className="p-2.5 text-right text-slate-400">
                            {Number(item.each) > 0 ? `${quoteCurrencySymbol}${Number(item.each).toFixed(2)}` : "—"}
                          </td>
                          <td className="p-2.5 text-right">
                            <Input
                              type="number"
                              step="0.01"
                              placeholder="0.00"
                              value={enteredVal}
                              onChange={(e) => {
                                const val = e.target.value
                                if (val === "" || /^\d*\.?\d*$/.test(val)) {
                                  updateQuoteDraft(id, { price: val })
                                }
                              }}
                              className="h-8 w-24 text-right border-white/10 bg-white/5 font-mono text-xs text-white inline-block"
                            />
                          </td>
                          <td className="p-2.5 text-right">
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              max="100"
                              placeholder="0"
                              value={draft.discount ?? ""}
                              onChange={(e) => {
                                const val = e.target.value
                                if (val === "" || /^\d*\.?\d*$/.test(val)) {
                                  updateQuoteDraft(id, { discount: val })
                                }
                              }}
                              className="h-8 w-20 text-right border-white/10 bg-white/5 font-mono text-xs text-white inline-block"
                            />
                          </td>
                          <td className="p-2.5 text-right font-mono font-semibold text-white">
                            {quoteCurrencySymbol}{lineTotal.toFixed(2)}
                          </td>
                          <td className="p-2.5">
                            <Textarea
                              rows={2}
                              placeholder="Add note / alternative product..."
                              value={draft.comment ?? ""}
                              onChange={(e) => updateQuoteDraft(id, { comment: e.target.value })}
                              className="min-h-[52px] w-44 resize-y border-white/10 bg-white/5 text-[11px] text-white"
                            />
                          </td>
                          <td className="p-2.5">
                            <div
                              onDragOver={(e) => {
                                e.preventDefault()
                                setDraggingQuoteItemId(id)
                              }}
                              onDragLeave={(e) => {
                                e.preventDefault()
                                setDraggingQuoteItemId((curr) => (curr === id ? null : curr))
                              }}
                              onDrop={(e) => {
                                e.preventDefault()
                                setDraggingQuoteItemId(null)
                                const f = e.dataTransfer.files?.[0] || null
                                if (f) handleQuoteItemFile(id, f)
                              }}
                              className={`w-40 space-y-1 rounded-md border border-dashed p-1.5 transition-colors ${
                                draggingQuoteItemId === id
                                  ? "border-blue-500 bg-blue-500/10"
                                  : "border-white/15 bg-white/[0.02]"
                              }`}
                            >
                              <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-300 hover:bg-white/10">
                                <UploadCloud className="h-3 w-3" />
                                {draft.file ? "Change" : "Drop / Attach"}
                                <input
                                  type="file"
                                  accept="image/*,.pdf,application/pdf"
                                  className="hidden"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0] || null
                                    handleQuoteItemFile(id, f)
                                    e.target.value = ""
                                  }}
                                />
                              </label>
                              {draft.file && (
                                <div className="flex items-center justify-between gap-1 text-[10px] text-emerald-300">
                                  <span className="truncate max-w-[100px]">{draft.file.name}</span>
                                  <button
                                    type="button"
                                    onClick={() => updateQuoteDraft(id, { file: null })}
                                    className="text-slate-400 hover:text-rose-400"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </div>
                              )}
                              {!draft.file && item.supplier_attachment_url && (
                                <a
                                  href={item.supplier_attachment_url.startsWith("http") ? item.supplier_attachment_url : getMediaUrl(item.supplier_attachment_url) || "#"}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[10px] text-blue-400 hover:underline"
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
            </div>

            {/* Total Calculation Bar */}
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-4 py-2.5">
              <span className="text-xs text-slate-400">Total Quoted Value (estimated):</span>
              <span className="text-base font-bold text-emerald-400 font-mono">
                {quoteCurrencySymbol}{calculateModalTotal().toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            {/* PDF Quote Attachment */}
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-300">
                Attach Supplier Quotation Proposal (PDF)
              </Label>
              <div className="flex items-center gap-3">
                <Input
                  type="file"
                  accept=".pdf"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      const f = e.target.files[0]
                      if (f.type !== "application/pdf") {
                        toast.error("Please upload a PDF file.")
                        e.target.value = ""
                        return
                      }
                      setQuotePdfFile(f)
                    }
                  }}
                  className="border-white/10 bg-white/5 text-xs text-slate-400 file:bg-blue-600 file:text-white file:border-0 file:rounded-md file:mr-3 file:px-2.5 file:py-1 file:text-xs hover:file:bg-blue-500"
                />
                {quotePdfFile && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setQuotePdfFile(null)}
                    className="h-8 px-2 text-xs text-slate-400 hover:text-rose-400"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
              {selectedQuote?.supplier_quote_pdf && !quotePdfFile && (
                <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-1">
                  <CheckCircle2 className="h-3 w-3 text-blue-400" />
                  <span>A quote document has previously been uploaded. Uploading a new file will replace it.</span>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-3 border-t border-white/10">
              <div className="text-[11px] text-slate-400">
                Agreeing to target rates confirms you can supply at procurement&apos;s requested pricing.
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsQuoteModalOpen(false)}
                  disabled={isSubmittingQuote}
                  className="border-white/10 text-xs text-slate-300"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleAcceptAndSubmit}
                  disabled={isSubmittingQuote}
                  className="bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-500 shadow-md shadow-emerald-600/20"
                >
                  {isSubmittingQuote ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                      Agree to Target Price ({quoteCurrencySymbol}{calculateTargetTotal().toFixed(2)})
                    </>
                  )}
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmittingQuote}
                  className="bg-blue-600 text-xs font-semibold text-white hover:bg-blue-500 shadow-md shadow-blue-600/20"
                >
                  {isSubmittingQuote ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      Submitting Quote...
                    </>
                  ) : (
                    <>
                      <UploadCloud className="mr-1.5 h-3.5 w-3.5" />
                      Submit Custom Pricing
                    </>
                  )}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Invoice Upload Modal */}
      <Dialog open={isUploadOpen} onOpenChange={(open) => {
        setIsUploadOpen(open)
        if (open) {
          if (callOffGroups.length === 0) {
            setUseManualRefs(true)
          }
        } else {
          // Reset PO/call-off selectors when closing
          setSelectedPoRef("")
          setSelectedCallOffId("")
          setManualPoRef("")
          setManualCallOffRef("")
          setUseManualRefs(false)
        }
      }}>
        <DialogContent className="max-w-lg border-white/10 bg-[#0d1527] text-white">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">Submit Invoice</DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Submit your invoice for {activeCompanyName}. Link it to the correct PO and call-off reference.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleUploadSubmit} className="space-y-4 pt-2">

            {/* ── PO / Call-Off selector ── */}
            <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-3 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-blue-300">PO &amp; Call-Off Reference</p>
                <button
                  type="button"
                  onClick={() => {
                    setUseManualRefs(!useManualRefs)
                    setSelectedPoRef("")
                    setSelectedCallOffId("")
                  }}
                  className="text-[10px] text-slate-400 underline hover:text-white transition-colors"
                >
                  {useManualRefs ? "Select from list" : "Enter manually"}
                </button>
              </div>

              {!useManualRefs ? (
                <>
                  {/* Step 1: PO selector */}
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400">PO Reference *</label>
                    <select
                      value={selectedPoRef}
                      onChange={(e) => {
                        setSelectedPoRef(e.target.value)
                        setSelectedCallOffId("")
                      }}
                      className="w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="">
                        {callOffsLoading ? "Loading POs..." : callOffGroups.length === 0 ? "No POs with call-offs yet" : "-- Select PO Reference --"}
                      </option>
                      {callOffGroups.map((g) => (
                        <option key={g.po_ref} value={g.po_ref}>
                          {g.po_ref}{g.project_name ? ` — ${g.project_name}` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Step 2: Call-Off selector (appears once PO is selected) */}
                  {selectedPoRef && (() => {
                    const group = callOffGroups.find((g) => g.po_ref === selectedPoRef)
                    return group ? (
                      <div className="space-y-1">
                        <label className="text-[11px] text-slate-400">Call-Off Reference *</label>
                        <select
                          value={selectedCallOffId}
                          onChange={(e) => setSelectedCallOffId(e.target.value)}
                          className="w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                          <option value="">-- Select Call-Off --</option>
                          {group.call_offs.map((co) => (
                            <option key={co.id} value={co.id}>
                              {co.call_off_ref} — £{parseFloat(co.total).toLocaleString(undefined, { minimumFractionDigits: 2 })} ({co.line_item_description})
                            </option>
                          ))}
                        </select>
                        {/* Call-off amount hint */}
                        {selectedCallOffId && (() => {
                          const co = group.call_offs.find((c) => c.id === selectedCallOffId)
                          return co ? (
                            <div className="mt-1.5 flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/5 px-3 py-2">
                              <span className="text-[11px] text-slate-400">Call-off value:</span>
                              <span className="text-xs font-bold text-emerald-400">
                                £{parseFloat(co.total).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </span>
                              <span className="text-[10px] text-slate-500">(qty {co.qty} × £{parseFloat(co.price).toFixed(2)})</span>
                            </div>
                          ) : null
                        })()}
                      </div>
                    ) : null
                  })()}
                </>
              ) : (
                /* Manual entry fallback */
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400">PO Reference</label>
                    <input
                      type="text"
                      placeholder="e.g. QR-2026-ABC123"
                      value={manualPoRef}
                      onChange={(e) => setManualPoRef(e.target.value)}
                      className="w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400">Call-Off Reference</label>
                    <input
                      type="text"
                      placeholder="e.g. CO-XXXXXX"
                      value={manualCallOffRef}
                      onChange={(e) => setManualCallOffRef(e.target.value)}
                      className="w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* ── Invoice details ── */}
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-300">Invoice Number *</Label>
              <Input
                required
                placeholder="e.g. INV-2026-001"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="border-white/10 bg-white/5 text-white"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Invoice Date *</Label>
                <Input
                  required
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className="border-white/10 bg-white/5 text-white"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">Value (Net) (£) *</Label>
                <Input
                  required
                  type="number"
                  step="0.01"
                  placeholder="1500.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="border-white/10 bg-white/5 text-white"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-slate-300">VAT (£)</Label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={vatAmount}
                  onChange={(e) => setVatAmount(e.target.value)}
                  className="border-white/10 bg-white/5 text-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2">
              <span className="text-xs text-slate-400">Total Invoice</span>
              <span className="text-sm font-bold text-emerald-400">
                £{((parseFloat(amount) || 0) + (parseFloat(vatAmount) || 0)).toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-slate-300">Description</Label>
              <Textarea
                placeholder="Details of materials, delivery reference, or services..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                className="border-white/10 bg-white/5 text-white text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-slate-300">Invoice File (PDF or Document)</Label>
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setIsDraggingInvoiceFile(true)
                }}
                onDragLeave={(e) => {
                  e.preventDefault()
                  setIsDraggingInvoiceFile(false)
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  setIsDraggingInvoiceFile(false)
                  const f = e.dataTransfer.files?.[0]
                  if (f) setSelectedInvoiceFile(f)
                }}
                className={`flex min-h-[110px] flex-col items-center justify-center rounded-lg border-2 border-dashed p-4 text-center transition-colors ${
                  isDraggingInvoiceFile
                    ? "border-blue-500 bg-blue-500/10"
                    : "border-white/15 bg-white/[0.02] hover:border-blue-500/50"
                }`}
              >
                <UploadCloud className="mb-2 h-6 w-6 text-slate-400" />
                <p className="text-xs font-medium text-slate-200">
                  Drag and drop your invoice file here
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">or</p>
                <label className="mt-2 inline-flex cursor-pointer items-center rounded-md border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-semibold text-blue-300 hover:bg-blue-500/20">
                  Choose File
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        setSelectedInvoiceFile(e.target.files[0])
                      }
                    }}
                  />
                </label>
                {selectedInvoiceFile && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-emerald-300">
                    <FileText className="h-3.5 w-3.5" />
                    <span className="max-w-[220px] truncate">{selectedInvoiceFile.name}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedInvoiceFile(null)}
                      className="text-slate-400 hover:text-rose-400"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsUploadOpen(false)}
                disabled={isSubmittingInvoice}
                className="border-white/10 text-xs text-slate-300"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmittingInvoice}
                className="bg-blue-600 text-xs font-semibold text-white hover:bg-blue-500"
              >
                {isSubmittingInvoice ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  "Submit Invoice"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Invoice Detail & Comments Dialog */}
      <Dialog
        open={Boolean(selectedInvoice)}
        onOpenChange={(open) => !open && setSelectedInvoice(null)}
      >
        <DialogContent className="max-w-xl border-white/10 bg-[#0d1527] text-white">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">
              Invoice {selectedInvoice?.invoice_number}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              View invoice details, download attachments and communicate with {activeCompanyName}.
            </DialogDescription>
          </DialogHeader>
          {selectedInvoice && (() => {
            const value = parseFloat(selectedInvoice.amount || "0") || 0
            const vat = parseFloat(selectedInvoice.vat_amount || "0") || 0
            const total = invoiceTotalOf(selectedInvoice)
            const fileUrl = getMediaUrl(selectedInvoice.file_url)
            return (
              <div className="space-y-4 pt-1">
                <div className="rounded-lg border border-white/10 bg-white/[0.03] p-4 text-xs space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Status</span>
                    <span className="font-semibold capitalize text-slate-100">{selectedInvoice.status}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Invoice Date</span>
                    <span className="text-slate-200">{new Date(selectedInvoice.invoice_date).toLocaleDateString()}</span>
                  </div>
                  {selectedInvoice.po_reference && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">PO Reference</span>
                      <span className="font-mono text-slate-200">{selectedInvoice.po_reference}</span>
                    </div>
                  )}
                  {selectedInvoice.call_off_reference && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">Call-Off Reference</span>
                      <span className="font-mono text-slate-200">{selectedInvoice.call_off_reference}</span>
                    </div>
                  )}
                  <div className="border-t border-white/10 pt-2 space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Value</span>
                      <span className="text-slate-200">£{value.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">VAT</span>
                      <span className="text-slate-200">£{vat.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-semibold">
                      <span className="text-slate-300">Total Invoice</span>
                      <span className="text-emerald-400">£{total.toFixed(2)}</span>
                    </div>
                  </div>
                  {selectedInvoice.description && (
                    <div className="border-t border-white/10 pt-2">
                      <div className="text-slate-400">Description</div>
                      <div className="mt-0.5 text-slate-200">{selectedInvoice.description}</div>
                    </div>
                  )}
                  {fileUrl && (
                    <div className="border-t border-white/10 pt-2">
                      <a
                        href={fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download
                        className="inline-flex items-center gap-1.5 font-semibold text-blue-400 hover:underline"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download Invoice Attachment
                      </a>
                    </div>
                  )}
                </div>

                {selectedInvoice.procurement_comments && (
                  <div
                    className={`rounded-lg border p-3 text-xs ${
                      selectedInvoice.status === "rejected"
                        ? "border-rose-500/30 bg-rose-500/10"
                        : "border-amber-500/30 bg-amber-500/10"
                    }`}
                  >
                    <div className={`font-semibold ${selectedInvoice.status === "rejected" ? "text-rose-300" : "text-amber-300"}`}>
                      {selectedInvoice.status === "rejected" ? "Rejection Reason / Procurement Comment" : "Procurement Comment"}
                    </div>
                    <div className="mt-1 whitespace-pre-wrap text-slate-200">
                      {selectedInvoice.procurement_comments}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-300">Your Comment to Procurement</Label>
                  <Textarea
                    rows={3}
                    placeholder="Add a comment or reply to procurement..."
                    value={invoiceCommentDraft}
                    onChange={(e) => setInvoiceCommentDraft(e.target.value)}
                    className="border-white/10 bg-white/5 text-xs text-white"
                  />
                </div>

                <div className="flex justify-end gap-2 border-t border-white/10 pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSelectedInvoice(null)}
                    className="border-white/10 bg-transparent text-xs text-slate-200 hover:bg-white/5"
                  >
                    Close
                  </Button>
                  <Button
                    type="button"
                    onClick={handleSaveInvoiceComment}
                    disabled={savingInvoiceComment}
                    className="bg-blue-600 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    {savingInvoiceComment ? "Saving..." : "Save Comment"}
                  </Button>
                </div>
              </div>
            )
          })()}
        </DialogContent>
      </Dialog>
    </div>
  )
}
