"use client"

import type { DashboardDto, ForeshadowingItem, EventLogEntry } from "@/lib/api-types"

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

function Empty(props: { text: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-md border border-slate-800 bg-slate-900/60 p-4 text-sm text-slate-400">
      {props.text}
      {props.action && <div className="mt-3">{props.action}</div>}
    </div>
  )
}

function sourceLabel(source?: string, eventType?: string) {
  if (source === "temporal") return "时间态"
  if (source === "event_log") return eventType ? `事件日志 · ${eventType}` : "事件日志"
  if (source === "outline") return "大纲规划"
  return eventType || "未标注"
}

function readText(value: unknown, fallback = "未填写") {
  return typeof value === "string" && value.trim() ? value.trim() : fallback
}

export function StoryHealthPanel({ dashboard, foreshadowing, eventLogs }: { dashboard: DashboardDto; foreshadowing: ForeshadowingItem[]; eventLogs: EventLogEntry[] }) {
  const grouped = {
    OPEN: foreshadowing.filter((item) => item.status === "OPEN"),
    RESOLVED: foreshadowing.filter((item) => item.status === "RESOLVED"),
    ABANDONED: foreshadowing.filter((item) => item.status === "ABANDONED"),
  }
  const conflictEvents = eventLogs.filter((event) => event.eventType.includes("CONFLICT"))
  const conflictEmptyText = conflictEvents.length > 0
    ? "事件日志里有冲突记录，但 Dashboard 暂未聚合，请刷新页面或检查后处理同步。"
    : "当前时间态、事件日志和近期大纲都没有记录冲突。可在大纲页为后续章节补充明确冲突。"
  return (
    <div className="grid gap-5">
      <Card title="故事线指标" desc="追踪冲突是否推进、伏笔是否回收、钩子是否断档。">
        <div className="grid gap-3 md:grid-cols-5">
          <Metric label="活跃冲突" value={dashboard.storyHealth.activeConflictCount} />
          <Metric label="开放伏笔" value={grouped.OPEN.length} />
          <Metric label="已回收伏笔" value={grouped.RESOLVED.length} />
          <Metric label="废弃伏笔" value={grouped.ABANDONED.length} />
          <Metric label="近期缺钩子" value={dashboard.storyHealth.recentMissingHookCount} />
        </div>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="冲突追踪" desc="来自时间态、事件日志和大纲规划，优先显示仍在推进的冲突。">
          {dashboard.storyHealth.activeConflicts.length === 0 ? <Empty text={conflictEmptyText} /> : (
            <div className="space-y-3">
              {dashboard.storyHealth.activeConflicts.slice(0, 12).map((item, index) => (
                <div key={index} className="rounded-md border border-slate-800 bg-slate-900/60 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium text-slate-100">{item.title}</span>
                    <span className="text-xs text-slate-500">
                      {item.chapterNo ? `第 ${item.chapterNo} 章` : "未标章节"} · {sourceLabel(item.source, item.eventType)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-400">{readText(item.detail, readText(item.status, "暂无详情"))}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card title="章节钩子" desc="钩子主要来自大纲字段，后续章节需要承接前一章悬念。">
          <div className="grid gap-3">
            <div className="rounded-md border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-xs text-slate-500">最近钩子</div>
              <p className="mt-2 text-sm leading-6 text-slate-200">{dashboard.storyHealth.latestHook || "暂未记录最近钩子"}</p>
            </div>
            <div className="rounded-md border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-xs text-slate-500">下一章钩子</div>
              <p className="mt-2 text-sm leading-6 text-slate-200">{dashboard.storyHealth.nextOutlineHook || "下一章大纲还没有钩子"}</p>
            </div>
          </div>
        </Card>
      </div>
      <Card title="伏笔追踪" desc="OPEN 是未回收伏笔，数量过多时需要安排回收节奏。">
        <div id="foreshadowing" className="scroll-mt-24" />
        <div className="grid gap-4 lg:grid-cols-3">
          {(["OPEN", "RESOLVED", "ABANDONED"] as const).map((status) => (
            <div key={status}>
              <div className="mb-2 text-sm font-medium text-slate-200">{status === "OPEN" ? "未回收" : status === "RESOLVED" ? "已回收" : "已废弃"} ({grouped[status].length})</div>
              <div className="space-y-2">
                {grouped[status].slice(0, 8).map((item) => (
                  <div key={item.id} className="rounded-md border border-slate-800 bg-slate-900/60 p-3 text-sm">
                    <div className="text-slate-100">{item.content}</div>
                    <div className="mt-1 text-xs text-slate-500">埋设第 {item.createdChapterNo} 章，重要度 {item.importance}{item.expectedResolveChapterNo ? `，预计第 ${item.expectedResolveChapterNo} 章回收` : ""}{item.resolvedChapterNo ? `，已在第 ${item.resolvedChapterNo} 章回收` : ""}</div>
                  </div>
                ))}
                {grouped[status].length === 0 && <Empty text="暂无数据。" />}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
