"use client"

import { useEffect, useState, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { api, apiFetch } from "@/lib/api"
import { cleanOptionalText, cleanText, formatStage, isPlaceholderText } from "@/lib/display"
import type { Project, Constraint, TemporalState, EventLogEntry, StateSnapshotEntry, ChapterVersionEntry, LLMSettingsDto, MemoryPipelineResult, TensionCurvePoint, SceneLoopRun, ChapterComposition } from "@/lib/types"

const STATUS_LABELS: Record<string, string> = {
  INIT: "初始",
  CONCEPT_GENERATING: "生成创意中",
  CONCEPT_GENERATED: "创意已生成",
  CONCEPT_SELECTED: "创意已选择",
  SETTING_GENERATING: "生成世界观中",
  SETTING_GENERATED: "世界观已生成",
  CHARACTER_GENERATING: "生成人物中",
  CHARACTER_GENERATED: "人物已生成",
  OUTLINE_GENERATING: "生成大纲中",
  OUTLINE_GENERATED: "大纲已生成",
  CHAPTER_GENERATING: "生成章节中",
  CHAPTER_GENERATED: "章节已生成",
  CHAPTER_REVIEWING: "自检中",
  CHAPTER_REVIEWED: "自检完成",
  CHAPTER_POLISHING: "润色中",
  CHAPTER_POLISHED: "润色完成",
  CHAPTER_POST_PROCESSING: "后处理中",
  CHAPTER_POST_PROCESSING_FAILED: "后处理失败",
  BATCH_GENERATING: "批量生成中",
  READY_FOR_NEXT_CHAPTER: "准备下一章",
  FAILED: "失败",
}

const STAGE_LABELS: Record<string, string> = {
  concept: "创意",
  setting: "世界观",
  character: "人物",
  outline: "大纲",
  chapter: "章节",
  review: "自检",
  review_v25: "自检 V2.5",
  polish: "润色",
  polish_v25: "润色 V2.5",
  continuation_chapter: "续章",
  chapter_summary: "摘要",
  story_event: "事件",
  character_state: "人物状态",
  foreshadowing: "伏笔",
  continuation_chapter_v2: "续章 V2",
  continuation_chapter_v25: "续章 V2.5",
  EXPERIENCE_EVALUATE: "经验评分",
  CREATIVE_ANALYSIS_GENERATE: "创作分析",
  temporal_state_update: "时间态更新",
  event_log: "事件日志",
  snapshot: "快照",
}

function parseMaybeJson(raw: any) {
  if (!raw) return null
  try { return typeof raw === "string" ? JSON.parse(raw) : raw } catch { return null }
}

interface AiLog {
  id: string
  stage: string
  modelName: string
  success: boolean
  errorMessage?: string
  durationMs: number
  prompt?: string
  rawResponse?: string
  parsedResult?: string
  createdAt: string
}

type TabId = "overview" | "logs" | "summaries" | "events" | "characterStates" | "foreshadowing" | "temporalState" | "eventTimeline" | "liveStateCache" | "snapshots" | "chapterVersions" | "scenes" | "tension" | "creativeAnalysis"

const WORKFLOW_STEPS = [
  { id: "model", label: "模型配置" },
  { id: "project", label: "项目信息" },
  { id: "concept", label: "创意方案" },
  { id: "setting", label: "世界观" },
  { id: "character", label: "人物" },
  { id: "outline", label: "大纲" },
  { id: "chapter", label: "章节正文" },
  { id: "review", label: "自检" },
  { id: "polish", label: "润色" },
  { id: "accept", label: "接受" },
] as const

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [project, setProject] = useState<Project | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [llmSettings, setLlmSettings] = useState<LLMSettingsDto | null>(null)
  const [constraints, setConstraints] = useState<Constraint[]>([])
  const [setting, setSetting] = useState<any>(null)
  const [characters, setCharacters] = useState<any[]>([])
  const [outlines, setOutlines] = useState<any[]>([])
  const [chapters, setChapters] = useState<any[]>([])
  const [concepts, setConcepts] = useState<any[]>([])
  const [currentChapter, setCurrentChapter] = useState<any>(null)
  const [reviewData, setReviewData] = useState<any>(null)
  const [pipelineResult, setPipelineResult] = useState<MemoryPipelineResult | null>(null)
  const [operation, setOperation] = useState("")
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState("")
  const [activeTab, setActiveTab] = useState<TabId>("overview")
  const [logs, setLogs] = useState<AiLog[]>([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [logsError, setLogsError] = useState("")
  const [expandedLog, setExpandedLog] = useState<string | null>(null)
  const [showFailedLogs, setShowFailedLogs] = useState(false)
  const [summaries, setSummaries] = useState<any[]>([])
  const [events, setEvents] = useState<any[]>([])
  const [characterStates, setCharacterStates] = useState<any[]>([])
  const [foreshadowingItems, setForeshadowingItems] = useState<any[]>([])
  const [v15Loading, setV15Loading] = useState(false)
  const [v15Error, setV15Error] = useState("")
  // Filter states
  const [eventFilter, setEventFilter] = useState("")
  const [foreshadowingFilter, setForeshadowingFilter] = useState("")
  const [temporalState, setTemporalState] = useState<TemporalState | null>(null)
  const [eventLogs, setEventLogs] = useState<EventLogEntry[]>([])
  const [snapshots, setSnapshots] = useState<StateSnapshotEntry[]>([])
  const [liveStateCache, setLiveStateCache] = useState<any>(null)
  const [chapterVersions, setChapterVersions] = useState<ChapterVersionEntry[]>([])
  const [sceneRecords, setSceneRecords] = useState<Array<{ chapterNo: number; runs: SceneLoopRun[]; composition: ChapterComposition | null }>>([])
  const [sceneRecordsLoading, setSceneRecordsLoading] = useState(false)
  const [sceneRecordsError, setSceneRecordsError] = useState("")
  const [v2EventType, setV2EventType] = useState("")
  const [v2Importance, setV2Importance] = useState(0)
  const [selectedSnapshot, setSelectedSnapshot] = useState<StateSnapshotEntry | null>(null)
  const [tensionCurve, setTensionCurve] = useState<TensionCurvePoint[]>([])
  const [tensionAnalysis, setTensionAnalysis] = useState<any>(null)
  const [creativeAnalysis, setCreativeAnalysis] = useState<any>(null)
  const [v25Loading, setV25Loading] = useState(false)
  const [v25Error, setV25Error] = useState("")

  const refreshWorkspace = useCallback(async () => {
    if (!id) return
    setLoadError("")
    const [p, allProjects, cfg, c, conceptsData, sData, charsData, outlinesData, chaptersData, logsData] = await Promise.all([
      api.getProject(id),
      api.listProjects(),
      api.getLLMSettings(),
      api.getConstraints(id),
      apiFetch<any[]>("/projects/" + id + "/concepts"),
      apiFetch<any>("/projects/" + id + "/settings"),
      apiFetch<any[]>("/projects/" + id + "/characters"),
      apiFetch<any[]>("/projects/" + id + "/outlines"),
      api.getChapters(id),
      api.getLogs(id),
    ])
    const projectData = p as Project
    const chapterNo = projectData.lastGeneratedChapterNo || projectData.lastAcceptedChapterNo || 1
    const chapter = (chaptersData || []).find((ch: any) => ch.chapterNo === chapterNo) || (chaptersData || [])[0] || null
    const logsArr = (logsData || []) as AiLog[]
    const reviewLog = logsArr.find((l: any) => l.stage === "review" && l.parsedResult)

    setProject(projectData)
    setProjects((allProjects as Project[]) || [])
    setLlmSettings(cfg)
    setConstraints(c as Constraint[])
    setConcepts(conceptsData || [])
    setSetting(sData)
    setCharacters(charsData || [])
    setOutlines(outlinesData || [])
    setChapters(chaptersData || [])
    setCurrentChapter(chapter)
    setLogs(logsArr)
    setReviewData(reviewLog?.parsedResult ? parseMaybeJson(reviewLog.parsedResult) : null)
  }, [id])

  useEffect(() => {
    setLoading(true)
    refreshWorkspace()
      .catch((e) => { setLoadError(e.message || "加载失败") })
      .finally(() => setLoading(false))
  }, [refreshWorkspace])

  const runWorkspaceAction = async (label: string, fn: () => Promise<any>) => {
    setOperation(label)
    setLoadError("")
    try {
      const result = await fn()
      if (label === "接受章节" && result?.pipelineResult) setPipelineResult(result.pipelineResult)
      await refreshWorkspace()
      return result
    } catch (e: any) {
      setLoadError(e.message || "操作失败")
    } finally {
      setOperation("")
    }
  }

  const loadV15Data = useCallback(async (tab: string, forceRefresh = false) => {
    setV15Loading(true)
    setV15Error("")
    try {
      if (tab === "summaries") {
        const data = await api.getSummaries(id)
        setSummaries(data as any[])
      } else if (tab === "events") {
        const filters: any = {}
        if (eventFilter) filters.eventType = eventFilter
        const data = await api.getEvents(id, filters)
        setEvents(data as any[])
      } else if (tab === "characterStates") {
        const data = await api.getCharacterStates(id)
        setCharacterStates(data as any[])
      } else if (tab === "foreshadowing") {
        const data = await api.getForeshadowing(id, foreshadowingFilter || undefined)
        setForeshadowingItems(data as any[])
      }
    } catch (e: any) {
      setV15Error(e.message || "加载数据失败")
    }
    setV15Loading(false)
  }, [id, eventFilter, foreshadowingFilter])

  const loadLogs = useCallback(async () => {
    if (!id) return
    setLogsLoading(true)
    setLogsError("")
    try {
      const data = await api.getLogs(id)
      setLogs(data as AiLog[])
    } catch (e: any) {
      setLogsError(e.message || "加载日志失败")
    }
    setLogsLoading(false)
  }, [id])

  const loadTemporalState = useCallback(async () => {
    try {
      const data = await api.getTemporalState(id)
      setTemporalState(data)
    } catch (e: any) {
      console.error("Failed to load temporal state:", e)
    }
  }, [id])

  const loadEventLogs = useCallback(async () => {
    try {
      const data = await api.getEventLogs(id, { eventType: v2EventType || undefined, minImportance: v2Importance || undefined, limit: 50 })
      setEventLogs(data || [])
    } catch (e: any) {
      console.error("Failed to load event logs:", e)
    }
  }, [id, v2EventType, v2Importance])

  const loadSnapshots = useCallback(async () => {
    try {
      const data = await api.getSnapshots(id)
      setSnapshots(data || [])
    } catch (e: any) {
      console.error("Failed to load snapshots:", e)
    }
  }, [id])

  const loadLiveStateCache = useCallback(async () => {
    try {
      setLiveStateCache(await api.getLiveStateCache(id))
    } catch (e: any) {
      console.error("Failed to load live state cache:", e)
    }
  }, [id])

  const refreshLiveStateCache = useCallback(async () => {
    try {
      setLiveStateCache(await api.refreshLiveStateCache(id))
    } catch (e: any) {
      setLoadError(e.message || "刷新实时状态缓存失败")
    }
  }, [id])

  const loadChapterVersions = useCallback(async () => {
    try {
      const versionGroups = await Promise.all((chapters || []).map((chapter: any) => api.getChapterVersions(id, chapter.chapterNo)))
      setChapterVersions(versionGroups.flat())
    } catch (e: any) {
      console.error("Failed to load chapter versions:", e)
    }
  }, [id, chapters])

  const loadSceneRecords = useCallback(async () => {
    setSceneRecordsLoading(true)
    setSceneRecordsError("")
    try {
      const records = await Promise.all((chapters || []).map(async (chapter: any) => {
        const [runs, composition] = await Promise.all([
          api.getSceneLoopRuns(id, chapter.chapterNo),
          api.getSceneComposition(id, chapter.chapterNo),
        ])
        return { chapterNo: chapter.chapterNo, runs: runs || [], composition }
      }))
      setSceneRecords(records.filter((record) => record.runs.length > 0 || record.composition))
    } catch (e: any) {
      setSceneRecordsError(e.message || "加载场景记录失败")
    } finally {
      setSceneRecordsLoading(false)
    }
  }, [id, chapters])

  const loadTension = useCallback(async () => {
    setV25Loading(true)
    setV25Error("")
    try {
      const [curve, analysis] = await Promise.all([api.getTensionCurve(id), api.getTensionAnalysis(id)])
      setTensionCurve(curve || [])
      setTensionAnalysis(analysis)
    } catch (e: any) {
      setV25Error(e.message || "加载张力曲线失败")
    } finally {
      setV25Loading(false)
    }
  }, [id])

  const loadCreativeAnalysis = useCallback(async () => {
    setV25Loading(true)
    setV25Error("")
    try {
      setCreativeAnalysis(await api.getCreativeAnalysis(id))
    } catch (e: any) {
      setV25Error(e.message || "加载创作分析失败")
    } finally {
      setV25Loading(false)
    }
  }, [id])

  useEffect(() => {
    if (activeTab === "logs") loadLogs()
    else if (["summaries", "events", "characterStates", "foreshadowing"].includes(activeTab)) loadV15Data(activeTab)
    else if (activeTab === "temporalState") loadTemporalState()
    else if (activeTab === "eventTimeline") loadEventLogs()
    else if (activeTab === "liveStateCache") loadLiveStateCache()
    else if (activeTab === "snapshots") loadSnapshots()
    else if (activeTab === "chapterVersions") loadChapterVersions()
    else if (activeTab === "scenes") loadSceneRecords()
    else if (activeTab === "tension") loadTension()
    else if (activeTab === "creativeAnalysis") loadCreativeAnalysis()
  }, [activeTab, loadLogs, loadV15Data, loadTemporalState, loadEventLogs, loadLiveStateCache, loadSnapshots, loadChapterVersions, loadSceneRecords, loadTension, loadCreativeAnalysis])

  const truncate = (text: string | undefined, max: number) => {
    if (!text) return ""
    return text.length > max ? text.slice(0, max) + "..." : text
  }

  if (loading) return <div className="flex items-center justify-center min-h-screen text-slate-400">加载中...</div>

  if (loadError && !project) return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-3">
      <p className="text-red-400">{loadError}</p>
      <button onClick={() => { setLoadError(""); setLoading(true); Promise.all([api.getProject(id), api.getConstraints(id)]).then(([p, c]) => { setProject(p as Project); setConstraints(c as Constraint[]) }).catch((e) => setLoadError(e.message || "加载失败")).finally(() => setLoading(false)) }} className="px-4 py-2 bg-slate-700 rounded-lg text-sm hover:bg-slate-600">重试</button>
    </div>
  )

  if (!project) return <div className="flex items-center justify-center min-h-screen text-slate-400">项目不存在</div>

  const nextAction = () => {
    const s = project.status
    if (s === "INIT" || s === "CONCEPT_GENERATED") return { label: "生成创意方案", href: "/projects/" + id + "/concepts" }
    if (s === "CONCEPT_SELECTED" || s === "SETTING_GENERATED" || s === "CHARACTER_GENERATED" || s === "OUTLINE_GENERATED")
      return { label: "查看设定与大纲", href: "/projects/" + id + "/outline" }
    if (s === "CHAPTER_GENERATED" || s === "CHAPTER_REVIEWED" || s === "CHAPTER_POLISHED")
      return { label: "查看第一章", href: "/projects/" + id + "/chapters/1" }
    return null
  }

  const action = nextAction()
  const visibleLogs = showFailedLogs ? logs : logs.filter((log) => log.success)
  const failedLogCount = logs.filter((log) => !log.success).length
  const hasDirtyMetadata = [project.genre, project.style, project.lengthType, project.userSeedPrompt].some(isPlaceholderText)
  const modelReady = !!llmSettings && (llmSettings.provider === "mock" || llmSettings.hasApiKey)
  const latestChapterNo = project.lastGeneratedChapterNo || project.lastAcceptedChapterNo || currentChapter?.chapterNo || 1
  const currentStatus = project.status
  const selectedConcept = concepts.find((c: any) => c.id === project.selectedConceptId)
  const isBusy = !!operation

  const stepState = (step: string) => {
    if (currentStatus === "FAILED" || currentStatus === "CHAPTER_POST_PROCESSING_FAILED") return step === "accept" ? "failed" : "blocked"
    if (operation) return "running"
    if (step === "model") return modelReady ? "done" : "active"
    if (!modelReady) return "blocked"
    if (step === "project") return "done"
    if (step === "concept") return selectedConcept ? "done" : concepts.length > 0 ? "active" : "ready"
    if (step === "setting") return setting ? "done" : selectedConcept ? "ready" : "blocked"
    if (step === "character") return characters.length > 0 ? "done" : setting ? "ready" : "blocked"
    if (step === "outline") return outlines.length > 0 ? "done" : characters.length > 0 ? "ready" : "blocked"
    if (step === "chapter") return currentChapter ? "done" : outlines.length > 0 ? "ready" : "blocked"
    if (step === "review") return reviewData ? "done" : currentStatus === "CHAPTER_GENERATED" ? "ready" : currentChapter ? "active" : "blocked"
    if (step === "polish") return currentChapter?.polishedContent ? "done" : currentStatus === "CHAPTER_REVIEWED" ? "ready" : "blocked"
    if (step === "accept") return currentStatus === "READY_FOR_NEXT_CHAPTER" ? "done" : currentStatus === "CHAPTER_POLISHED" ? "ready" : "blocked"
    return "blocked"
  }

  const stateClass = (state: string) => {
    if (state === "done") return "border-emerald-600/40 bg-emerald-900/20 text-emerald-200"
    if (state === "active" || state === "ready") return "border-indigo-500/50 bg-indigo-900/20 text-indigo-200"
    if (state === "failed") return "border-red-600/40 bg-red-900/20 text-red-200"
    if (state === "running") return "border-amber-600/40 bg-amber-900/20 text-amber-200"
    return "border-slate-700 bg-slate-800/50 text-slate-500"
  }

  const generateConcepts = () => runWorkspaceAction("生成创意", () => apiFetch("/projects/" + id + "/concepts/generate", { method: "POST" }))
  const selectConcept = (conceptId: string) => runWorkspaceAction("选择创意", () => apiFetch("/projects/" + id + "/concepts/" + conceptId + "/select", { method: "POST" }))
  const generateSetting = () => runWorkspaceAction("生成世界观", () => apiFetch("/projects/" + id + "/settings/generate", { method: "POST" }))
  const generateCharacters = () => runWorkspaceAction("生成人物", () => apiFetch("/projects/" + id + "/characters/generate", { method: "POST" }))
  const generateOutline = () => runWorkspaceAction("生成大纲", () => apiFetch("/projects/" + id + "/outlines/generate", { method: "POST" }))
  const generateChapter = () => runWorkspaceAction("生成章节", () => apiFetch("/projects/" + id + "/chapters/generate", { method: "POST", body: JSON.stringify({ chapterNo: 1 }) }))
  const generateSceneChapter = () => runWorkspaceAction("场景级生成章节", () => apiFetch("/projects/" + id + "/chapters/generate", { method: "POST", body: JSON.stringify({ chapterNo: latestChapterNo, mode: "scene" }) }))
  const reviewChapter = () => runWorkspaceAction("自检章节", () => apiFetch("/projects/" + id + "/chapters/" + latestChapterNo + "/review", { method: "POST" }))
  const polishChapter = () => runWorkspaceAction("润色章节", () => apiFetch("/projects/" + id + "/chapters/" + latestChapterNo + "/polish", { method: "POST" }))
  const acceptChapter = () => runWorkspaceAction("接受章节", () => apiFetch("/projects/" + id + "/chapters/" + latestChapterNo + "/accept", { method: "POST" }))
  const generateNextChapter = () => runWorkspaceAction("生成下一章", () => api.generateNextChapter(id))
  const retryPostProcess = () => runWorkspaceAction("重试后处理", () => api.retryPostProcess(id, latestChapterNo))

  const requirementText = (ready: boolean, text: string) => ready ? text : "前置条件未完成"

  const tabs: { id: TabId; label: string }[] = [
    { id: "overview", label: "概览" },
    { id: "logs", label: "AI 日志" },
    { id: "summaries", label: "章节摘要" },
    { id: "events", label: "故事事件" },
    { id: "characterStates", label: "人物状态" },
    { id: "foreshadowing", label: "伏笔管理" },
    { id: "temporalState", label: "时间态" },
    { id: "eventTimeline", label: "事件时间线" },
    { id: "liveStateCache", label: "实时缓存" },
    { id: "snapshots", label: "快照" },
    { id: "chapterVersions", label: "版本" },
    { id: "scenes", label: "场景记录" },
    { id: "tension", label: "张力曲线" },
    { id: "creativeAnalysis", label: "创作分析" },
  ]

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{cleanText(project.title, "未命名项目")}</h1>
        <span className="px-3 py-1 rounded-full text-xs font-medium bg-indigo-600/20 text-indigo-300 border border-indigo-500/30">
          {STATUS_LABELS[project.status] || project.status}
        </span>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 flex-wrap">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={activeTab === tab.id ? "px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-sm font-medium transition" : "px-3 py-1.5 bg-slate-700 text-slate-300 rounded-lg text-sm font-medium transition hover:bg-slate-600"}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm text-slate-400">当前模型</div>
                <div className={modelReady ? "text-emerald-300 text-sm" : "text-amber-300 text-sm"}>
                  {llmSettings ? llmSettings.provider + " / " + llmSettings.model : "加载中"}
                  {llmSettings?.provider === "openai" && !llmSettings.hasApiKey ? "（缺少 API Key）" : ""}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <select value={id} onChange={(e) => router.push("/projects/" + e.target.value)} className="bg-slate-700 text-sm text-slate-200 rounded-lg px-3 py-2 border border-slate-600">
                  {projects.map((p) => <option key={p.id} value={p.id}>{cleanText(p.title, cleanText(p.genre, "未命名项目"))}</option>)}
                </select>
                <button onClick={() => router.push("/")} className="px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm">新建项目</button>
                <button onClick={() => router.push("/settings")} className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm">配置模型</button>
              </div>
            </div>
          </div>

          {loadError && (
            <div className="rounded-lg border border-red-700/30 bg-red-900/20 p-3 text-sm text-red-300">{loadError}</div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
            {WORKFLOW_STEPS.map((step, index) => {
              const state = stepState(step.id)
              return (
                <div key={step.id} className={"rounded-lg border p-3 " + stateClass(state)}>
                  <div className="text-xs opacity-70">{index + 1}</div>
                  <div className="text-sm font-medium">{step.label}</div>
                </div>
              )
            })}
          </div>

          <section className="bg-slate-800/50 rounded-xl p-5 border border-slate-700 space-y-3">
            <h2 className="text-lg font-semibold text-indigo-300">项目信息</h2>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-slate-400">题材：</span>{cleanText(project.genre)}</div>
              <div><span className="text-slate-400">风格：</span>{cleanText(project.style)}</div>
              <div><span className="text-slate-400">篇幅：</span>{cleanText(project.lengthType)}</div>
              <div><span className="text-slate-400">当前章节：</span>第 {latestChapterNo} 章</div>
              <div className="col-span-2"><span className="text-slate-400">灵感：</span>{cleanText(project.userSeedPrompt, "无")}</div>
            </div>
            {hasDirtyMetadata && <div className="rounded-lg border border-amber-600/30 bg-amber-900/20 px-3 py-2 text-xs text-amber-200">这条项目的基础信息包含历史占位符，已在界面中隐藏为“未填写”。</div>}
          </section>

          <section className="rounded-xl border border-indigo-700/30 bg-indigo-950/20 p-4">
            <div className="text-sm font-medium text-indigo-200">生成顺序</div>
            <p className="mt-1 text-sm text-slate-300">
              先生成 3 个创意方案，选择最想写的一版；系统会用选中的创意继续生成世界观、人物和大纲。每一步生成后都可以查看结果，不满意时再重新生成。
            </p>
          </section>

          {!modelReady && (
            <section className="bg-amber-900/20 rounded-xl p-5 border border-amber-700/30 space-y-3">
              <h2 className="text-lg font-semibold text-amber-300">先配置真实模型</h2>
              <p className="text-sm text-slate-300">当前模型配置不可用。请填写 Base URL、API Key 和 Model，测试通过后再开始生成。</p>
              <button onClick={() => router.push("/settings")} className="w-full py-2.5 bg-amber-600 hover:bg-amber-500 rounded-lg text-sm font-medium">去配置模型</button>
            </section>
          )}

          <section className="bg-slate-800/50 rounded-xl p-5 border border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-indigo-300">创意方案</h2>
                <p className="mt-1 text-xs text-slate-400">根据项目名称、题材、风格、篇幅和灵感生成候选书名、卖点、主角与核心冲突。</p>
              </div>
              <button onClick={generateConcepts} disabled={!modelReady || isBusy} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 rounded-lg text-sm">{operation === "生成创意" ? "生成中..." : concepts.length ? "重新生成创意" : "生成 3 个创意方案"}</button>
            </div>
            {concepts.length === 0 ? (
              <div className="rounded-lg border border-slate-700 bg-slate-900/40 p-3 text-sm text-slate-400">
                点击“生成 3 个创意方案”后，先对比方案的书名、看点和主线钩子；选中其中一个，后续世界观会围绕它展开。
              </div>
            ) : (
              <div className="space-y-2">
                {concepts.map((c: any, i: number) => (
                  <div key={c.id} className={"rounded-lg p-3 border " + (c.id === project.selectedConceptId ? "border-emerald-600/40 bg-emerald-900/20" : "border-slate-700 bg-slate-700/40")}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-medium text-sm">方案 {i + 1}：{c.title}</div>
                        <div className="text-xs text-slate-400 mt-1">{c.logline}</div>
                      </div>
                      <button onClick={() => selectConcept(c.id)} disabled={isBusy || c.id === project.selectedConceptId} className="shrink-0 px-3 py-1 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 rounded text-xs">{c.id === project.selectedConceptId ? "已选择" : "选择"}</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="grid gap-4 md:grid-cols-3">
            <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700 space-y-2">
              <h3 className="font-semibold text-indigo-300">世界观</h3>
              <p className="text-sm text-slate-400 line-clamp-4">{setting?.worldview || requirementText(!!selectedConcept, "选择创意后，生成世界背景、力量体系、势力格局和主要规则。")}</p>
              {!selectedConcept && <p className="text-xs text-slate-500">需要先在“创意方案”里点击“选择”。</p>}
              <button onClick={generateSetting} disabled={!modelReady || !selectedConcept || isBusy} className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 rounded-lg text-sm">{operation === "生成世界观" ? "生成中..." : setting ? "重新生成" : "生成世界观"}</button>
            </div>
            <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700 space-y-2">
              <h3 className="font-semibold text-indigo-300">人物</h3>
              <p className="text-sm text-slate-400">{characters.length > 0 ? "已生成 " + characters.length + " 个角色。" : requirementText(!!setting, "世界观完成后，生成主角、反派、盟友和关键配角。")}</p>
              {!setting && <p className="text-xs text-slate-500">需要先生成世界观。</p>}
              <button onClick={generateCharacters} disabled={!modelReady || !setting || isBusy} className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 rounded-lg text-sm">{operation === "生成人物" ? "生成中..." : characters.length ? "重新生成" : "生成人物"}</button>
            </div>
            <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700 space-y-2">
              <h3 className="font-semibold text-indigo-300">大纲</h3>
              <p className="text-sm text-slate-400">{outlines.length > 0 ? "已生成 " + outlines.length + " 章大纲。" : requirementText(characters.length > 0, "人物完成后，生成章节目标、主要事件、冲突、伏笔和结尾钩子。")}</p>
              {characters.length === 0 && <p className="text-xs text-slate-500">需要先生成人物。</p>}
              <button onClick={generateOutline} disabled={!modelReady || characters.length === 0 || isBusy} className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 rounded-lg text-sm">{operation === "生成大纲" ? "生成中..." : outlines.length ? "重新生成" : "生成大纲"}</button>
              {outlines.length > 0 && <button onClick={() => router.push("/projects/" + id + "/outline")} className="w-full py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm">编辑大纲</button>}
            </div>
          </section>

          <section className="bg-slate-800/50 rounded-xl p-5 border border-slate-700 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-indigo-300">章节创作</h2>
              {currentChapter && <button onClick={() => router.push("/projects/" + id + "/chapters/" + latestChapterNo)} className="text-sm text-indigo-300 hover:text-indigo-200">查看章节详情</button>}
            </div>
            <div className="rounded-lg border border-emerald-700/30 bg-emerald-950/20 p-3 text-sm text-slate-300">
              章节记忆数据会在“接受”章节后自动生成：章节摘要、故事事件、人物状态、伏笔、时间态和事件时间线都会由后处理流水线写入。在完成“生成章节 → 自检 → 润色 → 接受”之前，这些页签为空是正常的。
            </div>
            {currentChapter ? (
              <div className="rounded-lg bg-slate-700/40 p-3">
                <div className="text-sm font-medium">第 {currentChapter.chapterNo} 章：{currentChapter.title}</div>
                <p className="text-xs text-slate-400 mt-1 line-clamp-4">{currentChapter.finalContent || currentChapter.polishedContent || currentChapter.content}</p>
              </div>
            ) : <p className="text-sm text-slate-500">暂无章节正文。</p>}
            <div className="grid gap-2 md:grid-cols-5">
              {!currentChapter && <button onClick={generateChapter} disabled={!modelReady || outlines.length === 0 || isBusy} className="py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 rounded-lg text-sm">{operation === "生成章节" ? "生成中..." : "生成第一章"}</button>}
              {!currentChapter && <button onClick={generateSceneChapter} disabled={!modelReady || outlines.length === 0 || isBusy} className="py-2 bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-600 rounded-lg text-sm">{operation === "场景级生成章节" ? "生成中..." : "场景级生成第一章"}</button>}
              {currentStatus === "CHAPTER_GENERATED" && <button onClick={reviewChapter} disabled={isBusy} className="py-2 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-600 rounded-lg text-sm">{operation === "自检章节" ? "自检中..." : "自检"}</button>}
              {currentStatus === "CHAPTER_REVIEWED" && <button onClick={polishChapter} disabled={isBusy} className="py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 rounded-lg text-sm">{operation === "润色章节" ? "润色中..." : "润色"}</button>}
              {currentStatus === "CHAPTER_POLISHED" && <button onClick={acceptChapter} disabled={isBusy} className="py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-600 rounded-lg text-sm">{operation === "接受章节" ? "接受中..." : "接受"}</button>}
              {currentStatus === "READY_FOR_NEXT_CHAPTER" && <button onClick={generateNextChapter} disabled={isBusy} className="py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 rounded-lg text-sm">{operation === "生成下一章" ? "生成中..." : "生成下一章"}</button>}
              {currentStatus === "CHAPTER_POST_PROCESSING_FAILED" && <button onClick={retryPostProcess} disabled={isBusy} className="py-2 bg-red-600 hover:bg-red-500 disabled:bg-slate-600 rounded-lg text-sm">{operation === "重试后处理" ? "重试中..." : "重试后处理"}</button>}
            </div>
            {reviewData && <div className="rounded-lg border border-amber-700/30 bg-amber-900/20 p-3 text-sm text-amber-100">自检完成：总分 {reviewData.overallScore || "-"}，可继续润色。</div>}
            {pipelineResult && <div className="rounded-lg border border-emerald-700/30 bg-emerald-900/20 p-3 text-sm text-emerald-100">后处理完成：事件 {pipelineResult.eventLogCount} 条，角色状态 {pipelineResult.characterStateCount} 条，伏笔 {pipelineResult.foreshadowingCount} 条。</div>}
          </section>

          <button onClick={() => router.push("/projects")} className="w-full py-2 text-slate-400 hover:text-slate-200 text-sm transition">返回项目列表</button>
        </div>
      )}

      {/* AI Logs Tab */}
      {activeTab === "logs" && (
        <>
          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-slate-400">
              <input type="checkbox" checked={showFailedLogs} onChange={(e) => setShowFailedLogs(e.target.checked)} className="h-4 w-4 rounded border-slate-600 bg-slate-800" />
              显示历史失败日志{failedLogCount > 0 ? "（" + failedLogCount + "）" : ""}
            </label>
            <button onClick={() => loadLogs()} disabled={logsLoading} className="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded text-xs text-slate-300">刷新</button>
          </div>
          {!showFailedLogs && failedLogCount > 0 && (
            <div className="rounded-lg border border-amber-600/30 bg-amber-900/20 p-3 text-xs text-amber-200">
              已隐藏 {failedLogCount} 条历史失败尝试。当前项目后续同阶段已有成功日志，勾选上方选项可查看原始失败记录。
            </div>
          )}
          {logsLoading && (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
            </div>
          )}

          {logsError && (
            <div className="bg-red-900/20 border border-red-700/30 rounded-lg p-4 flex items-center justify-between">
              <p className="text-red-400 text-sm">{logsError}</p>
              <button onClick={loadLogs} className="px-3 py-1 bg-red-600 hover:bg-red-500 rounded text-xs">重试</button>
            </div>
          )}

          {!logsLoading && !logsError && visibleLogs.length === 0 && (
            <div className="text-center py-12">
              <p className="text-slate-400">暂无 AI 生成日志</p>
            </div>
          )}

          {!logsLoading && visibleLogs.length > 0 && (
            <div className="space-y-3">
              {visibleLogs.map((log) => (
                <div key={log.id} className="bg-slate-800/50 rounded-xl border border-slate-700 overflow-hidden">
                  <button
                    onClick={() => setExpandedLog(expandedLog === log.id ? null : log.id)}
                    className="w-full p-4 flex items-center justify-between hover:bg-slate-700/30 transition"
                  >
                    <div className="flex items-center gap-3">
                      <span className={"w-2.5 h-2.5 rounded-full " + (log.success ? "bg-green-500" : "bg-red-500")}></span>
                      <span className="text-sm font-medium">{formatStage(log.stage, STAGE_LABELS)}</span>
                      <span className="text-xs text-slate-500">{log.modelName}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      {log.durationMs > 0 && (
                        <span className="text-xs text-slate-500">{log.durationMs}ms</span>
                      )}
                      <span className="text-xs text-slate-500">{new Date(log.createdAt).toLocaleString()}</span>
                      <svg className={"w-4 h-4 text-slate-400 transition-transform " + (expandedLog === log.id ? "rotate-180" : "")} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </button>

                  {log.errorMessage && (
                    <div className="px-4 pb-2">
                      <p className="text-red-400 text-xs">历史失败：{log.errorMessage}</p>
                    </div>
                  )}

                  {expandedLog === log.id && (
                    <div className="px-4 pb-4 space-y-2 border-t border-slate-700 pt-3">
                      {log.prompt && (
                        <div>
                          <span className="text-xs text-slate-500">Prompt：</span>
                          <p className="text-xs text-slate-400 mt-1 bg-slate-700/50 rounded p-2">{truncate(log.prompt, 200)}</p>
                        </div>
                      )}
                      {log.rawResponse && (
                        <div>
                          <span className="text-xs text-slate-500">原始响应：</span>
                          <p className="text-xs text-slate-400 mt-1 bg-slate-700/50 rounded p-2">{truncate(cleanOptionalText(log.rawResponse) || "响应为空或仅包含占位符", 200)}</p>
                        </div>
                      )}
                      {log.parsedResult && (
                        <div>
                          <span className="text-xs text-slate-500">解析结果：</span>
                          <p className="text-xs text-slate-400 mt-1 bg-slate-700/50 rounded p-2">{truncate(log.parsedResult, 200)}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* V1.5: Chapter Summaries Tab */}
      {activeTab === "summaries" && (
        <>
          <div className="flex justify-end">
            <button onClick={() => loadV15Data("summaries", true)} disabled={v15Loading} className="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded text-xs text-slate-300">刷新</button>
          </div>
          {v15Loading && <div className="flex items-center justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div></div>}
          {v15Error && <div className="bg-red-900/20 border border-red-700/30 rounded-lg p-3"><p className="text-red-400 text-sm">{v15Error}</p></div>}
          {!v15Loading && !v15Error && summaries.length === 0 && (
            <div className="text-center py-12 text-slate-400">
              暂无章节摘要。完成“生成章节 → 自检 → 润色 → 接受”后，系统会从最终正文中自动提取摘要。
            </div>
          )}
          {!v15Loading && summaries.length > 0 && (
            <div className="space-y-3">
              {summaries.map((s: any) => (
                <div key={s.id} className="bg-slate-800/50 rounded-xl p-4 border border-slate-700 space-y-2">
                  <h3 className="text-sm font-medium text-indigo-300">第 {s.chapterNo} 章 {s.title || ""}</h3>
                  <p className="text-sm text-slate-300">{s.summary}</p>
                  {s.nextChapterHint && <p className="text-xs text-purple-300">下一章衔接：{s.nextChapterHint}</p>}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* V1.5: Story Events Tab */}
      {activeTab === "events" && (
        <>
          <div className="flex items-center justify-between">
            <select value={v2EventType} onChange={(e) => { setV2EventType(e.target.value); }} className="bg-slate-700 text-sm text-slate-200 rounded-lg px-3 py-1.5 border border-slate-600">
              <option value="">全部类型</option>
              <option value="RELATIONSHIP">关系</option>
              <option value="CONFLICT">冲突</option>
              <option value="DISCOVERY">发现</option>
              <option value="TURNING_POINT">转折</option>
              <option value="BATTLE">战斗</option>
              <option value="DEATH">死亡</option>
            </select>
            <button onClick={() => loadV15Data("events", true)} disabled={v15Loading} className="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded text-xs text-slate-300">刷新</button>
          </div>
          {v15Loading && <div className="flex items-center justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div></div>}
          {v15Error && <div className="bg-red-900/20 border border-red-700/30 rounded-lg p-3"><p className="text-red-400 text-sm">{v15Error}</p></div>}
          {!v15Loading && !v15Error && events.length === 0 && (
            <div className="text-center py-12 text-slate-400">
              暂无故事事件。接受章节后，系统会抽取战斗、发现、转折、关系变化等事件。
            </div>
          )}
          {!v15Loading && events.length > 0 && (
            <div className="space-y-2">
              {events.map((e: any) => (
                <div key={e.id} className="bg-slate-800/50 rounded-lg p-3 border border-slate-700 flex items-center gap-3">
                  <span className={"px-2 py-1 rounded text-xs font-medium " + (e.importance >= 4 ? "bg-amber-600/20 text-amber-300" : "bg-slate-700 text-slate-300")}>重要度 {e.importance}</span>
                  <span className="px-2 py-1 rounded text-xs bg-indigo-600/20 text-indigo-300">{e.eventType}</span>
                  <div className="flex-1">
                    <div className="text-sm font-medium">{e.title}</div>
                    <div className="text-xs text-slate-400">{e.description}</div>
                  </div>
                  <span className="text-xs text-slate-500">第 {e.chapterNo} 章</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* V1.5: Character States Tab */}
      {activeTab === "characterStates" && (
        <>
          <div className="flex justify-end">
            <button onClick={() => loadV15Data("characterStates", true)} disabled={v15Loading} className="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded text-xs text-slate-300">刷新</button>
          </div>
          {v15Loading && <div className="flex items-center justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div></div>}
          {v15Error && <div className="bg-red-900/20 border border-red-700/30 rounded-lg p-3"><p className="text-red-400 text-sm">{v15Error}</p></div>}
          {!v15Loading && !v15Error && characterStates.length === 0 && (
            <div className="text-center py-12 text-slate-400">
              暂无人物状态。接受章节后，系统会根据最终正文更新角色位置、目标、关系、情绪和能力状态。
            </div>
          )}
          {!v15Loading && characterStates.length > 0 && (
            <div className="space-y-3">
              {characterStates.map((cs: any) => (
                <div key={cs.id} className="bg-slate-800/50 rounded-xl p-4 border border-slate-700 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium text-indigo-300">{cs.characterName}</h3>
                    <span className="text-xs text-slate-500">第 {cs.chapterNo} 章</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-400">
                    <div><span className="text-slate-500">位置：</span>{cs.location || "未知"}</div>
                    <div><span className="text-slate-500">修为：</span>{cs.powerLevel || "未知"}</div>
                    <div><span className="text-slate-500">身体：</span>{cs.physicalStatus || "未知"}</div>
                    <div><span className="text-slate-500">情绪：</span>{cs.emotionalState || "未知"}</div>
                    <div className="col-span-2"><span className="text-slate-500">目标：</span>{cs.currentGoal || "未知"}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* V1.5: Foreshadowing Tab */}
      {activeTab === "foreshadowing" && (
        <>
          <div className="flex items-center justify-between">
            <select value={foreshadowingFilter} onChange={(e) => { setForeshadowingFilter(e.target.value); }} className="bg-slate-700 text-sm text-slate-200 rounded-lg px-3 py-1.5 border border-slate-600">
              <option value="">全部状态</option>
              <option value="OPEN">未回收</option>
              <option value="RESOLVED">已回收</option>
              <option value="ABANDONED">已放弃</option>
            </select>
            <button onClick={() => loadV15Data("foreshadowing", true)} disabled={v15Loading} className="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded text-xs text-slate-300">刷新</button>
          </div>
          {v15Loading && <div className="flex items-center justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div></div>}
          {v15Error && <div className="bg-red-900/20 border border-red-700/30 rounded-lg p-3"><p className="text-red-400 text-sm">{v15Error}</p></div>}
          {!v15Loading && !v15Error && foreshadowingItems.length === 0 && (
            <div className="text-center py-12 text-slate-400">
              暂无伏笔。接受章节后，系统会识别新增伏笔和已回收伏笔，供后续章节续写时使用。
            </div>
          )}
          {!v15Loading && foreshadowingItems.length > 0 && (
            <div className="space-y-2">
              {foreshadowingItems.map((f: any) => (
                <div key={f.id} className="bg-slate-800/50 rounded-lg p-3 border border-slate-700 flex items-center gap-3">
                  <span className={"px-2 py-1 rounded text-xs font-medium " + (f.status === "OPEN" ? "bg-emerald-600/20 text-emerald-300" : f.status === "RESOLVED" ? "bg-blue-600/20 text-blue-300" : "bg-slate-700 text-slate-300")}>{f.status === "OPEN" ? "未回收" : f.status === "RESOLVED" ? "已回收" : "已放弃"}</span>
                  <span className="px-2 py-1 rounded text-xs bg-amber-600/20 text-amber-300">重要度 {f.importance}</span>
                  <div className="flex-1">
                    <div className="text-sm font-medium">{f.content}</div>
                    {f.purpose && <div className="text-xs text-slate-400">用途：{f.purpose}</div>}
                  </div>
                  <span className="text-xs text-slate-500">第 {f.createdChapterNo} 章</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {activeTab === "temporalState" && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">时间态</h2>
            <div className="flex gap-2">
              <button onClick={() => loadTemporalState()} className="px-3 py-1 bg-slate-700 text-slate-300 rounded text-sm hover:bg-slate-600">刷新</button>
              <button onClick={async () => { await api.rebuildTemporalState(id); loadTemporalState() }} className="px-3 py-1 bg-amber-600 text-white rounded text-sm hover:bg-amber-500">重建状态</button>
            </div>
          </div>
          {temporalState ? (
            <div className="space-y-3">
              <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                <div className="text-sm text-slate-400">当前进度</div>
                <div className="text-lg font-medium">第 {temporalState.currentChapterNo} 章 {temporalState.currentVolumeNo ? "| 第 " + temporalState.currentVolumeNo + " 卷" : ""}</div>
              </div>
              {temporalState.globalStorySummary && (
                <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                  <div className="text-sm text-slate-400 mb-1">故事摘要</div>
                  <div className="text-sm text-slate-300 whitespace-pre-wrap">{temporalState.globalStorySummary}</div>
                </div>
              )}
              {temporalState.currentArcSummary && (
                <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                  <div className="text-sm text-slate-400 mb-1">当前弧线</div>
                  <div className="text-sm text-slate-300">{temporalState.currentArcSummary}</div>
                </div>
              )}
              {temporalState.activeConflicts && temporalState.activeConflicts.length > 0 && (
                <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                  <div className="text-sm text-slate-400 mb-2">活跃冲突</div>
                  {temporalState.activeConflicts.map((c: any, i: number) => (
                    <div key={i} className="flex items-center gap-2 mb-1"><span className="px-2 py-0.5 rounded text-xs bg-red-900/50 text-red-300">{c.status}</span><span className="text-sm">{c.title}</span></div>
                  ))}
                </div>
              )}
              {temporalState.activeForeshadowing && temporalState.activeForeshadowing.length > 0 && (
                <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                  <div className="text-sm text-slate-400 mb-2">活跃伏笔</div>
                  {temporalState.activeForeshadowing.map((f: any, i: number) => (
                    <div key={i} className="text-sm text-slate-300 mb-1">- {f.content} <span className="text-xs text-slate-500">(第 {f.createdChapterNo} 章)</span></div>
                  ))}
                </div>
              )}
              {temporalState.activeCharacters && temporalState.activeCharacters.length > 0 && (
                <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                  <div className="text-sm text-slate-400 mb-2">活跃角色</div>
                  {temporalState.activeCharacters.map((c: any, i: number) => (
                    <div key={i} className="text-sm mb-1"><span className="font-medium">{c.characterName}</span> <span className="text-slate-400">| {cleanText(c.location, "未知位置")} | {cleanText(c.powerLevel, "未知修为")}</span></div>
                  ))}
                </div>
              )}
              {temporalState.worldState && Object.keys(temporalState.worldState).length > 0 && (
                <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                  <div className="text-sm text-slate-400 mb-1">世界状态</div>
                  <pre className="text-xs text-slate-300 whitespace-pre-wrap">{JSON.stringify(temporalState.worldState, null, 2)}</pre>
                </div>
              )}
              {temporalState.relationshipState && Object.keys(temporalState.relationshipState).length > 0 && (
                <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                  <div className="text-sm text-slate-400 mb-1">人物关系</div>
                  {Object.entries(temporalState.relationshipState).map(([key, val]: any) => (
                    <div key={key} className="text-sm text-slate-300">{key}: {String(val)}</div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 text-slate-400">暂无时间态数据，请先点击“重建状态”按钮</div>
          )}
        </div>
      )}

      {activeTab === "eventTimeline" && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">事件时间线</h2>
            <button onClick={() => loadEventLogs()} className="px-3 py-1 bg-slate-700 text-slate-300 rounded text-sm hover:bg-slate-600">刷新</button>
          </div>
          <div className="flex gap-2 flex-wrap">
            <select value={v2EventType} onChange={e => setV2EventType(e.target.value)} className="px-2 py-1 bg-slate-700 border border-slate-600 rounded text-sm text-slate-300">
              <option value="">全部类型</option>
              <option value="PLOT_ADVANCE">剧情推进</option>
              <option value="CONFLICT_START">冲突开始</option>
              <option value="CONFLICT_RESOLVE">冲突解决</option>
              <option value="CHARACTER_CHANGE">角色变化</option>
              <option value="RELATION_CHANGE">关系变化</option>
              <option value="POWER_UPGRADE">实力提升</option>
              <option value="FORESHADOWING_ADD">新增伏笔</option>
              <option value="FORESHADOWING_RESOLVE">伏笔回收</option>
            </select>
            <select value={v2Importance} onChange={e => setV2Importance(Number(e.target.value))} className="px-2 py-1 bg-slate-700 border border-slate-600 rounded text-sm text-slate-300">
              <option value={0}>不限重要度</option>
              <option value={3}>3+ 重要事件</option>
              <option value={4}>4+ 重要事件</option>
              <option value={5}>5+ 重要事件</option>
            </select>
          </div>
          {eventLogs.length > 0 ? (
            <div className="space-y-4">
              {Object.entries(eventLogs.reduce((acc: any, e: EventLogEntry) => { const k = "第" + e.chapterNo + "章"; if (!acc[k]) acc[k] = []; acc[k].push(e); return acc }, {} as Record<string, EventLogEntry[]>)).map(([chapter, events]: any) => (
                <div key={chapter}>
                  <div className="text-sm font-semibold text-indigo-400 mb-2">{chapter}</div>
                  {(events as EventLogEntry[]).map((e: EventLogEntry) => (
                    <div key={e.id} className="ml-4 mb-2 bg-slate-800/50 rounded p-3 border border-slate-700">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-1.5 py-0.5 rounded text-xs bg-indigo-900/50 text-indigo-300">{e.eventType}</span>
                        <span className="text-sm font-medium">{e.title}</span>
                        <span className="text-xs text-slate-500">{"*".repeat(Math.min(e.importance, 5))}</span>
                      </div>
                      <div className="text-sm text-slate-400">{e.detail}</div>
                      {e.participants && e.participants.length > 0 && <div className="text-xs text-slate-500 mt-1">参与者: {e.participants.join(", ")}</div>}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-slate-400">暂无事件日志数据</div>
          )}
        </div>
      )}

      {activeTab === "snapshots" && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">快照</h2>
            <div className="flex gap-2">
              <button onClick={() => loadSnapshots()} className="px-3 py-1 bg-slate-700 text-slate-300 rounded text-sm hover:bg-slate-600">刷新</button>
              <button onClick={async () => { try { const ch = prompt("输入章节号"); if (ch) { await api.createSnapshot(id, { chapterNo: parseInt(ch), snapshotType: "MANUAL" }); loadSnapshots() } } catch(e) {} }} className="px-3 py-1 bg-indigo-600 text-white rounded text-sm hover:bg-indigo-500">创建快照</button>
            </div>
          </div>
          {selectedSnapshot ? (
            <div>
              <button onClick={() => setSelectedSnapshot(null)} className="text-sm text-indigo-400 hover:text-indigo-300 mb-2">&larr; 返回列表</button>
              <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                <h3 className="font-medium mb-2">{selectedSnapshot.title}</h3>
                <div className="text-sm text-slate-400 mb-2">{selectedSnapshot.summary}</div>
                <pre className="text-xs text-slate-300 whitespace-pre-wrap bg-slate-900/50 p-3 rounded max-h-96 overflow-auto">{JSON.stringify(selectedSnapshot.stateData, null, 2)}</pre>
              </div>
            </div>
          ) : snapshots.length > 0 ? (
            <div className="space-y-2">
              {snapshots.map((s: StateSnapshotEntry) => (
                <div key={s.id} className="bg-slate-800/50 rounded p-3 border border-slate-700 flex justify-between items-center cursor-pointer hover:bg-slate-700/50" onClick={() => setSelectedSnapshot(s)}>
                  <div>
                    <div className="flex items-center gap-2"><span className="font-medium text-sm">{s.title}</span><span className="px-1.5 py-0.5 rounded text-xs bg-teal-900/50 text-teal-300">{s.snapshotType}</span></div>
                    <div className="text-xs text-slate-400 mt-1">第 {s.chapterNo} 章 | {new Date(s.createdAt).toLocaleString()}</div>
                  </div>
                  <span className="text-indigo-400 text-sm">查看</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-slate-400">暂无快照数据。快照会在每5章自动创建，也可以手动创建。</div>
          )}
        </div>
      )}

      {activeTab === "liveStateCache" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">实时状态缓存</h2>
              <p className="text-sm text-slate-400">用于章节生成前快速读取当前人物、地点、冲突、伏笔和最近事件。</p>
            </div>
            <div className="flex gap-2">
              <button onClick={loadLiveStateCache} className="px-3 py-1 bg-slate-700 text-slate-300 rounded text-sm hover:bg-slate-600">刷新</button>
              <button onClick={refreshLiveStateCache} className="px-3 py-1 bg-indigo-600 text-white rounded text-sm hover:bg-indigo-500">重建缓存</button>
            </div>
          </div>
          {!liveStateCache ? (
            <div className="bg-slate-800/40 rounded-lg p-6 border border-slate-700 text-sm text-slate-400">暂无实时缓存。接受章节后会自动更新，也可以点击“重建缓存”。</div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  ["人物", liveStateCache.cacheData?.activeCharacters?.length || 0],
                  ["地点", liveStateCache.cacheData?.activeLocations?.length || 0],
                  ["冲突", liveStateCache.cacheData?.activeConflicts?.length || 0],
                  ["伏笔", liveStateCache.cacheData?.activeForeshadowing?.length || 0],
                ].map(([label, value]) => (
                  <div key={label as string} className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                    <div className="text-xs text-slate-400">{label}</div>
                    <div className="text-xl font-semibold text-slate-100">{value as number}</div>
                  </div>
                ))}
              </div>
              <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-slate-200">缓存内容</h3>
                  <span className="text-xs text-slate-500">v{liveStateCache.version || 1}</span>
                </div>
                <pre className="text-xs text-slate-300 whitespace-pre-wrap bg-slate-900/50 p-3 rounded max-h-96 overflow-auto">{JSON.stringify(liveStateCache.cacheData || {}, null, 2)}</pre>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "chapterVersions" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">章节版本</h2>
              <p className="text-sm text-slate-400">集中查看项目内生成、润色、接受和恢复版本。恢复操作在章节详情页执行。</p>
            </div>
            <button onClick={loadChapterVersions} className="px-3 py-1 bg-slate-700 text-slate-300 rounded text-sm hover:bg-slate-600">刷新</button>
          </div>
          {chapterVersions.length === 0 ? (
            <div className="bg-slate-800/40 rounded-lg p-6 border border-slate-700 text-sm text-slate-400">暂无章节版本。生成、润色、接受章节后会自动创建版本记录。</div>
          ) : (
            <div className="space-y-2">
              {chapterVersions.map((version) => (
                <div key={version.id} className="bg-slate-800/50 rounded-lg p-3 border border-slate-700 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-indigo-900/50 text-indigo-300 text-xs">第 {version.chapterNo} 章</span>
                      <span className="px-2 py-0.5 rounded bg-slate-700 text-slate-300 text-xs">v{version.versionNo}</span>
                      <span className="text-sm text-slate-200">{version.versionType}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">{version.changeReason || "无说明"} | {new Date(version.createdAt).toLocaleString()}</div>
                  </div>
                  <button onClick={() => router.push("/projects/" + id + "/chapters/" + version.chapterNo)} className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded text-xs text-slate-200">打开章节</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "scenes" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">场景生成记录</h2>
              <p className="text-sm text-slate-400">查看 V3.0 场景循环、章节合成和单章调试入口。场景生成后的章节仍需要继续自检、润色和接受。</p>
            </div>
            <button onClick={loadSceneRecords} disabled={sceneRecordsLoading} className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-700 rounded-lg text-sm text-slate-200">刷新</button>
          </div>
          {sceneRecordsError && <div className="bg-red-900/20 border border-red-700/30 rounded-lg p-3 text-sm text-red-300">{sceneRecordsError}</div>}
          {sceneRecordsLoading ? (
            <div className="bg-slate-800/40 rounded-lg p-6 border border-slate-700 text-sm text-slate-400">加载场景记录中...</div>
          ) : sceneRecords.length === 0 ? (
            <div className="bg-slate-800/40 rounded-lg p-6 border border-slate-700 text-sm text-slate-400">
              暂无场景记录。可以在章节详情页使用“场景级生成”，或在项目概览中选择“场景级生成第一章”。
            </div>
          ) : (
            <div className="space-y-3">
              {sceneRecords.map((record) => {
                const latestRun = record.runs[0]
                return (
                  <div key={record.chapterNo} className="rounded-lg border border-slate-700 bg-slate-800/50 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-medium text-slate-100">第 {record.chapterNo} 章</h3>
                        <p className="text-xs text-slate-400">运行 {record.runs.length} 次，最近状态 {latestRun?.status || "无"}</p>
                      </div>
                      <button onClick={() => router.push("/projects/" + id + "/chapters/" + record.chapterNo)} className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 rounded text-xs text-white">打开场景详情</button>
                    </div>
                    {latestRun && (
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                        <div className="rounded bg-slate-900/50 p-2">总场景：{latestRun.totalScenes}</div>
                        <div className="rounded bg-slate-900/50 p-2">完成：{latestRun.completedScenes}</div>
                        <div className="rounded bg-slate-900/50 p-2">修复：{latestRun.repairedScenes}</div>
                        <div className="rounded bg-slate-900/50 p-2">失败：{latestRun.failedScenes}</div>
                        <div className="rounded bg-slate-900/50 p-2">完成时间：{latestRun.finishedAt ? new Date(latestRun.finishedAt).toLocaleString() : "运行中"}</div>
                      </div>
                    )}
                    {record.composition && (
                      <div className="rounded border border-cyan-700/30 bg-cyan-950/20 p-3">
                        <div className="mb-1 flex items-center justify-between text-xs text-cyan-200">
                          <span>章节合成结果</span>
                          <span>{record.composition.wordCount} 字</span>
                        </div>
                        <p className="line-clamp-4 whitespace-pre-wrap text-sm text-slate-300">{record.composition.composedContent}</p>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === "tension" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">张力曲线</h2>
              <p className="text-sm text-slate-400">接受章节后自动生成，帮助判断冲突、爽点和钩子是否持续有效。</p>
            </div>
            <button onClick={loadTension} disabled={v25Loading} className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-700 rounded-lg text-sm text-slate-200">刷新</button>
          </div>
          {v25Error && <div className="bg-red-900/20 border border-red-700/30 rounded-lg p-3 text-sm text-red-300">{v25Error}</div>}
          {tensionAnalysis && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                <div className="text-xs text-slate-400">平均张力</div>
                <div className="text-2xl font-semibold text-indigo-300">{tensionAnalysis.averageTension || 0}</div>
              </div>
              <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                <div className="text-xs text-slate-400">趋势</div>
                <div className="text-lg font-medium text-slate-200">{tensionAnalysis.trend || "flat"}</div>
              </div>
              <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                <div className="text-xs text-slate-400">建议</div>
                <div className="text-sm text-slate-300">{(tensionAnalysis.suggestions || [])[0] || "暂无建议"}</div>
              </div>
            </div>
          )}
          {v25Loading ? (
            <div className="bg-slate-800/40 rounded-lg p-6 border border-slate-700 text-sm text-slate-400">加载张力数据中...</div>
          ) : tensionCurve.length === 0 ? (
            <div className="bg-slate-800/40 rounded-lg p-6 border border-slate-700 text-sm text-slate-400">暂无张力曲线。接受章节后系统会生成张力点，也可以在章节页手动生成经验评分后再刷新。</div>
          ) : (
            <div className="space-y-3">
              {tensionCurve.map((point) => (
                <div key={point.id} className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                  <div className="flex items-center justify-between mb-3">
                    <div className="text-sm font-medium">第 {point.chapterNo} 章</div>
                    <div className="text-sm text-indigo-300">总张力 {point.overallTension}</div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    {[
                      ["冲突", point.conflictLevel],
                      ["爽点", point.coolPointLevel],
                      ["危机", point.crisisLevel],
                      ["钩子", point.hookLevel],
                    ].map(([label, value]) => (
                      <div key={label as string}>
                        <div className="flex justify-between text-slate-400 mb-1"><span>{label}</span><span>{value as number}</span></div>
                        <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden"><div className="h-full bg-indigo-500" style={{ width: Math.min(100, value as number) + "%" }} /></div>
                      </div>
                    ))}
                  </div>
                  {point.analysis && <p className="mt-3 text-xs text-slate-400">{point.analysis}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "creativeAnalysis" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">创作分析</h2>
              <p className="text-sm text-slate-400">基于经验评分和张力曲线生成后续创作建议。</p>
            </div>
            <button
              onClick={async () => { setV25Loading(true); setV25Error(""); try { setCreativeAnalysis(await api.generateCreativeAnalysis(id)) } catch (e: any) { setV25Error(e.message || "生成创作分析失败") } finally { setV25Loading(false) } }}
              disabled={v25Loading}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 rounded-lg text-sm text-white"
            >
              {v25Loading ? "生成中..." : "生成分析"}
            </button>
          </div>
          {v25Error && <div className="bg-red-900/20 border border-red-700/30 rounded-lg p-3 text-sm text-red-300">{v25Error}</div>}
          {!creativeAnalysis ? (
            <div className="bg-slate-800/40 rounded-lg p-6 border border-slate-700 text-sm text-slate-400">暂无创作分析。接受至少一章后生成，会得到优势、风险和后续章节建议。</div>
          ) : (
            <div className="space-y-4">
              <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                <h3 className="text-sm font-medium text-indigo-300 mb-2">整体判断</h3>
                <p className="text-sm text-slate-300">{creativeAnalysis.summary || "暂无摘要"}</p>
              </div>
              {["strengths", "risks", "nextChapterSuggestions"].map((key) => (
                <div key={key} className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                  <h3 className="text-sm font-medium text-slate-200 mb-2">{key === "strengths" ? "优势" : key === "risks" ? "风险" : "后续建议"}</h3>
                  <ul className="list-disc list-inside text-sm text-slate-400 space-y-1">
                    {(creativeAnalysis[key] || []).map((item: string, index: number) => <li key={index}>{item}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
