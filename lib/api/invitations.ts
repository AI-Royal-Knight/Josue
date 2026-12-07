/**
 * Invitations API — validate token, send invite, accept invite.
 */
import { apiRequest } from "./client"

// ── Allowed roles for the current user ────────────────────────────────────────

export interface AllowedRole {
  value: string
  label: string
}

export interface AllowedInviteRolesResponse {
  allowed_roles: AllowedRole[]
  caller_role: string
}

export async function getAllowedInviteRoles(): Promise<AllowedInviteRolesResponse> {
  return apiRequest<AllowedInviteRolesResponse>("/account/invitations/allowed-roles/")
}

// ── Validate ──────────────────────────────────────────────────────────────────

export interface InvitationDetails {
  email: string
  role: string
  company_id: number | null
  project_id: number | null
  /** Human-readable company name returned from the serializer */
  company_name?: string
  /** Human-readable project name returned from the serializer */
  project_name?: string
  terms_and_conditions_url?: string | null
}

export async function validateInvitationToken(
  token: string
): Promise<InvitationDetails> {
  return apiRequest<InvitationDetails>(
    `/account/invitations/validate/${token}/`,
    { public: true }
  )
}

// Keep backward-compatible alias used by some pages
export { validateInvitationToken as validateInvitation }

// ── Send ──────────────────────────────────────────────────────────────────────

export interface SendInvitationPayload {
  email: string
  role: string
  secondary_role?: string
  company_id?: number
  project_id?: string
}

export interface SendInvitationResponse {
  success: boolean
  message: string
}

export async function sendInvitation(
  payload: SendInvitationPayload
): Promise<SendInvitationResponse> {
  return apiRequest<SendInvitationResponse>("/account/invitations/send/", {
    method: "POST",
    body: payload,
  })
}

export interface PendingInvitation {
  id: string
  email: string
  role: string
  role_display: string
  project_id: string | null
  project_name: string | null
  expires_at: string
  is_expired: boolean
  invitation_link: string
}

export async function getPendingInvitations(): Promise<PendingInvitation[]> {
  return apiRequest<PendingInvitation[]>("/account/invitations/pending/")
}

export async function resendInvitation(id: string): Promise<{ success: boolean; message: string }> {
  return apiRequest<{ success: boolean; message: string }>(
    `/account/invitations/${id}/resend/`,
    { method: "POST" }
  )
}

// ── Accept (standard user) ────────────────────────────────────────────────────

export interface AcceptInvitationPayload {
  token: string
  first_name: string
  last_name: string
  password: string
  // Optional profile fields (standard user)
  profession?: string
  cscs_card_no?: string
  // Optional for admin/supplier
  company_name?: string
}

export interface AcceptInvitationResponse {
  success: boolean
  message?: string
  pending_approval?: boolean
}

export async function acceptInvitation(
  payload: AcceptInvitationPayload | FormData
): Promise<AcceptInvitationResponse> {
  return apiRequest<AcceptInvitationResponse>(
    "/account/invitations/accept/",
    {
      method: "POST",
      body: payload,
      public: true,
    }
  )
}
