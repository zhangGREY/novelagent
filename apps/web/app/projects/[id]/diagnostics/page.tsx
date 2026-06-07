"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import type { ReactNode } from "react"
import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { api, apiFetch } from "@/lib/api"
import type {
  DashboardDto,
  EventLogEntry,
  ExperienceEvaluation,
  ForeshadowingItem,
  ApplyRiskSuggestionResult,
  RiskSuggestion,
  SceneLoopRun,
  ScenePlan,
  StateSnapshotEntry,
  TensionCurvePoint,
} from "@/lib/types"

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

function statusLabel(status?: string) {
  return status ? STATUS_LABEL[status] || status : "未生成"
}

function formatDate(value?: string) {
  if (!value) return "未记录"
  return new Date(value).toLocaleString("zh-CN", { hour12: false })
}

function asArray<T = any>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[]
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

function readText(value: unknown, fallback = "未填写") {
  return typeof value === "string" && value.trim() ? value.trim() : fallback
}

function scoreHint(chapterNo?: number, fallback = "暂无来源") {
  return chapterNo ? `来自第 ${chapterNo} 章` : fallback
}

function sourceLabel(source?: string, eventType?: string) {
  if (source === "temporal") return "时间态"
  if (source === "event_log") return eventType ? `事件日志 · ${eventType}` : "事件日志"
  if (source === "outline") return "大纲规划"
  return eventType || "未标注"
}

function normalizeDisplayScore(value: unknown): number | string | undefined {
  const num = Number(value)
  if (!Number.isFinite(num)) return typeof value === "string" ? value : undefined
  if (num > 0 && num <= 10) return Math.round(num * 10)
  return Math.round(num)
}

function pairProblemsAndSuggestions(evalData?: ExperienceEvaluation) {
  const problems = asArray<string>(evalData?.problems)
  const suggestions = asArray<string>(evalData?.suggestions)
  return {
    pairs: problems.map((problem, index) => ({
      problem,
      suggestion: suggestions[index],
    })),
    extraSuggestions: suggestions.slice(problems.length),
  }
}

function Card(props: { title: string; desc?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-5">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-100">{props.title}</h2>
          {props.desc && <p className="mt-1 text-sm leading-6 text-slate-400">{props.desc}</p>}
        </div>
        {props.action}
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
      {props.hint && <div className="mt-1 text-xs leading-5 text-slate-500">{props.hint}</div>}
    </div>
  )
}

function Empty(props: { text: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-md border border-slate-800 bg-slate-900/60 p-4 text-sm text-slate-400">
      {props.text}
      {props.action && <div className="mt-3">{props.action}</div>}
    </div>
  )
}

function RiskBadge(props: { level?: string }) {
  const level = props.level || "info"
  const cls = level === "danger"
    ? "border-red-500/40 bg-red-500/10 text-red-200"
    : level === "warning"
      ? "border-amber-400/40 bg-amber-400/10 text-amber-100"
      : "border-sky-400/35 bg-sky-400/10 text-sky-100"
  return <span className={"rounded-full border px-2 py-1 text-xs " + cls}>{level === "danger" ? "严重" : level === "warning" ? "注意" : "提示"}</span>
}

