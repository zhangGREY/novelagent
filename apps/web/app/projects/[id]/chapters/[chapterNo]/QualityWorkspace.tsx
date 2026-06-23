"use client"

import { useMemo, useState } from "react"
import {
  QualityDecisionAction,
  QualityRunStatus,
  QualityStepStatus,
  type QualityRunDto,
} from "@novel-agent/shared"
import { AlertTriangle, CheckCircle2, Clock3, Coins, Loader2, RefreshCw, ShieldCheck, XCircle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Textarea } from "@/components/ui/textarea"

const STEP_LABELS: Record<string, string> = {
  BRIEF: "章节节拍与写作简报",
  DRAFT: "候选正文",
  SCENE_PLAN: "V3 场景规划",
  SCENE_WRITE: "V3 场景写作",
  SCENE_VALIDATE: "V3 场景校验",
  SCENE_COMPOSE: "V3 章节合成",
  CONSISTENCY_REVIEW: "一致性审查",
  NARRATIVE_REVIEW: "剧情与追读审查",
  STYLE_REVIEW: "语言与对白审查",
  REVISION: "定向改写",
  FINAL_REVIEW: "最终综合复检",
  MEMORY_EXTRACTION: "接受后统一抽取",
}

const STATUS_LABELS: Record<string, string> = {
  QUEUED: "排队中",
  RUNNING: "运行中",
  WAITING_AUTHOR: "等待作者决策",
  COMPLETED: "已完成",
  FAILED: "失败",
  CANCELLED: "已取消",
}

interface QualityWorkspaceProps {
  run: QualityRunDto | null
  originalContent?: string
  revisedContent?: string
  busy?: string
  onStart: (mode: "chapter" | "scene") => Promise<void>
  onDecision: (action: QualityDecisionAction, overrideReason?: string) => Promise<void>
  onRetry: () => Promise<void>
  onCancel: () => Promise<void>
  onRefresh: () => Promise<void>
}

function scoreTone(score?: number) {
  if (score === undefined) return "text-muted-foreground"
  if (score >= 88) return "text-emerald-400"
  if (score >= 78) return "text-amber-400"
  return "text-red-400"
}

function StepIcon({ status }: { status: string }) {
  if (status === QualityStepStatus.PASSED) return <CheckCircle2 className="h-4 w-4 text-emerald-400" />
  if (status === QualityStepStatus.FAILED) return <XCircle className="h-4 w-4 text-red-400" />
  if (status === QualityStepStatus.RUNNING) return <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
  return <Clock3 className="h-4 w-4 text-muted-foreground" />
}

function ContentDiff({ original, revised }: { original: string; revised: string }) {
  let prefix = 0
  while (prefix < original.length && prefix < revised.length && original[prefix] === revised[prefix]) prefix += 1
  let suffix = 0
  while (
    suffix < original.length - prefix
    && suffix < revised.length - prefix
    && original[original.length - 1 - suffix] === revised[revised.length - 1 - suffix]
  ) suffix += 1
  const originalChanged = original.slice(prefix, original.length - suffix)
  const revisedChanged = revised.slice(prefix, revised.length - suffix)
  const commonPrefix = original.slice(0, prefix)
  const commonSuffix = suffix ? original.slice(original.length - suffix) : ""

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-4">
        <div className="mb-2 text-xs font-medium text-red-300">原稿</div>
        <p className="max-h-96 overflow-auto whitespace-pre-wrap text-sm leading-7">
          {commonPrefix}
          <span className="bg-red-500/15 text-red-100">{originalChanged}</span>
          {commonSuffix}
        </p>
      </div>
      <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4">
        <div className="mb-2 text-xs font-medium text-emerald-300">修订稿</div>
        <p className="max-h-96 overflow-auto whitespace-pre-wrap text-sm leading-7">
          {commonPrefix}
          <span className="bg-emerald-500/15 text-emerald-100">{revisedChanged}</span>
          {commonSuffix}
        </p>
      </div>
    </div>
  )
}

