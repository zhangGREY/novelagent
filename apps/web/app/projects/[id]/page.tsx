"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import type { ReactNode } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { api, apiFetch } from "@/lib/api"
import { cleanText } from "@/lib/display"
import type { DashboardDto, DashboardRiskDto as DashboardRisk, NextBestAction, ProjectDto as Project } from "@novel-agent/shared"
import { STATUS_ACTION_LABELS as STATUS_LABEL } from "@novel-agent/shared"
import { Card, Metric } from '@/components/common/Card'
import { formatDate, statusLabel, getErrorMessage } from '@/lib/utils'

const ACTION_LABELS: Record<string, string> = {
  CONFIGURE_MODEL: "配置模型",
  GENERATE_CONCEPTS: "生成创意方案",
  SELECT_CONCEPT: "选择创意方案",
  GENERATE_SETTING: "生成世界观",
  GENERATE_CHARACTERS: "生成人物卡",
  GENERATE_OUTLINE: "生成大纲",
  EXTEND_OUTLINE: "扩展后续大纲",
  GENERATE_CHAPTER: "生成当前章节",
  GENERATE_NEXT_CHAPTER: "生成下一章",
  REVIEW_CHAPTER: "自检当前章节",
  POLISH_CHAPTER: "润色当前章节",
  ACCEPT_CHAPTER: "接受并写入记忆",
  RETRY_POST_PROCESS: "重试记忆写入",
  RECOVER_WORKFLOW_STATE: "恢复流程状态",
}

const DIAGNOSTIC_TABS = [
  { key: "status", title: "状态总览", desc: "项目、章节、记忆、场景状态", href: "status" },
  { key: "outline", title: "大纲进度", desc: "30章阶段、缺冲突/伏笔/钩子", href: "outline" },
  { key: "quality", title: "质量风险", desc: "自检分、经验分、张力趋势", href: "quality" },
  { key: "story", title: "故事线健康", desc: "冲突、伏笔、钩子追踪", href: "story" },
  { key: "memory", title: "记忆写入", desc: "摘要、事件、人物状态、时间态", href: "memory" },
  { key: "scene", title: "场景生成", desc: "场景计划、校验、修复、合成", href: "scene" },
  { key: "logs", title: "模型日志", desc: "prompt、原始返回、解析结果", href: "logs" },
  { key: "versions", title: "版本快照", desc: "章节版本、状态快照、恢复记录", href: "versions" },
  { key: "knowledge", title: "知识建议", desc: "规则、设定、阶段目标补充", href: "knowledge" },
]

function riskClass(level: DashboardRisk["level"]) {
  if (level === "danger") return "border-red-500/40 bg-red-500/10 text-red-100"
  if (level === "warning") return "border-amber-400/40 bg-amber-400/10 text-amber-100"
  return "border-sky-400/35 bg-sky-400/10 text-sky-100"
}

function StatusRow(props: { label: string; value?: string; tone?: "good" | "warn" | "bad" }) {
  const color = props.tone === "bad" ? "text-red-300" : props.tone === "warn" ? "text-amber-300" : props.tone === "good" ? "text-emerald-300" : "text-slate-100"
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-800 py-2 last:border-b-0">
      <span className="text-sm text-slate-400">{props.label}</span>
      <span className={"text-right text-sm font-medium " + color}>{props.value || "未生成"}</span>
    </div>
  )
}

function OutlineSignal(props: { label: string; value?: string }) {
  return (
    <div className="rounded-md border border-slate-800 bg-slate-950/50 p-3">
      <div className="text-xs font-medium text-slate-400">{props.label}</div>
      <p className="mt-1 text-sm leading-6 text-slate-200">{props.value || "未填写"}</p>
    </div>
  )
}

function diagnosticsHref(projectId: string, tab: string) {
  return `/projects/${projectId}/diagnostics?tab=${tab}`
}

