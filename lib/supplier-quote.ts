import type { Quotation, QuotationLineItem } from "@/lib/api/quotations"

export type QuoteLineDraft = {
  price: string
  discount: string
  comment: string
  file?: File | null
}

export type QuoteLineImportValues = {
  price?: string
  discount?: string
  comment?: string
}

export function getCurrencySymbol(currency?: string | null): string {
  const code = (currency || "GBP").toUpperCase()
  if (code === "USD" || code === "$") return "$"
  if (code === "EUR" || code === "€") return "€"
  if (code === "GBP" || code === "£") return "£"
  return "£"
}

export function getQuoteCurrencySymbol(quote?: Quotation | null): string {
  return getCurrencySymbol(quote?.project_currency)
}

export function initQuoteLineDrafts(
  lineItems?: QuotationLineItem[]
): Record<string, QuoteLineDraft> {
  const drafts: Record<string, QuoteLineDraft> = {}
  ;(lineItems || []).forEach((item) => {
    if (!item.id) return
    drafts[String(item.id)] = {
      price:
        item.supplier_price !== null && item.supplier_price !== undefined
          ? String(item.supplier_price)
          : "",
      discount:
        item.discount !== null && item.discount !== undefined && Number(item.discount) !== 0
          ? String(item.discount)
          : "",
      comment: item.supplier_comment || "",
      file: null,
    }
  })
  return drafts
}

export function appendQuoteResponseToFormData(
  formData: FormData,
  lineItems: QuotationLineItem[] | undefined,
  drafts: Record<string, QuoteLineDraft>
): { hasPayload: boolean; hasNewAttachments: boolean } {
  const lineItemsPayload: any[] = []
  let hasNewAttachments = false

  ;(lineItems || []).forEach((item) => {
    if (!item.id) return
    const id = String(item.id)
    const draft = drafts[id]
    if (!draft) return

    const entry: any = { id }
    if (draft.price !== "" && draft.price !== undefined) {
      const num = parseFloat(draft.price)
      if (!isNaN(num)) entry.supplier_price = num
    }
    if (draft.discount !== "" && draft.discount !== undefined) {
      const num = parseFloat(draft.discount)
      if (!isNaN(num)) entry.discount = num
    }
    if (draft.comment && draft.comment.trim() !== "") {
      entry.supplier_comment = draft.comment.trim()
    }
    if (
      entry.supplier_price !== undefined ||
      entry.discount !== undefined ||
      entry.supplier_comment !== undefined
    ) {
      lineItemsPayload.push(entry)
    }

    if (draft.file) {
      formData.append(`item_file_${id}`, draft.file)
      hasNewAttachments = true
    }
  })

  if (lineItemsPayload.length > 0) {
    formData.append("line_items", JSON.stringify(lineItemsPayload))
  }

  return { hasPayload: lineItemsPayload.length > 0, hasNewAttachments }
}

export async function exportQuoteLineItemsToExcel(
  quote: Quotation,
  drafts: Record<string, QuoteLineDraft>
): Promise<void> {
  const XLSX = await import("xlsx")
  const items = quote.line_items || []
  const header = [
    "Item ID",
    "No.",
    "Description",
    "Qty",
    "Per",
    "Target Rate",
    "Unit Price",
    "Discount (%)",
    "Supplier Comment",
  ]
  const rows = items.map((item, idx) => {
    const id = String(item.id ?? "")
    const draft = drafts[id] || { price: "", discount: "", comment: "" }
    return [
      id,
      idx + 1,
      item.description || "",
      Number(item.qty) || 1,
      item.per || "",
      item.each !== undefined && item.each !== null ? Number(item.each) : "",
      draft.price || "",
      draft.discount || "",
      draft.comment || "",
    ]
  })

  const worksheet = XLSX.utils.aoa_to_sheet([header, ...rows])
  worksheet["!cols"] = [
    { wch: 38 },
    { wch: 7 },
    { wch: 48 },
    { wch: 10 },
    { wch: 12 },
    { wch: 14 },
    { wch: 16 },
    { wch: 14 },
    { wch: 48 },
  ]
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, "Quote Items")
  const safeRef = (quote.quote_ref || "RFQ").replace(/[^a-zA-Z0-9_-]+/g, "-")
  XLSX.writeFile(workbook, `${safeRef}-pricing-sheet.xlsx`)
}

const normalizeKey = (key: string) => key.toLowerCase().replace(/[^a-z0-9]/g, "")

export async function importQuoteLineItemsFromFile(
  file: File,
  items: QuotationLineItem[] | undefined
): Promise<Record<string, QuoteLineImportValues>> {
  const XLSX = await import("xlsx")
  const buffer = await file.arrayBuffer()
  const workbook = XLSX.read(buffer, { type: "array" })
  const sheetName = workbook.SheetNames[0]
  if (!sheetName) return {}
  const sheet = workbook.Sheets[sheetName]
  const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: "" })
  const list = items || []
  const byId = new Map<string, QuotationLineItem>()
  list.forEach((item) => {
    if (item.id) byId.set(String(item.id), item)
  })

  const result: Record<string, QuoteLineImportValues> = {}

  rows.forEach((row) => {
    const keys = Object.keys(row)
    const getByNames = (...names: string[]) => {
      for (const name of names) {
        const target = normalizeKey(name)
        const key = keys.find((k) => normalizeKey(k) === target)
        if (key) return row[key]
      }
      return ""
    }

    const rawId = String(getByNames("Item ID", "ID") ?? "").trim()
    let item = rawId ? byId.get(rawId) : undefined
    if (!item) {
      const rawNo = String(getByNames("No.", "No", "#", "Item") ?? "").trim()
      const no = parseInt(rawNo, 10)
      if (!isNaN(no) && list[no - 1]?.id) {
        item = list[no - 1]
      }
    }
    if (!item?.id) return

    const price = String(getByNames("Unit Price", "Your Unit Price", "Supplier Price") ?? "").trim()
    const discount = String(getByNames("Discount (%)", "Discount", "Discount Rate") ?? "").trim()
    const comment = String(getByNames("Supplier Comment", "Comment", "Comments", "Notes") ?? "").trim()

    const values: QuoteLineImportValues = {}
    if (price !== "") {
      const cleaned = price.replace(/[^0-9.-]/g, "")
      if (cleaned !== "") values.price = cleaned
    }
    if (discount !== "") {
      const cleaned = discount.replace(/[^0-9.-]/g, "")
      if (cleaned !== "") values.discount = cleaned
    }
    if (comment !== "") values.comment = comment

    if (Object.keys(values).length > 0) {
      result[String(item.id)] = values
    }
  })

  return result
}
