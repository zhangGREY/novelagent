"use client"

import Link from "next/link"
import type { DashboardDto, StateSnapshotEntry, ChapterVersionEntry } from "@/lib/api-types"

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

export function VersionsPanel({ snapshots, versions, dashboard, projectId }: { snapshots: StateSnapshotEntry[]; versions: ChapterVersionEntry[]; dashboard: DashboardDto; projectId: string }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title="状态快照" desc="用于长篇阶段复盘和恢复上下文。">
        {snapshots.length === 0 ? <Empty text="第5章及后续自动节点会生成快照，也可以手动创建。" /> : snapshots.map((snapshot) => (
          <div key={snapshot.id} className="mb-3 rounded-md border border-slate-800 bg-slate-900/60 p-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-slate-100">第 {snapshot.chapterNo} 章：{snapshot.title}</span>
              <span className="text-xs text-slate-500">{snapshot.snapshotType}</span>
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-400">{snapshot.summary}</p>
          </div>
        ))}
      </Card>
      <Card title="当前章节版本" desc="生成、润色、接受、恢复都会产生版本记录。" action={dashboard.currentChapter ? <Link href={`/projects/${projectId}/chapters/${dashboard.currentChapter.chapterNo}`} className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-100 hover:bg-slate-900">打开版本历史</Link> : undefined}>
        {!dashboard.currentChapter ? <Empty text="当前还没有章节。" /> : versions.length === 0 ? <Empty text="当前章节暂无版本记录。" /> : versions.map((version) => (
          <div key={version.id} className="mb-3 rounded-md border border-slate-800 bg-slate-900/60 p-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium text-slate-100">v{version.versionNo}，{version.versionType}</span>
              <span className="text-xs text-slate-500">{formatDate(version.createdAt)}</span>
            </div>
            <p className="mt-2 line-clamp-3 text-slate-400">{version.changeReason || version.source}</p>
          </div>
        ))}
      </Card>
    </div>
  )
}