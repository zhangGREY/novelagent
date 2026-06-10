"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { api, apiFetch } from "@/lib/api"
import type {
  DashboardDto,
  OutlineDto,
  ChapterDto,
  ChapterSummary,
  StoryEvent,
  CharacterState,
  ForeshadowingItem,
  TemporalState,
  EventLogEntry,
  StateSnapshotEntry,
  ChapterVersionEntry,
  ExperienceEvaluation,
  TensionCurvePoint,
  ScenePlan,
  SceneLoopRun,
  AiGenerationLog,
  RiskSuggestion,
  ApplyRiskSuggestionResult,
} from "@/lib/api-types"

import { StatusPanel } from "./StatusPanel"
import { OutlinePanel } from "./OutlinePanel"
import { QualityPanel } from "./QualityPanel"
import { StoryHealthPanel } from "./StoryHealthPanel"
import { MemoryPanel } from "./MemoryPanel"
import { ScenePanel } from "./ScenePanel"
import { LogsPanel } from "./LogsPanel"
import { VersionsPanel } from "./VersionsPanel"
import { KnowledgePanel } from "./KnowledgePanel"

const TABS = [
  { key: "status", label: "状态总览" },
  { key: "outline", label: "大纲进度" },
  { key: "quality", label: "质量风险" },
  { key: "story", label: "故事线健康" },
  { key: "memory", label: "记忆写入" },
  { key: "scene", label: "场景生成" },
  { key: "logs", label: "模型日志" },
  { key: "versions", label: "版本快照" },
  { key: "knowledge", label: "知识建议" },
] as const

type TabKey = (typeof TABS)[number]["key"]

