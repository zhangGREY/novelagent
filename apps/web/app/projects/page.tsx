"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { api } from "@/lib/api"
import { cleanText } from "@/lib/display"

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

interface Project {
  id: string
  title?: string
  genre: string
  style: string
  lengthType: string
  status: string
  lastGeneratedChapterNo?: number
  lastAcceptedChapterNo?: number
  updatedAt: string
}

export default function ProjectsPage() {
  const router = useRouter()
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    loadProjects()
  }, [])

  const loadProjects = async () => {
    setLoading(true)
    setError("")
    try {
      const data = await api.listProjects()
      setProjects((data as any[]) || [])
    } catch (e: any) {
      setError(e.message || "加载失败")
    }
    setLoading(false)
  }

  const getNextPage = (project: Project): string => {
    const s = project.status
    if (s === "INIT" || s === "CONCEPT_GENERATED") return "/projects/" + project.id + "/concepts"
    if (s === "CONCEPT_SELECTED" || s === "SETTING_GENERATED" || s === "CHARACTER_GENERATED" || s === "OUTLINE_GENERATED")
      return "/projects/" + project.id + "/outline"
    const chapterNo = project.lastAcceptedChapterNo || project.lastGeneratedChapterNo || 1
    if (["CHAPTER_GENERATED", "CHAPTER_REVIEWED", "CHAPTER_POLISHED", "READY_FOR_NEXT_CHAPTER", "CHAPTER_POST_PROCESSING", "CHAPTER_POST_PROCESSED", "CHAPTER_POST_PROCESSING_FAILED", "BATCH_GENERATING"].includes(s))
      return "/projects/" + project.id + "/chapters/" + chapterNo
    return "/projects/" + project.id
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold">我的项目</h1>
        <a href="/settings" className="text-sm text-slate-400 hover:text-slate-200">设置</a>
      </div>
        <button onClick={() => router.push("/")} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm font-medium transition">
          新建项目
        </button>
      </div>

      {error && (
        <div className="bg-red-900/20 border border-red-700/30 rounded-lg p-4 flex items-center justify-between">
          <p className="text-red-400 text-sm">{error}</p>
          <button onClick={loadProjects} className="px-3 py-1 bg-red-600 hover:bg-red-500 rounded text-xs">重试</button>
        </div>
      )}

      {projects.length === 0 && !error ? (
        <div className="text-center py-16">
          <p className="text-slate-400 mb-4">还没有项目，点击创建第一个小说项目</p>
          <button onClick={() => router.push("/")} className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 rounded-lg font-medium transition">
            创建项目
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((project) => (
            <div key={project.id} className="bg-slate-800/50 rounded-xl p-5 border border-slate-700 space-y-3">
              <div className="flex items-start justify-between">
                <h2 className="text-lg font-semibold truncate flex-1">{cleanText(project.title, "未命名项目")}</h2>
                <span className="ml-2 px-2 py-1 rounded text-xs bg-indigo-600/20 text-indigo-300 whitespace-nowrap">
                  {STATUS_LABELS[project.status] || project.status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm text-slate-400">
                <div><span className="text-slate-500">题材：</span>{cleanText(project.genre)}</div>
                <div><span className="text-slate-500">风格：</span>{cleanText(project.style)}</div>
                <div><span className="text-slate-500">篇幅：</span>{cleanText(project.lengthType)}</div>
                <div><span className="text-slate-500">更新：</span>{new Date(project.updatedAt).toLocaleDateString()}</div>
              </div>
              <button
                onClick={() => router.push(getNextPage(project))}
                className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm font-medium transition"
              >
                {project.status === "READY_FOR_NEXT_CHAPTER" ? "继续创作下一章" : "继续创作"}
              </button>
              {project.lastAcceptedChapterNo && project.lastAcceptedChapterNo > 0 && (
                <div className="text-xs text-slate-500 text-center mt-1">已写至第 {project.lastAcceptedChapterNo} 章</div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
