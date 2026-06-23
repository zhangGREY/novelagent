"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useProjectId } from "@/lib/spa-params"
import { api, apiFetch } from "@/lib/api"
import type {
  DashboardDto, OutlineDto, ChapterDto, ChapterSummary,
  StoryEvent, CharacterState, ForeshadowingItem, TemporalState,
  StateSnapshotEntry, ChapterVersionEntry,
  ExperienceEvaluation, TensionCurvePoint, ScenePlan, SceneLoopRun,
  AiGenerationLog, RiskSuggestion, ApplyRiskSuggestionResult,
  QualityRunDto,
} from "@/lib/api-types"

import { AppShell } from "@/components/layout/AppShell"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ErrorAlert } from "@/components/business/ErrorAlert"
import { PageLoading } from "@/components/business/LoadingOverlay"
import { ConfirmDialog } from "@/components/business/ConfirmDialog"
import { Separator } from "@/components/ui/separator"
import {
  LayoutDashboard, FileText, Shield, Heart, Database,
  Layers, ScrollText, History, BookOpen, Stethoscope, ArrowLeft,
  Workflow,
} from "lucide-react"

import { StatusPanel } from "./StatusPanel"
import { OutlinePanel } from "./OutlinePanel"
import { QualityPanel } from "./QualityPanel"
import { StoryHealthPanel } from "./StoryHealthPanel"
import { MemoryPanel } from "./MemoryPanel"
import { ScenePanel } from "./ScenePanel"
import { LogsPanel } from "./LogsPanel"
import { VersionsPanel } from "./VersionsPanel"
import { KnowledgePanel } from "./KnowledgePanel"
import { QualityRunsPanel } from "./QualityRunsPanel"

const TABS = [
  { key: "status", label: "状态总览", icon: LayoutDashboard },
  { key: "outline", label: "大纲进度", icon: FileText },
  { key: "quality", label: "质量风险", icon: Shield },
  { key: "story", label: "故事线健康", icon: Heart },
  { key: "memory", label: "记忆写入", icon: Database },
  { key: "scene", label: "场景生成", icon: Layers },
  { key: "logs", label: "模型日志", icon: ScrollText },
  { key: "pipeline", label: "质量流水线", icon: Workflow },
  { key: "versions", label: "版本快照", icon: History },
  { key: "knowledge", label: "知识建议", icon: BookOpen },
] as const

type TabKey = (typeof TABS)[number]["key"]

