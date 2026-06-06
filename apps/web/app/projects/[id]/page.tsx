"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import type { ReactNode } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { api, apiFetch } from "@/lib/api"
import type { DashboardDto, DashboardRisk, NextBestAction, Project } from "@/lib/types"

const STATUS_LABEL: Record<string, string> = {
  INIT: "待开始",
  FAILED: "生成失败",
  CONCEPT_GENERATING: "创意生成中",
  CONCEPT_GENERATED: "待选择创意",
  CONCEPT_SELECTED: "创意已选择",
  SETTING_GENERATING: "世界观生成中",
  SETTING_GENERATED: "世界观已完成",
  CHARACTER_GENERATING: "人物生成中",
  CHARACTER_GENERATED: "人物已完成",
  OUTLINE_GENERATING: "大纲生成中",
  OUTLINE_GENERATED: "大纲已完成",
  CHAPTER_GENERATING: "章节生成中",
  CHAPTER_GENERATED: "待自检",
  CHAPTER_REVIEWING: "自检中",
  CHAPTER_REVIEWED: "待润色",
  CHAPTER_POLISHING: "润色中",
  CHAPTER_POLISHED: "待接受",
  CHAPTER_POST_PROCESSING: "记忆写入中",
  CHAPTER_POST_PROCESSING_FAILED: "记忆写入失败",
  READY_FOR_NEXT_CHAPTER: "可生成下一章",
  BATCH_GENERATING: "批量生成中",
  FINAL: "已接受",
}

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

function statusLabel(status?: string) {
  return status ? STATUS_LABEL[status] || status : "未生成"
}

function riskClass(level: DashboardRisk["level"]) {
  if (level === "danger") return "border-red-500/40 bg-red-500/10 text-red-100"
  if (level === "warning") return "border-amber-400/40 bg-amber-400/10 text-amber-100"
  return "border-sky-400/35 bg-sky-400/10 text-sky-100"
}

function formatDate(value?: string) {
  if (!value) return "未记录"
  return new Date(value).toLocaleString("zh-CN", { hour12: false })
}

