"use client"

import Link from "next/link"
import { Card, Metric } from "@/components/common/Card"
import { statusLabel } from "@/lib/utils"
import { AlertTriangle } from "lucide-react"
import type { DashboardDto } from "@/lib/api-types"

export function StatusPanel({ dashboard, projectId }: { dashboard: DashboardDto; projectId: string }) {
  const postProcessFailed = dashboard.memoryHealth.postProcessStatus === "FAILED"

  const rows: [string, string, string][] = [
    ["项目流程", statusLabel(dashboard.statusMatrix.projectStatus), ""],
    ["当前阶段", statusLabel(dashboard.statusMatrix.currentStage), ""],
    ["章节状态", statusLabel(dashboard.statusMatrix.currentChapterStatus), ""],
    ["后处理状态", postProcessFailed ? "失败" : dashboard.memoryHealth.postProcessStatus === "READY" ? "正常" : "未生成", postProcessFailed ? "text-red-400" : dashboard.memoryHealth.postProcessStatus === "READY" ? "text-emerald-400" : ""],
    ["长期记忆", dashboard.memoryHealth.hasLiveStateCache ? "已建立实时缓存" : "接受章节后生成", dashboard.memoryHealth.hasLiveStateCache ? "text-emerald-400" : ""],
    ["场景生成", dashboard.sceneSummary.composed ? "已合成" : dashboard.sceneSummary.plannedScenes > 0 ? "进行中" : "未规划", dashboard.sceneSummary.composed ? "text-emerald-400" : ""],
  ]

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
      <Card title="流程状态矩阵" desc="用于判断当前项目卡在哪一步，以及为什么下一步是当前推荐动作。">
        {/* Post-process failed warning */}
        {postProcessFailed && dashboard.currentChapter && (
          <div className="mb-4 flex items-start gap-3 rounded-lg border border-red-500/40 bg-red-500/10 p-4">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
            <div className="flex-1">
              <p className="text-sm font-medium text-red-300">后处理失败</p>
              <p className="mt-1 text-xs text-red-200/80">最新章节的记忆管线写入失败，可以在章节详情页重试。</p>
            </div>
            <Link
              href={`/projects/${projectId}/chapters/${dashboard.currentChapter.chapterNo}`}
              className="shrink-0 rounded-md border border-red-500/40 px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-500/20"
            >
              重试后处理
            </Link>
          </div>
        )}

        <div className="divide-y divide-slate-800">
          {rows.map(([label, value, colorClass]) => (
            <div key={label} className="flex items-center justify-between gap-4 py-3 text-sm">
              <span className="text-slate-400">{label}</span>
              <span className={`text-right font-medium ${colorClass || "text-slate-100"}`}>{value}</span>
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
