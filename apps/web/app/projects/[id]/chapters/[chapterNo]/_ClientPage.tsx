"use client"

import type { ReactNode } from "react"
import { useRouter } from "next/navigation"
import { useChapterParams } from "@/lib/spa-params"
import { useChapterDetail } from "./useChapterDetail"
import { api } from "@/lib/api"
import { parseJson } from '@/lib/utils'
import { usePollingWhen } from '@/lib/hooks'
import type { ChapterDto } from "@/lib/api-types"
import { QualityWorkspace } from "./QualityWorkspace"

import { AppShell } from "@/components/layout/AppShell"
import { StatusBadge } from "@/components/business/StatusBadge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { ErrorAlert } from "@/components/business/ErrorAlert"
import { ConfirmDialog } from "@/components/business/ConfirmDialog"
import {
  ChevronLeft, ChevronRight, Download, Shield, Sparkles,
  Loader2, CheckCircle2, AlertTriangle, BookOpen, RefreshCw,
  Layers, Eye, Columns, History, RotateCcw, Lightbulb,
} from "lucide-react"

const STATUS_BADGE_VARIANT: Record<string, "default" | "info" | "warning" | "danger" | "success" | "purple" | "cyan" | "secondary"> = {
  DRAFT: "secondary",
  CHAPTER_GENERATED: "info",
  CHAPTER_REVIEWING: "cyan",
  CHAPTER_REVIEWED: "info",
  CHAPTER_POLISHING: "cyan",
  CHAPTER_POLISHED: "success",
  CHAPTER_POST_PROCESSING: "cyan",
  CHAPTER_POST_PROCESSING_FAILED: "danger",
  FINAL: "success",
  READY_FOR_NEXT_CHAPTER: "success",
}

const STATUS_LABEL: Record<string, string> = {
  DRAFT: "草稿",
  CHAPTER_GENERATED: "已生成",
  CHAPTER_REVIEWING: "自检中",
  CHAPTER_REVIEWED: "已自检",
  CHAPTER_POLISHING: "润色中",
  CHAPTER_POLISHED: "已润色",
  CHAPTER_POST_PROCESSING: "后处理中",
  CHAPTER_POST_PROCESSING_FAILED: "后处理失败",
  FINAL: "已接受",
  READY_FOR_NEXT_CHAPTER: "已接受",
}

const REVIEW_DIMENSIONS = [
  { key: "characterConsistency", label: "人物一致性" },
  { key: "worldConsistency", label: "世界观一致性" },
  { key: "plotLogic", label: "情节逻辑" },
  { key: "rhythm", label: "节奏" },
  { key: "conflictStrength", label: "冲突强度" },
  { key: "sellingPointScore", label: "卖点" },
  { key: "foreshadowing", label: "伏笔" },
  { key: "endingHook", label: "结尾钩子" },
]

const VERSION_LABELS: Record<string, string> = {
  RAW_GENERATED: "原始生成", GENERATED: "原始生成",
  POLISHED: "AI 润色", ACCEPTED: "已接受",
  MANUAL_EDIT: "手动编辑", REGENERATED: "重新生成", RESTORED: "已恢复",
}

function listFrom(value: unknown): string[] {
  const parsed = parseJson(value)
  if (Array.isArray(parsed)) return parsed.map(String)
  if (Array.isArray(value)) return (value as unknown[]).map(String)
  if (typeof value === "string") return value.split("\n").map((item) => item.trim()).filter(Boolean)
  return []
}

function textOf(value: unknown, fallback = "暂无内容") {
  return typeof value === "string" && value.trim() ? value : fallback
}