function StatusPanel({ dashboard, projectId }: { dashboard: DashboardDto; projectId: string }) {
  const rows = [
    ["项目流程", statusLabel(dashboard.statusMatrix.projectStatus)],
    ["当前阶段", statusLabel(dashboard.statusMatrix.currentStage)],
    ["章节状态", statusLabel(dashboard.statusMatrix.currentChapterStatus)],
    ["后处理状态", dashboard.memoryHealth.postProcessStatus === "FAILED" ? "失败" : dashboard.memoryHealth.postProcessStatus === "READY" ? "正常" : "未生成"],
    ["长期记忆", dashboard.memoryHealth.hasLiveStateCache ? "已建立实时缓存" : "接受章节后生成"],
    ["场景生成", dashboard.sceneSummary.composed ? "已合成" : dashboard.sceneSummary.plannedScenes > 0 ? "进行中" : "未规划"],
  ]
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
      <Card title="流程状态矩阵" desc="用于判断当前项目卡在哪一步，以及为什么下一步是当前推荐动作。">
        <div className="divide-y divide-slate-800">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-4 py-3 text-sm">
              <span className="text-slate-400">{label}</span>
              <span className="text-right font-medium text-slate-100">{value}</span>
            </div>
          ))}
        </div>
      </Card>
      <Card title="推荐下一步" desc={dashboard.nextAction.description}>
        <div className="text-2xl font-semibold text-slate-100">{dashboard.nextAction.label}</div>
        <div className="mt-5 grid gap-2">
          <Link href={`/projects/${projectId}`} className="rounded-md bg-indigo-500 px-4 py-2 text-center text-sm font-medium text-white hover:bg-indigo-400">返回工作台执行</Link>
          {dashboard.currentChapter && (
            <Link href={`/projects/${projectId}/chapters/${dashboard.currentChapter.chapterNo}`} className="rounded-md border border-slate-700 px-4 py-2 text-center text-sm text-slate-100 hover:bg-slate-900">打开当前章节</Link>
          )}
        </div>
      </Card>
    </div>
  )
}

