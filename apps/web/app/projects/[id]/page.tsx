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
}

const ACTION_LABELS: Record<string, string> = {
  GENERATE_CONCEPTS: "生成创意方案",
  SELECT_CONCEPT: "选择创意方案",
  GENERATE_SETTING: "生成世界观",
  GENERATE_CHARACTERS: "生成人物卡",
  GENERATE_OUTLINE: "生成大纲",
  EXTEND_OUTLINE: "生成后续大纲",
  GENERATE_CHAPTER: "生成当前章节",
  GENERATE_NEXT_CHAPTER: "生成下一章",
  REVIEW_CHAPTER: "自检当前章节",
  POLISH_CHAPTER: "润色当前章节",
  ACCEPT_CHAPTER: "接受并写入记忆",
  RETRY_POST_PROCESS: "重试记忆写入",
}

function statusLabel(status: string) {
  return STATUS_LABEL[status] || status || "未知状态"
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

function StepBadge(props: { active?: boolean; label: string }) {
  return (
    <span className={"rounded-full px-3 py-1 text-xs " + (props.active ? "bg-indigo-500 text-white" : "bg-slate-800 text-slate-400")}>
      {props.label}
    </span>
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

  const currentChapterNo = dashboard?.currentChapter?.chapterNo || dashboard?.generationMode.chapterNo || 1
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
        <div className="mx-auto max-w-7xl rounded-lg border border-slate-800 bg-slate-900 p-8 text-center text-slate-300">
          正在加载长篇创作总控台...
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
                  {project.title || "未命名项目"} · {statusLabel(project.status)}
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

        <div className="grid gap-5 xl:grid-cols-[280px_minmax(0,1fr)_320px]">
          <Panel title="500 章进度轨道" subtitle="显示当前阶段、复盘节点和长期风险。">
            <div className="mb-4">
              <div className="flex items-end justify-between">
                <div>
                  <div className="text-3xl font-semibold">{dashboard.longformProgress.acceptedChapterNo}</div>
                  <div className="text-sm text-slate-400">已接受章节</div>
                </div>
                <div className="text-right text-sm text-slate-400">
                  <div>目标 {dashboard.longformProgress.targetChapterCount} 章</div>
                  <div>{dashboard.longformProgress.completionPercent}%</div>
                </div>
              </div>
              <div className="mt-3 h-2 rounded-full bg-slate-800">
                <div className="h-2 rounded-full bg-indigo-500" style={{ width: dashboard.longformProgress.completionPercent + "%" }} />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {progressStops.map((stop) => (
                <StepBadge key={stop.label} label={stop.label} active={dashboard.longformProgress.currentPhase === stop.label} />
              ))}
            </div>
            <div className="mt-5 grid gap-2 text-sm">
              <div className="flex justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-400">当前章节</span>
                <span>第 {dashboard.longformProgress.currentChapterNo} 章</span>
              </div>
              <div className="flex justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-400">下一次快照</span>
                <span>第 {dashboard.longformProgress.nextSnapshotChapter} 章</span>
              </div>
              <div className="flex justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-400">创作分析</span>
                <span>第 {dashboard.longformProgress.nextCreativeReviewChapter} 章</span>
              </div>
              <div className="flex justify-between border-b border-slate-800 pb-2">
                <span className="text-slate-400">知识库复盘</span>
                <span>第 {dashboard.longformProgress.nextKnowledgeReviewChapter} 章</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">主线复盘</span>
                <span>第 {dashboard.longformProgress.nextMainlineReviewChapter} 章</span>
              </div>
            </div>
          </Panel>

          <Panel title="当前章节主操作" subtitle="每次只推进一个关键决策，避免跳过自检、润色和接受。">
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
                <div className="text-sm font-medium text-slate-200">场景级生成摘要</div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
                  <Metric label="规划" value={dashboard.sceneSummary.plannedScenes} />
                  <Metric label="完成" value={dashboard.sceneSummary.completedScenes} />
                  <Metric label="失败" value={dashboard.sceneSummary.failedScenes} />
                </div>
                <p className="mt-3 text-sm text-slate-400">
                  {dashboard.sceneSummary.composed ? "场景已合成为章节，可进入自检。" : "场景详情和修复记录在章节详情页展开查看。"}
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-lg border border-slate-800 bg-slate-900/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm text-slate-400">当前章节</div>
                  <div className="mt-1 font-medium text-slate-100">
                    {dashboard.currentChapter ? `第 ${dashboard.currentChapter.chapterNo} 章 · ${dashboard.currentChapter.title}` : "尚未生成章节"}
                  </div>
                </div>
                {dashboard.currentChapter && (
                  <Link href={`/projects/${id}/chapters/${dashboard.currentChapter.chapterNo}`} className="rounded-md bg-slate-800 px-3 py-2 text-sm text-slate-100 hover:bg-slate-700">
                    打开章节详情
                  </Link>
                )}
              </div>
            </div>
          </Panel>

          <Panel title="质量与记忆风险" subtitle="这里只显示影响能否继续长篇推进的信号。">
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
            <div className="mt-5 rounded-md border border-slate-800 bg-slate-900/70 p-3 text-sm text-slate-400">
              <div className="font-medium text-slate-200">记忆状态：{dashboard.memoryHealth.postProcessStatus}</div>
              <p className="mt-1">{dashboard.memoryHealth.emptyReason || "长期记忆已可用于后续章节上下文。"}</p>
            </div>
          </Panel>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <Panel title="创作素材预览" subtitle="只展示当前决策需要看的部分。">
            <div className="space-y-4">
              <div>
                <div className="mb-2 text-sm font-medium text-slate-200">创意方案</div>
                {dashboard.previews.concepts.length === 0 ? (
                  <p className="text-sm text-slate-500">生成创意后会在这里选择方向。</p>
                ) : (
                  <div className="space-y-2">
                    {dashboard.previews.concepts.map((concept) => (
                      <div key={concept.id} className={"rounded-md border p-3 " + (concept.selected ? "border-indigo-400 bg-indigo-500/10" : "border-slate-800 bg-slate-900/70")}>
                        <div className="flex items-center justify-between gap-3">
                          <div className="text-sm font-medium text-slate-100">{concept.title}</div>
                          {!concept.selected && (
                            <button
                              onClick={() => runAction("选择创意", () => apiFetch("/projects/" + id + "/concepts/" + concept.id + "/select", { method: "POST" }))}
                              disabled={busyAction !== "" || dashboard.project.status !== "CONCEPT_GENERATED"}
                              className="rounded bg-slate-800 px-2 py-1 text-xs text-slate-100 hover:bg-slate-700 disabled:text-slate-500"
                            >
                              选择
                            </button>
                          )}
                        </div>
                        {concept.summary && <p className="mt-2 line-clamp-3 text-xs leading-5 text-slate-400">{concept.summary}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <div className="mb-2 text-sm font-medium text-slate-200">下一章大纲</div>
                {dashboard.previews.nextOutline ? (
                  <div className="rounded-md border border-slate-800 bg-slate-900/70 p-3 text-sm text-slate-300">
                    <div className="font-medium text-slate-100">第 {dashboard.previews.nextOutline.chapterNo} 章 · {dashboard.previews.nextOutline.chapterTitle}</div>
                    <p className="mt-2 leading-6">{dashboard.previews.nextOutline.mainEvent || dashboard.previews.nextOutline.chapterGoal || "暂无事件说明"}</p>
                    <div className="mt-3 grid gap-2">
                      <OutlineSignal label="冲突" value={dashboard.previews.nextOutline.conflict} />
                      <OutlineSignal label="伏笔" value={dashboard.previews.nextOutline.foreshadowing} />
                      <OutlineSignal label="钩子" value={dashboard.previews.nextOutline.hook} />
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">生成大纲后会出现章节目标、冲突、伏笔和钩子。</p>
                )}
              </div>
            </div>
          </Panel>

          <Panel title="设定与人物" subtitle="用于确认生成章节前的基础材料。">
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

          <Panel title="记忆与诊断中心" subtitle="接受章节后生成，默认折叠为摘要。">
            <div className="grid grid-cols-2 gap-3">
              <Metric label="章节摘要" value={dashboard.memoryHealth.summaryCount} />
              <Metric label="故事事件" value={dashboard.memoryHealth.eventCount} />
              <Metric label="人物状态" value={dashboard.memoryHealth.characterStateCount} />
              <Metric label="版本记录" value={dashboard.memoryHealth.chapterVersionCount} />
              <Metric label="快照" value={dashboard.memoryHealth.snapshotCount} hint={dashboard.memoryHealth.lastSnapshotChapter ? "最近第 " + dashboard.memoryHealth.lastSnapshotChapter + " 章" : undefined} />
              <Metric label="实时缓存" value={dashboard.memoryHealth.hasLiveStateCache ? "已建立" : "未建立"} />
            </div>
            <div className="mt-4 grid gap-2 text-sm">
              <Link href="/knowledge" className="rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-200 hover:bg-slate-800">知识库：世界设定、人物设定、写作规则</Link>
              <Link href={`/projects/${id}/outline`} className="rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-200 hover:bg-slate-800">大纲编辑：章节目标、冲突、伏笔和钩子</Link>
              {dashboard.currentChapter && (
                <Link href={`/projects/${id}/chapters/${dashboard.currentChapter.chapterNo}`} className="rounded-md border border-slate-800 bg-slate-900 px-3 py-2 text-slate-200 hover:bg-slate-800">章节详情：正文、自检、场景、版本恢复</Link>
              )}
            </div>
            <div className="mt-4">
              <div className="mb-2 text-sm font-medium text-slate-200">最近 AI 日志</div>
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
            </div>
          </Panel>
        </div>
      </div>
    </main>
  )
}
