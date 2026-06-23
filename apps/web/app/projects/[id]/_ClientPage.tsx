"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { useProjectId } from "@/lib/spa-params"
import { api, apiFetch } from "@/lib/api"
import { getErrorMessage } from "@/lib/utils"
import { usePollingWhen } from "@/lib/hooks"
import { AppShell } from "@/components/layout/AppShell"
import { StatusBadge } from "@/components/business/StatusBadge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ProgressCard } from "@/components/business/Metric"
import { ErrorAlert } from "@/components/business/ErrorAlert"
import { PageLoading } from "@/components/business/LoadingOverlay"
import { ConfirmDialog } from "@/components/business/ConfirmDialog"
import {
  ArrowRight, BookOpen, PenTool, Sparkles, FileText,
  ChevronRight, RotateCcw, Loader2, Stethoscope,
  Lightbulb, LayoutDashboard, AlertTriangle, CheckCircle2,
  Shield, Users, Globe, Zap, Info,
} from "lucide-react"

import type { DashboardDto, ResetTargetStage } from "@novel-agent/shared"

type ResetConfirmation = {
  targetStage: ResetTargetStage
  label: string
}

export default function ProjectDashboardPage() {
  const id = useProjectId()
  const router = useRouter()
  const [dashboard, setDashboard] = useState<DashboardDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [generating, setGenerating] = useState("")
  const [confirmAction, setConfirmAction] = useState<ResetConfirmation | null>(null)

  const load = useCallback(async (silent?: boolean) => {
    if (!silent) setLoading(true)
    setError("")
    try {
      const data = await api.getProjectDashboard(id)
      setDashboard(data)
    } catch (e: unknown) {
      if (!silent) setError(getErrorMessage(e, "加载项目失败"))
    } finally {
      if (!silent) setLoading(false)
    }
  }, [id])

  useEffect(() => { load() }, [load])

  const gen = async (stage: string, label: string) => {
    setGenerating(label)
    setError("")
    try {
      await apiFetch("/projects/" + id + "/" + stage + "/generate", { method: "POST" })
      await load()
    } catch (e: unknown) {
      setError(getErrorMessage(e, label + "失败"))
    } finally {
      setGenerating("")
    }
  }

  const genNextChapter = async (mode?: 'chapter' | 'scene') => {
    setGenerating("下一章")
    setError("")
    try {
      const data = await api.generateNextChapter(id, mode) as { chapterNo?: number }
      if (data?.chapterNo) router.push("/projects/" + id + "/chapters/" + data.chapterNo)
      else await load()
    } catch (e: unknown) {
      setError(getErrorMessage(e, "生成下一章失败"))
    } finally {
      setGenerating("")
    }
  }

  const startQualityChapter = async (mode: 'chapter' | 'scene') => {
    const nextNo = Math.max(1, (dashboard?.longformProgress.acceptedChapterNo || 0) + 1)
    setGenerating(mode === 'scene' ? "场景质量流程" : "普通质量流程")
    setError("")
    try {
      await api.startQualityRun(id, nextNo, mode)
      router.push("/projects/" + id + "/chapters/" + nextNo)
    } catch (e: unknown) {
      setError(getErrorMessage(e, "启动质量流水线失败"))
    } finally {
      setGenerating("")
    }
  }

  const toggleWorkflowMode = async () => {
    if (!dashboard) return
    const workflowMode = dashboard.project.workflowMode === "CLASSIC" ? "QUALITY" : "CLASSIC"
    setGenerating("切换流程")
    try {
      await api.updateProject(id, { workflowMode })
      await load()
    } catch (e: unknown) {
      setError(getErrorMessage(e, "切换创作流程失败"))
    } finally {
      setGenerating("")
    }
  }

  const handleResetToStage = async (targetStage: ResetTargetStage) => {
    setGenerating("回退")
    setError("")
    try {
      await api.resetToStage(id, targetStage)
      await load()
    } catch (e: unknown) {
      setError(getErrorMessage(e, "回退失败"))
    } finally {
      setGenerating("")
    }
  }

  const handleRecoverWorkflow = async () => {
    setGenerating("恢复")
    setError("")
    try {
      await api.recoverWorkflowState(id)
      await load()
    } catch (e: unknown) {
      setError(getErrorMessage(e, "恢复工作流失败"))
    } finally {
      setGenerating("")
    }
  }

  // Auto-poll dashboard while AI is generating — must be before early returns (Rules of Hooks)
  const isGenerating = dashboard?.project.status
    ? dashboard.project.status.endsWith("_GENERATING") || dashboard.project.status.endsWith("_REVIEWING") || dashboard.project.status.endsWith("_POLISHING") || dashboard.project.status.endsWith("_PROCESSING")
    : false
  usePollingWhen(() => load(true), isGenerating, 5000)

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
        <ErrorAlert message={error || "未能读取项目数据"} onRetry={load} />
      </AppShell>
    )
  }

  const { project, currentChapter, sceneSummary, outlineProgress, longformProgress, memoryHealth, storyHealth, qualityRisk, generationMode, risks, previews, secondaryActions, model: modelInfo } = dashboard
  const status = project.status
  const isFailed = status === "FAILED"
  const outlineProgressPct = outlineProgress ? Math.round((outlineProgress.generatedChapterCount / Math.max(outlineProgress.plannedChapterCount, 1)) * 100) : 0
  const hasDangerRisks = risks.some((r) => r.level === "danger")
  const hasWarningRisks = risks.some((r) => r.level === "warning")

  return (
    <AppShell projectId={id}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight">{project.title || "未命名项目"}</h1>
              <StatusBadge status={status} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {[project.genre, project.style, project.lengthType].filter(Boolean).join(" · ") || "未设定题材"}
              {modelInfo && (
                <>
                  <span aria-hidden="true" className="mx-2 inline-block h-3 w-px bg-border align-middle" />
                  <span className="text-muted-foreground/70">{modelInfo.provider}/{modelInfo.model} {!modelInfo.ready && <span className="text-amber-500">⚠ 未就绪</span>}</span>
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={toggleWorkflowMode} loading={generating === "切换流程"}>
              {project.workflowMode === "CLASSIC" ? "经典流程" : "质量流程"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => router.push("/projects/" + id + "/diagnostics")}>
              <Stethoscope className="mr-1.5 h-3.5 w-3.5" />
              诊断
            </Button>
            {currentChapter && (
              <Button variant="outline" size="sm" onClick={() => router.push("/projects/" + id + "/chapters/" + currentChapter.chapterNo)}>
                <BookOpen className="mr-1.5 h-3.5 w-3.5" />
                第 {currentChapter.chapterNo} 章
              </Button>
            )}
          </div>
        </div>

        {/* Error */}
        {error && <ErrorAlert message={error} onRetry={load} />}

        {/* Failed state — show recovery action prominently */}
        {isFailed && (
          <Card className="border-red-500/50 bg-red-500/5">
            <CardContent className="flex items-center gap-3 py-4">
              <AlertTriangle className="h-5 w-5 shrink-0 text-red-500" />
              <div className="flex-1">
                <p className="text-sm font-medium text-red-500">项目状态异常</p>
                <p className="text-xs text-muted-foreground">工作流进入 FAILED 状态，可以尝试自动恢复到正确阶段。</p>
              </div>
              <Button size="sm" variant="destructive" onClick={handleRecoverWorkflow} loading={generating === "恢复"}>
                自动恢复
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Risk alerts */}
        {risks.length > 0 && !isFailed && (
          <Card className={hasDangerRisks ? "border-red-500/40 bg-red-500/5" : hasWarningRisks ? "border-amber-500/40 bg-amber-500/5" : "border-blue-500/30 bg-blue-500/5"}>
            <CardContent className="py-4">
              <div className="mb-2 flex items-center gap-2">
                {hasDangerRisks ? <AlertTriangle className="h-4 w-4 text-red-500" /> : hasWarningRisks ? <Zap className="h-4 w-4 text-amber-500" /> : <Info className="h-4 w-4 text-blue-400" />}
                <span className="text-sm font-medium">风险提示</span>
                <Badge variant={hasDangerRisks ? "danger" : hasWarningRisks ? "warning" : "info"} className="text-[10px]">{risks.length}</Badge>
              </div>
              <div className="space-y-1.5">
                {risks.map((risk, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs">
                    <span className={
                      risk.level === "danger" ? "text-red-500" :
                      risk.level === "warning" ? "text-amber-500" : "text-blue-400"
                    }>●</span>
                    <div className="flex-1">
                      <span className="font-medium">{risk.title}</span>
                      <span className="ml-1.5 text-muted-foreground">{risk.description}</span>
                    </div>
                    {risk.actionLabel && (
                      <Button variant="ghost" size="sm" className="h-5 text-[10px] px-1.5" onClick={() => router.push("/projects/" + id + "/diagnostics")}>
                        {risk.actionLabel}
                        <ChevronRight className="ml-0.5 h-2.5 w-2.5" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quality risk attention banner */}
        {qualityRisk.needsAttention && !isFailed && (
          <Card className="border-amber-500/40 bg-amber-500/5">
            <CardContent className="py-4">
              <div className="mb-2 flex items-center gap-2">
                <Shield className="h-4 w-4 text-amber-500" />
                <span className="text-sm font-medium">质量需要关注</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                {qualityRisk.reviewScore !== undefined && (
                  <div className="rounded-md border border-slate-800 bg-slate-900/60 p-2 text-center text-sm">
                    <div className="text-xs text-slate-500">自检分</div>
                    <div className={`text-lg font-bold ${qualityRisk.reviewScore < 60 ? "text-red-400" : qualityRisk.reviewScore < 75 ? "text-amber-400" : "text-slate-100"}`}>
                      {qualityRisk.reviewScore}
                    </div>
                  </div>
                )}
                {qualityRisk.experienceScore !== undefined && (
                  <div className="rounded-md border border-slate-800 bg-slate-900/60 p-2 text-center text-sm">
                    <div className="text-xs text-slate-500">经验分</div>
                    <div className={`text-lg font-bold ${qualityRisk.experienceScore < 60 ? "text-red-400" : qualityRisk.experienceScore < 75 ? "text-amber-400" : "text-slate-100"}`}>
                      {qualityRisk.experienceScore}
                    </div>
                  </div>
                )}
                {qualityRisk.tensionScore !== undefined && (
                  <div className="rounded-md border border-slate-800 bg-slate-900/60 p-2 text-center text-sm">
                    <div className="text-xs text-slate-500">张力值</div>
                    <div className={`text-lg font-bold ${qualityRisk.tensionScore < 40 ? "text-red-400" : qualityRisk.tensionScore < 60 ? "text-amber-400" : "text-slate-100"}`}>
                      {qualityRisk.tensionScore}
                    </div>
                  </div>
                )}
              </div>
              {qualityRisk.issues.length > 0 && (
                <div className="mt-3 space-y-1">
                  {qualityRisk.issues.map((issue, i) => (
                    <div key={i} className="flex items-start gap-1.5 text-xs text-amber-300">
                      <span className="mt-0.5">●</span>
                      <span>{issue}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-3">
                <Button variant="outline" size="sm" onClick={() => router.push("/projects/" + id + "/diagnostics?tab=quality")}>
                  查看详情
                  <ChevronRight className="ml-0.5 h-3 w-3" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Generating indicator */}
        {isGenerating && (
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="flex items-center gap-3 py-4">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
              <div>
                <p className="text-sm font-medium text-primary">正在处理中</p>
                <p className="text-xs text-muted-foreground">AI 正在工作中，请耐心等待...</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick actions based on status */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">创作流程</CardTitle>
            <CardDescription>按步骤推进小说创作，每一步完成后自动解锁下一步</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Step 1: Concepts */}
            <WorkflowStep
              step={1}
              title="创意方案"
              description="生成多个创意方向，选择一个作为故事基础"
              icon={<Lightbulb className="h-4 w-4" />}
              status={getStepStatus(status, "CONCEPT")}
              action={
                !status || status === "INIT" ? (
                  <Button size="sm" onClick={() => gen("concepts", "创意方案")} loading={generating === "创意方案"}>
                    生成创意方案
                  </Button>
                ) : status === "CONCEPT_GENERATED" ? (
                  <Button size="sm" variant="warning" onClick={() => setConfirmAction({ targetStage: "INIT", label: "重新生成创意" })}>
                    重新生成
                  </Button>
                ) : null
              }
              link={status !== "INIT" ? { href: "/projects/" + id + "/concepts", label: "查看创意方案" } : undefined}
            />

            <WorkflowStep
              step={2}
              title="世界观"
              description="构建故事世界的核心规则和力量体系"
              icon={<Sparkles className="h-4 w-4" />}
              status={getStepStatus(status, "SETTING")}
              action={
                ["CONCEPT_SELECTED", "SETTING_GENERATING"].includes(status) ? (
                  <Button size="sm" onClick={() => gen("settings", "世界观")} loading={generating === "世界观"}>
                    生成世界观
                  </Button>
                ) : null
              }
            />

            <WorkflowStep
              step={3}
              title="人物设定"
              description="创建主角、配角的核心特征和成长弧线"
              icon={<PenTool className="h-4 w-4" />}
              status={getStepStatus(status, "CHARACTER")}
              action={
                ["SETTING_GENERATED", "CHARACTER_GENERATING"].includes(status) ? (
                  <Button size="sm" onClick={() => gen("characters", "人物")} loading={generating === "人物"}>
                    生成人物
                  </Button>
                ) : null
              }
            />

            <WorkflowStep
              step={4}
              title="大纲规划"
              description="规划每章的目标、冲突、伏笔和钩子"
              icon={<FileText className="h-4 w-4" />}
              status={getStepStatus(status, "OUTLINE")}
              action={
                ["CHARACTER_GENERATED", "OUTLINE_GENERATING"].includes(status) ? (
                  <Button size="sm" onClick={() => gen("outlines", "大纲")} loading={generating === "大纲"}>
                    生成前 30 章大纲
                  </Button>
                ) : null
              }
              link={["OUTLINE_GENERATED", "READY_FOR_NEXT_CHAPTER", "CHAPTER_GENERATING", "CHAPTER_GENERATED"].includes(status) ? { href: "/projects/" + id + "/outline", label: "查看大纲" } : undefined}
            />

            <WorkflowStep
              step={5}
              title="章节创作"
              description="逐章生成、自检、润色并接受"
              icon={<BookOpen className="h-4 w-4" />}
              status={status === "READY_FOR_NEXT_CHAPTER" ? "active" : ["CHAPTER_GENERATING", "CHAPTER_GENERATED", "CHAPTER_REVIEWING", "CHAPTER_REVIEWED", "CHAPTER_POLISHING", "CHAPTER_POLISHED"].includes(status) ? "done" : "pending"}
              action={
                project.workflowMode !== "CLASSIC" && ["OUTLINE_GENERATED", "READY_FOR_NEXT_CHAPTER"].includes(status) ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => startQualityChapter("chapter")} loading={generating === "普通质量流程"}>
                        普通质量流程
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => startQualityChapter("scene")} loading={generating === "场景质量流程"}>
                        场景质量流程
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">普通章预计 8 次调用；场景章预计 10–14 次。</p>
                  </div>
                ) : status === "READY_FOR_NEXT_CHAPTER" ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex gap-2">
                      <Button size="sm" variant={generationMode?.recommendedMode === "normal" ? "default" : "outline"} onClick={() => genNextChapter("chapter")} loading={generating === "下一章"}>
                        普通生成
                      </Button>
                      <Button size="sm" variant={generationMode?.recommendedMode === "scene" ? "default" : "outline"} onClick={() => genNextChapter("scene")} loading={generating === "下一章"}>
                        场景级生成
                      </Button>
                    </div>
                    {generationMode && (
                      <div className="flex items-start gap-1.5 text-xs text-muted-foreground">
                        <Lightbulb className="h-3.5 w-3.5 mt-0.5 shrink-0 text-amber-500" />
                        <div>
                          <span className="font-medium text-amber-600">{generationMode.label}</span>
                          <ul className="mt-0.5 space-y-0.5">
                            {generationMode.reasons.map((r, i) => <li key={i}>· {r}</li>)}
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                ) : currentChapter ? (
                  <Button size="sm" variant="outline" onClick={() => router.push("/projects/" + id + "/chapters/" + currentChapter.chapterNo)}>
                    查看当前章节
                  </Button>
                ) : null
              }
            />
          </CardContent>
        </Card>

        {/* Previews — concepts, world, characters, next outline */}
        {(previews.concepts.length > 0 || previews.worldSetting || previews.characters.length > 0 || previews.nextOutline) && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">项目概览</CardTitle>
              <CardDescription>当前项目的创意、世界观、人物与下一章大纲</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {/* Concepts preview */}
                {previews.concepts.length > 0 && (
                  <div className="rounded-lg border p-3 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <Lightbulb className="h-3.5 w-3.5" />
                      创意方案
                    </div>
                    {previews.concepts.map((c) => (
                      <div key={c.id} className="flex items-center gap-1.5">
                        {c.selected && <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />}
                        <span className={"text-xs truncate " + (c.selected ? "font-medium" : "text-muted-foreground")}>{c.title}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* World setting preview */}
                {previews.worldSetting && (
                  <div className="rounded-lg border p-3 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <Globe className="h-3.5 w-3.5" />
                      世界观
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-3">{previews.worldSetting.worldview}</p>
                    {previews.worldSetting.powerSystem && (
                      <p className="text-xs text-muted-foreground line-clamp-2">力量体系：{previews.worldSetting.powerSystem}</p>
                    )}
                  </div>
                )}

                {/* Characters preview */}
                {previews.characters.length > 0 && (
                  <div className="rounded-lg border p-3 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <Users className="h-3.5 w-3.5" />
                      人物设定
                    </div>
                    {previews.characters.slice(0, 5).map((c) => (
                      <div key={c.id} className="text-xs">
                        <span className="font-medium">{c.name}</span>
                        <span className="ml-1.5 text-muted-foreground">{c.role}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Next outline preview */}
                {previews.nextOutline && (
                  <div className="rounded-lg border p-3 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <FileText className="h-3.5 w-3.5" />
                      第 {previews.nextOutline.chapterNo} 章大纲
                    </div>
                    <p className="text-xs font-medium">{previews.nextOutline.chapterTitle}</p>
                    {previews.nextOutline.chapterGoal && <p className="text-xs text-muted-foreground">目标：{previews.nextOutline.chapterGoal}</p>}
                    {previews.nextOutline.mainEvent && <p className="text-xs text-muted-foreground">事件：{previews.nextOutline.mainEvent}</p>}
                    {previews.nextOutline.conflict && <p className="text-xs text-muted-foreground">冲突：{previews.nextOutline.conflict}</p>}
                    {previews.nextOutline.expectedWordCount && <p className="text-xs text-muted-foreground">预计 {previews.nextOutline.expectedWordCount} 字</p>}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Stats grid */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {outlineProgress && (
            <ProgressCard
              title="大纲进度"
              current={outlineProgress.generatedChapterCount}
              total={outlineProgress.plannedChapterCount}
            />
          )}
          {memoryHealth && (
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">记忆健康</div>
                <div className="mt-1 text-2xl font-bold">{memoryHealth.postProcessStatus === "READY" ? "良好" : memoryHealth.postProcessStatus === "EMPTY" ? "空" : memoryHealth.emptyReason ? "空" : "处理中"}</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  摘要 {memoryHealth.summaryCount} · 事件 {memoryHealth.eventCount} · 人物 {memoryHealth.characterStateCount} · 伏笔 {memoryHealth.openForeshadowingCount}
                </div>
                {(storyHealth.recentMissingForeshadowingCount > 0 || storyHealth.recentMissingHookCount > 0 || storyHealth.recentMissingConflictCount > 0) && (
                  <div className="mt-2 space-y-0.5 text-xs text-amber-400">
                    {storyHealth.recentMissingForeshadowingCount > 0 && <div>⚠ {storyHealth.recentMissingForeshadowingCount} 章缺伏笔</div>}
                    {storyHealth.recentMissingHookCount > 0 && <div>⚠ {storyHealth.recentMissingHookCount} 章缺钩子</div>}
                    {storyHealth.recentMissingConflictCount > 0 && <div>⚠ {storyHealth.recentMissingConflictCount} 章缺冲突</div>}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
          {longformProgress && longformProgress.acceptedChapterNo > 0 && (
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">长篇进度</div>
                <div className="mt-1 text-2xl font-bold text-emerald-400">{longformProgress.acceptedChapterNo}<span className="text-sm font-normal text-muted-foreground">/{longformProgress.targetChapterCount || "—"}</span></div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {longformProgress.completionPercent > 0 && `完成 ${longformProgress.completionPercent}%`}
                  {longformProgress.completionPercent > 0 && longformProgress.currentPhase ? " · " : ""}
                  {longformProgress.currentPhase || ""}
                </div>
              </CardContent>
            </Card>
          )}
          {sceneSummary && (
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">场景进度</div>
                <div className="mt-1 text-2xl font-bold">{sceneSummary.completedScenes}/{sceneSummary.plannedScenes}</div>
                <div className="mt-1 text-xs text-muted-foreground">第 {sceneSummary.chapterNo} 章</div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Secondary actions */}
        {secondaryActions.length > 0 && !isGenerating && (
          <Card>
            <CardContent className="py-3">
              <div className="flex flex-wrap gap-2">
                {secondaryActions.map((action, i) => (
                  <Button
                    key={i}
                    variant="outline"
                    size="sm"
                    disabled={!action.enabled}
                    onClick={() => {
                      if (action.route) router.push(action.route)
                    }}
                  >
                    {action.label}
                    {action.route && <ChevronRight className="ml-1 h-3 w-3" />}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Reset section */}
        {status !== "INIT" && !isGenerating && (
          <Card className="border-dashed">
            <CardContent className="flex items-center justify-between py-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <RotateCcw className="h-4 w-4" />
                <span>需要回退到某个阶段？</span>
              </div>
              <div className="flex gap-2">
                {status !== "INIT" && (
                  <Button variant="ghost" size="sm" className="text-warning" onClick={() => setConfirmAction({ targetStage: "CONCEPT_GENERATED", label: "回退到选择创意" })}>
                    回退到创意选择
                  </Button>
                )}
                {["OUTLINE_GENERATED", "READY_FOR_NEXT_CHAPTER", "FAILED"].includes(status) && (
                  <Button variant="ghost" size="sm" className="text-warning" onClick={() => setConfirmAction({ targetStage: "OUTLINE_GENERATED", label: "回退到大纲阶段" })}>
                    回退到大纲
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick nav */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <QuickNavCard
            title="创意方案"
            icon={<Lightbulb className="h-5 w-5" />}
            href={"/projects/" + id + "/concepts"}
            description="查看或选择创意方向"
          />
          <QuickNavCard
            title="大纲管理"
            icon={<FileText className="h-5 w-5" />}
            href={"/projects/" + id + "/outline"}
            description="规划章节目标与冲突"
          />
          <QuickNavCard
            title="章节详情"
            icon={<BookOpen className="h-5 w-5" />}
            href={currentChapter ? "/projects/" + id + "/chapters/" + currentChapter.chapterNo : "/projects/" + id + "/outline"}
            description={currentChapter ? "第 " + currentChapter.chapterNo + " 章" : "查看大纲"}
          />
          <QuickNavCard
            title="诊断面板"
            icon={<Stethoscope className="h-5 w-5" />}
            href={"/projects/" + id + "/diagnostics"}
            description="质量分析与风险建议"
          />
        </div>
      </div>

      {/* Confirm dialog for reset */}
      <ConfirmDialog
        open={!!confirmAction}
        onOpenChange={(open) => !open && setConfirmAction(null)}
        title={confirmAction?.label || "确认回退"}
        description="回退将清除该阶段之后的所有数据，此操作不可撤销。"
        variant="warning"
        confirmLabel="确认回退"
        onConfirm={() => {
          if (confirmAction) handleResetToStage(confirmAction.targetStage)
          setConfirmAction(null)
        }}
      />
    </AppShell>
  )
}

function getStepStatus(projectStatus: string, step: string): "done" | "active" | "pending" {
  const order = ["INIT", "CONCEPT", "SETTING", "CHARACTER", "OUTLINE", "CHAPTER"]
  const stepIndex = order.indexOf(step)
  const projectStep = projectStatus.split("_")[0] || "INIT"

  // Map project status to step index
  const statusToStep: Record<string, number> = {
    INIT: 0,
    CONCEPT_GENERATING: 0, CONCEPT_GENERATED: 0, CONCEPT_SELECTED: 1,
    SETTING_GENERATING: 1, SETTING_GENERATED: 2,
    CHARACTER_GENERATING: 2, CHARACTER_GENERATED: 3,
    OUTLINE_GENERATING: 3, OUTLINE_GENERATED: 4,
    READY_FOR_NEXT_CHAPTER: 5,
    CHAPTER_GENERATING: 5, CHAPTER_GENERATED: 5,
    CHAPTER_REVIEWING: 5, CHAPTER_REVIEWED: 5,
    CHAPTER_POLISHING: 5, CHAPTER_POLISHED: 5,
    FAILED: 5,
  }

  const currentStep = statusToStep[projectStatus] ?? 0

  if (stepIndex < currentStep) return "done"
  if (stepIndex === currentStep) return "active"
  return "pending"
}

function WorkflowStep({
  step, title, description, icon, status, action, link,
}: {
  step: number
  title: string
  description: string
  icon: React.ReactNode
  status: "done" | "active" | "pending"
  action?: React.ReactNode
  link?: { href: string; label: string }
}) {
  const router = useRouter()
  return (
    <div className={
      "flex items-start gap-3 rounded-lg border p-3 transition-colors " +
      (status === "active" ? "border-primary/40 bg-primary/5" :
       status === "done" ? "border-border bg-card" :
       "border-border/50 bg-card/50 opacity-60")
    }>
      <div className={
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold " +
        (status === "active" ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25" :
         status === "done" ? "bg-emerald-500/15 text-emerald-400" :
         "bg-muted text-muted-foreground")
      }>
        {status === "done" ? <CheckCircle2 className="h-4 w-4" /> : step}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{title}</span>
          {status === "active" && <Badge variant="purple" className="text-[10px]">当前</Badge>}
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        {(action || link) && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {action}
            {link && (
              <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => router.push(link.href)}>
                {link.label}
                <ChevronRight className="ml-1 h-3 w-3" />
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function QuickNavCard({ title, icon, href, description }: { title: string; icon: React.ReactNode; href: string; description: string }) {
  const router = useRouter()
  return (
    <Card
      className="group cursor-pointer transition-all duration-200 hover:border-primary/40 hover:shadow-md"
      onClick={() => router.push(href)}
    >
      <CardContent className="flex items-center gap-3 p-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary/20">
          {icon}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-medium group-hover:text-primary transition-colors">{title}</div>
          <div className="text-xs text-muted-foreground">{description}</div>
        </div>
        <ChevronRight className="ml-auto h-4 w-4 text-muted-foreground/50 group-hover:text-primary transition-colors" />
      </CardContent>
    </Card>
  )
}
