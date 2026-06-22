"use client"

import { useState, useCallback, useEffect } from "react"
import { Card, Metric, Empty } from "@/components/common/Card"
import { asArray } from "@/lib/utils"
import { apiFetch } from "@/lib/api"
import { Shield } from "lucide-react"
import type { DashboardDto, ExperienceEvaluation, TensionCurvePoint, RiskSuggestion, ApplyRiskSuggestionResult } from "@/lib/api-types"

function RiskBadge(props: { level?: string }) {
  const level = props.level || "info"
  const cls = level === "danger"
    ? "border-red-500/40 bg-red-500/10 text-red-200"
    : level === "warning"
      ? "border-amber-400/40 bg-amber-400/10 text-amber-100"
      : "border-sky-400/35 bg-sky-400/10 text-sky-100"
  return <span className={"rounded-full border px-2 py-1 text-xs " + cls}>{level === "danger" ? "严重" : level === "warning" ? "注意" : "提示"}</span>
}

function SuggestionBadge({ text, tone = "default" }: { text: string; tone?: "default" | "recommended" | "model" }) {
  const cls = tone === "recommended"
    ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-100"
    : tone === "model"
      ? "border-violet-400/40 bg-violet-400/10 text-violet-100"
      : "border-slate-700 bg-slate-900 text-slate-300"
  return <span className={"rounded-full border px-2 py-1 text-xs " + cls}>{text}</span>
}

function scoreHint(chapterNo?: number, fallback = "暂无来源") {
  return chapterNo ? `来自第 ${chapterNo} 章` : fallback
}

function normalizeDisplayScore(value: unknown): number | string | undefined {
  const num = Number(value)
  if (!Number.isFinite(num)) return typeof value === "string" ? value : undefined
  if (num > 0 && num <= 10) return Math.round(num * 10)
  return Math.round(num)
}

function pairProblemsAndSuggestions(evalData?: ExperienceEvaluation) {
  const problems = asArray(evalData?.problems) as string[]
  const suggestions = asArray(evalData?.suggestions) as string[]
  return {
    pairs: problems.map((problem, index) => ({
      problem,
      suggestion: suggestions[index],
    })),
    extraSuggestions: suggestions.slice(problems.length),
  }
}

