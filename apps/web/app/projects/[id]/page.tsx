"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { api } from "@/lib/api"
import type { Project, Constraint } from "@/lib/types"

const API = "http://localhost:3001/api"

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

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [project, setProject] = useState<Project | null>(null)
  const [constraints, setConstraints] = useState<Constraint[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState("")
  const [activeTab, setActiveTab] = useState<"overview" | "logs">("overview")
  const [logs, setLogs] = useState<AiLog[]>([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [logsError, setLogsError] = useState("")
  const [expandedLog, setExpandedLog] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    Promise.all([api.getProject(id), api.getConstraints(id)])
      .then(([p, c]) => { setProject(p as Project); setConstraints(c as Constraint[]) })
      .catch((e) => { setLoadError(e.message || "加载失败") })
      .finally(() => setLoading(false))
  }, [id])

  const loadLogs = async () => {
    if (!id) return
    setLogsLoading(true)
    setLogsError("")
    try {
      const res = await fetch(API + "/projects/" + id + "/logs")
      const data = await res.json()
      if (data.success) setLogs(data.data || [])
      else setLogsError(data.error?.message || "加载日志失败")
    } catch (e: any) {
      setLogsError(e.message || "加载日志失败")
    }
    setLogsLoading(false)
  }

  useEffect(() => {
    if (activeTab === "logs" && logs.length === 0 && !logsLoading) {
      loadLogs()
    }
  }, [activeTab])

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

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{project.title || "未命名项目"}</h1>
        <span className="px-3 py-1 rounded-full text-xs font-medium bg-indigo-600/20 text-indigo-300 border border-indigo-500/30">
          {STATUS_LABELS[project.status] || project.status}
        </span>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => setActiveTab("overview")}
          className={activeTab === "overview" ? "px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium transition" : "px-4 py-2 bg-slate-700 text-slate-300 rounded-lg text-sm font-medium transition hover:bg-slate-600"}
        >
          概览
        </button>
        <button
          onClick={() => setActiveTab("logs")}
          className={activeTab === "logs" ? "px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium transition" : "px-4 py-2 bg-slate-700 text-slate-300 rounded-lg text-sm font-medium transition hover:bg-slate-600"}
        >
          AI 日志
        </button>
      </div>

      {/* Overview Tab */}
      {activeTab === "overview" && (
        <>
          <div className="bg-slate-800/50 rounded-xl p-5 space-y-3 border border-slate-700">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-slate-400">题材：</span>{project.genre}</div>
              <div><span className="text-slate-400">风格：</span>{project.style}</div>
              <div><span className="text-slate-400">篇幅：</span>{project.lengthType}</div>
              <div><span className="text-slate-400">灵感：</span>{project.userSeedPrompt || "无"}</div>
            </div>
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

          {!logsLoading && !logsError && logs.length === 0 && (
            <div className="text-center py-12">
              <p className="text-slate-400">暂无 AI 生成日志</p>
            </div>
          )}

          {!logsLoading && logs.length > 0 && (
            <div className="space-y-3">
              {logs.map((log) => (
                <div key={log.id} className="bg-slate-800/50 rounded-xl border border-slate-700 overflow-hidden">
                  <button
                    onClick={() => setExpandedLog(expandedLog === log.id ? null : log.id)}
                    className="w-full p-4 flex items-center justify-between hover:bg-slate-700/30 transition"
                  >
                    <div className="flex items-center gap-3">
                      <span className={"w-2.5 h-2.5 rounded-full " + (log.success ? "bg-green-500" : "bg-red-500")}></span>
                      <span className="text-sm font-medium">{STAGE_LABELS[log.stage] || log.stage}</span>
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
                      <p className="text-red-400 text-xs">{log.errorMessage}</p>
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
                          <p className="text-xs text-slate-400 mt-1 bg-slate-700/50 rounded p-2">{truncate(log.rawResponse, 200)}</p>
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
    </div>
  )
}
