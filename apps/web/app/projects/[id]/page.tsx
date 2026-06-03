"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { api } from "@/lib/api"
import type { Project, Constraint } from "@/lib/types"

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

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [project, setProject] = useState<Project | null>(null)
  const [constraints, setConstraints] = useState<Constraint[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    Promise.all([api.getProject(id), api.getConstraints(id)])
      .then(([p, c]) => { setProject(p); setConstraints(c as Constraint[]) })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [id])

  if (loading) return <div className="flex items-center justify-center min-h-screen text-slate-400">加载中...</div>
  if (!project) return <div className="flex items-center justify-center min-h-screen text-red-400">项目不存在</div>

  const nextAction = () => {
    const s = project.status
    if (s === "INIT" || s === "CONCEPT_GENERATED") return { label: "生成创意方案", href: `/projects/${id}/concepts` }
    if (s === "CONCEPT_SELECTED" || s === "SETTING_GENERATED" || s === "CHARACTER_GENERATED" || s === "OUTLINE_GENERATED")
      return { label: "查看设定与大纲", href: `/projects/${id}/outline` }
    if (s === "CHAPTER_GENERATED" || s === "CHAPTER_REVIEWED" || s === "CHAPTER_POLISHED")
      return { label: "查看第一章", href: `/projects/${id}/chapters/1` }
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

      <button onClick={() => router.push("/")}
        className="w-full py-2 text-slate-400 hover:text-slate-200 text-sm transition">
        返回首页
      </button>
    </div>
  )
}