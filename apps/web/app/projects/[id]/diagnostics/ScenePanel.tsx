"use client"

import { useState, useCallback } from "react"
import Link from "next/link"
import { Card, Metric, Empty } from "@/components/common/Card"
import { formatDate } from "@/lib/utils"
import { api } from "@/lib/api"
import { ChevronDown, ChevronRight, Loader2 } from "lucide-react"
import type { DashboardDto, ScenePlan, SceneLoopRun, SceneDetail } from "@/lib/api-types"

export function ScenePanel({ dashboard, plans, runs, projectId }: { dashboard: DashboardDto; plans: ScenePlan[]; runs: SceneLoopRun[]; projectId: string }) {
  const chapterNo = dashboard.sceneSummary.chapterNo
  const [expandedScene, setExpandedScene] = useState<number | null>(null)
  const [sceneDetail, setSceneDetail] = useState<SceneDetail | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  const toggleSceneDetail = useCallback(async (sceneNo: number) => {
    if (expandedScene === sceneNo) {
      setExpandedScene(null)
      setSceneDetail(null)
      return
    }
    setExpandedScene(sceneNo)
    setLoadingDetail(true)
    try {
      const detail = await api.getSceneDetail(projectId, chapterNo, sceneNo)
      setSceneDetail(detail)
    } catch {
      setSceneDetail(null)
    } finally {
      setLoadingDetail(false)
    }
  }, [projectId, chapterNo, expandedScene])

  return (
    <div className="grid gap-5">
      <Card title="场景生成状态" desc="适合第一章、高潮章、战斗章、反转章等复杂章节。" action={<Link href={`/projects/${projectId}/chapters/${chapterNo}`} className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-100 hover:bg-slate-900">打开章节场景区</Link>}>
        <div className="grid gap-3 md:grid-cols-6">
          <Metric label="规划场景" value={dashboard.sceneSummary.plannedScenes} />
          <Metric label="已写场景" value={dashboard.sceneSummary.draftedScenes} />
          <Metric label="完成场景" value={dashboard.sceneSummary.completedScenes} />
          <Metric label="修复场景" value={dashboard.sceneSummary.repairedScenes} />
          <Metric label="失败场景" value={dashboard.sceneSummary.failedScenes} />
          <Metric label="已合成" value={dashboard.sceneSummary.composed ? "是" : "否"} />
        </div>
      </Card>
      <Card title="场景计划">
        {plans.length === 0 ? <Empty text="当前章节还没有场景计划。可在章节详情页生成场景级章节。" /> : (
          <div className="grid gap-3">
            {plans.map((plan) => (
              <div key={plan.id} className="rounded-md border border-slate-800 bg-slate-900/60">
                <button
                  onClick={() => toggleSceneDetail(plan.sceneNo)}
                  className="flex w-full items-start gap-2 p-4 text-left hover:bg-slate-800/40"
                >
                  {expandedScene === plan.sceneNo
                    ? <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    : <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  }
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-3">
                      <div className="font-medium text-slate-100">场景 {plan.sceneNo}：{plan.sceneTitle}</div>
                      <span className="text-xs text-slate-500">{plan.status}</span>
                    </div>
                    <p className="mt-1 text-sm leading-6 text-slate-400">{plan.sceneGoal}</p>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-500">
                      <span>冲突：{plan.conflict || "未填写"}</span>
                      <span>钩子：{plan.hookRequirement || "未填写"}</span>
                    </div>
                  </div>
                </button>
                {expandedScene === plan.sceneNo && (
                  <div className="border-t border-slate-800 px-4 pb-4 pt-3">
                    {loadingDetail ? (
                      <div className="flex items-center gap-2 text-sm text-slate-400">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        加载场景详情…
                      </div>
                    ) : sceneDetail ? (
                      <div className="space-y-3 text-sm">
                        {sceneDetail.draft && (
                          <div>
                            <div className="mb-1 text-xs font-medium text-slate-300">草稿内容</div>
                            <div className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-md border border-slate-800 bg-slate-950 p-3 text-xs leading-5 text-slate-300">
                              {sceneDetail.draft.content}
                            </div>
                          </div>
                        )}
                        {sceneDetail.validations && sceneDetail.validations.length > 0 && (
                          <div>
                            <div className="mb-1 text-xs font-medium text-slate-300">验证结果</div>
                            <div className="rounded-md border border-slate-800 bg-slate-950 p-3 text-xs leading-5 text-slate-400">
                              通过：{sceneDetail.validations[sceneDetail.validations.length - 1].goalAchieved ? "✅" : "❌"}
                              <span className="ml-2">综合分：{sceneDetail.validations[sceneDetail.validations.length - 1].overallScore}</span>
                            </div>
                          </div>
                        )}
                        {!sceneDetail.draft && !sceneDetail.validations?.length && (
                          <div className="text-xs text-slate-500">此场景暂无草稿或验证记录。</div>
                        )}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500">加载场景详情失败。</div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card title="循环记录">
        {runs.length === 0 ? <Empty text="场景循环生成后，这里会记录完成数、修复数和失败数。" /> : runs.map((run) => (
          <div key={run.id} className="mb-3 rounded-md border border-slate-800 bg-slate-900/60 p-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-100">{run.status}</span>
              <span className="text-xs text-slate-500">{formatDate(run.startedAt)}</span>
            </div>
            <div className="mt-2 text-slate-400">总数 {run.totalScenes}，完成 {run.completedScenes}，修复 {run.repairedScenes}，失败 {run.failedScenes}</div>
            {run.errorMessage && <div className="mt-2 text-red-200">{run.errorMessage}</div>}
          </div>
        ))}
      </Card>
    </div>
  )
}
