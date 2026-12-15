"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  LogOut,
  Pencil,
  ShieldCheck,
  XCircle,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  getSupplierCompanies,
  getSupplierProfile,
  updateSupplierCompanyRelationship,
  updateSupplierProfile,
  type SupplierCompanyRelationship,
} from "@/lib/api/suppliers"
import { useAuthStore } from "@/lib/auth-store"
import { useSupplierStore } from "@/lib/supplier-store"
import { toast } from "sonner"

export default function SupplierCompaniesPage() {
  const router = useRouter()
  const { user, logout } = useAuthStore()
  const { setActiveCompany } = useSupplierStore()

  const [loading, setLoading] = useState(true)
  const [companies, setCompanies] = useState<SupplierCompanyRelationship[]>([])
  const [editingCompany, setEditingCompany] = useState<SupplierCompanyRelationship | null>(null)
  const [termsDraft, setTermsDraft] = useState("")
  const [creditDraft, setCreditDraft] = useState("")
  const [savingTerms, setSavingTerms] = useState(false)
  const [emailDialogOpen, setEmailDialogOpen] = useState(false)
  const [primaryEmail, setPrimaryEmail] = useState("")
  const [additionalEmails, setAdditionalEmails] = useState<string[]>([""])
  const [savingEmails, setSavingEmails] = useState(false)

  const openEmailDialog = async () => {
    setEmailDialogOpen(true)
    try {
      const profile = await getSupplierProfile()
      setPrimaryEmail(profile.email || "")
      setAdditionalEmails(
        profile.additional_emails && profile.additional_emails.length > 0
          ? profile.additional_emails
          : [""]
      )
    } catch {
      setAdditionalEmails([""])
    }
  }

  const handleSaveEmails = async () => {
    const cleaned = additionalEmails.map((e) => e.trim()).filter(Boolean)
    setSavingEmails(true)
    try {
      const updated = await updateSupplierProfile({ additional_emails: cleaned })
      setPrimaryEmail(updated.email || primaryEmail)
      setAdditionalEmails(
        updated.additional_emails && updated.additional_emails.length > 0
          ? updated.additional_emails
          : [""]
      )
      toast.success("Contact emails updated.")
      setEmailDialogOpen(false)
    } catch (err: any) {
      toast.error(err.message || "Failed to update contact emails.")
    } finally {
      setSavingEmails(false)
    }
  }

  const openTermsDialog = (company: SupplierCompanyRelationship) => {
    setEditingCompany(company)
    setTermsDraft(String(company.eom_payment_terms ?? 30))
    setCreditDraft(String(company.credit_limit ?? "0"))
  }

  const handleSaveTerms = async () => {
    if (!editingCompany) return
    const terms = parseInt(termsDraft, 10)
    if (isNaN(terms) || terms < 0) {
      toast.error("Payment terms must be a valid number of days.")
      return
    }
    const credit = parseFloat(creditDraft)
    if (isNaN(credit) || credit < 0) {
      toast.error("Credit limit must be a valid amount.")
      return
    }
    setSavingTerms(true)
    try {
      const updated = await updateSupplierCompanyRelationship(editingCompany.id, {
        eom_payment_terms: terms,
        credit_limit: credit,
      })
      setCompanies((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
      toast.success("Payment terms and credit limit updated.")
      setEditingCompany(null)
    } catch (err: any) {
      toast.error(err.message || "Failed to update payment terms.")
    } finally {
      setSavingTerms(false)
    }
  }

  useEffect(() => {
    const token = localStorage.getItem("tresta:accessToken")
    if (!token) {
      router.push("/supplier/login")
      return
    }

    async function loadCompanies() {
      try {
        const data = await getSupplierCompanies()
        setCompanies(data)
      } catch (err) {
        console.error("Failed to load companies:", err)
      } finally {
        setLoading(false)
      }
    }

    loadCompanies()
  }, [])

  const handleSelectCompany = (companyId: string, companyName: string) => {
    setActiveCompany(companyId, companyName)
    router.push("/supplier")
  }

  const activeCompanies = companies.filter((c) => c.relationship_status === "active")
  const pendingCompanies = companies.filter((c) => c.relationship_status === "pending")
  const otherCompanies = companies.filter(
    (c) => c.relationship_status !== "active" && c.relationship_status !== "pending"
  )

  const handleLogout = () => {
    logout()
    router.push("/supplier/login")
  }

  return (
    <div className="min-h-screen bg-[#070d18] text-white">
      {/* Navigation Header */}
      <header className="border-b border-white/10 bg-[#0d1527]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600/20 text-blue-400 ring-1 ring-blue-500/30">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <span className="font-bold tracking-tight text-white">Trust.Cloud</span>
              <span className="ml-2 rounded-full bg-blue-500/10 px-2 py-0.5 text-xs font-semibold text-blue-400">
                Supplier Portal
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right text-xs">
              <div className="font-medium text-slate-200">{user?.email}</div>
              <div className="text-slate-500">Supplier Account</div>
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

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-6 py-12">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              Select Client Company
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Choose which company you wish to view or submit invoices for. Your session and billing
              records will be scoped to the selected company.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={openEmailDialog}
            className="border-white/10 bg-white/5 text-xs text-slate-200 hover:bg-white/10 hover:text-white"
          >
            Manage Contact Emails
          </Button>
        </div>

        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
          </div>
        ) : (
          <div className="space-y-10">
            {/* Active Companies Section */}
            <div>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                  Active Client Companies ({activeCompanies.length})
                </h2>
              </div>

              {activeCompanies.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.01] p-10 text-center">
                  <Building2 className="mx-auto h-12 w-12 text-slate-600" />
                  <h3 className="mt-4 text-base font-semibold text-white">
                    No active company relationships
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-xs text-slate-400">
                    You do not currently have any active company connections. If you were recently
                    invited by a company, please check your email and click the invitation link to
                    activate access.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {activeCompanies.map((company) => (
                    <div
                      key={company.id}
                      className="group relative flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0d1527]/90 p-6 shadow-lg transition-all duration-200 hover:-translate-y-1 hover:border-blue-500/50 hover:shadow-blue-500/10"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600/20 to-indigo-600/20 text-lg font-bold text-blue-400 ring-1 ring-blue-500/30">
                            {company.company_name.charAt(0).toUpperCase()}
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-400 ring-1 ring-emerald-500/30">
                            <CheckCircle2 className="h-3 w-3" />
                            Active
                          </span>
                        </div>

                        <h3 className="mt-4 text-lg font-bold text-white group-hover:text-blue-400 transition-colors">
                          {company.company_name}
                        </h3>

                        <div className="mt-4 space-y-2 border-t border-white/5 pt-3 text-xs text-slate-400">
                          <div className="flex items-center justify-between">
                            <span>Payment Terms:</span>
                            <span className="font-medium text-slate-300">
                              {company.eom_payment_terms} Days EOM
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>Credit Limit:</span>
                            <span className="font-medium text-slate-300">
                              £{parseFloat(company.credit_limit || "0").toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => openTermsDialog(company)}
                            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                          >
                            <Pencil className="h-3 w-3" />
                            Update Payment Terms &amp; Credit Limit
                          </button>
                        </div>
                      </div>

                      <div className="mt-6 pt-2">
                        <Button
                          onClick={() =>
                            handleSelectCompany(company.company_id, company.company_name)
                          }
                          className="w-full bg-blue-600 font-semibold text-white shadow-md transition-all hover:bg-blue-500 group-hover:shadow-blue-500/20"
                        >
                          Enter Portal
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pending Invitations Section (if any) */}
            {pendingCompanies.length > 0 && (
              <div className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.03] p-6">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-400">
                  <Clock className="h-4 w-4" />
                  <span>Pending Invitations ({pendingCompanies.length})</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  These companies have invited your supplier account. Please check your invitation
                  email to accept and activate access.
                </p>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {pendingCompanies.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-xl border border-amber-500/20 bg-black/20 p-4"
                    >
                      <div>
                        <div className="text-sm font-semibold text-white">
                          {c.company_name}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400">
                          Invited {new Date(c.invited_at).toLocaleDateString()}
                        </div>
                      </div>
                      <span className="rounded bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-400">
                        Pending
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Update payment terms & credit limit dialog */}
      <Dialog open={Boolean(editingCompany)} onOpenChange={(open) => !open && setEditingCompany(null)}>
        <DialogContent className="max-w-md border-white/10 bg-[#0d1527] text-white">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">Payment Terms &amp; Credit Limit</DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Set the payment terms and credit limit you offer to{" "}
              <span className="font-medium text-slate-200">{editingCompany?.company_name}</span>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-300">Payment Terms (Days EOM)</Label>
              <Input
                type="number"
                min={0}
                max={365}
                value={termsDraft}
                onChange={(e) => setTermsDraft(e.target.value)}
                className="border-white/10 bg-white/5 text-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-300">Credit Limit (£)</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={creditDraft}
                onChange={(e) => setCreditDraft(e.target.value)}
                className="border-white/10 bg-white/5 text-white"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditingCompany(null)}
              disabled={savingTerms}
              className="border-white/10 bg-transparent text-xs text-slate-200 hover:bg-white/5"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveTerms}
              disabled={savingTerms}
              className="bg-blue-600 text-xs font-semibold text-white hover:bg-blue-500"
            >
              {savingTerms ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manage contact emails dialog */}
      <Dialog open={emailDialogOpen} onOpenChange={setEmailDialogOpen}>
        <DialogContent className="max-w-md border-white/10 bg-[#0d1527] text-white">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">Contact Emails</DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Add additional email addresses to your supplier account for quotations and notifications.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-300">Primary Email</Label>
              <Input
                value={primaryEmail}
                readOnly
                className="border-white/10 bg-white/5 text-slate-300"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-slate-300">Additional Emails</Label>
                <button
                  type="button"
                  onClick={() => setAdditionalEmails((prev) => [...prev, ""])}
                  className="text-xs text-blue-400 hover:underline"
                >
                  + Add another email
                </button>
              </div>
              {additionalEmails.map((email, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input
                    type="email"
                    placeholder="additional@company.com"
                    value={email}
                    onChange={(e) =>
                      setAdditionalEmails((prev) =>
                        prev.map((v, i) => (i === idx ? e.target.value : v))
                      )
                    }
                    className="border-white/10 bg-white/5 text-white"
                  />
                  {additionalEmails.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setAdditionalEmails((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-slate-400 hover:text-rose-400"
                    >
                      <XCircle className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEmailDialogOpen(false)}
              disabled={savingEmails}
              className="border-white/10 bg-transparent text-xs text-slate-200 hover:bg-white/5"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveEmails}
              disabled={savingEmails}
              className="bg-blue-600 text-xs font-semibold text-white hover:bg-blue-500"
            >
              {savingEmails ? "Saving..." : "Save Emails"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