export default function DiagnosticsPage() {
  const id = useProjectId()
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
  const [pendingSuggestion, setPendingSuggestion] = useState<RiskSuggestion | null>(null)
  const [qualityRuns, setQualityRuns] = useState<QualityRunDto[]>([])

  const switchTab = (tab: TabKey) => router.push(`/projects/${id}/diagnostics?tab=${tab}`)

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const dashboardData = await api.getProjectDashboard(id)
      setDashboard(dashboardData)
      const chapterNo = dashboardData.currentChapter?.chapterNo || dashboardData.sceneSummary.chapterNo || 1
      const [
        outlineData, chapterData, summaryData, eventData, characterData,
        foreshadowingData, temporalData, snapshotData,
        logData, evalData, tensionData, scenePlanData, sceneRunData,
        versionData, riskSuggestionData, qualityRunData,
      ] = await Promise.all([
        apiFetch<OutlineDto[]>(`/projects/${id}/outlines`).catch(() => []),
        api.getChapters(id).catch(() => []),
        api.getSummaries(id).catch(() => []),
        api.getEvents(id).catch(() => []),
        api.getCharacterStates(id).catch(() => []),
        api.getForeshadowing(id).catch(() => []),
        api.getTemporalState(id).catch(() => null),
        api.getSnapshots(id).catch(() => []),
        api.getLogs(id).catch(() => []),
        api.getExperienceEvaluations(id).catch(() => []),
        api.getTensionCurve(id).catch(() => []),
        api.getScenePlans(id, chapterNo).catch(() => []),
        api.getSceneLoopRuns(id, chapterNo).catch(() => []),
        dashboardData.currentChapter ? api.getChapterVersions(id, dashboardData.currentChapter.chapterNo).catch(() => []) : Promise.resolve([]),
        api.getRiskSuggestions(id).catch(() => []),
        api.getQualityRuns(id).catch(() => []),
      ])
      setOutlines(outlineData)
      setChapters(chapterData as ChapterDto[])
      setSummaries(summaryData as ChapterSummary[])
      setEvents(eventData as StoryEvent[])
      setCharacterStates(characterData as CharacterState[])
      setForeshadowing(foreshadowingData as ForeshadowingItem[])
      setTemporalState(temporalData as TemporalState | null)
      setSnapshots(snapshotData as StateSnapshotEntry[])
      setLogs(logData as AiGenerationLog[])
      setEvaluations(evalData as ExperienceEvaluation[])
      setTension([...(tensionData as TensionCurvePoint[])].sort((a, b) => b.chapterNo - a.chapterNo))
      setScenePlans(scenePlanData as ScenePlan[])
      setSceneRuns(sceneRunData as SceneLoopRun[])
      setVersions(versionData as ChapterVersionEntry[])
      setRiskSuggestions(riskSuggestionData as RiskSuggestion[])
      setQualityRuns(qualityRunData as QualityRunDto[])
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

  const applySuggestion = useCallback((suggestion: RiskSuggestion) => {
    if (!suggestion.enabled) return
    if (suggestion.actionType === "OPEN_CHAPTER_DETAIL" || suggestion.actionType === "OPEN_STORY_HEALTH") {
      if (suggestion.route) router.push(suggestion.route)
      return
    }
    setPendingSuggestion(suggestion)
  }, [router])

  const confirmApplySuggestion = useCallback(async () => {
    if (!pendingSuggestion) return
    setApplyingSuggestion(pendingSuggestion.id)
    setPendingSuggestion(null)
    setError("")
    try {
      const result = await api.applyRiskSuggestion(id, pendingSuggestion.id)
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
  }, [id, load, pendingSuggestion, router])

  const handleUpdateForeshadowing = useCallback(async (itemId: string, status: string) => {
    try {
      await api.updateForeshadowing(id, itemId, { status: status as 'OPEN' | 'RESOLVED' | 'ABANDONED' })
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "更新伏笔状态失败")
    }
  }, [id, load])

  const handleUpdateEvent = useCallback(async (eventId: string, isResolved: boolean) => {
    try {
      await api.updateEvent(id, eventId, { isResolved })
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "更新事件状态失败")
    }
  }, [id, load])

  if (loading) {
    return (
      <AppShell projectId={id}>
        <PageLoading />
      </AppShell>
    )
  }

  if (!dashboard) {
    return (
      <AppShell projectId={id}>
        <ErrorAlert
          message={error || "未能读取项目数据"}
          onRetry={load}
        />
      </AppShell>
    )
  }

  return (
    <AppShell projectId={id}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Stethoscope className="h-4 w-4" />
              长篇诊断中心
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">
              {dashboard.project.title || "未命名项目"}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/projects/${id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              返回工作台
            </Link>
            <Link href={`/projects/${id}/outline`} className={buttonVariants({ variant: "outline", size: "sm" })}>大纲页</Link>
            <Link href="/knowledge" className={buttonVariants({ variant: "outline", size: "sm" })}>知识库</Link>
          </div>
        </div>

        {/* Error */}
        {error && <ErrorAlert message={error} onRetry={load} />}

        {/* Tab navigation */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {TABS.map((tab) => {
            const Icon = tab.icon
            const isActive = validTab === tab.key
            return (
              <Button
                key={tab.key}
                variant={isActive ? "default" : "ghost"}
                size="sm"
                className="shrink-0 gap-1.5"
                onClick={() => switchTab(tab.key)}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </Button>
            )
          })}
        </div>

        {/* Tab content */}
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
        {validTab === "story" && <StoryHealthPanel dashboard={dashboard} foreshadowing={foreshadowing} onUpdateForeshadowing={handleUpdateForeshadowing} />}
        {validTab === "memory" && <MemoryPanel dashboard={dashboard} summaries={summaries} events={events} characterStates={characterStates} temporalState={temporalState} projectId={id} onUpdateEvent={handleUpdateEvent} onRefresh={load} />}
        {validTab === "scene" && <ScenePanel dashboard={dashboard} plans={scenePlans} runs={sceneRuns} projectId={id} />}
        {validTab === "logs" && <LogsPanel logs={logs} />}
        {validTab === "pipeline" && <QualityRunsPanel runs={qualityRuns} />}
        {validTab === "versions" && <VersionsPanel snapshots={snapshots} versions={versions} dashboard={dashboard} projectId={id} onSnapshotCreated={load} />}
        {validTab === "knowledge" && <KnowledgePanel projectId={id} />}
      </div>

      <ConfirmDialog
        open={!!pendingSuggestion}
        onOpenChange={(open) => { if (!open) setPendingSuggestion(null) }}
        title="应用建议"
        description={
          pendingSuggestion
            ? `确认应用建议「${pendingSuggestion.title}」？` +
              (pendingSuggestion.previewChanges.length > 0
                ? "\n\n将执行：\n" + pendingSuggestion.previewChanges.map((item) => "• " + item).join("\n")
                : "")
            : ""
        }
        variant="warning"
        confirmLabel="应用"
        onConfirm={confirmApplySuggestion}
      />
    </AppShell>
  )
}