export default function ChapterPage() {
  const { id, chapterNo } = useChapterParams()
  const router = useRouter()
  const no = parseInt(chapterNo, 10)
  const {
    chapter, project, allChapters, versions, experienceEvaluation,
    scenePlans, sceneDrafts, sceneLoopRuns, sceneComposition,
    sceneDetails, expandedSceneNo, reviewData, polishedReviewData,
    polishData, pipelineResult, restoreConfirm, showVersions,
    viewMode, batchProgress, loading, generating, error, generationMode, qualityRun,
    setRestoreConfirm, setShowVersions, setViewMode, setExpandedSceneNo,
    setPipelineResult,
    handleAction, handleReviewPolished, handleRetryPostProcess,
    handleGenerateNext, requestBatchGenerate, confirmBatchGenerate, batchConfirmCount, setBatchConfirmCount, handleExperienceEvaluate,
    handleSceneLoop, handlePlanScenes, loadSceneDetail,
    handleSceneAction, handleComposeScenes, handleRestoreVersion,
    handleStartQuality, handleStartNextQuality, handleQualityDecision, handleRetryQuality,
    handleCancelQuality, refreshQualityRun,
    load,
  } = useChapterDetail(id, no)

  // Auto-poll while AI is generating (silent to avoid full-page reload flash)
  usePollingWhen(() => load(true), !!generating, 5000)

  if (loading) return (
    <AppShell projectId={id}>
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <span className="ml-2 text-muted-foreground">加载章节中...</span>
      </div>
    </AppShell>
  )

  if (!chapter && !qualityRun) return (
    <AppShell projectId={id}>
      <div className="flex flex-col items-center gap-3 py-20">
        <p className="text-muted-foreground">{error || "章节不存在"}</p>
        <Button variant="outline" onClick={() => router.push("/projects/" + id + "/outline")}>返回大纲</Button>
      </div>
    </AppShell>
  )

  if (!chapter) return (
    <AppShell projectId={id}>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold">第 {no} 章 · 质量生成中</h1>
          <p className="mt-1 text-sm text-muted-foreground">候选正文生成后会自动出现在这里，刷新页面不会丢失任务。</p>
        </div>
        {error && <ErrorAlert message={error} />}
        <QualityWorkspace
          run={qualityRun}
          busy={generating}
          onStart={handleStartQuality}
          onDecision={handleQualityDecision}
          onRetry={handleRetryQuality}
          onCancel={handleCancelQuality}
          onRefresh={refreshQualityRun}
        />
      </div>
    </AppShell>
  )

  const status = chapter.status || "DRAFT"
  const isQualityWorkflow = project?.workflowMode !== "CLASSIC"
  const badgeVariant = STATUS_BADGE_VARIANT[status] || "secondary"
  const badgeLabel = STATUS_LABEL[status] || status
  const isProjectBusy = ['CHAPTER_REVIEWING', 'CHAPTER_POLISHING', 'CHAPTER_POST_PROCESSING',
    'CHAPTER_GENERATING', 'CONCEPT_GENERATING', 'SETTING_GENERATING',
    'CHARACTER_GENERATING', 'OUTLINE_GENERATING'].includes(project?.status || '')
  // Active: user initiated an action that is currently running
  const isActivelyReviewing = generating === "review" || generating === "recover-review"
  const isActivelyPolishing = generating === "polish"
  // Stuck: project is in a transient state but no action is running (process crashed / timed out)
  const isStuckReviewing = project?.status === 'CHAPTER_REVIEWING' && status === 'CHAPTER_GENERATED' && !isActivelyReviewing
  const isStuckPolishing = project?.status === 'CHAPTER_POLISHING' && (status === 'CHAPTER_REVIEWED' || status === 'CHAPTER_POLISHED') && !isActivelyPolishing
  const showRecoverReviewBtn = !isQualityWorkflow && status === "CHAPTER_GENERATED" && (project?.status === "FAILED")
  const showReviewBtn = !isQualityWorkflow && status === "CHAPTER_GENERATED" && !isProjectBusy
  const originalScore = typeof reviewData?.overallScore === "number" ? reviewData.overallScore : null
  const polishedScore = typeof polishedReviewData?.overallScore === "number" ? polishedReviewData.overallScore : null
  const showReReviewBtn = !isQualityWorkflow && !isProjectBusy && status === "CHAPTER_REVIEWED" && originalScore === null
  const showPolishBtn = !isQualityWorkflow && !isProjectBusy && status === "CHAPTER_REVIEWED"
  const showAcceptBtn = !isQualityWorkflow && status === "CHAPTER_POLISHED"
  const scoreDelta = originalScore !== null && polishedScore !== null ? polishedScore - originalScore : null
  const polishedWorseThanOriginal = scoreDelta !== null && scoreDelta < 0
  const isFinal = status === "FINAL" || status === "READY_FOR_NEXT_CHAPTER"
  const canUseOriginalFinal = status === "FINAL" && polishedWorseThanOriginal && Boolean(chapter?.content)
  const isPostProcessing = status === "CHAPTER_POST_PROCESSING"
  const isPostProcessFailed = status === "CHAPTER_POST_PROCESSING_FAILED"
  const problems = listFrom(reviewData?.problems)
  const suggestions = listFrom(reviewData?.suggestions)
  const improvements = listFrom(polishData?.improvements)

  return (
    <AppShell projectId={id}>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="min-w-0 flex-1 text-xl font-semibold">
            第 {no} 章{chapter.title ? " · " + chapter.title : ""}
          </h1>
          <a href={api.exportChaptersUrl(id)} download>
            <Button variant="outline" size="sm">
              <Download className="mr-1.5 h-3.5 w-3.5" />
              下载合集
            </Button>
          </a>
          <Badge variant={badgeVariant}>{badgeLabel}</Badge>
        </div>

        {/* Error */}
        {error && <ErrorAlert message={error} />}

        {(isQualityWorkflow || qualityRun) && (
          <QualityWorkspace
            run={qualityRun}
            originalContent={chapter.content}
            revisedContent={chapter.polishedContent}
            busy={generating}
            onStart={handleStartQuality}
            onDecision={handleQualityDecision}
            onRetry={handleRetryQuality}
            onCancel={handleCancelQuality}
            onRefresh={refreshQualityRun}
          />
        )}

        {/* Chapter navigation */}
        {allChapters.length > 0 && (
          <Card>
            <CardContent className="flex items-center justify-between p-3">
              <Button
                variant="ghost"
                size="sm"
                disabled={no <= 1}
                onClick={() => no > 1 && router.push("/projects/" + id + "/chapters/" + (no - 1))}
              >
                <ChevronLeft className="mr-1 h-4 w-4" />
                上一章
              </Button>
              <select
                value={no}
                onChange={(e) => router.push("/projects/" + id + "/chapters/" + e.target.value)}
                className="rounded-md border border-border bg-card px-3 py-1.5 text-sm"
              >
                {allChapters.map((item: ChapterDto) => (
                  <option key={item.chapterNo} value={item.chapterNo}>第 {item.chapterNo} 章</option>
                ))}
              </select>
              <Button
                variant="ghost"
                size="sm"
                disabled={no >= allChapters.length}
                onClick={() => no < allChapters.length && router.push("/projects/" + id + "/chapters/" + (no + 1))}
              >
                下一章
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Continue creating */}
        {project?.status === "READY_FOR_NEXT_CHAPTER" && (
          <Card className="border-primary/30">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm text-primary">
                <Sparkles className="h-4 w-4" />
                继续创作
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {isQualityWorkflow ? (
                  <>
                    <Button
                      variant={generationMode?.recommendedMode === "normal" ? "default" : "outline"}
                      onClick={async () => { const nextNo = await handleStartNextQuality('chapter'); if (nextNo) router.push("/projects/" + id + "/chapters/" + nextNo) }}
                      loading={generating === "quality-next-chapter"}
                    >
                      普通质量流程
                    </Button>
                    <Button
                      variant={generationMode?.recommendedMode === "scene" ? "default" : "outline"}
                      onClick={async () => { const nextNo = await handleStartNextQuality('scene'); if (nextNo) router.push("/projects/" + id + "/chapters/" + nextNo) }}
                      loading={generating === "quality-next-scene"}
                    >
                      场景质量流程
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      variant={generationMode?.recommendedMode === "normal" ? "default" : "outline"}
                      onClick={async () => { const nextNo = await handleGenerateNext('chapter'); if (nextNo) router.push("/projects/" + id + "/chapters/" + nextNo) }}
                      loading={generating === "next"}
                    >
                      普通生成下一章
                    </Button>
                    <Button
                      variant={generationMode?.recommendedMode === "scene" ? "default" : "outline"}
                      onClick={async () => { const nextNo = await handleGenerateNext('scene'); if (nextNo) router.push("/projects/" + id + "/chapters/" + nextNo) }}
                      loading={generating === "next"}
                    >
                      场景级生成
                    </Button>
                  </>
                )}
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
              {!isQualityWorkflow && <div className="grid grid-cols-3 gap-2">
                {[1, 3, 5].map((count) => (
                  <Button
                    key={count}
                    variant="outline"
                    size="sm"
                    loading={generating === "batch-" + count}
                    onClick={() => requestBatchGenerate(count)}
                  >
                    连续 {count} 章
                  </Button>
                ))}
              </div>}
              {batchProgress && (
                <div className="rounded-lg border border-purple-700/30 bg-purple-900/20 p-3">
                  <div className="mb-2 flex items-center justify-between text-sm">
                    <span className="text-purple-200">{batchProgress.message}</span>
                    <span className="text-xs text-purple-300">{batchProgress.completed}/{batchProgress.target}</span>
                  </div>
                  <Progress value={Math.round((batchProgress.completed / batchProgress.target) * 100)} className="h-1.5" />
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Post-processing */}
        {isPostProcessing && (
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="flex items-center gap-3 py-4">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
              <p className="text-sm text-primary">正在处理章节摘要、事件、人物状态、伏笔、时间态和版本记录...</p>
            </CardContent>
          </Card>
        )}

        {/* Post-processing failed */}
        {isPostProcessFailed && (
          <Card className="border-destructive/30">
            <CardContent className="space-y-3 py-4">
              <p className="text-sm text-destructive">后处理失败。章节正文已保留，但记忆数据没有完整写入，可以重试后处理。</p>
              <Button
                variant="destructive"
                className="w-full"
                loading={generating === "post-process"}
                onClick={handleRetryPostProcess}
              >
                重试后处理
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Quality score comparison */}
        {(reviewData || chapter.polishedContent) && (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle className="text-base">质量评分对比</CardTitle>
                  <p className="mt-1 text-xs text-muted-foreground">原文自检只对应生成后的正文；优化版复检只对应润色后的正文</p>
                </div>
                {chapter.polishedContent && (
                  <Button size="sm" variant="outline" onClick={handleReviewPolished} loading={generating === "review-polished"}>
                    <Shield className="mr-1.5 h-3.5 w-3.5" />
                    复检优化版
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-3">
                <ScoreCard label="原文自检分" value={originalScore} fallback="未自检" color="amber" />
                <ScoreCard label="优化版复检分" value={polishedScore} fallback={chapter.polishedContent ? "未复检" : "无优化版"} color="emerald" />
                <ScoreCard
                  label="分数变化"
                  value={scoreDelta}
                  fallback="待复检"
                  color={scoreDelta === null ? "slate" : scoreDelta >= 0 ? "emerald" : "red"}
                  prefix={scoreDelta !== null && scoreDelta > 0 ? "+" : ""}
                />
              </div>
              {polishedWorseThanOriginal && (
                <div className="mt-3 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                  优化版复检分低于原文自检分，建议采纳原文或重新润色后再复检。
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Dimension comparison */}
        {(reviewData || polishedReviewData) && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">自检维度对比</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {REVIEW_DIMENSIONS.map((dim) => {
                  const rawOriginal = reviewData?.checks?.[dim.key] ?? (reviewData as Record<string, unknown> | null)?.[dim.key]
                  const originalValue = typeof rawOriginal === "object" && rawOriginal !== null ? rawOriginal as Record<string, unknown> : null
                  const oScore = originalValue ? originalValue.score : rawOriginal
                  const rawPolished = polishedReviewData?.checks?.[dim.key] ?? (polishedReviewData as Record<string, unknown> | null)?.[dim.key]
                  const polishedValue = typeof rawPolished === "object" && rawPolished !== null ? rawPolished as Record<string, unknown> : null
                  const pScore = polishedValue ? polishedValue.score : rawPolished
                  const delta = oScore !== undefined && oScore !== null && pScore !== undefined && pScore !== null ? Number(pScore) - Number(oScore) : null

                  return (
                    <div key={dim.key} className="rounded-lg border bg-card/50 p-3">
                      <div className="mb-1 text-xs text-muted-foreground">{dim.label}</div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-semibold text-amber-400">{String(oScore ?? "-")}</span>
                        <span className="text-xs text-muted-foreground">→</span>
                        <span className="text-lg font-semibold text-emerald-400">{String(pScore ?? "-")}</span>
                        {delta !== null && (
                          <span className={"ml-auto text-xs font-medium " + (delta >= 0 ? "text-emerald-400" : "text-red-400")}>
                            {delta > 0 ? "+" : ""}{delta}
                          </span>
                        )}
                      </div>
                      {polishedValue && polishedValue.problem != null && (
                        <div className="mt-1 text-xs text-muted-foreground">{String(polishedValue.problem)}</div>
                      )}
                      {polishedValue && polishedValue.suggestion != null && (
                        <div className="mt-1 text-xs text-emerald-400">{String(polishedValue.suggestion)}</div>
                      )}
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Original review result */}
        {reviewData && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base text-amber-400">
                原文自检结果{reviewData.overallScore ? " " + reviewData.overallScore + "/100" : ""}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {REVIEW_DIMENSIONS.map((dim) => {
                  const rawValue = reviewData.checks?.[dim.key] ?? (reviewData as Record<string, unknown>)[dim.key]
                  const value = typeof rawValue === "object" && rawValue !== null ? rawValue as Record<string, unknown> : null
                  const score = value ? value.score : rawValue
                  return (
                    <div key={dim.key} className="rounded-lg border bg-card/50 p-3">
                      <div className="mb-1 text-xs text-muted-foreground">{dim.label}</div>
                      <div className="text-lg font-semibold text-amber-400">{String(score ?? "-")}</div>
                      {value && value.problem != null && <div className="mt-1 text-xs text-muted-foreground">{String(value.problem)}</div>}
                      {value && value.suggestion != null && <div className="mt-1 text-xs text-emerald-400">{String(value.suggestion)}</div>}
                    </div>
                  )
                })}
              </div>
              {problems.length > 0 && <ListBlock title="问题列表" color="text-red-400" items={problems} />}
              {suggestions.length > 0 && <ListBlock title="优化建议" color="text-emerald-400" items={suggestions} />}
            </CardContent>
          </Card>
        )}

        {/* Experience evaluation */}
        {experienceEvaluation && (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base text-primary">经验评分 {experienceEvaluation.overallScore}/100</CardTitle>
                <Badge variant="secondary">V2.5</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  ["爽点", experienceEvaluation.coolPointScore],
                  ["冲突", experienceEvaluation.conflictScore],
                  ["节奏", experienceEvaluation.rhythmScore],
                  ["钩子", experienceEvaluation.hookScore],
                  ["人物", experienceEvaluation.characterScore],
                  ["商业性", experienceEvaluation.commercialScore],
                ].map(([label, score]) => (
                  <div key={label as string} className="rounded-lg border bg-card/50 p-3">
                    <div className="mb-1 text-xs text-muted-foreground">{label}</div>
                    <div className="text-lg font-semibold">{score || "-"}</div>
                  </div>
                ))}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <ListBlock title="经验问题" color="text-red-400" items={listFrom(experienceEvaluation.problems)} />
                <ListBlock title="改进建议" color="text-emerald-400" items={listFrom(experienceEvaluation.suggestions)} />
              </div>
              {(listFrom(experienceEvaluation.matchedRules).length > 0 || listFrom(experienceEvaluation.usedTemplates).length > 0) && (
                <div className="rounded-lg border bg-card/50 p-3">
                  <div className="mb-2 text-xs font-medium text-muted-foreground">评分依据</div>
                  {listFrom(experienceEvaluation.matchedRules).length > 0 && (
                    <div className="mb-2">
                      <div className="text-[10px] text-muted-foreground/70">匹配规则</div>
                      <ul className="mt-0.5 space-y-0.5">
                        {listFrom(experienceEvaluation.matchedRules).map((r, i) => <li key={i} className="text-xs text-muted-foreground">· {r}</li>)}
                      </ul>
                    </div>
                  )}
                  {listFrom(experienceEvaluation.usedTemplates).length > 0 && (
                    <div>
                      <div className="text-[10px] text-muted-foreground/70">使用模板</div>
                      <ul className="mt-0.5 space-y-0.5">
                        {listFrom(experienceEvaluation.usedTemplates).map((t, i) => <li key={i} className="text-xs text-muted-foreground">· {t}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Scene-level generation */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-base text-cyan-400">
                  <Layers className="h-4 w-4" />
                  V3.0 场景级生成
                </CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">
                  先规划场景，再逐场景生成、校验、修复、提取状态补丁，最后合成为完整章节
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={handlePlanScenes} loading={generating === "scene-plan"}>
                  重新规划
                </Button>
                <Button size="sm" onClick={handleSceneLoop} loading={generating === "scene-loop"}>
                  场景级生成
                </Button>
                <Button variant="outline" size="sm" onClick={handleComposeScenes} disabled={!!generating || sceneDrafts.length === 0} loading={generating === "scene-compose"}>
                  合成章节
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {sceneLoopRuns[0] && (
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
                <div className="rounded-lg border bg-card/50 p-2">状态：{sceneLoopRuns[0].status}</div>
                <div className="rounded-lg border bg-card/50 p-2">场景：{sceneLoopRuns[0].completedScenes}/{sceneLoopRuns[0].totalScenes}</div>
                <div className="rounded-lg border bg-card/50 p-2">修复：{sceneLoopRuns[0].repairedScenes}</div>
                <div className="rounded-lg border bg-card/50 p-2">失败：{sceneLoopRuns[0].failedScenes}</div>
                <div className="rounded-lg border bg-card/50 p-2">合成：{sceneComposition ? "已完成" : "未完成"}</div>
              </div>
            )}

            {scenePlans.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                暂无场景计划。点击"场景级生成"会自动规划并生成本章。
              </div>
            ) : (
              <div className="space-y-3">
                {scenePlans.map((plan) => {
                  const draft = sceneDrafts.find((item) => item.sceneNo === plan.sceneNo)
                  const detail = sceneDetails[plan.sceneNo]
                  const latestValidation = detail?.validations?.[0]
                  const latestRepair = detail?.repairs?.[0]
                  const latestPatch = detail?.patches?.[0]
                  const isExpanded = expandedSceneNo === plan.sceneNo
                  return (
                    <Card key={plan.id} className="border-border/50">
                      <CardContent className="p-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="text-xs text-cyan-400">场景 {plan.sceneNo} · {plan.sceneType}</span>
                            <h3 className="font-medium">{plan.sceneTitle}</h3>
                          </div>
                          <Badge variant="secondary">{plan.status}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">{plan.sceneGoal}</p>
                        <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
                          <span>地点：{plan.location || "未指定"}</span>
                          <span>张力目标：{plan.tensionTarget}</span>
                          <span>爽点目标：{plan.coolPointTarget}</span>
                        </div>
                        {draft && <p className="line-clamp-3 whitespace-pre-wrap text-sm">{draft.content}</p>}
                        <div className="flex flex-wrap gap-2 pt-1">
                          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => handleSceneAction(plan.sceneNo, "generate")} loading={generating === "scene-generate-" + plan.sceneNo}>
                            {draft ? "重新生成" : "生成场景"}
                          </Button>
                          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => handleSceneAction(plan.sceneNo, "validate")} disabled={!draft} loading={generating === "scene-validate-" + plan.sceneNo}>
                            校验
                          </Button>
                          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => handleSceneAction(plan.sceneNo, "repair")} disabled={!latestValidation} loading={generating === "scene-repair-" + plan.sceneNo}>
                            修复
                          </Button>
                          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => isExpanded ? setExpandedSceneNo(null) : loadSceneDetail(plan.sceneNo)}>
                            {isExpanded ? "收起" : "展开详情"}
                          </Button>
                        </div>
                        {isExpanded && (
                          <div className="grid gap-3 pt-2 lg:grid-cols-2">
                            <SceneDetailBlock title="校验结果" empty="暂无校验结果">
                              {latestValidation && (
                                <div className="space-y-2">
                                  <div className="flex flex-wrap gap-2 text-xs">
                                    <Badge variant="warning">总分 {latestValidation.overallScore}</Badge>
                                    <Badge variant={latestValidation.needsRepair ? "danger" : "success"}>
                                      {latestValidation.needsRepair ? "需要修复" : "通过"}
                                    </Badge>
                                    <Badge variant="secondary">目标{latestValidation.goalAchieved ? "达成" : "未达成"}</Badge>
                                  </div>
                                  <JsonPreview value={{ problems: parseJson(latestValidation.problems), suggestions: parseJson(latestValidation.suggestions), repairInstructions: latestValidation.repairInstructions }} />
                                </div>
                              )}
                            </SceneDetailBlock>
                            <SceneDetailBlock title="状态补丁" empty="暂无状态补丁">
                              {latestPatch && <JsonPreview value={{ appliedToLiveState: latestPatch.appliedToLiveState, characterChanges: parseJson(latestPatch.characterChanges), conflictChanges: parseJson(latestPatch.conflictChanges), foreshadowingChanges: parseJson(latestPatch.foreshadowingChanges), eventCandidates: parseJson(latestPatch.eventCandidates) }} />}
                            </SceneDetailBlock>
                            <SceneDetailBlock title="修复对比" empty="暂无修复记录">
                              {latestRepair && (
                                <div className="grid gap-2 md:grid-cols-2">
                                  <div>
                                    <div className="mb-1 text-xs text-muted-foreground">修复前</div>
                                    <p className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-card p-2 text-xs">{latestRepair.beforeContent}</p>
                                  </div>
                                  <div>
                                    <div className="mb-1 text-xs text-muted-foreground">修复后</div>
                                    <p className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-emerald-950/30 p-2 text-xs">{latestRepair.afterContent}</p>
                                  </div>
                                </div>
                              )}
                            </SceneDetailBlock>
                            <SceneDetailBlock title="场景正文" empty="暂无场景正文">
                              {(detail?.draft || draft) && <p className="max-h-64 overflow-auto whitespace-pre-wrap text-xs">{(detail?.draft || draft)?.content}</p>}
                            </SceneDetailBlock>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}

            {sceneComposition && (
              <Card className="border-cyan-700/30 bg-cyan-950/20">
                <CardContent className="p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-sm font-medium text-cyan-300">章节合成结果</h3>
                    <span className="text-xs text-muted-foreground">{sceneComposition.wordCount} 字</span>
                  </div>
                  <p className="line-clamp-5 whitespace-pre-wrap text-sm">{sceneComposition.composedContent}</p>
                </CardContent>
              </Card>
            )}
          </CardContent>
        </Card>

        {/* Content display */}
        {viewMode === "single" ? (
          <div className="space-y-4">
            <ContentBlock title="正文" content={chapter.content || ""} />
            {chapter.polishedContent && <ContentBlock title="优化版" content={chapter.polishedContent} tone="emerald" />}
            {improvements.length > 0 && <ListBlock title="润色改进点" color="text-emerald-400" items={improvements} />}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <ContentBlock title="原文" content={chapter.content || ""} compact />
            <ContentBlock title="优化版" content={chapter.polishedContent || "暂无优化版"} tone="emerald" compact />
          </div>
        )}

        {/* View mode toggle */}
        {chapter.polishedContent && (
          <div className="flex justify-center gap-2">
            <Button variant={viewMode === "single" ? "default" : "outline"} size="sm" onClick={() => setViewMode("single")}>
              <Eye className="mr-1.5 h-3.5 w-3.5" />
              单页视图
            </Button>
            <Button variant={viewMode === "compare" ? "default" : "outline"} size="sm" onClick={() => setViewMode("compare")}>
              <Columns className="mr-1.5 h-3.5 w-3.5" />
              对比视图
            </Button>
          </div>
        )}

        {/* Version history */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-medium">
                <History className="h-4 w-4 text-muted-foreground" />
                版本历史 ({versions.length})
              </h2>
              <Button variant="ghost" size="sm" className="text-xs" onClick={() => setShowVersions(!showVersions)}>
                {showVersions ? "收起" : "展开"}
              </Button>
            </div>
            {showVersions && versions.length === 0 && (
              <p className="py-4 text-center text-xs text-muted-foreground">暂无版本记录</p>
            )}
            {showVersions && versions.length > 0 && (
              <div className="mt-3 space-y-2">
                {versions.map((version) => (
                  <div key={version.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card/50 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="purple">v{version.versionNo}</Badge>
                      <Badge variant="secondary">{VERSION_LABELS[version.versionType] || version.versionType}</Badge>
                      <span className="text-xs text-muted-foreground">{version.changeReason || "无说明"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">{new Date(version.createdAt).toLocaleString()}</span>
                      {version.versionType !== "ACCEPTED" && version.versionType !== "RESTORED" && restoreConfirm !== version.id && (
                        <Button variant="ghost" size="sm" className="h-6 text-xs text-warning" onClick={() => setRestoreConfirm(version.id)}>
                          <RotateCcw className="mr-1 h-3 w-3" />
                          恢复
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pipeline result */}
        {pipelineResult && (
          <Card className="border-emerald-700/30 bg-emerald-950/20">
            <CardContent className="p-4 space-y-2">
              <h2 className="text-sm font-medium text-emerald-400">后处理执行结果</h2>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <ResultItem ok={pipelineResult.chapterVersionCreated} label="章节版本" />
                <ResultItem ok={pipelineResult.temporalStateUpdated} label="时间态" />
                <div className="text-muted-foreground">事件记录：{pipelineResult.eventLogCount} 条</div>
                <div className="text-muted-foreground">人物状态：{pipelineResult.characterStateCount} 条</div>
                <div className="text-muted-foreground">伏笔：{pipelineResult.foreshadowingCount} 条</div>
                <ResultItem ok={pipelineResult.snapshotCreated} label="快照" />
                <ResultItem ok={pipelineResult.liveStateCacheUpdated} label="实时缓存" />
                {pipelineResult.errors.length > 0 && (
                  <div className="col-span-2 text-destructive">错误：{pipelineResult.errors.join("; ")}</div>
                )}
              </div>
              <Button variant="ghost" size="sm" className="text-xs" onClick={() => setPipelineResult(null)}>关闭</Button>
            </CardContent>
          </Card>
        )}

        {/* Action buttons */}
        <div className="space-y-2">
          {showRecoverReviewBtn && (
            <Button className="w-full" variant="warning" size="lg" loading={generating === "recover-review"} onClick={() => handleAction("review")}>
              恢复流程并自检本章
            </Button>
          )}
          {showReviewBtn && (
            <Button className="w-full" variant="warning" size="lg" loading={generating === "review"} onClick={() => handleAction("review")}>
              <Shield className="mr-1.5 h-4 w-4" />
              自检本章
            </Button>
          )}
          {showReReviewBtn && (
            <Button className="w-full" variant="warning" size="lg" loading={generating === "review"} onClick={() => handleAction("review")}>
              <Shield className="mr-1.5 h-4 w-4" />
              重新自检
            </Button>
          )}
          {isActivelyReviewing && (
            <Button className="w-full" variant="warning" size="lg" disabled>
              <Shield className="mr-1.5 h-4 w-4" />
              自检中…
            </Button>
          )}
          {isStuckReviewing && (
            <Button className="w-full" variant="warning" size="lg" onClick={() => handleAction("recover")}>
              <Shield className="mr-1.5 h-4 w-4" />
              自检中断，点击恢复流程
            </Button>
          )}
          {showPolishBtn && (
            <Button className="w-full" size="lg" loading={generating === "polish"} onClick={() => handleAction("polish")}>
              <Sparkles className="mr-1.5 h-4 w-4" />
              润色优化
            </Button>
          )}
          {isActivelyPolishing && (
            <Button className="w-full" size="lg" disabled>
              <Sparkles className="mr-1.5 h-4 w-4" />
              润色中…
            </Button>
          )}
          {isStuckPolishing && (
            <Button className="w-full" size="lg" onClick={() => handleAction("recover")}>
              <Sparkles className="mr-1.5 h-4 w-4" />
              润色中断，点击恢复流程
            </Button>
          )}
          {showAcceptBtn && (
            <div className="space-y-2">
              <Button className="w-full" size="lg" loading={generating === "accept"} onClick={() => handleAction("accept")}>
                <CheckCircle2 className="mr-1.5 h-4 w-4" />
                接受优化版
              </Button>
              <Button className="w-full" variant="warning" size="lg" loading={generating === "accept-original"} onClick={() => handleAction("accept-original")}>
                接受原文
              </Button>
            </div>
          )}
          {chapter.content && (
            <Button className="w-full" variant="outline" size="lg" loading={generating === "experience"} onClick={handleExperienceEvaluate}>
              生成 V2.5 经验评分
            </Button>
          )}
          {canUseOriginalFinal && (
            <Card className="border-warning/30">
              <CardContent className="space-y-3 p-4">
                <p className="text-sm text-warning">优化版复检分低于原文自检分，建议改用原文作为最终稿</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button size="sm" loading={generating === "use-original-final"} onClick={() => handleAction("use-original-final")}>
                    改用原文最终稿
                  </Button>
                  <Button variant="outline" size="sm" loading={generating === "repolish-historical"} onClick={() => handleAction("repolish-historical")}>
                    重新润色
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
          {isFinal && !isPostProcessing && !isPostProcessFailed && (
            <div className="py-3 text-center font-medium text-emerald-400">
              <CheckCircle2 className="mr-1.5 inline h-4 w-4" />
              章节已完成
            </div>
          )}
        </div>
      </div>

      {/* Restore version confirm */}
      <ConfirmDialog
        open={!!restoreConfirm}
        onOpenChange={(open) => !open && setRestoreConfirm(null)}
        title="确认恢复版本"
        description="恢复会更新章节正文，并写入一条 RESTORED 版本记录。"
        variant="warning"
        confirmLabel="确认恢复"
        onConfirm={() => { if (restoreConfirm) handleRestoreVersion(restoreConfirm); setRestoreConfirm(null) }}
      />

      {/* Batch generate confirm */}
      <ConfirmDialog
        open={!!batchConfirmCount}
        onOpenChange={(open) => !open && setBatchConfirmCount(null)}
        title="批量生成章节"
        description={batchConfirmCount ? `批量生成 ${batchConfirmCount} 章会自动自检、润色并接受每章。是否继续？` : ""}
        variant="warning"
        confirmLabel="开始生成"
        onConfirm={async () => {
          const lastNo = await confirmBatchGenerate()
          if (lastNo) router.push("/projects/" + id + "/chapters/" + lastNo)
        }}
      />
    </AppShell>
  )
}

function ScoreCard({ label, value, fallback, color, prefix = "" }: {
  label: string; value: number | null; fallback: string; color: string; prefix?: string
}) {
  const colorClass = {
    amber: "text-amber-400", emerald: "text-emerald-400", red: "text-red-400", slate: "text-muted-foreground",
  }[color] || "text-foreground"
  return (
    <div className="rounded-lg border bg-card/50 p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={"mt-1 text-2xl font-semibold " + colorClass}>
        {value !== null ? prefix + value : fallback}
      </div>
    </div>
  )
}

function ContentBlock({ title, content, tone, compact }: { title: string; content: string; tone?: "emerald"; compact?: boolean }) {
  return (
    <Card className={tone === "emerald" ? "border-emerald-700/30" : ""}>
      <CardHeader className="pb-3">
        <CardTitle className={tone === "emerald" ? "text-emerald-400" : "text-primary"}>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className={"whitespace-pre-wrap text-sm leading-relaxed " + (compact ? "max-h-[70vh] overflow-y-auto" : "")}>
          {textOf(content)}
        </div>
      </CardContent>
    </Card>
  )
}

function ListBlock({ title, color, items }: { title: string; color: string; items: string[] }) {
  if (items.length === 0) return null
  return (
    <div>
      <h3 className={"mb-2 text-sm font-medium " + color}>{title}</h3>
      <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
        {items.map((item, index) => <li key={index}>{item}</li>)}
      </ul>
    </div>
  )
}

function ResultItem({ ok, label }: { ok: boolean; label: string }) {
  return <div className={ok ? "text-emerald-400" : "text-muted-foreground"}>{label}：{ok ? "成功" : "未更新"}</div>
}

function SceneDetailBlock({ title, empty, children }: { title: string; empty: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border bg-card/50 p-3">
      <h4 className="mb-2 text-xs font-medium">{title}</h4>
      {children || <p className="text-xs text-muted-foreground">{empty}</p>}
    </div>
  )
}

function JsonPreview({ value }: { value: unknown }) {
  return <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-card p-2 text-xs text-muted-foreground">{JSON.stringify(value, null, 2)}</pre>
}
