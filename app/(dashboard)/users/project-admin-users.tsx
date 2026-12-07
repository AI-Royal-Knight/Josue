"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import type { ColDef } from "ag-grid-community"
import { Loader2, MailCheck, ShieldOff } from "lucide-react"
import { toast } from "sonner"

import { AgTable } from "@/components/common/AgTable"
import TableStat from "@/components/common/table-stat"
import { Button } from "@/components/ui/button"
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
import {
  assignProjectRole,
  getCompanyUsers,
  getMyProjects,
  getProjectRoles,
  type ProjectRoleData,
} from "@/lib/api/project-admin"
import { ApiError } from "@/lib/api/client"
import {
  getPendingInvitations,
  resendInvitation,
  type PendingInvitation,
} from "@/lib/api/invitations"

type ProjectUserRow = {
  id: string
  userId: string
  name: string
  email: string
  project: string
  projectId: string
  role: string
  roleKey: string
}

const MANAGEMENT_ROLE_KEYS = new Set([
  "project_director",
  "contracts_manager",
  "managers",
  "supervisor",
  "document_controller",
  "procurement_department",
  "commercial_department",
  "finance_department",
  "technical_department",
])

type PendingRemoval = {
  row: ProjectUserRow
}

export default function ProjectAdminUsers() {
  const [rows, setRows] = useState<ProjectUserRow[]>([])
  const [loading, setLoading] = useState(true)
  const [pendingRemoval, setPendingRemoval] = useState<PendingRemoval | null>(null)
  const [removing, setRemoving] = useState(false)
  const [pendingInvitations, setPendingInvitations] = useState<PendingInvitation[]>([])
  const [resendingId, setResendingId] = useState<string | null>(null)

  const loadRows = useCallback(async () => {
    setLoading(true)
    try {
      const [projectsRes, companyUsersRes, pendingRes] = await Promise.all([
        getMyProjects(),
        getCompanyUsers(),
        getPendingInvitations().catch(() => [] as PendingInvitation[]),
      ])
      setPendingInvitations(pendingRes || [])

      const emailById = new Map(
        (companyUsersRes.users || []).map((u) => [u.id, u.email || ""])
      )

      const roleResults = await Promise.all(
        (projectsRes.projects || []).map(async (project) => {
          try {
            const roles = await getProjectRoles(project.id)
            return { project, roles }
          } catch {
            return { project, roles: [] as ProjectRoleData[] }
          }
        })
      )

      const nextRows: ProjectUserRow[] = []
      roleResults.forEach(({ project, roles }) => {
        roles.forEach((role) => {
          if (!MANAGEMENT_ROLE_KEYS.has(role.role_key)) return
          role.users.forEach((user) => {
            nextRows.push({
              id: `${project.id}:${role.role_key}:${user.id}`,
              userId: user.id,
              name: user.name || user.email || "Unnamed user",
              email: user.email || emailById.get(user.id) || "",
              project: project.projectName,
              projectId: project.id,
              role: role.role,
              roleKey: role.role_key,
            })
          })
        })
      })

      nextRows.sort(
        (a, b) =>
          a.project.localeCompare(b.project) ||
          a.name.localeCompare(b.name) ||
          a.role.localeCompare(b.role)
      )
      setRows(nextRows)
    } catch (err) {
      console.error(err)
      toast.error(
        err instanceof ApiError ? err.message : "Failed to load project users."
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadRows()
  }, [loadRows])

  const confirmRemoval = useCallback(async () => {
    if (!pendingRemoval || removing) return
    const target = pendingRemoval.row
    setRemoving(true)
    try {
      const roles = await getProjectRoles(target.projectId)
      const role = roles.find((item) => item.role_key === target.roleKey)
      if (!role) {
        toast.error("This role assignment no longer exists.")
        return
      }

      const remainingIds = role.users
        .filter((user) => user.id !== target.userId)
        .map((user) => user.id)

      await assignProjectRole(target.projectId, {
        role_key: target.roleKey,
        user_ids: remainingIds,
      })

      toast.success(
        `Removed ${target.role} rights for ${target.name} on ${target.project}.`
      )
      await loadRows()
    } catch (err) {
      console.error(err)
      toast.error(
        err instanceof ApiError ? err.message : "Failed to remove the role."
      )
    } finally {
      setRemoving(false)
      setPendingRemoval(null)
    }
  }, [pendingRemoval, removing, loadRows])

  const handleResend = useCallback(async (invitation: PendingInvitation) => {
    setResendingId(invitation.id)
    try {
      await resendInvitation(invitation.id)
      toast.success(`Invitation resent to ${invitation.email}.`)
      await loadRows()
    } catch (err) {
      console.error(err)
      toast.error(
        err instanceof ApiError ? err.message : "Failed to resend the invitation."
      )
    } finally {
      setResendingId(null)
    }
  }, [loadRows])

  const summaryRows = useMemo(
    () => [
      { label: "Assigned management users", value: String(rows.length) },
      {
        label: "Unique people",
        value: String(new Set(rows.map((row) => row.userId)).size),
      },
      {
        label: "Projects covered",
        value: String(new Set(rows.map((row) => row.projectId)).size),
      },
    ],
    [rows]
  )

  const columns = useMemo<ColDef<ProjectUserRow>[]>(
    () => [
      { headerName: "Name", field: "name", minWidth: 150 },
      { headerName: "Email", field: "email", minWidth: 220 },
      { headerName: "Project", field: "project", minWidth: 220 },
      { headerName: "Role", field: "role", minWidth: 160 },
      {
        headerName: "Action",
        colId: "action",
        minWidth: 160,
        sortable: false,
        filter: false,
        cellRenderer: (params: { data?: ProjectUserRow }) => {
          const row = params.data
          if (!row) return null
          return (
            <Button
              size="sm"
              variant="outline"
              className="h-7 border-red-500/30 bg-transparent px-2 text-xs text-red-300 hover:bg-red-500/10"
              onClick={() => setPendingRemoval({ row })}
            >
              <ShieldOff className="mr-1 h-3.5 w-3.5" />
              Deactivate role
            </Button>
          )
        },
      },
    ],
    []
  )

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="mr-2 h-6 w-6 animate-spin text-slate-400" />
        <span className="text-slate-400">Loading project users…</span>
      </div>
    )
  }

  return (
    <div className="w-full px-6 py-4">
      <div className="mb-4">
        <h2 className="text-xl font-semibold text-slate-100">Users</h2>
        <p className="mt-1 text-sm text-slate-400">
          Management users assigned to your projects. Removing a role removes
          that role from the user immediately; removing every role removes the
          user from the project.
        </p>
      </div>

      <TableStat summaryRows={summaryRows} />

      {pendingInvitations.length > 0 && (
        <div className="mt-6 overflow-hidden rounded-lg border border-white/10">
          <div className="border-b border-white/10 bg-white/[0.03] px-4 py-3">
            <h3 className="text-sm font-semibold text-slate-200">
              Pending invitations
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              These users have not accepted their invitation yet.
            </p>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-white/[0.02] text-slate-400">
              <tr>
                <th className="px-4 py-2 font-medium">Email</th>
                <th className="px-4 py-2 font-medium">Role</th>
                <th className="px-4 py-2 font-medium">Project</th>
                <th className="px-4 py-2 font-medium">Expires</th>
                <th className="px-4 py-2 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {pendingInvitations.map((invitation) => (
                <tr key={invitation.id} className="border-t border-white/5">
                  <td className="px-4 py-2.5 text-slate-200">{invitation.email}</td>
                  <td className="px-4 py-2.5 text-slate-300">{invitation.role_display}</td>
                  <td className="px-4 py-2.5 text-slate-400">
                    {invitation.project_name || "Company invitation"}
                  </td>
                  <td className={invitation.is_expired ? "px-4 py-2.5 text-red-400" : "px-4 py-2.5 text-slate-400"}>
                    {new Date(invitation.expires_at).toLocaleDateString("en-GB")}
                  </td>
                  <td className="px-4 py-2.5">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={resendingId === invitation.id}
                      onClick={() => handleResend(invitation)}
                      className="h-7 gap-1 border-white/10 px-2 text-xs text-slate-200"
                    >
                      {resendingId === invitation.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <MailCheck className="h-3.5 w-3.5" />
                      )}
                      Resend
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4">
        <AgTable
          rowData={rows}
          columnDefs={columns}
          height="auto"
          suppressCellClickAction
          noRowsText="No management users have been assigned to your projects yet."
        />
      </div>

      <AlertDialog
        open={!!pendingRemoval}
        onOpenChange={(open) => !open && setPendingRemoval(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this role?</AlertDialogTitle>
            <AlertDialogDescription>
              Remove the <strong>{pendingRemoval?.row.role}</strong> role from{" "}
              <strong>{pendingRemoval?.row.name}</strong> on{" "}
              <strong>{pendingRemoval?.row.project}</strong>? Other roles this
              user has on the project will remain.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removing}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={removing}
              onClick={confirmRemoval}
              className="bg-red-600 text-white hover:bg-red-500"
            >
              {removing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Removing…
                </>
              ) : (
                "Remove role"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
