"use client"

import Link from "next/link"
import type { DashboardDto, ScenePlan, SceneLoopRun } from "@/lib/api-types"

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

function formatDate(value?: string) {
  if (!value) return "未记录"
  return new Date(value).toLocaleString("zh-CN", { hour12: false })
}

export function ScenePanel({ dashboard, plans, runs, projectId }: { dashboard: DashboardDto; plans: ScenePlan[]; runs: SceneLoopRun[]; projectId: string }) {
  const chapterNo = dashboard.sceneSummary.chapterNo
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
          <div className="grid gap-3 md:grid-cols-2">
            {plans.map((plan) => (
              <div key={plan.id} className="rounded-md border border-slate-800 bg-slate-900/60 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="font-medium text-slate-100">场景 {plan.sceneNo}：{plan.sceneTitle}</div>
                  <span className="text-xs text-slate-500">{plan.status}</span>
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-400">{plan.sceneGoal}</p>
                <div className="mt-3 grid gap-2 text-xs text-slate-500">
                  <span>冲突：{plan.conflict || "未填写"}</span>
                  <span>钩子：{plan.hookRequirement || "未填写"}</span>
                </div>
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
