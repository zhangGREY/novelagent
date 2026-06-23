"use client"

import type { QualityRunDto } from "@/lib/api-types"
import { Card, Empty } from "@/components/common/Card"

export function QualityRunsPanel({ runs }: { runs: QualityRunDto[] }) {
  if (runs.length === 0) return <Card title="质量流水线"><Empty text="暂无质量运行记录。" /></Card>
  return (
    <div className="space-y-4">
      {runs.map((run) => {
        const totalTokens = run.steps.reduce((sum, step) => sum + (step.inputTokens || 0) + (step.outputTokens || 0), 0)
        const totalCost = run.steps.reduce((sum, step) => sum + (step.estimatedCost || 0), 0)
        return (
          <Card
            key={run.id}
            title={`第 ${run.chapterNo} 章 · ${run.mode === "scene" ? "场景" : "普通"}质量运行`}
            desc={`${run.status} · ${run.callCount}/${run.callBudget} 次调用 · ${totalTokens.toLocaleString()} tokens · $${totalCost.toFixed(4)}`}
          >
            <div className="overflow-x-auto">
              <div className="flex min-w-max items-stretch gap-2 pb-2">
                {run.steps.map((step) => (
                  <div key={step.id} className="w-44 rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                    <div className="text-xs font-medium text-slate-200">{step.stepType}</div>
                    <div className={`mt-1 text-xs ${step.status === "PASSED" ? "text-emerald-300" : step.status === "FAILED" ? "text-red-300" : "text-cyan-300"}`}>
                      {step.status}
                    </div>
                    <div className="mt-3 space-y-1 text-[11px] text-slate-500">
                      <div>{step.modelName || step.role}</div>
                      <div>{step.durationMs ?? "-"} ms</div>
                      <div>{(step.inputTokens || 0) + (step.outputTokens || 0)} tokens</div>
                      <div>${(step.estimatedCost || 0).toFixed(4)}</div>
                    </div>
                    {step.errorCategory && <div className="mt-2 text-[11px] text-red-300">{step.errorCategory}</div>}
                  </div>
                ))}
              </div>
            </div>
          </Card>
        )
      })}
    </div>
  )
}
