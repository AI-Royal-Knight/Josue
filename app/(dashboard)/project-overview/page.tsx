"use client"

import { useRef, useCallback, useEffect, useState } from "react"
import type { ColDef, GridApi } from "ag-grid-community"
import { AgTable } from "@/components/common/AgTable"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import TableStat from "@/components/common/table-stat"
import { Button } from "@/components/ui/button"
import { Download } from "lucide-react"
import { getMyProjects, getProjectFinancialBreakdown, type FinancialBreakdownRow } from "@/lib/api/project-admin"
import type { ProjectItem } from "@/constants/projects"


function gbp(value: number, currency = "GBP"): string {
  return value.toLocaleString("en-GB", { style: "currency", currency })
}

function GreenCell({ value, currency }: { value: number; currency?: string }) {
  return <span className="text-green-400">{gbp(value, currency)}</span>
}
function RedCell({ value, currency }: { value: number; currency?: string }) {
  return <span className="text-red-500">{gbp(value, currency)}</span>
}
function OrangeCell({ value, currency }: { value: number; currency?: string }) {
  return <span className="text-orange-400">{gbp(value, currency)}</span>
}
function DefaultCell({ value, currency }: { value: number; currency?: string }) {
  return <span>{gbp(value, currency)}</span>
}

const columns: ColDef<FinancialBreakdownRow>[] = [
  {
    headerName: "#",
    valueGetter: (params) => (params.node?.rowIndex ?? 0) + 1,
    minWidth: 60,
    maxWidth: 70,
    pinned: "left" as const,
    cellStyle: { fontWeight: 600, color: "#94a3b8" },
    sortable: false,
    filter: false,
  },
  {
    headerName: "Period (Month)",
    field: "period",
    minWidth: 220,
    pinned: "left" as const,
    cellStyle: { fontWeight: 600 },
  },
  {
    headerName: "Application Value",
    field: "projectValue",
    headerClass: "text-green-500",
    minWidth: 170,
    cellRenderer: (params: { value: number; data?: FinancialBreakdownRow }) => <GreenCell value={params.value} currency={params.data?.currency} />,
  },
  {
    headerName: "Total Spent",
    field: "totalSpent",
    headerClass: "text-green-500",
    minWidth: 150,
    valueGetter: (params) => {
      const data = params.data as FinancialBreakdownRow
      return (
        data.labourTarget +
        data.overspend +
        data.poCalledOff +
        data.managementPrelims +
        data.loadingAndClearing +
        data.plantHire +
        data.proformaNR
      )
    },
    cellRenderer: (params: { value: number; data?: FinancialBreakdownRow }) => <GreenCell value={params.value} currency={params.data?.currency} />,
  },
  {
    headerName: "Labour Target",
    field: "labourTarget",
    headerClass: "text-green-400",
    minWidth: 150,
    cellRenderer: (params: { value: number; data?: FinancialBreakdownRow }) => <GreenCell value={params.value} currency={params.data?.currency} />,
  },
  {
    headerName: "Overspend",
    field: "overspend",
    headerClass: "text-red-500",
    minWidth: 140,
    cellRenderer: (params: { value: number; data?: FinancialBreakdownRow }) => <RedCell value={params.value} currency={params.data?.currency} />,
  },
  {
    headerName: "Unclaimed",
    field: "unclaimed",
    headerClass: "text-green-400",
    minWidth: 140,
    cellRenderer: (params: { value: number; data?: FinancialBreakdownRow }) => <GreenCell value={params.value} currency={params.data?.currency} />,
  },
  {
    headerName: "Money on Hold",
    field: "moneyOnHold",
    headerClass: "text-red-500",
    minWidth: 150,
    cellRenderer: (params: { value: number; data?: FinancialBreakdownRow }) => <RedCell value={params.value} currency={params.data?.currency} />,
  },
  {
    headerName: "PO Called Off",
    field: "poCalledOff",
    headerClass: "text-green-500",
    minWidth: 150,
    cellRenderer: (params: { value: number; data?: FinancialBreakdownRow }) => <GreenCell value={params.value} currency={params.data?.currency} />,
  },
  {
    headerName: "Loading & Clearing",
    field: "loadingAndClearing",
    headerClass: "text-green-500",
    minWidth: 170,
    cellRenderer: (params: { value: number; data?: FinancialBreakdownRow }) => <GreenCell value={params.value} currency={params.data?.currency} />,
  },
  {
    headerName: "Management Prelims",
    field: "managementPrelims",
    headerClass: "text-green-500",
    minWidth: 180,
    cellRenderer: (params: { value: number; data?: FinancialBreakdownRow }) => <GreenCell value={params.value} currency={params.data?.currency} />,
  },
  {
    headerName: "Plant Hire",
    field: "plantHire",
    headerClass: "text-green-500",
    minWidth: 140,
    cellRenderer: (params: { value: number; data?: FinancialBreakdownRow }) => <GreenCell value={params.value} currency={params.data?.currency} />,
  },
  {
    headerName: "Proforma NR",
    field: "proformaNR",
    headerClass: "text-red-500",
    minWidth: 150,
    cellRenderer: (params: { value: number; data?: FinancialBreakdownRow }) => <RedCell value={params.value} currency={params.data?.currency} />,
  },
  {
    headerName: "Variation Value",
    field: "variationValue",
    headerClass: "text-orange-400",
    minWidth: 160,
    cellRenderer: (params: { value: number; data?: FinancialBreakdownRow }) => <OrangeCell value={params.value} currency={params.data?.currency} />,
  },
  {
    headerName: "Variation Labour Value",
    field: "variationLabourValue",
    headerClass: "text-orange-400",
    minWidth: 190,
    cellRenderer: (params: { value: number; data?: FinancialBreakdownRow }) => <OrangeCell value={params.value} currency={params.data?.currency} />,
  },
  {
    headerName: "Variation Labour Target",
    field: "variationLabourTarget",
    headerClass: "text-orange-400",
    minWidth: 200,
    cellRenderer: (params: { value: number; data?: FinancialBreakdownRow }) => <OrangeCell value={params.value} currency={params.data?.currency} />,
  },
  {
    headerName: "Variation PO Called Off",
    field: "variationPoCalledOff",
    headerClass: "text-orange-400",
    minWidth: 200,
    cellRenderer: (params: { value: number; data?: FinancialBreakdownRow }) => <OrangeCell value={params.value} currency={params.data?.currency} />,
  },
  {
    headerName: "Variation Claimed",
    field: "variationClaimed",
    headerClass: "text-orange-400",
    minWidth: 170,
    cellRenderer: (params: { value: number; data?: FinancialBreakdownRow }) => <OrangeCell value={params.value} currency={params.data?.currency} />,
  },
]

