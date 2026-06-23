"use client"

import { useState, useMemo } from "react"
import { Card, Empty } from "@/components/common/Card"
import { formatDate } from "@/lib/utils"
import type { AiGenerationLog } from "@/lib/api-types"

type LogFilter = "all" | "success" | "failed"

export function LogsPanel({ logs }: { logs: AiGenerationLog[] }) {
  const [filter, setFilter] = useState<LogFilter>("all")
  const [showCount, setShowCount] = useState(20)

  const filtered = useMemo(() => {
    const result = filter === "all" ? logs : filter === "success" ? logs.filter((l) => l.success) : logs.filter((l) => !l.success)
    return result.slice(0, showCount)
  }, [logs, filter, showCount])

  const failedCount = logs.filter((l) => !l.success).length
  const hasMore = logs.length > showCount || (filter !== "all" && logs.filter((l) => filter === "success" ? l.success : !l.success).length > showCount)

  return (
    <Card title="模型调用日志" desc="失败、耗时、原始返回和解析结果都在这里排查。" action={
      <div className="flex gap-1">
        {([["all", "全部"], ["success", "成功"], ["failed", "失败"]] as [LogFilter, string][]).map(([val, label]) => (
          <button
            key={val}
            onClick={() => { setFilter(val); setShowCount(20) }}
            className={`rounded-md px-2.5 py-1 text-xs ${filter === val ? "bg-slate-700 text-slate-100" : "text-slate-400 hover:text-slate-200"}`}
          >
            {label}{val === "failed" && failedCount > 0 ? ` (${failedCount})` : ""}
          </button>
        ))}
      </div>
    }>
      {logs.length === 0 ? <Empty text="暂无模型调用日志。" /> : filtered.length === 0 ? <Empty text="没有匹配的日志记录。" /> : (
        <div className="space-y-3">
          {filtered.map((log) => (
            <details key={log.id} className="rounded-md border border-slate-800 bg-slate-900/60 p-4">
              <summary className="cursor-pointer list-none">
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                  <span className={log.success ? "font-medium text-emerald-300" : "font-medium text-red-300"}>{log.stage}</span>
                  <span className="text-slate-500">
                    {log.modelName || "未知模型"}，{log.durationMs ?? "-"} ms，
                    {(log.inputTokens || 0) + (log.outputTokens || 0)} tokens，
                    {formatDate(log.createdAt)}
                  </span>
                </div>
                {log.errorMessage && <p className="mt-2 text-sm text-red-200">{log.errorMessage}</p>}
                {log.errorCategory && <p className="mt-1 text-xs text-red-300">错误分类：{log.errorCategory} · 重试 {log.retryCount || 0} 次</p>}
              </summary>
              <div className="mt-4 grid gap-3">
                <pre className="max-h-64 overflow-auto rounded bg-slate-950 p-3 text-xs leading-5 text-slate-300">{log.prompt || "无 prompt"}</pre>
                <pre className="max-h-64 overflow-auto rounded bg-slate-950 p-3 text-xs leading-5 text-slate-300">{log.rawResponse || "无 rawResponse"}</pre>
                <pre className="max-h-64 overflow-auto rounded bg-slate-950 p-3 text-xs leading-5 text-slate-300">{log.parsedResult || "无 parsedResult"}</pre>
              </div>
            </details>
          ))}
          {hasMore && (
            <button onClick={() => setShowCount((c) => c + 20)} className="w-full rounded-md border border-dashed border-slate-700 py-2 text-sm text-slate-400 hover:bg-slate-900 hover:text-slate-200">
              显示更多日志
            </button>
          )}
        </div>
      )}
    </Card>
  )
}
