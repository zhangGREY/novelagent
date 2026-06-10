"use client"

import Link from "next/link"
import { STATUS_ACTION_LABELS as STATUS_LABEL } from "@novel-agent/shared"
import type { DashboardDto } from "@/lib/api-types"

function statusLabel(status?: string) {
  return status ? STATUS_LABEL[status] || status : "未生成"
}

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

function Metric(props: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-md border border-slate-800 bg-slate-900/70 p-3">
      <div className="text-xs text-slate-500">{props.label}</div>
      <div className="mt-1 text-xl font-semibold text-slate-100">{props.value}</div>
      {props.hint && <div className="mt-1 text-xs leading-5 text-slate-500">{props.hint}</div>}
    </div>
  )
}

export function StatusPanel({ dashboard, projectId }: { dashboard: DashboardDto; projectId: string }) {
  const rows: [string, string][] = [
    ["项目流程", statusLabel(dashboard.statusMatrix.projectStatus)],
    ["当前阶段", statusLabel(dashboard.statusMatrix.currentStage)],
    ["章节状态", statusLabel(dashboard.statusMatrix.currentChapterStatus)],
    ["后处理状态", dashboard.memoryHealth.postProcessStatus === "FAILED" ? "失败" : dashboard.memoryHealth.postProcessStatus === "READY" ? "正常" : "未生成"],
    ["长期记忆", dashboard.memoryHealth.hasLiveStateCache ? "已建立实时缓存" : "接受章节后生成"],
    ["场景生成", dashboard.sceneSummary.composed ? "已合成" : dashboard.sceneSummary.plannedScenes > 0 ? "进行中" : "未规划"],
  ]
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
      <Card title="流程状态矩阵" desc="用于判断当前项目卡在哪一步，以及为什么下一步是当前推荐动作。">
        <div className="divide-y divide-slate-800">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-4 py-3 text-sm">
              <span className="text-slate-400">{label}</span>
              <span className="text-right font-medium text-slate-100">{value}</span>
            </div>
          ))}
        </div>
      </Card>
      <Card title="推荐下一步" desc={dashboard.nextAction.description}>
        <div className="text-2xl font-semibold text-slate-100">{dashboard.nextAction.label}</div>
        <div className="mt-5 grid gap-2">
          <Link href={`/projects/${projectId}`} className="rounded-md bg-indigo-500 px-4 py-2 text-center text-sm font-medium text-white hover:bg-indigo-400">返回工作台执行</Link>
          {dashboard.currentChapter && (
            <Link href={`/projects/${projectId}/chapters/${dashboard.currentChapter.chapterNo}`} className="rounded-md border border-slate-700 px-4 py-2 text-center text-sm text-slate-100 hover:bg-slate-900">打开当前章节</Link>
          )}
        </div>
      </Card>
    </div>
  )
}
