"use client"

import { useState, useMemo } from "react"
import { Card, Metric, Empty } from "@/components/common/Card"
import { ConfirmDialog } from "@/components/business/ConfirmDialog"
import type { DashboardDto, ForeshadowingItem as ForeshadowingItemDto } from "@/lib/api-types"

const STATUS_LABELS: Record<string, string> = { OPEN: "开放", RESOLVED: "已回收", ABANDONED: "已废弃" }
const STATUS_COLORS: Record<string, string> = { OPEN: "text-amber-400", RESOLVED: "text-emerald-400", ABANDONED: "text-slate-500" }
const STATUS_ACTION: Record<string, { label: string; nextStatus: string }[]> = {
  OPEN: [{ label: "标记已回收", nextStatus: "RESOLVED" }, { label: "标记已废弃", nextStatus: "ABANDONED" }],
  RESOLVED: [{ label: "重新打开", nextStatus: "OPEN" }],
  ABANDONED: [{ label: "重新打开", nextStatus: "OPEN" }],
}
const INITIAL_SHOW_COUNT = 5

export function StoryHealthPanel({ dashboard, foreshadowing, onUpdateForeshadowing }: {
  dashboard: DashboardDto
  foreshadowing: ForeshadowingItemDto[]
  onUpdateForeshadowing?: (itemId: string, status: string) => Promise<void>
}) {
  const [confirmTarget, setConfirmTarget] = useState<{ itemId: string; status: string } | null>(null)
  const [updating, setUpdating] = useState(false)
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())

  const storyHealth = dashboard.storyHealth
  const foreshadowingItems = foreshadowing || []

  const grouped = useMemo(() => {
    const map = new Map<string, ForeshadowingItemDto[]>()
    for (const item of foreshadowingItems) {
      const list = map.get(item.status) || []
      list.push(item)
      map.set(item.status, list)
    }
    return map
  }, [foreshadowingItems])

  const handleConfirm = async () => {
    if (!confirmTarget || !onUpdateForeshadowing) return
    setUpdating(true)
    try {
      await onUpdateForeshadowing(confirmTarget.itemId, confirmTarget.status)
      setConfirmTarget(null)
    } finally {
      setUpdating(false)
    }
  }

  const toggleGroup = (status: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(status)) next.delete(status)
      else next.add(status)
      return next
    })
  }

  return (
    <div className="grid gap-5">
      <Card title="故事健康" desc="长期健康指标，帮助发现伏笔遗忘、节奏单调等问题。">
        <div className="grid gap-3 md:grid-cols-5">
          <Metric label="开放伏笔" value={storyHealth.openForeshadowing.length} />
          <Metric label="已回收伏笔" value={storyHealth.resolvedForeshadowingCount} />
          <Metric label="已废弃伏笔" value={storyHealth.abandonedForeshadowingCount} />
          <Metric label="缺钩子" value={storyHealth.recentMissingHookCount} />
          <Metric label="缺冲突" value={storyHealth.recentMissingConflictCount} />
        </div>
      </Card>

      <Card title="伏笔管理" desc="追踪和管理故事中的伏笔线索。">
        {foreshadowingItems.length === 0 ? (
          <Empty text="暂无伏笔。接受章节后系统会自动提取伏笔。" />
        ) : (
          <div className="space-y-4">
            {["OPEN", "RESOLVED", "ABANDONED"].map((status) => {
              const items = grouped.get(status) || []
              if (items.length === 0) return null
              const isExpanded = expandedGroups.has(status)
              const displayItems = isExpanded ? items : items.slice(0, INITIAL_SHOW_COUNT)
              const hasMore = items.length > INITIAL_SHOW_COUNT

              return (
                <div key={status}>
                  <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                    <span className={STATUS_COLORS[status]}>●</span>
                    <span>{STATUS_LABELS[status]}</span>
                    <span className="text-xs text-slate-500">({items.length})</span>
                  </div>
                  <div className="space-y-2">
                    {displayItems.map((item) => (
                      <div key={item.id} className="flex items-start gap-3 rounded-md border border-slate-800 bg-slate-900/60 p-3 text-sm">
                        <div className="flex-1">
                          <div className="font-medium text-slate-100">{item.content}</div>
                          <div className="mt-1 text-xs text-slate-400">第 {item.createdChapterNo} 章埋设{item.expectedResolveChapterNo ? ` · 第 ${item.expectedResolveChapterNo} 章回收` : ""}</div>
                          {item.purpose && <p className="mt-1 text-xs text-slate-500">{item.purpose}</p>}
                        </div>
                        {onUpdateForeshadowing && STATUS_ACTION[status]?.map((action) => (
                          <button
                            key={action.nextStatus}
                            onClick={() => setConfirmTarget({ itemId: item.id, status: action.nextStatus })}
                            className="shrink-0 rounded border border-slate-700 px-2 py-0.5 text-xs text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                          >
                            {action.label}
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                  {hasMore && (
                    <button
                      onClick={() => toggleGroup(status)}
                      className="mt-2 text-xs text-blue-400 hover:text-blue-300"
                    >
                      {isExpanded ? `收起 (${items.length - INITIAL_SHOW_COUNT} 项)` : `显示更多 (还有 ${items.length - INITIAL_SHOW_COUNT} 项)`}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={!!confirmTarget}
        onOpenChange={(open) => { if (!open) setConfirmTarget(null) }}
        title="确认操作"
        description="确认更改此伏笔的状态？此操作会影响后续章节的生成逻辑。"
        variant="warning"
        confirmLabel="确认"
        onConfirm={handleConfirm}
      />
    </div>
  )
}
