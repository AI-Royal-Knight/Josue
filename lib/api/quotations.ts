import { apiRequest } from "./client"

export interface QuotationLineItem {
  id?: string
  description: string
  qty: number
  discount: number
  per: string
  each: number
  comments: string
  supplier_price?: string | null
  supplier_comment?: string | null
  supplier_attachment?: string | null
  supplier_attachment_url?: string | null
  procurement_attachment?: string | null
  procurement_attachment_url?: string | null
}

export interface QuotationHistory {
  id: number
  message: string
  previous_total: string
  previous_pdf: string | null
  previous_line_items: any[]
  date_recorded: string
}

export interface Quotation {
  id: string
  quote_ref: string
  project: string
  main_folder?: string | null
  sub_folder?: string | null
  variation_ref?: string | null
  supplier?: string | null
  supplier_name?: string | null
  supplier_email?: string | null
  date_of_quote: string
  quote_total: number
  status: "Pending" | "Approved" | "Rejected"
  po_created: boolean
  date_po_created?: string | null
  procurement_comments?: string | null
  finance_comments?: string | null
  commercial_comments?: string | null
  quote_approval_reasons?: string | null
  requote_comments?: string | null
  project_name: string
  project_currency?: string | null
  requesting_company_name?: string | null
  main_folder_name?: string | null
  sub_folder_name?: string | null
  supplier_quote_pdf?: string | null
  line_items?: QuotationLineItem[]
  history?: QuotationHistory[]
  
  // Signatures
  sig_procurement_department?: boolean
  sig_procurement_department_date?: string | null
  sig_contracts_manager?: boolean
  sig_contracts_manager_date?: string | null
  sig_project_director?: boolean
  sig_project_director_date?: string | null
  sig_managing_director?: boolean
  sig_managing_director_date?: string | null
  sig_commercial_department?: boolean
  sig_commercial_department_date?: string | null
  fully_approved?: boolean
  supplier_token?: string | null
}

export interface ProjectSubfolder {
  id: string
  name: string
}

export interface ProjectFolder {
  id: string
  name: string
  subfolders: ProjectSubfolder[]
}

export interface ProcurementProject {
  id: string
  project_name: string
  folders: ProjectFolder[]
}

export const getQuotations = async (projectId?: string): Promise<Quotation[]> => {
  const url = projectId ? `/procurement/quotations/?project=${encodeURIComponent(projectId)}` : "/procurement/quotations/"
  return apiRequest<Quotation[]>(url)
}

export const createQuotation = async (
  payload: Partial<Quotation> & { _line_files?: Record<number, File> }
): Promise<Quotation> => {
  const { _line_files, ...rest } = payload
  const lineFiles = _line_files || {}
  if (Object.keys(lineFiles).length > 0) {
    const fd = new FormData()
    Object.entries(rest).forEach(([key, value]) => {
      if (value === undefined || value === null) return
      if (key === "line_items") {
        fd.append(key, JSON.stringify(value))
      } else {
        fd.append(key, String(value))
      }
    })
    Object.entries(lineFiles).forEach(([idx, file]) => {
      if (file) fd.append(`line_file_${idx}`, file)
    })
    return apiRequest<Quotation>("/procurement/quotations/", {
      method: "POST",
      body: fd,
    })
  }
  return apiRequest<Quotation>("/procurement/quotations/", {
    method: "POST",
    body: rest,
  })
}

export const getProcurementProjects = async (): Promise<ProcurementProject[]> => {
  return apiRequest<ProcurementProject[]>("/procurement/projects/")
}

export const getSupplierQuotation = async (token: string): Promise<Quotation> => {
  return apiRequest<Quotation>(`/procurement/supplier-quote/${token}/`, {
    public: true,
  })
}

export const submitSupplierQuotation = async (token: string, data: FormData): Promise<Quotation> => {
  return apiRequest<Quotation>(`/procurement/supplier-quote/${token}/`, {
    method: "PATCH",
    body: data as any,
    public: true,
  })
}

export const requestRequote = async (id: string, comments: string): Promise<Quotation> => {
  return apiRequest<Quotation>(`/procurement/quotations/${id}/request_requote/`, {
    method: "POST",
    body: { comments },
  })
}

export const patchQuotation = async (id: string, payload: Partial<Quotation>): Promise<Quotation> => {
  return apiRequest<Quotation>(`/procurement/quotations/${id}/`, {
    method: "PATCH",
    body: payload,
  })
}

export const patchQuotationComments = async (
  id: string,
  comments: { procurement_comments?: string; commercial_comments?: string }
): Promise<Quotation> => {
  return apiRequest<Quotation>(`/procurement/quotations/${id}/`, {
    method: "PATCH",
    body: comments,
  })
}

export const approveQuotation = async (id: string): Promise<Quotation> => {
  return apiRequest<Quotation>(`/procurement/quotations/${id}/approve/`, {
    method: "PATCH",
  })
}

export const createQuotationPO = async (
  id: string,
  payload?: { comments?: string; additional_emails?: string[] }
): Promise<Quotation> => {
  return apiRequest<Quotation>(`/procurement/quotations/${id}/create_po/`, {
    method: "POST",
    body: payload || {},
  })
}

export const sendQuotationToEmail = async (
  id: string,
  payload: { email: string; supplier_name?: string }
): Promise<Quotation> => {
  return apiRequest<Quotation>(`/procurement/quotations/${id}/send-to-email/`, {
    method: "POST",
    body: payload,
  })
}

export const remindQuotation = async (id: string): Promise<{ detail: string }> => {
  return apiRequest<{ detail: string }>(`/procurement/quotations/${id}/remind/`, {
    method: "POST",
  })
}

export const toggleQuotationSignature = async (
  id: string,
  approve: boolean
): Promise<Quotation> => {
  return apiRequest<Quotation>(`/procurement/quotations/${id}/toggle_signature/`, {
    method: "POST",
    body: { approve },
  })
}