export function QualityPanel({
  dashboard,
  evaluations,
  tension,
  suggestions,
  applyingSuggestion,
  applyResult,
  onApplySuggestion,
}: {
  dashboard: DashboardDto
  evaluations: ExperienceEvaluation[]
  tension: TensionCurvePoint[]
  suggestions: RiskSuggestion[]
  applyingSuggestion: string
  applyResult: ApplyRiskSuggestionResult | null
  onApplySuggestion: (suggestion: RiskSuggestion) => void
}) {
  const latestEval = evaluations[0]
  const experiencePairs = pairProblemsAndSuggestions(latestEval)
  const suggestionsByRisk = suggestions.reduce<Record<string, RiskSuggestion[]>>((acc, suggestion) => {
    const key = suggestion.riskTitle || "其他风险"
    acc[key] = acc[key] || []
    acc[key].push(suggestion)
    return acc
  }, {})
  return (
    <div className="grid gap-5">
      {/* Needs attention banner */}
      {dashboard.qualityRisk.needsAttention && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
          <div className="flex-1">
            <p className="text-sm font-medium text-amber-300">质量需要关注</p>
            {dashboard.qualityRisk.issues.length > 0 ? (
              <ul className="mt-1.5 space-y-1">
                {dashboard.qualityRisk.issues.map((issue, i) => (
                  <li key={i} className="text-xs text-amber-200/80">• {issue}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-xs text-amber-200/80">当前章节质量指标低于阈值，建议查看详细评分后决定是否继续。</p>
            )}
          </div>
        </div>
      )}
      <Card title="质量风险摘要" desc="把自检、经验评分、张力和开放伏笔放在一起判断是否适合继续推进。">
        <div className="mb-4 rounded-md border border-slate-800 bg-slate-900/60 p-3 text-sm text-slate-300">
          当前检查章节：第 {dashboard.qualityRisk.currentChapterNo || dashboard.currentChapter?.chapterNo || "-"} 章。
          {dashboard.qualityRisk.currentChapterReviewed
            ? "原文已自检，分数来自当前章节。"
            : "本章还未自检，原文自检分显示为未自检，请先进入章节详情自检本章。"}
          {dashboard.qualityRisk.hasPolishedReview && dashboard.qualityRisk.polishedReviewScore !== undefined
            ? ` 优化版复检分：${dashboard.qualityRisk.polishedReviewScore}。`
            : ""}
        </div>
        <div className="grid gap-3 md:grid-cols-4">
          <Metric
            label="原文自检分"
            value={dashboard.qualityRisk.currentChapterReviewed ? (dashboard.qualityRisk.reviewScore ?? "未自检") : "未自检"}
            hint={dashboard.qualityRisk.currentChapterReviewed ? scoreHint(dashboard.qualityRisk.reviewChapterNo) : "当前章还没有自检结果"}
          />
          <Metric
            label="优化版复检分"
            value={dashboard.qualityRisk.polishedReviewScore ?? "未复检"}
            hint={dashboard.qualityRisk.hasPolishedReview ? "来自优化版复检日志" : "润色后复检才会产生"}
          />
          <Metric
            label="经验分"
            value={dashboard.qualityRisk.experienceScore ?? "未评估"}
            hint={scoreHint(dashboard.qualityRisk.experienceChapterNo, "接受或评估章节后生成")}
          />
          <Metric
            label="张力值"
            value={dashboard.qualityRisk.tensionScore ?? "未生成"}
            hint={
              dashboard.qualityRisk.tensionChapterNo
                ? `${scoreHint(dashboard.qualityRisk.tensionChapterNo)}${dashboard.qualityRisk.tensionIsCurrentChapter ? "" : "，不是当前章"}`
                : "生成张力分析后显示"
            }
          />
        </div>
        <div className="mt-5 grid gap-3">
          {dashboard.risks.length === 0 ? <Empty text="当前没有高优先级风险。" /> : dashboard.risks.map((risk) => (
            <div key={risk.title} className="rounded-md border border-slate-800 bg-slate-900/60 p-4">
              <div className="flex items-center gap-2"><RiskBadge level={risk.level} /><span className="font-medium text-slate-100">{risk.title}</span></div>
              <p className="mt-2 text-sm leading-6 text-slate-400">{risk.description}</p>
            </div>
          ))}
        </div>
      </Card>
      <Card title="推荐修复方案" desc="选择一个建议后，系统会先说明影响范围，再执行可控修复。已接受正文不会被直接改写。">
        {applyResult && (
          <div className="mb-4 rounded-md border border-emerald-400/40 bg-emerald-400/10 p-4">
            <div className="text-sm font-medium text-emerald-100">{applyResult.message}</div>
            <div className="mt-1 text-sm leading-6 text-emerald-100/80">{applyResult.nextStep}</div>
            {applyResult.changedOutlines.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2 text-xs text-emerald-100">
                {applyResult.changedOutlines.map((outline) => (
                  <span key={outline.id} className="rounded border border-emerald-400/30 px-2 py-1">
                    第 {outline.chapterNo} 章：{outline.chapterTitle}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
        {suggestions.length === 0 ? (
          <Empty text="当前没有需要一键处理的质量风险。继续按工作台步骤生成、自检、润色和接受即可。" />
        ) : (
          <div className="grid gap-5">
            {Object.entries(suggestionsByRisk).map(([riskTitle, riskSuggestions]) => (
              <div key={riskTitle} className="rounded-md border border-slate-800 bg-slate-900/40 p-4">
                <h3 className="text-sm font-semibold text-slate-100">{riskTitle}</h3>
                <div className="mt-3 grid gap-4 lg:grid-cols-2">
                  {riskSuggestions.map((suggestion) => (
                    <div key={suggestion.id} className="rounded-md border border-slate-800 bg-slate-950/60 p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <SuggestionBadge text={suggestion.category} />
                        {suggestion.recommended && <SuggestionBadge text="推荐" tone="recommended" />}
                        {suggestion.requiresModel && <SuggestionBadge text="需要模型" tone="model" />}
                      </div>
                      <h4 className="mt-3 text-base font-semibold text-slate-100">{suggestion.title}</h4>
                      <div className="mt-3 grid gap-3 text-sm leading-6">
                        <p className="text-slate-300">{suggestion.explanation}</p>
                        <div className="rounded-md bg-slate-950/70 p-3">
                          <div className="text-xs text-slate-500">为什么推荐</div>
                          <p className="mt-1 text-slate-300">{suggestion.reason}</p>
                        </div>
                        <div className="rounded-md bg-slate-950/70 p-3">
                          <div className="text-xs text-slate-500">会改哪里</div>
                          <p className="mt-1 text-slate-300">{suggestion.impact}</p>
                        </div>
                        <div className="rounded-md bg-slate-950/70 p-3">
                          <div className="text-xs text-slate-500">预计效果</div>
                          <p className="mt-1 text-slate-300">{suggestion.expectedEffect}</p>
                        </div>
                      </div>
                      <div className="mt-4">
                        <div className="mb-2 text-xs text-slate-500">应用前预览</div>
                        <ul className="space-y-1 text-sm text-slate-400">
                          {suggestion.previewChanges.map((change, index) => (
                            <li key={index} className="flex gap-2">
                              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-500" />
                              <span>{change}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      {suggestion.disabledReason && (
                        <div className="mt-4 rounded-md border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">
                          {suggestion.disabledReason}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => onApplySuggestion(suggestion)}
                        disabled={!suggestion.enabled || applyingSuggestion === suggestion.id}
                        className="mt-4 w-full rounded-md bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
                      >
                        {applyingSuggestion === suggestion.id ? "处理中..." : suggestion.buttonLabel}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="经验维度" desc="用于判断爽点、冲突、节奏、钩子是否足够。">
          {!latestEval ? <Empty text="接受或评估章节后，这里会显示经验维度分。" /> : (
            <div className="grid gap-4">
              <div className="grid grid-cols-2 gap-3">
                <Metric label="爽点" value={normalizeDisplayScore(latestEval.coolPointScore) ?? "-"} />
                <Metric label="冲突" value={normalizeDisplayScore(latestEval.conflictScore) ?? "-"} />
                <Metric label="节奏" value={normalizeDisplayScore(latestEval.rhythmScore) ?? "-"} />
                <Metric label="钩子" value={normalizeDisplayScore(latestEval.hookScore) ?? "-"} />
                <Metric label="人物" value={normalizeDisplayScore(latestEval.characterScore) ?? "-"} />
                <Metric label="商业性" value={normalizeDisplayScore(latestEval.commercialScore) ?? "-"} />
              </div>
              <div>
                <div className="mb-2 text-sm font-medium text-slate-200">问题与解决方案</div>
                {experiencePairs.pairs.length === 0 ? (
                  <Empty text="本次经验评估没有列出具体问题。" />
                ) : (
                  <div className="space-y-3">
                    {experiencePairs.pairs.map((pair, index) => (
                      <div key={index} className="rounded-md border border-slate-800 bg-slate-900/60 p-3">
                        <div className="text-xs text-slate-500">问题 {index + 1}</div>
                        <p className="mt-1 text-sm leading-6 text-slate-200">{pair.problem}</p>
                        <div className="mt-3 rounded-md bg-slate-950/70 p-3">
                          <div className="text-xs text-slate-500">建议处理</div>
                          <p className="mt-1 text-sm leading-6 text-slate-300">{pair.suggestion || "暂无对应建议，可优先参考推荐修复方案。"}</p>
                        </div>
                      </div>
                    ))}
                    {experiencePairs.extraSuggestions.length > 0 && (
                      <div className="rounded-md border border-slate-800 bg-slate-900/60 p-3">
                        <div className="text-xs text-slate-500">其他建议</div>
                        <ul className="mt-2 space-y-1 text-sm leading-6 text-slate-300">
                          {experiencePairs.extraSuggestions.map((suggestion, index) => <li key={index}>{suggestion}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </Card>
        <Card title="最近张力曲线" desc="连续低张力时，需要补冲突、危机或章节钩子。">
          {tension.length === 0 ? <Empty text="生成张力分析后，这里会显示最近章节趋势。" /> : (
            <TensionChart tension={tension} projectId={dashboard.project.id} />
          )}
        </Card>
      </div>

      {/* Creative Analysis */}
      <CreativeAnalysisCard projectId={dashboard.project.id} />
    </div>
  )
}

/** Tension curve visualization with trend analysis */
function TensionChart({ tension, projectId }: { tension: TensionCurvePoint[]; projectId: string }) {
  const [analysis, setAnalysis] = useState<{ averageTension: number; trend: string; problems: string[]; suggestions: string[] } | null>(null)
  const [loadingAnalysis, setLoadingAnalysis] = useState(false)

  const loadAnalysis = useCallback(async () => {
    setLoadingAnalysis(true)
    try {
      const data = await apiFetch<any>('/projects/' + projectId + '/tension-analysis')
      if (data) setAnalysis(data)
    } catch { /* non-critical */ } finally {
      setLoadingAnalysis(false)
    }
  }, [projectId])

  // Auto-load analysis on first render if tension data exists
  useEffect(() => { if (tension.length > 1) loadAnalysis() }, [])

  const sorted = [...tension].sort((a, b) => a.chapterNo - b.chapterNo)
  const maxTension = Math.max(...sorted.map((p) => p.overallTension), 100)

  const trendLabel: Record<string, { text: string; color: string }> = {
    rising: { text: "↗ 上升趋势", color: "text-emerald-400" },
    falling: { text: "↘ 下降趋势", color: "text-amber-400" },
    flat: { text: "→ 平稳", color: "text-slate-400" },
  }
  const trendInfo = trendLabel[analysis?.trend || "flat"]

  return (
    <div className="space-y-4">
      {/* Bar chart visualization */}
      <div className="rounded-md border border-slate-800 bg-slate-900/60 p-4">
        <div className="flex items-end gap-1.5" style={{ height: Math.min(sorted.length * 18 + 20, 220) }}>
          {sorted.map((point) => {
            const heightPct = Math.max((point.overallTension / maxTension) * 100, 4)
            const barColor = point.overallTension < 50 ? "bg-red-500/70" : point.overallTension < 70 ? "bg-amber-500/70" : "bg-indigo-500/70"
            return (
              <div key={point.id} className="group relative flex flex-1 flex-col items-center" style={{ minWidth: 28 }}>
                <div className="absolute -top-6 hidden text-[10px] text-slate-400 group-hover:block">{point.overallTension}</div>
                <div className={`w-full rounded-t ${barColor} transition-all`} style={{ height: `${heightPct}%` }} />
                <div className="mt-1 text-[10px] text-slate-500">{point.chapterNo}</div>
              </div>
            )
          })}
        </div>
        <div className="mt-2 flex items-center gap-4 text-[10px] text-slate-500">
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded bg-indigo-500/70" /> ≥70</span>
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded bg-amber-500/70" /> 50-69</span>
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded bg-red-500/70" /> &lt;50</span>
        </div>
      </div>

      {/* Dimension breakdown for recent chapters */}
      <div className="space-y-2">
        {sorted.slice(-6).map((point) => (
          <div key={point.id} className="rounded-md border border-slate-800 bg-slate-900/60 p-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-100">第 {point.chapterNo} 章</span>
              <span className="text-indigo-200">总张力 {normalizeDisplayScore(point.overallTension)}</span>
            </div>
            <div className="mt-2 grid grid-cols-6 gap-2 text-xs text-slate-500">
              <span>冲突 {normalizeDisplayScore(point.conflictLevel)}</span>
              <span>爽点 {normalizeDisplayScore(point.coolPointLevel)}</span>
              <span>危机 {normalizeDisplayScore(point.crisisLevel)}</span>
              <span>情感 {normalizeDisplayScore(point.emotionLevel)}</span>
              <span>信息 {normalizeDisplayScore(point.infoDensity)}</span>
              <span>钩子 {normalizeDisplayScore(point.hookLevel)}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Trend analysis */}
      <div className="rounded-md border border-slate-800 bg-slate-900/60 p-4">
        <div className="flex items-center justify-between">
          <div className="text-sm font-medium text-slate-200">张力趋势分析</div>
          {!analysis && !loadingAnalysis && (
            <button
              type="button"
              onClick={loadAnalysis}
              className="rounded border border-slate-700 px-2 py-0.5 text-xs text-slate-400 hover:border-slate-500 hover:text-slate-200 transition-colors"
            >
              加载分析
            </button>
          )}
          {loadingAnalysis && <span className="text-xs text-slate-500">分析中...</span>}
        </div>
        {analysis && (
          <div className="mt-3 space-y-2">
            <div className="flex items-center gap-3 text-sm">
              <span className={trendInfo.color}>{trendInfo.text}</span>
              <span className="text-slate-400">平均张力 {analysis.averageTension}</span>
            </div>
            {analysis.problems.length > 0 && (
              <div className="rounded-md bg-red-500/10 border border-red-500/20 p-2">
                {analysis.problems.map((p, i) => <p key={i} className="text-xs text-red-200">⚠ {p}</p>)}
              </div>
            )}
            {analysis.suggestions.length > 0 && (
              <div className="rounded-md bg-indigo-500/10 border border-indigo-500/20 p-2">
                {analysis.suggestions.map((s, i) => <p key={i} className="text-xs text-indigo-200">💡 {s}</p>)}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/** Creative analysis card — LLM-powered synthesis of evaluation + tension data */
function CreativeAnalysisCard({ projectId }: { projectId: string }) {
  const [analysis, setAnalysis] = useState<{ summary?: string; strengths?: string[]; risks?: string[]; nextChapterSuggestions?: string[] } | null>(null)
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)

  const loadLatest = useCallback(async () => {
    setLoading(true)
    try {
      const data = await apiFetch<any>('/projects/' + projectId + '/creative-analysis')
      if (data) setAnalysis(data)
    } catch { /* non-critical */ } finally {
      setLoading(false)
    }
  }, [projectId])

  const generate = useCallback(async () => {
    setGenerating(true)
    try {
      const data = await apiFetch<any>('/projects/' + projectId + '/creative-analysis/generate', { method: 'POST', timeoutMs: 600_000 })
      if (data) setAnalysis(data)
    } catch { /* non-critical */ } finally {
      setGenerating(false)
    }
  }, [projectId])

  // Auto-load latest on mount
  useEffect(() => { loadLatest() }, [])

  return (
    <Card title="创意分析" desc="AI 综合评估当前项目的经验评分、张力趋势，给出创意优化建议。">
      <div className="flex items-center gap-2 mb-4">
        <button
          type="button"
          onClick={generate}
          disabled={generating}
          className="rounded-md bg-indigo-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400 transition-colors"
        >
          {generating ? "分析中..." : "生成创意分析"}
        </button>
        {!analysis && !loading && (
          <span className="text-xs text-slate-500">点击按钮让 AI 综合分析项目状态</span>
        )}
      </div>
      {loading && !analysis && <div className="text-sm text-slate-400">加载中...</div>}
      {analysis && (
        <div className="space-y-4">
          {analysis.summary && (
            <div className="rounded-md border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-xs text-slate-500 mb-1">综合评估</div>
              <p className="text-sm leading-6 text-slate-200">{analysis.summary}</p>
            </div>
          )}
          <div className="grid gap-4 lg:grid-cols-3">
            {analysis.strengths && analysis.strengths.length > 0 && (
              <div className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-4">
                <div className="text-xs text-emerald-400 mb-2">✦ 优势</div>
                <ul className="space-y-1">
                  {analysis.strengths.map((s, i) => <li key={i} className="text-xs text-slate-300">· {s}</li>)}
                </ul>
              </div>
            )}
            {analysis.risks && analysis.risks.length > 0 && (
              <div className="rounded-md border border-amber-500/30 bg-amber-500/5 p-4">
                <div className="text-xs text-amber-400 mb-2">⚠ 风险</div>
                <ul className="space-y-1">
                  {analysis.risks.map((r, i) => <li key={i} className="text-xs text-slate-300">· {r}</li>)}
                </ul>
              </div>
            )}
            {analysis.nextChapterSuggestions && analysis.nextChapterSuggestions.length > 0 && (
              <div className="rounded-md border border-indigo-500/30 bg-indigo-500/5 p-4">
                <div className="text-xs text-indigo-400 mb-2">💡 下一章建议</div>
                <ul className="space-y-1">
                  {analysis.nextChapterSuggestions.map((s, i) => <li key={i} className="text-xs text-slate-300">· {s}</li>)}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  )
}
