"use client"

import type { AiGenerationLog } from "@/lib/api-types"

function Card(props: { title: string; desc?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-5">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-100">{props.title}</h2>
          {props.desc && <p className="mt-1 text-sm leading-6 text-slate-400">{props.desc}</p>}
        </div>
        {props.action}
      </div>
      {props.children}
    </section>
  )
}

function Empty(props: { text: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-md border border-slate-800 bg-slate-900/60 p-4 text-sm text-slate-400">
      {props.text}
      {props.action && <div className="mt-3">{props.action}</div>}
    </div>
  )
}

function formatDate(value?: string) {
  if (!value) return "未记录"
  return new Date(value).toLocaleString("zh-CN", { hour12: false })
}

export function LogsPanel({ logs }: { logs: AiGenerationLog[] }) {
  return (
    <Card title="模型调用日志" desc="失败、耗时、原始返回和解析结果都在这里排查。">
      {logs.length === 0 ? <Empty text="暂无模型调用日志。" /> : (
        <div className="space-y-3">
          {logs.map((log) => (
            <details key={log.id} className="rounded-md border border-slate-800 bg-slate-900/60 p-4">
              <summary className="cursor-pointer list-none">
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                  <span className={log.success ? "font-medium text-emerald-300" : "font-medium text-red-300"}>{log.stage}</span>
                  <span className="text-slate-500">{log.modelName || "未知模型"}，{log.durationMs ?? "-"} ms，{formatDate(log.createdAt)}</span>
                </div>
                {log.errorMessage && <p className="mt-2 text-sm text-red-200">{log.errorMessage}</p>}
              </summary>
              <div className="mt-4 grid gap-3">
                <pre className="max-h-64 overflow-auto rounded bg-slate-950 p-3 text-xs leading-5 text-slate-300">{log.prompt || "无 prompt"}</pre>
                <pre className="max-h-64 overflow-auto rounded bg-slate-950 p-3 text-xs leading-5 text-slate-300">{log.rawResponse || "无 rawResponse"}</pre>
                <pre className="max-h-64 overflow-auto rounded bg-slate-950 p-3 text-xs leading-5 text-slate-300">{log.parsedResult || "无 parsedResult"}</pre>
              </div>
            </details>
          ))}
        </div>
      )}
    </Card>
  )
}