function OutlinePanel({ dashboard, outlines, chapters, projectId }: { dashboard: DashboardDto; outlines: any[]; chapters: any[]; projectId: string }) {
  const chapterByNo = new Map(chapters.map((chapter) => [Number(chapter.chapterNo), chapter]))
  const missing = outlines.filter((outline) => !outline.conflict || !outline.foreshadowing || !outline.hook).slice(0, 12)
  return (
    <div className="grid gap-5">
      <Card title="30章阶段覆盖" desc="每一批大纲都按规划、正文、接受三个层次检查。">
        <div className="grid gap-3 md:grid-cols-3">
          <Metric label="已规划章节" value={dashboard.outlineProgress.plannedChapterCount} />
          <Metric label="已生成正文" value={dashboard.outlineProgress.generatedChapterCount} />
          <Metric label="已接受章节" value={dashboard.outlineProgress.acceptedChapterCount} />
        </div>
        <div className="mt-5 grid gap-3">
          {dashboard.outlineProgress.stages.map((stage) => (
            <div key={stage.startChapterNo} className="rounded-md border border-slate-800 bg-slate-900/60 p-4">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="font-medium text-slate-100">第 {stage.startChapterNo}-{stage.endChapterNo} 章</span>
                <span className={stage.complete ? "text-emerald-300" : "text-amber-300"}>{stage.plannedCount}/30 已规划</span>
              </div>
              <div className="mt-3 h-2 rounded-full bg-slate-800">
                <div className="h-2 rounded-full bg-indigo-500" style={{ width: `${Math.min(100, Math.round((stage.plannedCount / 30) * 100))}%` }} />
              </div>
              <div className="mt-2 text-xs text-slate-500">正文 {stage.generatedCount} 章，已接受 {stage.acceptedCount} 章，缺大纲 {stage.missingOutlineCount} 章</div>
            </div>
          ))}
        </div>
      </Card>
      <Card title="缺项大纲" desc="冲突、伏笔、钩子缺失会直接影响章节生成质量。" action={<Link href={`/projects/${projectId}/outline`} className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-100 hover:bg-slate-900">编辑大纲</Link>}>
        {missing.length === 0 ? (
          <Empty text="当前已规划大纲没有明显缺项。" />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {missing.map((outline) => {
              const chapter = chapterByNo.get(Number(outline.chapterNo))
              return (
                <div key={outline.id} className="rounded-md border border-slate-800 bg-slate-900/60 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="font-medium text-slate-100">第 {outline.chapterNo} 章：{readText(outline.chapterTitle, "未命名")}</div>
                    <span className="text-xs text-slate-500">{chapter ? statusLabel(chapter.status) : "未生成"}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    {!outline.conflict && <span className="rounded bg-amber-500/15 px-2 py-1 text-amber-200">缺冲突</span>}
                    {!outline.foreshadowing && <span className="rounded bg-amber-500/15 px-2 py-1 text-amber-200">缺伏笔</span>}
                    {!outline.hook && <span className="rounded bg-amber-500/15 px-2 py-1 text-amber-200">缺钩子</span>}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}

function SuggestionBadge({ text, tone = "default" }: { text: string; tone?: "default" | "recommended" | "model" }) {
  const cls = tone === "recommended"
    ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-100"
    : tone === "model"
      ? "border-violet-400/40 bg-violet-400/10 text-violet-100"
      : "border-slate-700 bg-slate-900 text-slate-300"
  return <span className={"rounded-full border px-2 py-1 text-xs " + cls}>{text}</span>
}

function QualityPanel({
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
            <div className="space-y-3">
              {tension.slice(0, 8).map((point) => (
                <div key={point.id} className="rounded-md border border-slate-800 bg-slate-900/60 p-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-100">第 {point.chapterNo} 章</span>
                    <span className="text-indigo-200">总张力 {normalizeDisplayScore(point.overallTension)}</span>
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-2 text-xs text-slate-500">
                    <span>冲突 {normalizeDisplayScore(point.conflictLevel)}</span>
                    <span>爽点 {normalizeDisplayScore(point.coolPointLevel)}</span>
                    <span>危机 {normalizeDisplayScore(point.crisisLevel)}</span>
                    <span>钩子 {normalizeDisplayScore(point.hookLevel)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

function StoryPanel({ dashboard, foreshadowing, eventLogs }: { dashboard: DashboardDto; foreshadowing: ForeshadowingItem[]; eventLogs: EventLogEntry[] }) {
  const grouped = {
    OPEN: foreshadowing.filter((item) => item.status === "OPEN"),
    RESOLVED: foreshadowing.filter((item) => item.status === "RESOLVED"),
    ABANDONED: foreshadowing.filter((item) => item.status === "ABANDONED"),
  }
  const conflictEvents = eventLogs.filter((event) => event.eventType.includes("CONFLICT"))
  const conflictEmptyText = conflictEvents.length > 0
    ? "事件日志里有冲突记录，但 Dashboard 暂未聚合，请刷新页面或检查后处理同步。"
    : "当前时间态、事件日志和近期大纲都没有记录冲突。可在大纲页为后续章节补充明确冲突。"
  return (
    <div className="grid gap-5">
      <Card title="故事线指标" desc="追踪冲突是否推进、伏笔是否回收、钩子是否断档。">
        <div className="grid gap-3 md:grid-cols-5">
          <Metric label="活跃冲突" value={dashboard.storyHealth.activeConflictCount} />
          <Metric label="开放伏笔" value={grouped.OPEN.length} />
          <Metric label="已回收伏笔" value={grouped.RESOLVED.length} />
          <Metric label="废弃伏笔" value={grouped.ABANDONED.length} />
          <Metric label="近期缺钩子" value={dashboard.storyHealth.recentMissingHookCount} />
        </div>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="冲突追踪" desc="来自时间态、事件日志和大纲规划，优先显示仍在推进的冲突。">
          {dashboard.storyHealth.activeConflicts.length === 0 ? <Empty text={conflictEmptyText} /> : (
            <div className="space-y-3">
              {dashboard.storyHealth.activeConflicts.slice(0, 12).map((item, index) => (
                <div key={index} className="rounded-md border border-slate-800 bg-slate-900/60 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium text-slate-100">{item.title}</span>
                    <span className="text-xs text-slate-500">
                      {item.chapterNo ? `第 ${item.chapterNo} 章` : "未标章节"} · {sourceLabel(item.source, item.eventType)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-400">{readText(item.detail, readText(item.status, "暂无详情"))}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card title="章节钩子" desc="钩子主要来自大纲字段，后续章节需要承接前一章悬念。">
          <div className="grid gap-3">
            <div className="rounded-md border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-xs text-slate-500">最近钩子</div>
              <p className="mt-2 text-sm leading-6 text-slate-200">{dashboard.storyHealth.latestHook || "暂未记录最近钩子"}</p>
            </div>
            <div className="rounded-md border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-xs text-slate-500">下一章钩子</div>
              <p className="mt-2 text-sm leading-6 text-slate-200">{dashboard.storyHealth.nextOutlineHook || "下一章大纲还没有钩子"}</p>
            </div>
          </div>
        </Card>
      </div>
      <Card title="伏笔追踪" desc="OPEN 是未回收伏笔，数量过多时需要安排回收节奏。">
        <div id="foreshadowing" className="scroll-mt-24" />
        <div className="grid gap-4 lg:grid-cols-3">
          {(["OPEN", "RESOLVED", "ABANDONED"] as const).map((status) => (
            <div key={status}>
              <div className="mb-2 text-sm font-medium text-slate-200">{status === "OPEN" ? "未回收" : status === "RESOLVED" ? "已回收" : "已废弃"} ({grouped[status].length})</div>
              <div className="space-y-2">
                {grouped[status].slice(0, 8).map((item) => (
                  <div key={item.id} className="rounded-md border border-slate-800 bg-slate-900/60 p-3 text-sm">
                    <div className="text-slate-100">{item.content}</div>
                    <div className="mt-1 text-xs text-slate-500">埋设第 {item.createdChapterNo} 章，重要度 {item.importance}{item.expectedResolveChapterNo ? `，预计第 ${item.expectedResolveChapterNo} 章回收` : ""}{item.resolvedChapterNo ? `，已在第 ${item.resolvedChapterNo} 章回收` : ""}</div>
                  </div>
                ))}
                {grouped[status].length === 0 && <Empty text="暂无数据。" />}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

function MemoryPanel({ dashboard, summaries, events, characterStates, temporalState, projectId }: { dashboard: DashboardDto; summaries: any[]; events: any[]; characterStates: any[]; temporalState: any; projectId: string }) {
  return (
    <div className="grid gap-5">
      <Card title="记忆写入状态" desc="接受章节后，后处理会把正文变成后续生成可用的长期记忆。">
        <div className="grid gap-3 md:grid-cols-6">
          <Metric label="章节摘要" value={dashboard.memoryHealth.summaryCount} />
          <Metric label="故事事件" value={dashboard.memoryHealth.eventCount} />
          <Metric label="人物状态" value={dashboard.memoryHealth.characterStateCount} />
          <Metric label="开放伏笔" value={dashboard.memoryHealth.openForeshadowingCount} />
          <Metric label="快照" value={dashboard.memoryHealth.snapshotCount} />
          <Metric label="版本" value={dashboard.memoryHealth.chapterVersionCount} />
        </div>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="最近章节摘要">
          {summaries.length === 0 ? <Empty text="接受章节后生成章节摘要。" /> : summaries.slice(-6).reverse().map((summary) => (
            <div key={summary.id} className="mb-3 rounded-md border border-slate-800 bg-slate-900/60 p-3">
              <div className="text-sm font-medium text-slate-100">第 {summary.chapterNo} 章：{summary.title || "未命名"}</div>
              <p className="mt-2 text-sm leading-6 text-slate-400">{summary.summary}</p>
            </div>
          ))}
        </Card>
        <Card title="最近故事事件">
          {events.length === 0 ? <Empty text="接受章节后生成事件日志。" /> : events.slice(-8).reverse().map((event) => (
            <div key={event.id} className="mb-3 rounded-md border border-slate-800 bg-slate-900/60 p-3">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="font-medium text-slate-100">第 {event.chapterNo} 章：{event.title}</span>
                <span className="text-xs text-slate-500">{event.eventType}</span>
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-400">{event.description || event.detail}</p>
            </div>
          ))}
        </Card>
      </div>
      <Card title="人物与时间态" action={<button onClick={() => api.refreshLiveStateCache(projectId)} className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-100 hover:bg-slate-900">刷新实时缓存</button>}>
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <div className="mb-2 text-sm font-medium text-slate-200">最新人物状态</div>
            {characterStates.length === 0 ? <Empty text="接受章节后生成主要人物状态。" /> : characterStates.map((state) => (
              <div key={state.id} className="mb-2 rounded-md border border-slate-800 bg-slate-900/60 p-3 text-sm">
                <div className="font-medium text-slate-100">{state.characterName}</div>
                <div className="mt-1 text-slate-500">{state.currentGoal || state.emotionalState || "暂无目标/状态"}</div>
              </div>
            ))}
          </div>
          <div>
            <div className="mb-2 text-sm font-medium text-slate-200">时间态摘要</div>
            {!temporalState ? <Empty text="接受章节后建立时间态。" /> : (
              <div className="rounded-md border border-slate-800 bg-slate-900/60 p-3 text-sm leading-6 text-slate-400">
                <div>当前章节：第 {temporalState.currentChapterNo} 章</div>
                <div>活跃冲突：{asArray(temporalState.activeConflicts).length}</div>
                <div>活跃伏笔：{asArray(temporalState.activeForeshadowing).length}</div>
                <div>活跃人物：{asArray(temporalState.activeCharacters).length}</div>
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  )
}

function ScenePanel({ dashboard, plans, runs, projectId }: { dashboard: DashboardDto; plans: ScenePlan[]; runs: SceneLoopRun[]; projectId: string }) {
  const chapterNo = dashboard.sceneSummary.chapterNo
  return (
    <div className="grid gap-5">
      <Card title="场景生成状态" desc="适合第一章、高潮章、战斗章、反转章等复杂章节。" action={<Link href={`/projects/${projectId}/chapters/${chapterNo}`} className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-100 hover:bg-slate-900">打开章节场景区</Link>}>
        <div className="grid gap-3 md:grid-cols-6">
          <Metric label="规划场景" value={dashboard.sceneSummary.plannedScenes} />
          <Metric label="已写场景" value={dashboard.sceneSummary.draftedScenes} />
          <Metric label="完成场景" value={dashboard.sceneSummary.completedScenes} />
          <Metric label="修复场景" value={dashboard.sceneSummary.repairedScenes} />
          <Metric label="失败场景" value={dashboard.sceneSummary.failedScenes} />
          <Metric label="已合成" value={dashboard.sceneSummary.composed ? "是" : "否"} />
        </div>
      </Card>
      <Card title="场景计划">
        {plans.length === 0 ? <Empty text="当前章节还没有场景计划。可在章节详情页生成场景级章节。" /> : (
          <div className="grid gap-3 md:grid-cols-2">
            {plans.map((plan) => (
              <div key={plan.id} className="rounded-md border border-slate-800 bg-slate-900/60 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="font-medium text-slate-100">场景 {plan.sceneNo}：{plan.sceneTitle}</div>
                  <span className="text-xs text-slate-500">{plan.status}</span>
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-400">{plan.sceneGoal}</p>
                <div className="mt-3 grid gap-2 text-xs text-slate-500">
                  <span>冲突：{plan.conflict || "未填写"}</span>
                  <span>钩子：{plan.hookRequirement || "未填写"}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card title="循环记录">
        {runs.length === 0 ? <Empty text="场景循环生成后，这里会记录完成数、修复数和失败数。" /> : runs.map((run) => (
          <div key={run.id} className="mb-3 rounded-md border border-slate-800 bg-slate-900/60 p-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-100">{run.status}</span>
              <span className="text-xs text-slate-500">{formatDate(run.startedAt)}</span>
            </div>
            <div className="mt-2 text-slate-400">总数 {run.totalScenes}，完成 {run.completedScenes}，修复 {run.repairedScenes}，失败 {run.failedScenes}</div>
            {run.errorMessage && <div className="mt-2 text-red-200">{run.errorMessage}</div>}
          </div>
        ))}
      </Card>
    </div>
  )
}

function LogsPanel({ logs }: { logs: any[] }) {
  return (
    <Card title="模型调用日志" desc="失败、耗时、原始返回和解析结果都在这里排查。">
      {logs.length === 0 ? <Empty text="暂无模型调用日志。" /> : (
        <div className="space-y-3">
          {logs.map((log) => (
            <details key={log.id} className="rounded-md border border-slate-800 bg-slate-900/60 p-4">
              <summary className="cursor-pointer list-none">
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                  <span className={log.success ? "font-medium text-emerald-300" : "font-medium text-red-300"}>{log.stage}</span>
                  <span className="text-slate-500">{log.modelName || "未知模型"}，{log.durationMs ?? "-"} ms，{formatDate(log.createdAt)}</span>
                </div>
                {log.errorMessage && <p className="mt-2 text-sm text-red-200">{log.errorMessage}</p>}
              </summary>
              <div className="mt-4 grid gap-3">
                <pre className="max-h-64 overflow-auto rounded bg-slate-950 p-3 text-xs leading-5 text-slate-300">{log.prompt || "无 prompt"}</pre>
                <pre className="max-h-64 overflow-auto rounded bg-slate-950 p-3 text-xs leading-5 text-slate-300">{log.rawResponse || "无 rawResponse"}</pre>
                <pre className="max-h-64 overflow-auto rounded bg-slate-950 p-3 text-xs leading-5 text-slate-300">{log.parsedResult || "无 parsedResult"}</pre>
              </div>
            </details>
          ))}
        </div>
      )}
    </Card>
  )
}

function VersionsPanel({ snapshots, versions, dashboard, projectId }: { snapshots: StateSnapshotEntry[]; versions: any[]; dashboard: DashboardDto; projectId: string }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title="状态快照" desc="用于长篇阶段复盘和恢复上下文。">
        {snapshots.length === 0 ? <Empty text="第5章及后续自动节点会生成快照，也可以手动创建。" /> : snapshots.map((snapshot) => (
          <div key={snapshot.id} className="mb-3 rounded-md border border-slate-800 bg-slate-900/60 p-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-slate-100">第 {snapshot.chapterNo} 章：{snapshot.title}</span>
              <span className="text-xs text-slate-500">{snapshot.snapshotType}</span>
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-400">{snapshot.summary}</p>
          </div>
        ))}
      </Card>
      <Card title="当前章节版本" desc="生成、润色、接受、恢复都会产生版本记录。" action={dashboard.currentChapter ? <Link href={`/projects/${projectId}/chapters/${dashboard.currentChapter.chapterNo}`} className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-100 hover:bg-slate-900">打开版本历史</Link> : undefined}>
        {!dashboard.currentChapter ? <Empty text="当前还没有章节。" /> : versions.length === 0 ? <Empty text="当前章节暂无版本记录。" /> : versions.map((version) => (
          <div key={version.id} className="mb-3 rounded-md border border-slate-800 bg-slate-900/60 p-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium text-slate-100">v{version.versionNo}，{version.versionType}</span>
              <span className="text-xs text-slate-500">{formatDate(version.createdAt)}</span>
            </div>
            <p className="mt-2 line-clamp-3 text-slate-400">{version.changeReason || version.source}</p>
          </div>
        ))}
      </Card>
    </div>
  )
}

function KnowledgePanel({ projectId }: { projectId: string }) {
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card title="建议补充的知识" desc="这些不是强制项，但对500章长篇很有帮助。">
        <div className="space-y-3 text-sm text-slate-300">
          <div className="rounded-md border border-slate-800 bg-slate-900/60 p-3">世界设定：地图、势力、资源、力量体系限制。</div>
          <div className="rounded-md border border-slate-800 bg-slate-900/60 p-3">人物设定：禁忌行为、秘密、长期目标、关系变化。</div>
          <div className="rounded-md border border-slate-800 bg-slate-900/60 p-3">阶段目标：每30章/50章的主线推进要求。</div>
        </div>
      </Card>
      <Card title="可直接处理">
        <div className="grid gap-2">
          <Link href="/knowledge" className="rounded-md bg-indigo-500 px-4 py-2 text-center text-sm text-white hover:bg-indigo-400">打开知识库</Link>
          <Link href={`/projects/${projectId}/outline`} className="rounded-md border border-slate-700 px-4 py-2 text-center text-sm text-slate-100 hover:bg-slate-900">编辑大纲缺项</Link>
        </div>
      </Card>
      <Card title="使用原则">
        <p className="text-sm leading-6 text-slate-400">知识库不是越多越好。优先补会影响后续连续性的内容：主线规则、人物不能做什么、伏笔回收计划、阶段目标、风格样本。</p>
      </Card>
    </div>
  )
}

export default function DiagnosticsPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const searchParams = useSearchParams()
  const activeTab = (searchParams.get("tab") || "status") as TabKey
  const [dashboard, setDashboard] = useState<DashboardDto | null>(null)
  const [outlines, setOutlines] = useState<any[]>([])
  const [chapters, setChapters] = useState<any[]>([])
  const [summaries, setSummaries] = useState<any[]>([])
  const [events, setEvents] = useState<any[]>([])
  const [characterStates, setCharacterStates] = useState<any[]>([])
  const [foreshadowing, setForeshadowing] = useState<ForeshadowingItem[]>([])
  const [temporalState, setTemporalState] = useState<any>(null)
  const [eventLogs, setEventLogs] = useState<EventLogEntry[]>([])
  const [snapshots, setSnapshots] = useState<StateSnapshotEntry[]>([])
  const [logs, setLogs] = useState<any[]>([])
  const [evaluations, setEvaluations] = useState<ExperienceEvaluation[]>([])
  const [tension, setTension] = useState<TensionCurvePoint[]>([])
  const [scenePlans, setScenePlans] = useState<ScenePlan[]>([])
  const [sceneRuns, setSceneRuns] = useState<SceneLoopRun[]>([])
  const [versions, setVersions] = useState<any[]>([])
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
        apiFetch<any[]>(`/projects/${id}/outlines`).catch(() => []),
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
      setChapters(chapterData)
      setSummaries(summaryData)
      setEvents(eventData)
      setCharacterStates(characterData)
      setForeshadowing(foreshadowingData)
      setTemporalState(temporalData)
      setEventLogs(eventLogData)
      setSnapshots(snapshotData)
      setLogs(logData)
      setEvaluations(evalData)
      setTension([...tensionData].sort((a, b) => b.chapterNo - a.chapterNo))
      setScenePlans(scenePlanData)
      setSceneRuns(sceneRunData)
      setVersions(versionData)
      setRiskSuggestions(riskSuggestionData)
    } catch (err: any) {
      setError(err.message || "加载诊断中心失败")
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
    } catch (err: any) {
      setError(err.message || "应用建议失败")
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
        {validTab === "story" && <StoryPanel dashboard={dashboard} foreshadowing={foreshadowing} eventLogs={eventLogs} />}
        {validTab === "memory" && <MemoryPanel dashboard={dashboard} summaries={summaries} events={events} characterStates={characterStates} temporalState={temporalState} projectId={id} />}
        {validTab === "scene" && <ScenePanel dashboard={dashboard} plans={scenePlans} runs={sceneRuns} projectId={id} />}
        {validTab === "logs" && <LogsPanel logs={logs} />}
        {validTab === "versions" && <VersionsPanel snapshots={snapshots} versions={versions} dashboard={dashboard} projectId={id} />}
        {validTab === "knowledge" && <KnowledgePanel projectId={id} />}
      </div>
    </main>
  )
}