function fmt(value: number | string | undefined, currency = "GBP"): string {
  if (value === undefined || value === null) return gbp(0, currency)
  let num: number;
  if (typeof value === "string") {
    const cleaned = value.replace(/[^0-9.-]+/g, "");
    num = parseFloat(cleaned);
  } else {
    num = value as number;
  }
  if (isNaN(num)) return gbp(0, currency)
  return num.toLocaleString("en-GB", { style: "currency", currency })
}

export default function Page() {
  const gridApiRef = useRef<GridApi<FinancialBreakdownRow> | null>(null)
  const [projects, setProjects] = useState<ProjectItem[]>([])
  const [selectedId, setSelectedId] = useState<string>("")
  const [loading, setLoading] = useState(true)
  const [breakdownData, setBreakdownData] = useState<FinancialBreakdownRow[]>([])
  const [totalPoRaised, setTotalPoRaised] = useState<number>(0)
  const [loadingBreakdown, setLoadingBreakdown] = useState(false)

  useEffect(() => {
    const load = async () => {
      try {
        const result = await getMyProjects()
        setProjects(result.projects)
        if (result.projects.length > 0) {
          setSelectedId(result.projects[0].id)
        }
      } catch (err) {
        console.error("Failed to load projects:", err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  useEffect(() => {
    if (selectedId) {
      setLoadingBreakdown(true)
      getProjectFinancialBreakdown(selectedId)
        .then((res) => {
          setBreakdownData(res.breakdown)
          setTotalPoRaised(res.totalPoRaised)
        })
        .catch((err) => console.error("Failed to fetch breakdown:", err))
        .finally(() => setLoadingBreakdown(false))
    } else {
      setBreakdownData([])
    }
  }, [selectedId])

  const selectedProject = projects.find((p) => p.id === selectedId)

  const handleDownload = useCallback(() => {
    if (!gridApiRef.current) return
    const rows: FinancialBreakdownRow[] = []
    gridApiRef.current.forEachNode((node) => {
      if (node.data) rows.push(node.data)
    })

    const exportableColumns = columns.filter((c) => c.field && !c.hide)
    const csvEscape = (value: unknown) => {
      const text = value === null || value === undefined ? "" : String(value)
      return `"${text.replaceAll('"', '""')}"`
    }

    const headers = exportableColumns
      .map((c) => csvEscape(c.headerName || String(c.field || "")))
      .join(",")

    const body = rows
      .map((row) =>
        exportableColumns
          .map((c) => {
            if (!c.field) return csvEscape("")
            if (c.field === "totalSpent") {
              const total =
                row.labourTarget +
                row.overspend +
                row.poCalledOff +
                row.managementPrelims +
                row.loadingAndClearing +
                row.plantHire +
                row.proformaNR
              return csvEscape(gbp(total, selectedProject?.currency))
            }
            return csvEscape((row as unknown as Record<string, unknown>)[String(c.field)])
          })
          .join(",")
      )
      .join("\n")

    const csv = [headers, body].join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = `financial-breakdown-${new Date().toISOString().slice(0, 10)}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }, [selectedProject?.currency])

  return (
    <div className="w-full p-6">
      <h2 className="mb-4">Project Overview</h2>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <Select value={selectedId} onValueChange={setSelectedId}>
            <SelectTrigger className="w-[240px] border-white/10 bg-slate-900">
              <SelectValue placeholder={loading ? "Loading projects…" : "Select Project"} />
            </SelectTrigger>
            <SelectContent className="border-white/10 bg-slate-900">
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.projectName}
                </SelectItem>
              ))}
              {!loading && projects.length === 0 && (
                <SelectItem value="none" disabled>
                  No projects available
                </SelectItem>
              )}
            </SelectContent>
          </Select>
        </div>
        <div>
          {selectedProject ? (
            <>
              <h2 className="text-2xl font-semibold">{selectedProject.projectName}</h2>
              <p className="text-sm text-muted-foreground">
                {selectedProject.jobCode}
                {selectedProject.address ? ` • ${selectedProject.address}` : ""}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              {loading ? "Loading…" : "Select a project to view details"}
            </p>
          )}
        </div>
      </div>

      <div className="flex w-full flex-col gap-6 md:flex-row md:items-start md:justify-start">
        <TableStat
          summaryRows={[
            { label: "Project Value", value: selectedProject ? fmt(selectedProject.projectValue, selectedProject.currency) : "—" },
            { label: "Material Estimate", value: selectedProject ? fmt(selectedProject.materialEstimate, selectedProject.currency) : "—" },
            { label: "Labour Estimate", value: selectedProject ? fmt(selectedProject.labourEstimate, selectedProject.currency) : "—" },
            { label: "Prelims Estimate", value: selectedProject ? fmt(selectedProject.prelimsEstimate, selectedProject.currency) : "—" },
            { label: "Estimate Profit", value: selectedProject ? fmt(selectedProject.estimateProfit, selectedProject.currency) : "—" },
            { label: "Total Project Value", value: fmt(breakdownData.reduce((acc, r) => acc + r.projectValue, 0), selectedProject?.currency) },
            {
              label: "Total Spend", value: fmt(breakdownData.reduce((acc, r) => {
                const rowSpend = r.labourTarget + r.overspend + r.poCalledOff + r.managementPrelims + r.loadingAndClearing + r.plantHire + r.proformaNR;
                return acc + rowSpend;
              }, 0), selectedProject?.currency)
            },
          ]}
        />
        <TableStat
          summaryRows={[
            { label: "Total PO Raised", value: fmt(totalPoRaised, selectedProject?.currency) },
            { label: "Proforma NR", value: selectedProject ? fmt(selectedProject.proformaNr, selectedProject.currency) : "—", valueColor: "red" },
            { label: "Total Unclaimed", value: selectedProject ? fmt(selectedProject.totalUnclaimed, selectedProject.currency) : "—", valueColor: "green" },
            { label: "Total Overspend", value: selectedProject ? fmt(selectedProject.totalOverspend, selectedProject.currency) : "—", valueColor: "red" },
          ]}
        />
        <TableStat
          summaryRows={[
            { label: "Variations Value", value: fmt(breakdownData.reduce((acc, r) => acc + r.variationValue, 0), selectedProject?.currency) },
            { label: "Variation Labour value", value: fmt(breakdownData.reduce((acc, r) => acc + r.variationLabourValue, 0), selectedProject?.currency) },
            { label: "Variation Labour target", value: fmt(breakdownData.reduce((acc, r) => acc + r.variationLabourTarget, 0), selectedProject?.currency) },
            { label: "Variations Total PO", value: fmt(breakdownData.reduce((acc, r) => acc + r.variationPoCalledOff, 0), selectedProject?.currency) },
            { label: "Variations Claimed", value: fmt(breakdownData.reduce((acc, r) => acc + r.variationClaimed, 0), selectedProject?.currency), valueColor: "red" },
          ]}
        />
      </div>

      <div className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-medium">Financial Breakdown</h3>
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownload}
            className="flex items-center gap-2"
          >
            <Download className="h-4 w-4" />
            Download CSV
          </Button>
        </div>
        <AgTable
          loading={loadingBreakdown}
          rowData={breakdownData}
          columnDefs={columns}
          height="auto"
          suppressCellClickAction
          onGridReady={(api) => {
            gridApiRef.current = api
          }}
          defaultColDef={{
            minWidth: 160,
          }}
        />
      </div>
    </div>
  )
}