function Panel(props: { title: string; subtitle?: string; children: ReactNode; className?: string }) {
  return (
    <section className={"rounded-lg border border-slate-800 bg-slate-950/70 p-5 " + (props.className || "")}>
      <div className="mb-4">
        <h2 className="text-base font-semibold text-slate-100">{props.title}</h2>
        {props.subtitle && <p className="mt-1 text-sm text-slate-400">{props.subtitle}</p>}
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
      {props.hint && <div className="mt-1 text-xs text-slate-500">{props.hint}</div>}
    </div>
  )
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
    } catch (err: any) {
      setError(err.message || "加载项目工作台失败")
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const canUseModel = Boolean(dashboard?.model.ready)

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
    } catch (err: any) {
      setError(err.message || label + "失败")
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
        setError("请在下方创意方案中选择一个方向。")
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
        return runAction(action.label, () => api.generateNextChapter(id))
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
    () => [
      { label: "开局", max: 10 },
      { label: "初期成长", max: 50 },
      { label: "世界扩大", max: 100 },
      { label: "中段推进", max: 200 },
      { label: "中后段", max: 300 },
      { label: "后期升级", max: 450 },
      { label: "完结收束", max: 500 },
    ],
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
  const projectTitle = dashboard.project.title || "未命名项目"
  const nextOutline = dashboard.previews.nextOutline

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
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal">{projectTitle}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={dashboard.project.id}
              onChange={(event) => router.push("/projects/" + event.target.value)}
              className="h-10 rounded-md border border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 outline-none focus:border-indigo-400"
            >
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {(project.title || "未命名项目") + " · " + statusLabel(project.status)}
                </option>
              ))}
            </select>
            <Link href="/" className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-900">新建项目</Link>
            <Link href="/projects" className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-900">项目列表</Link>
            <Link href="/settings" className="rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-950 hover:bg-white">模型设置</Link>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-6 py-6">
        {error && (
          <div className="mb-5 rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">
            {error}
          </div>
        )}

        <div className="grid gap-5 xl:grid-cols-[300px_minmax(0,1fr)_340px]">
          <Panel title="状态总览" subtitle="这里显示项目、章节、记忆和场景四条状态线。">
            <StatusRow label="项目流程" value={dashboard.statusMatrix.projectStatusLabel} tone={dashboard.project.status === "FAILED" ? "bad" : "good"} />
            <StatusRow label="当前阶段" value={statusLabel(dashboard.statusMatrix.currentStage)} />
            <StatusRow label="章节状态" value={dashboard.statusMatrix.currentChapterStatusLabel} />
            <StatusRow label="记忆写入" value={dashboard.statusMatrix.postProcessStatus} tone={dashboard.statusMatrix.postProcessStatus === "失败" ? "bad" : "good"} />
            <StatusRow label="长期记忆" value={dashboard.statusMatrix.memoryStatus} />
            <StatusRow label="场景生成" value={dashboard.statusMatrix.sceneStatus} />

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="text-slate-400">500 章进度</span>
                <span className="text-slate-200">{dashboard.longformProgress.completionPercent}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-800">
                <div className="h-2 rounded-full bg-indigo-500" style={{ width: dashboard.longformProgress.completionPercent + "%" }} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {progressStops.map((stop) => (
                  <span key={stop.label} className={"rounded-full px-3 py-1 text-xs " + (dashboard.longformProgress.currentPhase === stop.label ? "bg-indigo-500 text-white" : "bg-slate-800 text-slate-400")}>
                    {stop.label}
                  </span>
                ))}
              </div>
            </div>
          </Panel>

          <Panel title="当前章节主操作" subtitle="每次只推进一个关键动作，避免跳过自检、润色和接受。">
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
                    <button onClick={() => generateChapter("normal")} disabled={busyAction !== "" || !canUseModel} className="rounded-md border border-slate-700 px-4 py-2.5 text-sm text-slate-100 hover:bg-slate-900 disabled:text-slate-500">
                      普通生成
                    </button>
                    <button onClick={() => generateChapter("scene")} disabled={busyAction !== "" || !canUseModel} className="rounded-md border border-cyan-500/50 px-4 py-2.5 text-sm text-cyan-100 hover:bg-cyan-500/10 disabled:text-slate-500">
                      场景级生成
                    </button>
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
                  {dashboard.generationMode.reasons.map((reason) => (
                    <p key={reason}>{reason}</p>
                  ))}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-4">
                <div className="text-sm font-medium text-slate-200">当前章节</div>
                <p className="mt-2 text-sm text-slate-400">
                  {dashboard.currentChapter ? `第 ${dashboard.currentChapter.chapterNo} 章 · ${dashboard.currentChapter.title}` : "尚未生成章节"}
                </p>
                {dashboard.currentChapter && (
                  <Link href={`/projects/${id}/chapters/${dashboard.currentChapter.chapterNo}`} className="mt-3 inline-flex rounded-md bg-slate-800 px-3 py-2 text-sm text-slate-100 hover:bg-slate-700">
                    打开章节详情
                  </Link>
                )}
              </div>
            </div>
          </Panel>

          <Panel title="质量与风险" subtitle="影响能否继续长篇推进的信号会显示在这里。">
            <div className="grid grid-cols-2 gap-3">
              <Metric label="自检分" value={dashboard.qualityRisk.reviewScore ?? "未自检"} />
              <Metric label="经验分" value={dashboard.qualityRisk.experienceScore ?? "未评估"} />
              <Metric label="张力值" value={dashboard.qualityRisk.tensionScore ?? "未生成"} />
              <Metric label="开放伏笔" value={dashboard.qualityRisk.openForeshadowingCount} />
            </div>
            <div className="mt-5 space-y-3">
              {dashboard.risks.length === 0 ? (
                <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-100">暂无高优先级风险，可以继续推进。</div>
              ) : (
                dashboard.risks.map((risk) => (
                  <div key={risk.title} className={"rounded-md border p-3 text-sm " + riskClass(risk.level)}>
                    <div className="font-medium">{risk.title}</div>
                    <div className="mt-1 text-xs leading-5 opacity-90">{risk.description}</div>
                  </div>
                ))
              )}
            </div>
          </Panel>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <Panel title="大纲进度" subtitle="按每 30 章检查大纲覆盖、正文生成和接受进度。">
            <div className="grid grid-cols-3 gap-3">
              <Metric label="已规划" value={dashboard.outlineProgress.plannedChapterCount} />
              <Metric label="已生成" value={dashboard.outlineProgress.generatedChapterCount} />
              <Metric label="已接受" value={dashboard.outlineProgress.acceptedChapterCount} />
            </div>
            <div className="mt-4 space-y-3">
              {dashboard.outlineProgress.stages.map((stage) => (
                <div key={stage.startChapterNo} className="rounded-md border border-slate-800 bg-slate-900/70 p-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-100">{stage.startChapterNo}-{stage.endChapterNo} 章</span>
                    <span className={stage.complete ? "text-emerald-300" : "text-amber-300"}>{stage.plannedCount}/30 已规划</span>
                  </div>
                  <div className="mt-2 h-1.5 rounded-full bg-slate-800">
                    <div className="h-1.5 rounded-full bg-indigo-500" style={{ width: Math.min(100, Math.round(stage.plannedCount / 30 * 100)) + "%" }} />
                  </div>
                  <div className="mt-2 text-xs text-slate-500">正文 {stage.generatedCount} 章，已接受 {stage.acceptedCount} 章，缺大纲 {stage.missingOutlineCount} 章</div>
                </div>
              ))}
            </div>
            {!dashboard.outlineProgress.nextOutlineReady && (
              <div className="mt-4 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-100">
                第 {dashboard.outlineProgress.nextChapterNo} 章还没有大纲，请先扩展后续大纲。
              </div>
            )}
          </Panel>

          <Panel title="故事线健康" subtitle="检查冲突、伏笔、钩子是否还能支撑后续章节。">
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
            <div className="mt-4 space-y-2">
              <div className="text-sm font-medium text-slate-200">开放伏笔</div>
              {dashboard.storyHealth.openForeshadowing.length === 0 ? (
                <p className="rounded-md border border-slate-800 bg-slate-900/70 p-3 text-sm text-slate-500">接受章节后会在这里追踪未回收伏笔。</p>
              ) : (
                dashboard.storyHealth.openForeshadowing.slice(0, 5).map((item) => (
                  <div key={item.id} className="rounded-md border border-slate-800 bg-slate-900/70 p-3 text-sm">
                    <div className="text-slate-100">{item.content}</div>
                    <div className="mt-1 text-xs text-slate-500">
                      埋设：第 {item.createdChapterNo} 章 · 重要度 {item.importance}
                      {item.expectedResolveChapterNo ? ` · 预计第 ${item.expectedResolveChapterNo} 章回收` : ""}
                    </div>
                  </div>
                ))
              )}
            </div>
          </Panel>

          <Panel title="记忆写入状态" subtitle="接受章节后，长期记忆会成为后续生成上下文。">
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
            <div className="mt-4 grid gap-2 text-sm">
              <Link href="/knowledge" className="rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-200 hover:bg-slate-800">知识库：世界设定、人物设定、写作规则</Link>
              <Link href={`/projects/${id}/outline`} className="rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-200 hover:bg-slate-800">大纲编辑：冲突、伏笔、钩子</Link>
              {dashboard.currentChapter && (
                <Link href={`/projects/${id}/chapters/${dashboard.currentChapter.chapterNo}`} className="rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-200 hover:bg-slate-800">章节详情：正文、自检、场景、版本</Link>
              )}
            </div>
          </Panel>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <Panel title="下一章大纲" subtitle="生成正文前先确认目标、事件、冲突、伏笔和钩子。">
            {nextOutline ? (
              <div className="space-y-3">
                <div className="rounded-md border border-slate-800 bg-slate-900/70 p-3">
                  <div className="font-medium text-slate-100">第 {nextOutline.chapterNo} 章 · {nextOutline.chapterTitle}</div>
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
          </Panel>

          <Panel title="设定与人物" subtitle="生成章节前用于确认基础材料。">
            {dashboard.previews.worldSetting ? (
              <div className="rounded-md border border-slate-800 bg-slate-900/70 p-3">
                <div className="text-sm font-medium text-slate-100">世界观</div>
                <p className="mt-2 line-clamp-4 text-sm leading-6 text-slate-400">{dashboard.previews.worldSetting.worldview}</p>
              </div>
            ) : (
              <p className="rounded-md border border-slate-800 bg-slate-900/70 p-3 text-sm text-slate-500">生成世界观后会展示核心规则。</p>
            )}
            <div className="mt-4 space-y-2">
              {dashboard.previews.characters.length === 0 ? (
                <p className="rounded-md border border-slate-800 bg-slate-900/70 p-3 text-sm text-slate-500">生成人物后会展示主角和关键角色。</p>
              ) : (
                dashboard.previews.characters.map((character) => (
                  <div key={character.id} className="rounded-md border border-slate-800 bg-slate-900/70 p-3">
                    <div className="text-sm font-medium text-slate-100">{character.name} · {character.role}</div>
                    {character.goal && <p className="mt-1 text-xs text-slate-500">{character.goal}</p>}
                  </div>
                ))
              )}
            </div>
          </Panel>

          <Panel title="最近 AI 日志" subtitle="失败和耗时会保留在这里，便于排查模型输出。">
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
          </Panel>
        </div>
      </div>
    </main>
  )
}