export default function DiagnosticsPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const searchParams = useSearchParams()
  const activeTab = (searchParams.get("tab") || "status") as TabKey
  const [dashboard, setDashboard] = useState<DashboardDto | null>(null)
  const [outlines, setOutlines] = useState<OutlineDto[]>([])
  const [chapters, setChapters] = useState<ChapterDto[]>([])
  const [summaries, setSummaries] = useState<ChapterSummary[]>([])
  const [events, setEvents] = useState<StoryEvent[]>([])
  const [characterStates, setCharacterStates] = useState<CharacterState[]>([])
  const [foreshadowing, setForeshadowing] = useState<ForeshadowingItem[]>([])
  const [temporalState, setTemporalState] = useState<TemporalState | null>(null)
  const [eventLogs, setEventLogs] = useState<EventLogEntry[]>([])
  const [snapshots, setSnapshots] = useState<StateSnapshotEntry[]>([])
  const [logs, setLogs] = useState<AiGenerationLog[]>([])
  const [evaluations, setEvaluations] = useState<ExperienceEvaluation[]>([])
  const [tension, setTension] = useState<TensionCurvePoint[]>([])
  const [scenePlans, setScenePlans] = useState<ScenePlan[]>([])
  const [sceneRuns, setSceneRuns] = useState<SceneLoopRun[]>([])
  const [versions, setVersions] = useState<ChapterVersionEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [riskSuggestions, setRiskSuggestions] = useState<RiskSuggestion[]>([])
  const [applyingSuggestion, setApplyingSuggestion] = useState("")
  const [applyResult, setApplyResult] = useState<ApplyRiskSuggestionResult | null>(null)

  const switchTab = (tab: TabKey) => router.push(`/projects/${id}/diagnostics?tab=${tab}`)

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const dashboardData = await api.getProjectDashboard(id)
      setDashboard(dashboardData)
      const chapterNo = dashboardData.currentChapter?.chapterNo || dashboardData.sceneSummary.chapterNo || 1
      const [
        outlineData,
        chapterData,
        summaryData,
        eventData,
        characterData,
        foreshadowingData,
        temporalData,
        eventLogData,
        snapshotData,
        logData,
        evalData,
        tensionData,
        scenePlanData,
        sceneRunData,
        versionData,
        riskSuggestionData,
      ] = await Promise.all([
        apiFetch<OutlineDto[]>(`/projects/${id}/outlines`).catch(() => []),
        api.getChapters(id).catch(() => []),
        api.getSummaries(id).catch(() => []),
        api.getEvents(id).catch(() => []),
        api.getCharacterStates(id).catch(() => []),
        api.getForeshadowing(id).catch(() => []),
        api.getTemporalState(id).catch(() => null),
        api.getEventLogs(id, { limit: 60 }).catch(() => []),
        api.getSnapshots(id).catch(() => []),
        api.getLogs(id).catch(() => []),
        api.getExperienceEvaluations(id).catch(() => []),
        api.getTensionCurve(id).catch(() => []),
        api.getScenePlans(id, chapterNo).catch(() => []),
        api.getSceneLoopRuns(id, chapterNo).catch(() => []),
        dashboardData.currentChapter ? api.getChapterVersions(id, dashboardData.currentChapter.chapterNo).catch(() => []) : Promise.resolve([]),
        api.getRiskSuggestions(id).catch(() => []),
      ])
      setOutlines(outlineData)
      setChapters(chapterData as ChapterDto[])
      setSummaries(summaryData as ChapterSummary[])
      setEvents(eventData as StoryEvent[])
      setCharacterStates(characterData as CharacterState[])
      setForeshadowing(foreshadowingData as ForeshadowingItem[])
      setTemporalState(temporalData as TemporalState | null)
      setEventLogs(eventLogData as EventLogEntry[])
      setSnapshots(snapshotData as StateSnapshotEntry[])
      setLogs(logData as AiGenerationLog[])
      setEvaluations(evalData as ExperienceEvaluation[])
      setTension([...(tensionData as TensionCurvePoint[])].sort((a, b) => b.chapterNo - a.chapterNo))
      setScenePlans(scenePlanData as ScenePlan[])
      setSceneRuns(sceneRunData as SceneLoopRun[])
      setVersions(versionData as ChapterVersionEntry[])
      setRiskSuggestions(riskSuggestionData as RiskSuggestion[])
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "加载诊断中心失败"
      setError(message)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { load() }, [load])

  const validTab = useMemo(() => TABS.some((tab) => tab.key === activeTab) ? activeTab : "status", [activeTab])

  useEffect(() => {
    const section = searchParams.get("section")
    if (!loading && section) {
      document.getElementById(section)?.scrollIntoView({ block: "start" })
    }
  }, [loading, searchParams])

  const applySuggestion = useCallback(async (suggestion: RiskSuggestion) => {
    if (!suggestion.enabled) return
    const preview = suggestion.previewChanges.length > 0
      ? "\n\n将执行：\n" + suggestion.previewChanges.map((item) => "• " + item).join("\n")
      : ""
    const confirmed = window.confirm(`应用建议：${suggestion.title}${preview}`)
    if (!confirmed) return

    if (suggestion.actionType === "OPEN_CHAPTER_DETAIL" || suggestion.actionType === "OPEN_STORY_HEALTH") {
      if (suggestion.route) router.push(suggestion.route)
      return
    }

    setApplyingSuggestion(suggestion.id)
    setError("")
    try {
      const result = await api.applyRiskSuggestion(id, suggestion.id)
      setApplyResult(result)
      await load()
      if (result.route && (result.actionType === "POLISH_CURRENT_CHAPTER")) {
        router.push(result.route)
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "应用建议失败")
    } finally {
      setApplyingSuggestion("")
    }
  }, [id, load, router])

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-950 px-6 py-10 text-slate-100">
        <div className="mx-auto max-w-7xl">
          <div className="h-8 w-56 animate-pulse rounded bg-slate-800" />
          <div className="mt-6 h-96 animate-pulse rounded-lg bg-slate-900" />
        </div>
      </main>
    )
  }

  if (!dashboard) {
    return (
      <main className="min-h-screen bg-slate-950 px-6 py-10 text-slate-100">
        <div className="mx-auto max-w-3xl rounded-lg border border-red-500/40 bg-red-500/10 p-8">
          <h1 className="text-xl font-semibold">诊断中心加载失败</h1>
          <p className="mt-2 text-sm text-red-100">{error || "未能读取项目数据。"}</p>
          <button onClick={load} className="mt-5 rounded-md bg-red-500 px-4 py-2 text-sm text-white">重新加载</button>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="border-b border-slate-800 bg-slate-950/95 px-6 py-5">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="text-sm text-slate-400">长篇诊断中心</div>
            <h1 className="mt-1 text-2xl font-semibold">{dashboard.project.title || "未命名项目"}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/projects/${id}`} className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-100 hover:bg-slate-900">返回工作台</Link>
            <Link href={`/projects/${id}/outline`} className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-100 hover:bg-slate-900">大纲页</Link>
            <Link href="/knowledge" className="rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-950 hover:bg-white">知识库</Link>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-6 py-6">
        {error && <div className="mb-5 rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">{error}</div>}
        <div className="mb-6 flex gap-2 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => switchTab(tab.key)}
              className={"whitespace-nowrap rounded-md px-3 py-2 text-sm " + (validTab === tab.key ? "bg-indigo-500 text-white" : "border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800")}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {validTab === "status" && <StatusPanel dashboard={dashboard} projectId={id} />}
        {validTab === "outline" && <OutlinePanel dashboard={dashboard} outlines={outlines} chapters={chapters} projectId={id} />}
        {validTab === "quality" && (
          <QualityPanel
            dashboard={dashboard}
            evaluations={evaluations}
            tension={tension}
            suggestions={riskSuggestions}
            applyingSuggestion={applyingSuggestion}
            applyResult={applyResult}
            onApplySuggestion={applySuggestion}
          />
        )}
        {validTab === "story" && <StoryHealthPanel dashboard={dashboard} foreshadowing={foreshadowing} eventLogs={eventLogs} />}
        {validTab === "memory" && <MemoryPanel dashboard={dashboard} summaries={summaries} events={events} characterStates={characterStates} temporalState={temporalState} projectId={id} />}
        {validTab === "scene" && <ScenePanel dashboard={dashboard} plans={scenePlans} runs={sceneRuns} projectId={id} />}
        {validTab === "logs" && <LogsPanel logs={logs} />}
        {validTab === "versions" && <VersionsPanel snapshots={snapshots} versions={versions} dashboard={dashboard} projectId={id} />}
        {validTab === "knowledge" && <KnowledgePanel projectId={id} />}
      </div>
    </main>
  )
}