export function QualityWorkspace({
  run,
  originalContent = "",
  revisedContent = "",
  busy = "",
  onStart,
  onDecision,
  onRetry,
  onCancel,
  onRefresh,
}: QualityWorkspaceProps) {
  const [overrideReason, setOverrideReason] = useState("")
  const steps = run?.steps || []
  const issues = run?.issues || []
  const latestDecision = run?.decisions?.at(-1)
  const gate = run?.gateResult
  const progress = run ? Math.round((run.callCount / Math.max(run.callBudget, 1)) * 100) : 0
  const totals = useMemo(() => steps.reduce((acc, step) => {
    acc.duration += step.durationMs || 0
    acc.tokens += (step.inputTokens || 0) + (step.outputTokens || 0)
    acc.cost += step.estimatedCost || 0
    return acc
  }, { duration: 0, tokens: 0, cost: 0 }), [steps])
  const isActive = run && [QualityRunStatus.QUEUED, QualityRunStatus.RUNNING].includes(run.status as QualityRunStatus)
  const waiting = run?.status === QualityRunStatus.WAITING_AUTHOR
  const failedGate = waiting && gate && !gate.passed

  if (!run) {
    return (
      <Card className="border-primary/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-primary" />
            章节质量流水线
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            默认执行 7 次生成与审查，作者接受后再用 1 次结构化调用写入记忆和故事事实。
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button onClick={() => onStart("chapter")} loading={busy === "quality-chapter"}>
              启动普通质量流程 · 预计 8 次
            </Button>
            <Button variant="outline" onClick={() => onStart("scene")} loading={busy === "quality-scene"}>
              启动场景质量流程 · 预计 10–14 次
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <Card className="border-primary/30">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-primary" />
                章节质量流水线
              </CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                {run.mode === "scene" ? "场景模式" : "普通模式"} · 第 {run.revisionRound + 1} 轮
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={run.status === QualityRunStatus.COMPLETED ? "success" : run.status === QualityRunStatus.FAILED ? "danger" : "info"}>
                {STATUS_LABELS[run.status] || run.status}
              </Badge>
              <Button variant="ghost" size="icon" aria-label="刷新质量运行" onClick={onRefresh}>
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="mb-2 flex justify-between text-xs text-muted-foreground">
              <span>实际调用 {run.callCount}/{run.callBudget}</span>
              <span>{progress}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-lg border p-3">
              <Clock3 className="mx-auto mb-1 h-4 w-4 text-cyan-400" />
              <div className="text-base font-semibold">{(totals.duration / 1000).toFixed(1)}s</div>
              <div className="text-muted-foreground">总耗时</div>
            </div>
            <div className="rounded-lg border p-3">
              <span className="mb-1 block text-base text-violet-400">#</span>
              <div className="text-base font-semibold">{totals.tokens.toLocaleString()}</div>
              <div className="text-muted-foreground">Token</div>
            </div>
            <div className="rounded-lg border p-3">
              <Coins className="mx-auto mb-1 h-4 w-4 text-amber-400" />
              <div className="text-base font-semibold">${totals.cost.toFixed(4)}</div>
              <div className="text-muted-foreground">估算费用</div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">运行时间线</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-2">
            {steps.map((step) => (
              <details key={step.id} className="rounded-lg border px-3 py-2">
                <summary className="flex cursor-pointer list-none items-center gap-3">
                  <StepIcon status={step.status} />
                  <span className="flex-1 text-sm font-medium">{STEP_LABELS[step.stepType] || step.stepType}</span>
                  <span className="text-xs text-muted-foreground">
                    {step.modelName || step.role} · {step.durationMs ?? "-"} ms
                  </span>
                </summary>
                <div className="mt-3 grid gap-2 border-t pt-3 text-xs text-muted-foreground sm:grid-cols-4">
                  <span>轮次：{step.round}</span>
                  <span>输入：{step.inputTokens ?? 0}</span>
                  <span>输出：{step.outputTokens ?? 0}</span>
                  <span>费用：${(step.estimatedCost || 0).toFixed(4)}</span>
                  {step.errorMessage && <p className="sm:col-span-4 text-red-300">{step.errorCategory}: {step.errorMessage}</p>}
                </div>
              </details>
            ))}
          </div>
        </CardContent>
      </Card>

      {gate && (
        <Card className={gate.passed ? "border-emerald-500/30" : "border-red-500/30"}>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              {gate.passed ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : <AlertTriangle className="h-4 w-4 text-red-400" />}
              最终质量门禁
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ["综合", gate.overallScore],
                ["一致性", gate.consistencyScore],
                ["剧情", gate.narrativeScore],
                ["语言", gate.styleScore],
              ].map(([label, score]) => (
                <div key={String(label)} className="rounded-lg border p-3 text-center">
                  <div className="text-xs text-muted-foreground">{label}</div>
                  <div className={`text-xl font-bold ${scoreTone(Number(score))}`}>{score}</div>
                </div>
              ))}
            </div>
            {(gate.reasons || []).length > 0 && (
              <ul className="space-y-1 text-sm text-red-300">
                {(gate.reasons || []).map((reason) => <li key={reason}>· {reason}</li>)}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {issues.length > 0 && (
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">审查证据</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {issues.map((issue) => (
              <div key={issue.id} className="rounded-lg border p-3">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <Badge variant={issue.severity === "HIGH" ? "danger" : issue.severity === "MEDIUM" ? "warning" : "secondary"}>
                    {issue.severity}
                  </Badge>
                  <Badge variant="outline">{issue.dimension}</Badge>
                  <span className="text-sm font-medium">{issue.message}</span>
                  <span className="ml-auto text-xs text-muted-foreground">{issue.status}</span>
                </div>
                <blockquote className="border-l-2 border-primary/50 pl-3 text-sm text-muted-foreground">
                  {issue.evidence}
                </blockquote>
                {issue.canonSource && <p className="mt-2 text-xs text-cyan-300">事实来源：{issue.canonSource}</p>}
                {issue.suggestedFix && <p className="mt-1 text-xs text-emerald-300">修复建议：{issue.suggestedFix}</p>}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {originalContent && revisedContent && (
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">原稿 / 修订稿差异</CardTitle></CardHeader>
          <CardContent><ContentDiff original={originalContent} revised={revisedContent} /></CardContent>
        </Card>
      )}

      {latestDecision?.overrideReason && (
        <Card className="border-amber-500/30">
          <CardHeader className="pb-3"><CardTitle className="text-base">作者强制放行记录</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{latestDecision.overrideReason}</p>
          </CardContent>
        </Card>
      )}

      {(waiting || isActive || run.status === QualityRunStatus.FAILED) && (
        <Card className="border-primary/30">
          <CardContent className="space-y-3 pt-6">
            {waiting && (
              <div className="grid gap-2 sm:grid-cols-3">
                <Button disabled={!gate?.passed} onClick={() => onDecision(QualityDecisionAction.ACCEPT_REVISED)} loading={busy === "accept-revised"}>
                  接受修订稿
                </Button>
                <Button variant="outline" disabled={!gate?.passed} onClick={() => onDecision(QualityDecisionAction.ACCEPT_ORIGINAL)} loading={busy === "accept-original"}>
                  接受原稿
                </Button>
                <Button variant="outline" onClick={() => onDecision(QualityDecisionAction.REQUEST_REVISION)} disabled={run.revisionRound >= 1} loading={busy === "request-revision"}>
                  再次定向修订
                </Button>
              </div>
            )}
            {failedGate && (
              <div className="space-y-2 rounded-lg border border-red-500/30 bg-red-500/5 p-3">
                <label htmlFor="override-reason" className="text-sm font-medium text-red-200">强制放行理由</label>
                <Textarea
                  id="override-reason"
                  value={overrideReason}
                  onChange={(event) => setOverrideReason(event.target.value)}
                  placeholder="说明作者为何接受冲突，以及后续事实应如何解释"
                />
                <Button
                  variant="destructive"
                  disabled={!overrideReason.trim()}
                  loading={busy === "override"}
                  onClick={() => onDecision(QualityDecisionAction.OVERRIDE_ACCEPT, overrideReason)}
                >
                  填写理由并强制放行
                </Button>
              </div>
            )}
            {run.status === QualityRunStatus.FAILED && (
              <Button className="w-full" onClick={onRetry} loading={busy === "retry-quality"}>重试失败步骤</Button>
            )}
            {(isActive || waiting) && (
              <Button variant="ghost" className="w-full text-muted-foreground" onClick={onCancel} loading={busy === "cancel-quality"}>
                取消质量运行
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
