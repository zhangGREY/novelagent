"use client"

import { useState } from "react"
import { Card, Metric, Empty } from "@/components/common/Card"
import { ConfirmDialog } from "@/components/business/ConfirmDialog"
import { asArray } from "@/lib/utils"
import { api } from "@/lib/api"
import type { DashboardDto, ChapterSummary, StoryEvent, CharacterState, TemporalState } from "@/lib/api-types"

export function MemoryPanel({ dashboard, summaries, events, characterStates, temporalState, projectId, onUpdateEvent, onRefresh }: {
  dashboard: DashboardDto
  summaries: ChapterSummary[]
  events: StoryEvent[]
  characterStates: CharacterState[]
  temporalState: TemporalState | null
  projectId: string
  onUpdateEvent?: (eventId: string, isResolved: boolean) => Promise<void>
  onRefresh?: () => Promise<void>
}) {
  const [confirmTarget, setConfirmTarget] = useState<string | null>(null)
  const [updating, setUpdating] = useState(false)
  const [rebuilding, setRebuilding] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const handleConfirm = async () => {
    if (!confirmTarget || !onUpdateEvent) return
    setUpdating(true)
    try {
      await onUpdateEvent(confirmTarget, true)
      setConfirmTarget(null)
    } finally {
      setUpdating(false)
    }
  }

  const handleRebuildTemporalState = async () => {
    setRebuilding(true)
    try {
      await api.rebuildTemporalState(projectId)
      await onRefresh?.()
    } catch {
      // parent handles error
    } finally {
      setRebuilding(false)
    }
  }

  const handleRefreshCache = async () => {
    setRefreshing(true)
    try {
      await api.refreshLiveStateCache(projectId)
      await onRefresh?.()
    } catch {
      // parent handles error
    } finally {
      setRefreshing(false)
    }
  }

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
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-100">第 {event.chapterNo} 章：{event.title}</span>
                  {event.isResolved && (
                    <span className="inline-flex items-center rounded-full bg-emerald-900/50 px-2 py-0.5 text-xs font-medium text-emerald-400">
                      已解决
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">{event.eventType}</span>
                  {onUpdateEvent && !event.isResolved && (
                    <button
                      onClick={() => setConfirmTarget(event.id)}
                      className="rounded border border-slate-700 px-2 py-0.5 text-xs text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                    >
                      标记已解决
                    </button>
                  )}
                </div>
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-400">{event.description}</p>
            </div>
          ))}
        </Card>
      </div>
      <Card title="人物与时间态" action={
        <div className="flex gap-2">
          <button
            onClick={handleRefreshCache}
            disabled={refreshing}
            className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-100 hover:bg-slate-900 disabled:opacity-50"
          >
            {refreshing ? "刷新中…" : "刷新实时缓存"}
          </button>
          <button
            onClick={handleRebuildTemporalState}
            disabled={rebuilding}
            className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-100 hover:bg-slate-900 disabled:opacity-50"
          >
            {rebuilding ? "重建中…" : "重建时间态"}
          </button>
        </div>
      }>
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

      <ConfirmDialog
        open={!!confirmTarget}
        onOpenChange={(open) => { if (!open) setConfirmTarget(null) }}
        title="标记事件已解决"
        description="确认将此事件标记为已解决？已解决的事件在后续生成中权重会降低。"
        variant="warning"
        confirmLabel="确认"
        onConfirm={handleConfirm}
      />
    </div>
  )
}
