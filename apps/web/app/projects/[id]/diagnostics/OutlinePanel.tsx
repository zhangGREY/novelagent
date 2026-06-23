"use client"

import Link from "next/link"
import { Card, Metric, Empty } from "@/components/common/Card"
import { statusLabel, readText } from "@/lib/utils"
import type { DashboardDto, OutlineDto, ChapterDto } from "@/lib/api-types"

export function OutlinePanel({ dashboard, outlines, chapters, projectId }: { dashboard: DashboardDto; outlines: OutlineDto[]; chapters: ChapterDto[]; projectId: string }) {
  const chapterByNo = new Map(chapters.map((chapter) => [Number(chapter.chapterNo), chapter]))
  const missing = outlines.filter((outline) => !outline.conflict || !outline.foreshadowing || !outline.hook).slice(0, 12)
  return (
    <div className="grid gap-5">
      <Card title="阶段覆盖" desc="每一批大纲都按规划、正文、接受三个层次检查。">
        <div className="grid gap-3 md:grid-cols-3">
          <Metric label="已规划章节" value={dashboard.outlineProgress.plannedChapterCount} />
          <Metric label="已生成正文" value={dashboard.outlineProgress.generatedChapterCount} />
          <Metric label="已接受章节" value={dashboard.outlineProgress.acceptedChapterCount} />
        </div>
        <div className="mt-5 grid gap-3">
          {dashboard.outlineProgress.stages.map((stage) => {
            const stageTotal = stage.endChapterNo - stage.startChapterNo + 1
            return (
              <div key={stage.startChapterNo} className="rounded-md border border-slate-800 bg-slate-900/60 p-4">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium text-slate-100">第 {stage.startChapterNo}-{stage.endChapterNo} 章</span>
                  <span className={stage.complete ? "text-emerald-300" : "text-amber-300"}>{stage.plannedCount}/{stageTotal} 已规划</span>
                </div>
                <div className="mt-3 h-2 rounded-full bg-slate-800">
                  <div className="h-2 rounded-full bg-indigo-500" style={{ width: `${Math.min(100, Math.round((stage.plannedCount / stageTotal) * 100))}%` }} />
                </div>
                <div className="mt-2 text-xs text-slate-500">正文 {stage.generatedCount} 章，已接受 {stage.acceptedCount} 章，缺大纲 {stage.missingOutlineCount} 章</div>
              </div>
            )
          })}
        </div>
      </Card>
      <Card title="缺项大纲" desc="冲突、伏笔、钩子缺失会直接影响章节生成质量。" action={<Link href={`/projects/${projectId}/outline`} className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-100 hover:bg-slate-900">编辑大纲</Link>}>
        {missing.length === 0 ? (
          <Empty text="当前已规划大纲没有明显缺项。" />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {missing.map((outline) => {
              const chapter = chapterByNo.get(Number(outline.chapterNo))
              return (
                <div key={outline.id} className="rounded-md border border-slate-800 bg-slate-900/60 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="font-medium text-slate-100">第 {outline.chapterNo} 章：{readText(outline.chapterTitle, "未命名")}</div>
                    <span className="text-xs text-slate-500">{chapter ? statusLabel(chapter.status) : "未生成"}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    {!outline.conflict && <span className="rounded bg-amber-500/15 px-2 py-1 text-amber-200">缺冲突</span>}
                    {!outline.foreshadowing && <span className="rounded bg-amber-500/15 px-2 py-1 text-amber-200">缺伏笔</span>}
                    {!outline.hook && <span className="rounded bg-amber-500/15 px-2 py-1 text-amber-200">缺钩子</span>}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}
