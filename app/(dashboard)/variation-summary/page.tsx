"use client"

import { useState } from "react"
import SelectProject from "@/components/shared/select-project"
import VariationSummaryView from "@/app/(dashboard)/monthly-application/_components/VariationSummaryView"

export default function VariationSummaryPage() {
  const [projectId, setProjectId] = useState("")

  const hasProject = Boolean(projectId) && projectId !== "all" && projectId !== "none"

  return (
    <div className="w-full space-y-6 p-6">
      <div>
        <h2 className="mb-4 text-2xl font-semibold">Variation Summary</h2>
        <SelectProject value={projectId} onChange={setProjectId} />
      </div>

      {hasProject ? (
        <VariationSummaryView projectId={projectId} />
      ) : (
        <div className="rounded-lg border border-white/10 bg-white/[0.02] px-6 py-10 text-center text-sm text-slate-400">
          Select a project to view its variation summary.
        </div>
      )}
    </div>
  )
}
