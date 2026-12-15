"use client"

import { useCallback, useState } from "react"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { Download, Eye, FileText, RotateCcw } from "lucide-react"
import PdfViewerDialog from "@/components/common/pdf-viewer-dialog"
import { generateSimplePdf } from "@/lib/generate-pdf"
import { getApiBaseUrl } from "@/lib/api/client"

type ApprovalStatus = "Approved" | "Rejected" | "Pending"

export type QuotePreviewData = {
    id?: string
    quotesRef: string
    project: string
    mainFolder: string
    subFolder: string
    variationRef: string
    supplierName: string
    supplierEmailAddress: string
    dateOfQuote?: string
    dateOfQuoteApproved: string
    quoteTotal: string
    poCreated?: boolean
    datePoWasCreated?: string
    approveQuotesStatus: ApprovalStatus
    quoteApprovalReasons: string
    procurementComments: string
    requestingCompanyName?: string
    projectCurrency?: string
    lineItems?: any[]
    history?: any[]
}

function buildQuoteDocHtml(quote: QuotePreviewData) {
    const statusColor =
        quote.approveQuotesStatus === "Approved"
            ? "#22c55e"
            : quote.approveQuotesStatus === "Rejected"
                ? "#ef4444"
                : "#f59e0b"

    return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Quote ${quote.quotesRef}</title>
  </head>
  <body style="font-family: Arial, Helvetica, sans-serif; color: #111;">
    <div style="max-width: 720px; margin: 0 auto; padding: 24px;">
      <h1 style="margin: 0 0 8px;">QUOTATION</h1>
      <div style="margin: 0 0 16px; font-size: 12px; color: #555;">
        <div><strong>Quote Ref:</strong> ${quote.quotesRef}</div>
        <div><strong>Project:</strong> ${quote.project}</div>
        <div><strong>Status:</strong> <span style="color:${statusColor}">${quote.approveQuotesStatus}</span></div>
        <div><strong>Date Approved:</strong> ${quote.dateOfQuoteApproved}</div>
      </div>

      <hr style="border: none; border-top: 1px solid #ddd; margin: 16px 0;" />

      <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
        <tr><td style="padding: 4px 8px; font-weight: 600; width: 180px;">Main Folder</td><td style="padding: 4px 8px;">${quote.mainFolder || "-"}</td></tr>
        <tr><td style="padding: 4px 8px; font-weight: 600;">Sub Folder</td><td style="padding: 4px 8px;">${quote.subFolder || "-"}</td></tr>
        <tr><td style="padding: 4px 8px; font-weight: 600;">Variation Ref</td><td style="padding: 4px 8px;">${quote.variationRef || "-"}</td></tr>
        <tr><td style="padding: 4px 8px; font-weight: 600;">Supplier Name</td><td style="padding: 4px 8px;">${quote.supplierName}</td></tr>
        <tr><td style="padding: 4px 8px; font-weight: 600;">Supplier Email</td><td style="padding: 4px 8px;">${quote.supplierEmailAddress}</td></tr>
        <tr><td style="padding: 4px 8px; font-weight: 600;">Quote Total</td><td style="padding: 4px 8px;">${quote.quoteTotal}</td></tr>
        <tr><td style="padding: 4px 8px; font-weight: 600;">PO Created</td><td style="padding: 4px 8px;">${quote.poCreated ? `Yes (${quote.datePoWasCreated})` : "No"}</td></tr>
        <tr><td style="padding: 4px 8px; font-weight: 600;">Approval Reasons</td><td style="padding: 4px 8px;">${quote.quoteApprovalReasons || "-"}</td></tr>
        <tr><td style="padding: 4px 8px; font-weight: 600;">Comments</td><td style="padding: 4px 8px;">${quote.procurementComments || "-"}</td></tr>
      </table>

      ${quote.lineItems && quote.lineItems.length > 0 ? `
      <hr style="border: none; border-top: 1px solid #ddd; margin: 16px 0;" />
      <h3 style="font-size: 14px; margin-bottom: 8px;">Line Items</h3>
      <table style="width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 16px;">
        <thead>
          <tr style="background-color: #f5f5f5; text-align: left;">
            <th style="padding: 6px 8px; border: 1px solid #ddd;">Description</th>
            <th style="padding: 6px 8px; border: 1px solid #ddd; width: 60px; text-align: right;">Qty</th>
            <th style="padding: 6px 8px; border: 1px solid #ddd; width: 100px; text-align: right;">Supplier Price</th>
            <th style="padding: 6px 8px; border: 1px solid #ddd; width: 60px; text-align: right;">Discount</th>
            <th style="padding: 6px 8px; border: 1px solid #ddd;">Supplier Comment</th>
          </tr>
        </thead>
        <tbody>
          ${quote.lineItems.map(item => `
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #ddd;">${item.description}</td>
            <td style="padding: 6px 8px; border: 1px solid #ddd; text-align: right;">${item.qty} ${item.per || ''}</td>
            <td style="padding: 6px 8px; border: 1px solid #ddd; text-align: right;">${item.supplier_price ? '£' + Number(item.supplier_price).toLocaleString("en-US", { minimumFractionDigits: 2 }) : '-'}</td>
            <td style="padding: 6px 8px; border: 1px solid #ddd; text-align: right;">${Number(item.discount || 0) > 0 ? Number(item.discount) + '%' : '-'}</td>
            <td style="padding: 6px 8px; border: 1px solid #ddd;">${item.supplier_comment || '-'}${item.supplier_attachment_url ? `<br/><a href="${item.supplier_attachment_url}">Attachment</a>` : ''}</td>
          </tr>
          `).join('')}
        </tbody>
      </table>
      ` : ''}

      <hr style="border: none; border-top: 1px solid #ddd; margin: 16px 0;" />

      <p style="margin-top: 16px; font-size: 11px; color: #444;">
        This is a generated quotation document.
      </p>
    </div>
  </body>
</html>`
}

type Props = {
    open: boolean
    onOpenChange: (open: boolean) => void
    quote: QuotePreviewData | null
    onSendToAnotherEmail?: (quoteId: string) => void
}

export default function ViewQuoteDialog({ open, onOpenChange, quote, onSendToAnotherEmail }: Props) {
    if (!quote) return null

    const [showPdf, setShowPdf] = useState(false)
    const currencySymbol =
        quote.projectCurrency === "USD" || quote.projectCurrency === "$"
            ? "$"
            : quote.projectCurrency === "EUR" || quote.projectCurrency === "€"
            ? "€"
            : "£"

    const getPdf = useCallback(() => {
        if (!quote) throw new Error("No quote data")
        return generateSimplePdf({
            title: "QUOTATION",
            subtitle: `Quote Ref: ${quote.quotesRef}`,
            headerFields: [
                { label: "Project", value: quote.project },
                { label: "Status", value: quote.approveQuotesStatus },
                { label: "Date Approved", value: quote.dateOfQuoteApproved || "-" },
            ],
            detailFields: [
                { label: "Main Folder", value: quote.mainFolder || "-" },
                { label: "Sub Folder", value: quote.subFolder || "-" },
                { label: "Variation Ref", value: quote.variationRef || "-" },
                { label: "Supplier Name", value: quote.supplierName },
                { label: "Supplier Email", value: quote.supplierEmailAddress },
                { label: "Approval Reasons", value: quote.quoteApprovalReasons || "-" },
                { label: "Procurement Comments", value: quote.procurementComments || "-" },
                { label: "PO Created", value: quote.poCreated ? `Yes (${quote.datePoWasCreated || "-"})` : "No" },
            ],
            totalLabel: "Quote Total",
            totalValue: quote.quoteTotal,
            footer: "This is a generated quotation document.",
        })
    }, [quote])

    function downloadDoc() {
        if (!quote) return
        const html = buildQuoteDocHtml(quote)
        const blob = new Blob([html], { type: "application/msword" })
        const url = URL.createObjectURL(blob)
        const anchor = document.createElement("a")
        anchor.href = url
        anchor.download = `quote-${quote.quotesRef}.doc`
        anchor.click()
        URL.revokeObjectURL(url)
    }

    const statusBadge = () => {
        switch (quote.approveQuotesStatus) {
            case "Approved":
                return (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                        Approved
                    </span>
                )
            case "Rejected":
                return (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-500/20 px-2.5 py-0.5 text-xs font-medium text-red-300">
                        Rejected
                    </span>
                )
            default:
                return (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                        Pending
                    </span>
                )
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[920px] flex flex-col max-h-[90vh] overflow-hidden">
                <DialogHeader className="shrink-0">
                    <DialogTitle className="flex items-center gap-3">
                        <FileText className="size-5 text-blue-400" />
                        Quotation {quote.quotesRef}
                    </DialogTitle>
                </DialogHeader>

                <div className="space-y-6 flex-1 overflow-y-auto pr-2">
                    <div className="rounded-lg border border-white/10 bg-slate-900 p-5 text-sm text-slate-200">
                        {/* Header row */}
                        <div className="flex items-start justify-between">
                            <div className="space-y-1">
                                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                                    Project
                                </p>
                                <p className="font-medium text-white">{quote.project}</p>
                            </div>
                            <div className="text-right">{statusBadge()}</div>
                        </div>

                        <div className="my-4 h-px bg-white/10" />

                        {/* Details grid — mirrors the Create Quotation form layout */}
                        <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                            <DetailItem label="Quote Ref" value={quote.quotesRef} />
                            <DetailItem label="Date" value={quote.dateOfQuote || quote.dateOfQuoteApproved || "-"} />
                            <DetailItem label="Client Company" value={quote.requestingCompanyName || "-"} />
                            <DetailItem label="Project" value={quote.project || "-"} />
                            <DetailItem label="Main Folder" value={quote.mainFolder || "-"} />
                            <DetailItem label="Sub Folder" value={quote.subFolder || "-"} />
                            <DetailItem label="Variation Ref" value={quote.variationRef || "-"} />
                            <DetailItem label="Supplier / Company Name" value={quote.supplierName} />
                            <div className="col-span-2">
                                <DetailItem label="Supplier Email Address(es)" value={quote.supplierEmailAddress || "-"} />
                            </div>
                            <DetailItem label="Approval Reasons" value={quote.quoteApprovalReasons || "-"} />
                            <DetailItem label="Status" value={quote.approveQuotesStatus} />
                            <div className="col-span-2">
                                <DetailItem label="Procurement Comments" value={quote.procurementComments || "-"} />
                            </div>
                        </div>

                        <div className="my-4 h-px bg-white/10" />

                        {/* Line Items */}
                        {quote.lineItems && quote.lineItems.length > 0 && (
                            <div className="mb-4">
                                <h4 className="text-xs font-semibold tracking-wide text-slate-400 uppercase mb-3">Line Items</h4>
                                <div className="rounded-md border border-white/10 overflow-x-auto">
                                    <table className="w-full min-w-[860px] text-left text-xs text-slate-300">
                                        <thead className="bg-slate-800/50">
                                            <tr>
                                                <th className="px-2 py-2 font-medium">Description</th>
                                                <th className="px-2 py-2 font-medium text-right">Qty</th>
                                                <th className="px-2 py-2 font-medium text-right">Discount %</th>
                                                <th className="px-2 py-2 font-medium text-center">Per</th>
                                                <th className="px-2 py-2 font-medium text-right">Target Rate</th>
                                                <th className="px-2 py-2 font-medium text-right">Supplier Price</th>
                                                <th className="px-2 py-2 font-medium text-right">Line Total</th>
                                                <th className="px-2 py-2 font-medium">Comments / Data Sheets</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-white/10">
                                            {quote.lineItems.map((item, idx) => {
                                                const qty = Number(item.qty) || 1
                                                const price = item.supplier_price !== null && item.supplier_price !== undefined && item.supplier_price !== "" ? Number(item.supplier_price) : Number(item.each) || 0
                                                const discount = Number(item.discount) || 0
                                                const lineTotal = qty * price * (1 - discount / 100)
                                                const procUrl = item.procurement_attachment_url
                                                const supUrl = item.supplier_attachment_url
                                                return (
                                                <tr key={idx} className="hover:bg-slate-800/30 align-top">
                                                    <td className="px-2 py-2">{item.description}</td>
                                                    <td className="px-2 py-2 text-right">{item.qty}</td>
                                                    <td className="px-2 py-2 text-right">{Number(item.discount || 0) > 0 ? `${Number(item.discount)}%` : "-"}</td>
                                                    <td className="px-2 py-2 text-center">{item.per || "-"}</td>
                                                    <td className="px-2 py-2 text-right">{Number(item.each) > 0 ? `${currencySymbol}${Number(item.each).toLocaleString("en-GB", { minimumFractionDigits: 2 })}` : "-"}</td>
                                                    <td className="px-2 py-2 text-right">
                                                        {item.supplier_price !== null && item.supplier_price !== undefined && item.supplier_price !== ""
                                                            ? `${currencySymbol}${Number(item.supplier_price).toLocaleString("en-GB", { minimumFractionDigits: 2 })}`
                                                            : "-"}
                                                    </td>
                                                    <td className="px-2 py-2 text-right font-medium text-emerald-400">
                                                        {price > 0 ? `${currencySymbol}${lineTotal.toLocaleString("en-GB", { minimumFractionDigits: 2 })}` : "-"}
                                                    </td>
                                                    <td className="px-2 py-2 space-y-1">
                                                        {(item.comments || item.supplier_comment) && (
                                                            <div className="space-y-0.5">
                                                                {item.comments && (
                                                                    <div><span className="text-slate-500">Procurement:</span> {item.comments}</div>
                                                                )}
                                                                {item.supplier_comment && (
                                                                    <div><span className="text-slate-500">Supplier:</span> {item.supplier_comment}</div>
                                                                )}
                                                            </div>
                                                        )}
                                                        <div className="flex flex-col gap-0.5">
                                                            {procUrl && (
                                                                <a href={procUrl.startsWith("http") ? procUrl : `${getApiBaseUrl().replace("/api/v1", "")}${procUrl}`} target="_blank" rel="noreferrer" className="text-[11px] text-blue-400 hover:underline">
                                                                    Procurement data sheet
                                                                </a>
                                                            )}
                                                            {supUrl && (
                                                                <a href={supUrl.startsWith("http") ? supUrl : `${getApiBaseUrl().replace("/api/v1", "")}${supUrl}`} target="_blank" rel="noreferrer" className="text-[11px] text-emerald-400 hover:underline">
                                                                    Supplier data sheet
                                                                </a>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            )})}
                                        </tbody>
                                    </table>
                                </div>
                                <div className="my-4 h-px bg-white/10" />
                            </div>
                        )}

                        {/* Total */}
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold tracking-wide text-slate-400 uppercase">
                                Quote Total
                            </span>
                            <span className="text-xl font-bold text-emerald-400 tabular-nums">
                                {quote.quoteTotal}
                            </span>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <Button
                            variant="outline"
                            onClick={() => setShowPdf(true)}
                            className="flex-1 border-white/10 text-xs text-slate-300 hover:bg-white/5"
                        >
                            <Eye className="size-4" />
                            View PDF
                        </Button>
                        <Button
                            variant="outline"
                            onClick={downloadDoc}
                            className="flex-1 border-white/10 text-xs text-slate-300 hover:bg-white/5"
                        >
                            <Download className="size-4" />
                            Download (.doc)
                        </Button>
                        {onSendToAnotherEmail && quote.id && (
                            <Button
                                variant="outline"
                                onClick={() => onSendToAnotherEmail(String(quote.id))}
                                className="flex-1 border-blue-500/30 bg-blue-500/10 text-xs font-semibold text-blue-300 hover:bg-blue-500/20 hover:text-blue-200"
                            >
                                Send to Another Email
                            </Button>
                        )}
                    </div>

                    {/* History Section */}
                    {quote.history && quote.history.length > 0 && (
                        <div className="mt-6 border-t border-white/10 pt-6">
                            <h4 className="text-xs font-semibold tracking-wide text-slate-400 uppercase mb-4 flex items-center gap-2">
                                <RotateCcw className="size-4" />
                                Re-quote History
                            </h4>
                            <div className="space-y-4">
                                {quote.history.map((h, i) => (
                                    <div key={h.id || i} className="rounded-lg border border-white/10 bg-slate-800/30 p-4">
                                        <div className="flex justify-between items-start mb-2">
                                            <span className="text-xs text-slate-500">
                                                {new Date(h.date_recorded).toLocaleString()}
                                            </span>
                                            <span className="text-xs font-medium text-amber-500 tabular-nums">
                                                Previous Total: £{Number(h.previous_total).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                                            </span>
                                        </div>
                                        <div className="text-sm text-slate-300 mb-3 whitespace-pre-wrap">
                                            <span className="text-xs font-medium text-slate-500 block mb-1">Procurement Feedback:</span>
                                            {h.message || "-"}
                                        </div>
                                        {h.previous_line_items && h.previous_line_items.length > 0 && (
                                            <div className="mt-2 mb-3">
                                                <span className="text-xs font-medium text-slate-500 block mb-1.5">Previous Line Items:</span>
                                                <div className="rounded border border-white/5 overflow-hidden">
                                                    <table className="w-full text-left text-[11px] text-slate-300">
                                                        <thead className="bg-slate-800/30">
                                                            <tr>
                                                                <th className="px-2 py-1 font-medium">Description</th>
                                                                <th className="px-2 py-1 font-medium text-right">Qty</th>
                                                                <th className="px-2 py-1 font-medium text-right">Price</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-white/5">
                                                            {h.previous_line_items.map((item: any, idx: number) => (
                                                                <tr key={idx} className="hover:bg-slate-800/20">
                                                                    <td className="px-2 py-1">{item.description}</td>
                                                                    <td className="px-2 py-1 text-right text-slate-400">{item.qty} {item.per || ''}</td>
                                                                    <td className="px-2 py-1 text-right font-medium">
                                                                        {item.supplier_price ? `£${Number(item.supplier_price).toLocaleString("en-US", { minimumFractionDigits: 2 })}` : "-"}
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                        )}
                                        {h.previous_pdf && (
                                            <a 
                                                href={h.previous_pdf.startsWith('http') ? h.previous_pdf : `${getApiBaseUrl().replace('/api/v1', '')}${h.previous_pdf}`} 
                                                target="_blank" 
                                                rel="noreferrer"
                                                className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 mt-2"
                                            >
                                                <FileText className="size-3.5" />
                                                View Previous PDF
                                            </a>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </DialogContent>

            <PdfViewerDialog
                open={showPdf}
                onOpenChange={setShowPdf}
                title={`Quote ${quote.quotesRef}`}
                getPdf={getPdf}
            />
        </Dialog>
    )
}

function DetailItem({ label, value }: { label: string; value: string }) {
    return (
        <div>
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <p className="mt-0.5 text-sm text-slate-200">{value}</p>
        </div>
    )
}
