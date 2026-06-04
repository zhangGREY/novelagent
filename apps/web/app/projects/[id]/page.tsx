"use client"

import { useEffect, useState, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { api, apiFetch } from "@/lib/api"
import { cleanOptionalText, cleanText, formatStage, isPlaceholderText } from "@/lib/display"
import type { Project, Constraint, TemporalState, EventLogEntry, StateSnapshotEntry, ChapterVersionEntry } from "@/lib/types"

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
  CHAPTER_POST_PROCESSED: "后处理完成",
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
  polish: "润色",
  continuation_chapter: "续章",
  chapter_summary: "摘要",
  story_event: "事件",
  character_state: "人物状态",
  foreshadowing: "伏笔",
  continuation_chapter_v2: "续章 V2",
  temporal_state_update: "时间态更新",
  event_log: "事件日志",
  snapshot: "快照",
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

type TabId = "overview" | "logs" | "summaries" | "events" | "characterStates" | "foreshadowing" | "temporalState" | "eventTimeline" | "snapshots"

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [project, setProject] = useState<Project | null>(null)
  const [constraints, setConstraints] = useState<Constraint[]>([])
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
  const [v2EventType, setV2EventType] = useState("")
  const [v2Importance, setV2Importance] = useState(0)
  const [selectedSnapshot, setSelectedSnapshot] = useState<StateSnapshotEntry | null>(null)

  useEffect(() => {
    if (!id) return
    Promise.all([api.getProject(id), api.getConstraints(id)])
      .then(([p, c]) => { setProject(p as Project); setConstraints(c as Constraint[]) })
      .catch((e) => { setLoadError(e.message || "加载失败") })
      .finally(() => setLoading(false))
  }, [id])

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

  useEffect(() => {
    if (activeTab === "logs") loadLogs()
    else if (["summaries", "events", "characterStates", "foreshadowing"].includes(activeTab)) loadV15Data(activeTab)
    else if (activeTab === "temporalState") loadTemporalState()
    else if (activeTab === "eventTimeline") loadEventLogs()
    else if (activeTab === "snapshots") loadSnapshots()
  }, [activeTab, loadLogs, loadV15Data, loadTemporalState, loadEventLogs, loadSnapshots])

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

  const tabs: { id: TabId; label: string }[] = [
    { id: "overview", label: "概览" },
    { id: "logs", label: "AI 日志" },
    { id: "summaries", label: "章节摘要" },
    { id: "events", label: "故事事件" },
    { id: "characterStates", label: "人物状态" },
    { id: "foreshadowing", label: "伏笔管理" },
    { id: "temporalState", label: "时间态" },
    { id: "eventTimeline", label: "事件时间线" },
    { id: "snapshots", label: "快照" },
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
        <>
          <div className="bg-slate-800/50 rounded-xl p-5 space-y-3 border border-slate-700">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-slate-400">题材：</span>{cleanText(project.genre)}</div>
              <div><span className="text-slate-400">风格：</span>{cleanText(project.style)}</div>
              <div><span className="text-slate-400">篇幅：</span>{cleanText(project.lengthType)}</div>
              <div><span className="text-slate-400">灵感：</span>{cleanText(project.userSeedPrompt, "无")}</div>
            </div>
            {hasDirtyMetadata && (
              <div className="rounded-lg border border-amber-600/30 bg-amber-900/20 px-3 py-2 text-xs text-amber-200">
                这条项目的基础信息包含历史占位符，已在界面中隐藏为“未填写”。可在后续项目编辑中补全真实题材、风格和灵感。
              </div>
            )}
          </div>

          {constraints.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-slate-400">用户约束</h3>
              <div className="flex flex-wrap gap-2">
                {constraints.map((c) => (
                  <span key={c.id} className="px-2 py-1 rounded-md text-xs bg-slate-700 text-slate-300">{c.content}</span>
                ))}
              </div>
            </div>
          )}

          {action && (
            <button onClick={() => router.push(action.href)}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 rounded-lg font-medium transition">
              {action.label}
            </button>
          )}

          <button onClick={() => router.push("/projects")}
            className="w-full py-2 text-slate-400 hover:text-slate-200 text-sm transition">
            返回项目列表
          </button>
        </>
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
          {!v15Loading && !v15Error && summaries.length === 0 && <div className="text-center py-12 text-slate-400">暂无章节摘要（接受章节后自动生成）</div>}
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
          {!v15Loading && !v15Error && events.length === 0 && <div className="text-center py-12 text-slate-400">暂无故事事件</div>}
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
          {!v15Loading && !v15Error && characterStates.length === 0 && <div className="text-center py-12 text-slate-400">暂无人物状态</div>}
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
          {!v15Loading && !v15Error && foreshadowingItems.length === 0 && <div className="text-center py-12 text-slate-400">暂无伏笔</div>}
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
    </div>
  )
}
