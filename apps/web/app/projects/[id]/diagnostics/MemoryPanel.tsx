"use client"

import type { DashboardDto, ChapterSummary, StoryEvent, CharacterState, TemporalState } from "@/lib/api-types"
import { api } from "@/lib/api"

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

function asArray<T = unknown>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[]
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

export function MemoryPanel({ dashboard, summaries, events, characterStates, temporalState, projectId }: { dashboard: DashboardDto; summaries: ChapterSummary[]; events: StoryEvent[]; characterStates: CharacterState[]; temporalState: TemporalState | null; projectId: string }) {
  return (
    <div className="grid gap-5">
      <Card title="记忆写入状态" desc="接受章节后，后处理会把正文变成后续生成可用的长期记忆。">
        <div className="grid gap-3 md:grid-cols-6">
          <Metric label="章节摘要" value={dashboard.memoryHealth.summaryCount} />
          <Metric label="故事事件" value={dashboard.memoryHealth.eventCount} />
          <Metric label="人物状态" value={dashboard.memoryHealth.characterStateCount} />
          <Metric label="开放伏笔" value={dashboard.memoryHealth.openForeshadowingCount} />
          <Metric label="快照" value={dashboard.memoryHealth.snapshotCount} />
          <Metric label="版本" value={dashboard.memoryHealth.chapterVersionCount} />
        </div>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="最近章节摘要">
          {summaries.length === 0 ? <Empty text="接受章节后生成章节摘要。" /> : summaries.slice(-6).reverse().map((summary) => (
            <div key={summary.id} className="mb-3 rounded-md border border-slate-800 bg-slate-900/60 p-3">
              <div className="text-sm font-medium text-slate-100">第 {summary.chapterNo} 章：{summary.title || "未命名"}</div>
              <p className="mt-2 text-sm leading-6 text-slate-400">{summary.summary}</p>
            </div>
          ))}
        </Card>
        <Card title="最近故事事件">
          {events.length === 0 ? <Empty text="接受章节后生成事件日志。" /> : events.slice(-8).reverse().map((event) => (
            <div key={event.id} className="mb-3 rounded-md border border-slate-800 bg-slate-900/60 p-3">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="font-medium text-slate-100">第 {event.chapterNo} 章：{event.title}</span>
                <span className="text-xs text-slate-500">{event.eventType}</span>
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-400">{event.description}</p>
            </div>
          ))}
        </Card>
      </div>
      <Card title="人物与时间态" action={<button onClick={() => api.refreshLiveStateCache(projectId)} className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-100 hover:bg-slate-900">刷新实时缓存</button>}>
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <div className="mb-2 text-sm font-medium text-slate-200">最新人物状态</div>
            {characterStates.length === 0 ? <Empty text="接受章节后生成主要人物状态。" /> : characterStates.map((state) => (
              <div key={state.id} className="mb-2 rounded-md border border-slate-800 bg-slate-900/60 p-3 text-sm">
                <div className="font-medium text-slate-100">{state.characterName}</div>
                <div className="mt-1 text-slate-500">{state.currentGoal || state.emotionalState || "暂无目标/状态"}</div>
              </div>
            ))}
          </div>
          <div>
            <div className="mb-2 text-sm font-medium text-slate-200">时间态摘要</div>
            {!temporalState ? <Empty text="接受章节后建立时间态。" /> : (
              <div className="rounded-md border border-slate-800 bg-slate-900/60 p-3 text-sm leading-6 text-slate-400">
                <div>当前章节：第 {temporalState.currentChapterNo} 章</div>
                <div>活跃冲突：{asArray(temporalState.activeConflicts).length}</div>
                <div>活跃伏笔：{asArray(temporalState.activeForeshadowing).length}</div>
                <div>活跃人物：{asArray(temporalState.activeCharacters).length}</div>
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  )
}