export default function ProjectDashboardPage() {
  const params = useParams()
  const router = useRouter()
  const id = String(params.id)
  const [dashboard, setDashboard] = useState<DashboardDto | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [busyAction, setBusyAction] = useState("")
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [dashboardData, projectList] = await Promise.all([api.getProjectDashboard(id), api.listProjects()])
      setDashboard(dashboardData)
      setProjects(projectList)
    } catch (err: unknown) {
      setError(getErrorMessage(err, "加载项目工作台失败"))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { load() }, [load])

  const canUseModel = Boolean(dashboard?.model.ready)

  const resetToStage = async (targetStage: string, label: string) => {
    if (!confirm(label + "将清除所有下游数据，确定？")) return
    setBusyAction(label)
    setError("")
    try {
      await apiFetch("/projects/" + id + "/reset-to-stage", {
        method: "POST",
        body: JSON.stringify({ targetStage }),
      })
      await load()
    } catch (err: unknown) {
      setError(getErrorMessage(err, label + "失败"))
    } finally {
      setBusyAction("")
    }
  }

  // Determine available rollback actions based on current status
  const rollbackActions = useMemo(() => {
    if (!dashboard) return []
    const status = dashboard.project.status
    const actions: { targetStage: string; label: string }[] = []
    if (["OUTLINE_GENERATED"].includes(status)) {
      actions.push({ targetStage: "CHARACTER_GENERATED", label: "回退到人物已生成" })
      actions.push({ targetStage: "SETTING_GENERATED", label: "回退到世界观已生成" })
      actions.push({ targetStage: "CONCEPT_SELECTED", label: "回退到创意已选择" })
      actions.push({ targetStage: "CONCEPT_GENERATED", label: "回退到创意已生成" })
    }
    if (["CHARACTER_GENERATED"].includes(status)) {
      actions.push({ targetStage: "SETTING_GENERATED", label: "回退到世界观已生成" })
      actions.push({ targetStage: "CONCEPT_SELECTED", label: "回退到创意已选择" })
      actions.push({ targetStage: "CONCEPT_GENERATED", label: "回退到创意已生成" })
    }
    if (["SETTING_GENERATED"].includes(status)) {
      actions.push({ targetStage: "CONCEPT_SELECTED", label: "回退到创意已选择" })
      actions.push({ targetStage: "CONCEPT_GENERATED", label: "回退到创意已生成" })
    }
    if (["CONCEPT_SELECTED"].includes(status)) {
      actions.push({ targetStage: "CONCEPT_GENERATED", label: "回退到创意已生成" })
    }
    return actions
  }, [dashboard])

  const runAction = async (label: string, fn: () => Promise<unknown>, redirectTo?: string) => {
    setBusyAction(label)
    setError("")
    try {
      await fn()
      if (redirectTo) {
        router.push(redirectTo)
        return
      }
      await load()
    } catch (err: unknown) {
      setError(getErrorMessage(err, label + "失败"))
    } finally {
      setBusyAction("")
    }
  }

  const generateChapter = (mode: "normal" | "scene") => {
    if (!dashboard) return
    const chapterNo = dashboard.generationMode.chapterNo
    const label = mode === "scene" ? "场景级生成章节" : "普通生成章节"
    return runAction(label, () =>
      apiFetch("/projects/" + id + "/chapters/generate", {
        method: "POST",
        body: JSON.stringify({ chapterNo, mode: mode === "scene" ? "scene" : "chapter" }),
      }),
    )
  }

  const performAction = (action: NextBestAction) => {
    if (!dashboard) return
    if (action.route) {
      router.push(action.route)
      return
    }
    const chapterNo = dashboard.currentChapter?.chapterNo || dashboard.generationMode.chapterNo
    switch (action.type) {
      case "CONFIGURE_MODEL":
        router.push("/settings")
        return
      case "GENERATE_CONCEPTS":
        return runAction(action.label, () => apiFetch("/projects/" + id + "/concepts/generate", { method: "POST" }))
      case "SELECT_CONCEPT":
        router.push(`/projects/${id}/concepts`)
        return
      case "GENERATE_SETTING":
        return runAction(action.label, () => apiFetch("/projects/" + id + "/settings/generate", { method: "POST" }))
      case "GENERATE_CHARACTERS":
        return runAction(action.label, () => apiFetch("/projects/" + id + "/characters/generate", { method: "POST" }))
      case "GENERATE_OUTLINE":
        return runAction(action.label, () => apiFetch("/projects/" + id + "/outlines/generate", { method: "POST" }))
      case "EXTEND_OUTLINE":
        return runAction(action.label, () => api.extendOutlines(id, action.payload as any))
      case "GENERATE_CHAPTER":
        return generateChapter(dashboard.generationMode.recommendedMode)
      case "GENERATE_NEXT_CHAPTER":
        return runAction(action.label, () => api.generateNextChapter(id, dashboard.generationMode.recommendedMode === 'scene' ? 'scene' : 'chapter'))
      case "REVIEW_CHAPTER":
        return runAction(action.label, () => apiFetch("/projects/" + id + "/chapters/" + chapterNo + "/review", { method: "POST" }))
      case "POLISH_CHAPTER":
        return runAction(action.label, () => apiFetch("/projects/" + id + "/chapters/" + chapterNo + "/polish", { method: "POST" }))
      case "ACCEPT_CHAPTER":
        return runAction(action.label, () => apiFetch("/projects/" + id + "/chapters/" + chapterNo + "/accept", { method: "POST" }))
      case "RETRY_POST_PROCESS":
        return runAction(action.label, () => api.retryPostProcess(id, chapterNo))
      case "RECOVER_WORKFLOW_STATE":
        return runAction(action.label, () => api.recoverWorkflowState(id))
      default:
        return load()
    }
  }

  const progressStops = useMemo(
    () => ["开局", "初期成长", "世界扩大", "中段推进", "中后段", "后期升级", "完结收束"],
    [],
  )

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-950 px-6 py-10 text-slate-100">
        <div className="mx-auto max-w-7xl rounded-lg border border-slate-800 bg-slate-900 p-8">
          <div className="h-5 w-48 animate-pulse rounded bg-slate-800" />
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <div className="h-40 animate-pulse rounded bg-slate-800/70" />
            <div className="h-40 animate-pulse rounded bg-slate-800/70" />
            <div className="h-40 animate-pulse rounded bg-slate-800/70" />
          </div>
        </div>
      </main>
    )
  }

  if (!dashboard) {
    return (
      <main className="min-h-screen bg-slate-950 px-6 py-10 text-slate-100">
        <div className="mx-auto max-w-3xl rounded-lg border border-red-500/40 bg-red-500/10 p-8">
          <h1 className="text-xl font-semibold">工作台加载失败</h1>
          <p className="mt-2 text-sm text-red-100">{error || "未能读取项目数据。"}</p>
          <button onClick={load} className="mt-5 rounded-md bg-red-500 px-4 py-2 text-sm text-white">重新加载</button>
        </div>
      </main>
    )
  }

  const primaryDisabled = busyAction !== "" || !dashboard.nextAction.enabled || (!canUseModel && dashboard.nextAction.type !== "CONFIGURE_MODEL")
  const projectTitle = cleanText(dashboard.project.title, "未命名项目")
  const nextOutline = dashboard.previews.nextOutline
  const postProcessLabel = dashboard.memoryHealth.postProcessStatus === "FAILED" ? "失败" : dashboard.memoryHealth.postProcessStatus === "READY" ? "正常" : "未生成"

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="border-b border-slate-800 bg-slate-950/95 px-6 py-4">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>长篇创作总控台</span>
              <span className="rounded-full bg-slate-800 px-2 py-1">{statusLabel(dashboard.project.status)}</span>
              <span className={dashboard.model.ready ? "rounded-full bg-emerald-500/15 px-2 py-1 text-emerald-200" : "rounded-full bg-red-500/15 px-2 py-1 text-red-200"}>
                {dashboard.model.ready ? "模型可用" : "模型未配置"}
              </span>
              <span className="rounded-full bg-slate-800 px-2 py-1">当前第 {dashboard.longformProgress.currentChapterNo} 章</span>
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal">{projectTitle}</h1>
            {dashboard.project.preferences && Object.keys(dashboard.project.preferences).length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
                {(dashboard.project.preferences as Record<string, any>).emotionalTone && <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-violet-200">{(dashboard.project.preferences as Record<string, any>).emotionalTone}</span>}
                {(dashboard.project.preferences as Record<string, any>).pacingPreference && <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-cyan-200">{(dashboard.project.preferences as Record<string, any>).pacingPreference}</span>}
                {(dashboard.project.preferences as Record<string, any>).moralAlignment && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-200">{(dashboard.project.preferences as Record<string, any>).moralAlignment}</span>}
                {(dashboard.project.preferences as Record<string, any>).relationshipFocus && <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-rose-200">{(dashboard.project.preferences as Record<string, any>).relationshipFocus}</span>}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={dashboard.project.id}
              onChange={(event) => router.push("/projects/" + event.target.value)}
              className="h-10 rounded-md border border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 outline-none focus:border-indigo-400"
            >
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {cleanText(project.title, "未命名项目") + " | " + statusLabel(project.status)}
                </option>
              ))}
            </select>
            <Link href="/" className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-900">新建项目</Link>
            <Link href="/projects" className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-900">项目列表</Link>
            <a href={api.exportChaptersUrl(id)} download className="rounded-md border border-emerald-500/50 px-3 py-2 text-sm text-emerald-100 hover:bg-emerald-500/10">下载章节合集</a>
            <Link href="/settings" className="rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-950 hover:bg-white">模型设置</Link>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-6 py-6">
        {error && <div className="mb-5 rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">{error}</div>}

        <div className="grid gap-5 xl:grid-cols-[300px_minmax(0,1fr)_340px]">
          <Card title="状态总览" subtitle="点击查看流程状态、异常原因和允许动作。" href={diagnosticsHref(id, "status")}>
            <StatusRow label="项目流程" value={statusLabel(dashboard.project.status)} tone={dashboard.project.status === "FAILED" ? "bad" : "good"} />
            <StatusRow label="当前阶段" value={statusLabel(dashboard.statusMatrix.currentStage)} />
            <StatusRow label="章节状态" value={statusLabel(dashboard.statusMatrix.currentChapterStatus)} />
            <StatusRow label="记忆写入" value={postProcessLabel} tone={postProcessLabel === "失败" ? "bad" : "good"} />
            <StatusRow label="长期记忆" value={dashboard.memoryHealth.hasLiveStateCache ? "已建立" : "接受后生成"} />
            <StatusRow label="场景生成" value={dashboard.sceneSummary.composed ? "已合成" : dashboard.sceneSummary.plannedScenes > 0 ? "进行中" : "未规划"} />
            {rollbackActions.length > 0 && (
              <div className="mt-4 border-t border-slate-800 pt-3">
                <div className="text-xs font-medium text-amber-300 mb-2">阶段回退（章节生成前可用）</div>
                <div className="flex flex-wrap gap-2">
                  {rollbackActions.map((action) => (
                    <button
                      key={action.targetStage}
                      onClick={() => resetToStage(action.targetStage, action.label)}
                      disabled={busyAction !== ""}
                      className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs text-amber-200 hover:bg-amber-500/20 transition disabled:opacity-50"
                    >
                      {action.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="text-slate-400">500章进度</span>
                <span className="text-slate-200">{dashboard.longformProgress.completionPercent}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-800">
                <div className="h-2 rounded-full bg-indigo-500" style={{ width: dashboard.longformProgress.completionPercent + "%" }} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {progressStops.map((stop) => (
                  <span key={stop} className={"rounded-full px-3 py-1 text-xs " + (dashboard.longformProgress.currentPhase === stop ? "bg-indigo-500 text-white" : "bg-slate-800 text-slate-400")}>
                    {stop}
                  </span>
                ))}
              </div>
            </div>
          </Card>

          <Card title="当前章节主操作" subtitle="每次只推进一个关键动作，避免跳过自检、润色和接受。">
            <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-5">
              <div className="text-sm text-indigo-200">推荐下一步</div>
              <div className="mt-2 text-2xl font-semibold">{dashboard.nextAction.label}</div>
              <p className="mt-2 text-sm leading-6 text-slate-300">{dashboard.nextAction.description}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  onClick={() => performAction(dashboard.nextAction)}
                  disabled={primaryDisabled}
                  className="rounded-md bg-indigo-500 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
                >
                  {busyAction === dashboard.nextAction.label ? "处理中..." : ACTION_LABELS[dashboard.nextAction.type] || dashboard.nextAction.label}
                </button>
                {dashboard.nextAction.type === "GENERATE_CHAPTER" && (
                  <>
                    <button onClick={() => generateChapter("normal")} disabled={busyAction !== "" || !canUseModel} className="rounded-md border border-slate-700 px-4 py-2.5 text-sm text-slate-100 hover:bg-slate-900 disabled:text-slate-500">普通生成</button>
                    <button onClick={() => generateChapter("scene")} disabled={busyAction !== "" || !canUseModel} className="rounded-md border border-cyan-500/50 px-4 py-2.5 text-sm text-cyan-100 hover:bg-cyan-500/10 disabled:text-slate-500">场景级生成</button>
                  </>
                )}
                {dashboard.nextAction.type === "GENERATE_NEXT_CHAPTER" && (
                  <>
                    <button onClick={() => runAction("普通生成下一章", () => api.generateNextChapter(id, 'chapter'))} disabled={busyAction !== "" || !canUseModel} className="rounded-md border border-slate-700 px-4 py-2.5 text-sm text-slate-100 hover:bg-slate-900 disabled:text-slate-500">普通生成</button>
                    <button onClick={() => runAction("场景级生成下一章", () => api.generateNextChapter(id, 'scene'))} disabled={busyAction !== "" || !canUseModel} className="rounded-md border border-cyan-500/50 px-4 py-2.5 text-sm text-cyan-100 hover:bg-cyan-500/10 disabled:text-slate-500">场景级生成</button>
                  </>
                )}
                {dashboard.secondaryActions.map((item) => (
                  <button key={item.type} onClick={() => performAction(item)} className="rounded-md border border-slate-700 px-4 py-2.5 text-sm text-slate-200 hover:bg-slate-900">
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-4">
                <div className="text-sm font-medium text-slate-200">{dashboard.generationMode.label}</div>
                <div className="mt-2 space-y-2 text-sm text-slate-400">
                  {dashboard.generationMode.reasons.map((reason) => <p key={reason}>{reason}</p>)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-4">
                <div className="text-sm font-medium text-slate-200">当前章节</div>
                <p className="mt-2 text-sm text-slate-400">
                  {dashboard.currentChapter ? `第 ${dashboard.currentChapter.chapterNo} 章 | ${dashboard.currentChapter.title}` : "尚未生成章节"}
                </p>
                {dashboard.currentChapter && (
                  <Link href={`/projects/${id}/chapters/${dashboard.currentChapter.chapterNo}`} className="mt-3 inline-flex rounded-md bg-slate-800 px-3 py-2 text-sm text-slate-100 hover:bg-slate-700">打开章节详情</Link>
                )}
              </div>
            </div>
          </Card>

          <Card title="质量风险" subtitle="点击查看自检、经验评分、张力和风险明细。" href={diagnosticsHref(id, "quality")}>
            <div className="grid grid-cols-2 gap-3">
              <Metric label={dashboard.qualityRisk.reviewScoreSource === 'polished' ? '优化版自检分' : '自检分'} value={dashboard.qualityRisk.effectiveReviewScore ?? dashboard.qualityRisk.reviewScore ?? "未自检"} />
              <Metric label="经验分" value={dashboard.qualityRisk.experienceScore ?? "未评估"} />
              <Metric label="张力值" value={dashboard.qualityRisk.tensionScore ?? "未生成"} />
              <Metric label="开放伏笔" value={dashboard.qualityRisk.openForeshadowingCount} />
            </div>
            <div className="mt-5 space-y-3">
              {dashboard.risks.length === 0 ? (
                <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-100">暂无高优先级风险，可以继续推进。</div>
              ) : (
                dashboard.risks.slice(0, 4).map((risk) => (
                  <div key={risk.title} className={"rounded-md border p-3 text-sm " + riskClass(risk.level)}>
                    <div className="font-medium">{risk.title}</div>
                    <div className="mt-1 text-xs leading-5 opacity-90">{risk.description}</div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <Card title="大纲进度" subtitle="点击查看30章阶段、缺项筛选和扩展建议。" href={diagnosticsHref(id, "outline")}>
            <div className="grid grid-cols-3 gap-3">
              <Metric label="已规划" value={dashboard.outlineProgress.plannedChapterCount} />
              <Metric label="已生成" value={dashboard.outlineProgress.generatedChapterCount} />
              <Metric label="已接受" value={dashboard.outlineProgress.acceptedChapterCount} />
            </div>
            <div className="mt-4 space-y-3">
              {dashboard.outlineProgress.stages.slice(0, 3).map((stage) => (
                <div key={stage.startChapterNo} className="rounded-md border border-slate-800 bg-slate-900/70 p-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-100">第 {stage.startChapterNo}-{stage.endChapterNo} 章</span>
                    <span className={stage.complete ? "text-emerald-300" : "text-amber-300"}>{stage.plannedCount}/30</span>
                  </div>
                  <div className="mt-2 h-1.5 rounded-full bg-slate-800">
                    <div className="h-1.5 rounded-full bg-indigo-500" style={{ width: Math.min(100, Math.round((stage.plannedCount / 30) * 100)) + "%" }} />
                  </div>
                </div>
              ))}
            </div>
            {!dashboard.outlineProgress.nextOutlineReady && (
              <div className="mt-4 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-100">第 {dashboard.outlineProgress.nextChapterNo} 章缺少大纲。</div>
            )}
          </Card>

          <Card title="故事线健康" subtitle="点击查看冲突、伏笔和钩子追踪。" href={diagnosticsHref(id, "story")}>
            <div className="grid grid-cols-3 gap-3">
              <Metric label="活跃冲突" value={dashboard.storyHealth.activeConflictCount} />
              <Metric label="已回收伏笔" value={dashboard.storyHealth.resolvedForeshadowingCount} />
              <Metric label="废弃伏笔" value={dashboard.storyHealth.abandonedForeshadowingCount} />
            </div>
            <div className="mt-4 grid gap-2">
              <OutlineSignal label="下一章钩子" value={dashboard.storyHealth.nextOutlineHook} />
              <OutlineSignal label="最近钩子" value={dashboard.storyHealth.latestHook} />
            </div>
            <div className="mt-4 rounded-md border border-slate-800 bg-slate-900/70 p-3 text-sm">
              <div className="font-medium text-slate-200">近期大纲缺口</div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs text-slate-400">
                <div>缺冲突：{dashboard.storyHealth.recentMissingConflictCount}</div>
                <div>缺伏笔：{dashboard.storyHealth.recentMissingForeshadowingCount}</div>
                <div>缺钩子：{dashboard.storyHealth.recentMissingHookCount}</div>
              </div>
            </div>
          </Card>

          <Card title="记忆写入" subtitle="点击查看摘要、事件、人物状态、伏笔和时间态。" href={diagnosticsHref(id, "memory")}>
            <div className="grid grid-cols-2 gap-3">
              <Metric label="章节摘要" value={dashboard.memoryHealth.summaryCount} />
              <Metric label="故事事件" value={dashboard.memoryHealth.eventCount} />
              <Metric label="人物状态" value={dashboard.memoryHealth.characterStateCount} />
              <Metric label="版本记录" value={dashboard.memoryHealth.chapterVersionCount} />
              <Metric label="快照" value={dashboard.memoryHealth.snapshotCount} hint={dashboard.memoryHealth.lastSnapshotChapter ? "最近第 " + dashboard.memoryHealth.lastSnapshotChapter + " 章" : undefined} />
              <Metric label="实时缓存" value={dashboard.memoryHealth.hasLiveStateCache ? "已建立" : "未建立"} />
            </div>
            <p className="mt-4 rounded-md border border-slate-800 bg-slate-900/70 p-3 text-sm text-slate-400">
              {dashboard.memoryHealth.emptyReason || "长期记忆已可用于后续章节上下文。"}
            </p>
          </Card>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <Card title="下一章大纲" subtitle="生成正文前确认目标、事件、冲突、伏笔和钩子。" href={`/projects/${id}/outline`}>
            {nextOutline ? (
              <div className="space-y-3">
                <div className="rounded-md border border-slate-800 bg-slate-900/70 p-3">
                  <div className="font-medium text-slate-100">第 {nextOutline.chapterNo} 章 | {nextOutline.chapterTitle}</div>
                  <p className="mt-2 text-sm leading-6 text-slate-400">{nextOutline.chapterGoal || "未填写章节目标"}</p>
                </div>
                <OutlineSignal label="主要事件" value={nextOutline.mainEvent} />
                <OutlineSignal label="冲突" value={nextOutline.conflict} />
                <OutlineSignal label="伏笔" value={nextOutline.foreshadowing} />
                <OutlineSignal label="钩子" value={nextOutline.hook} />
              </div>
            ) : (
              <p className="rounded-md border border-slate-800 bg-slate-900/70 p-3 text-sm text-slate-500">下一章还没有大纲。扩展后续大纲后，这里会显示章节目标、冲突、伏笔和钩子。</p>
            )}
          </Card>

          <Card title="诊断入口" subtitle="每个板块都可以进入详情，定位问题并处理。">
            <div className="grid gap-2">
              {DIAGNOSTIC_TABS.map((tab) => (
                <Link key={tab.key} href={diagnosticsHref(id, tab.href)} className="rounded-md border border-slate-800 bg-slate-900 px-3 py-2 hover:bg-slate-800">
                  <div className="text-sm font-medium text-slate-100">{tab.title}</div>
                  <div className="mt-1 text-xs text-slate-500">{tab.desc}</div>
                </Link>
              ))}
            </div>
          </Card>

          <Card title="最近 AI 日志" subtitle="点击查看 prompt、原始返回和解析结果。" href={diagnosticsHref(id, "logs")}>
            {dashboard.previews.latestLogs.length === 0 ? (
              <p className="text-sm text-slate-500">暂无生成日志。</p>
            ) : (
              <div className="space-y-2">
                {dashboard.previews.latestLogs.map((log) => (
                  <div key={log.id} className="rounded-md border border-slate-800 bg-slate-900/70 p-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className={log.success ? "text-emerald-300" : "text-red-300"}>{log.stage}</span>
                      <span className="text-slate-500">{formatDate(log.createdAt)}</span>
                    </div>
                    {log.errorMessage && <div className="mt-1 text-red-200">{log.errorMessage}</div>}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </main>
  )
}
