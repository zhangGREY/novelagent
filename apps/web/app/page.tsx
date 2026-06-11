"use client"

import type { FormEvent } from "react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { api } from "@/lib/api"
import { getErrorMessage } from "@/lib/utils"

const GENRES = ["玄幻", "仙侠", "都市", "科幻", "悬疑", "历史", "末世", "自定义"]
const STYLES = ["热血爽文", "权谋成长", "黑暗复仇", "轻松搞笑", "群像史诗", "自定义"]
const LENGTHS = ["短篇", "中篇", "长篇", "系列文"]

export default function HomePage() {
  const router = useRouter()
  const [title, setTitle] = useState("")
  const [genre, setGenre] = useState("玄幻")
  const [customGenre, setCustomGenre] = useState("")
  const [style, setStyle] = useState("热血爽文")
  const [customStyle, setCustomStyle] = useState("")
  const [lengthType, setLengthType] = useState("长篇")
  const [seed, setSeed] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const canCreate = Boolean(title.trim()) && !loading

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")

    const finalTitle = title.trim()
    const finalGenre = genre === "自定义" ? customGenre.trim() : genre
    const finalStyle = style === "自定义" ? customStyle.trim() : style

    if (!finalTitle) {
      setError("请填写项目名称")
      return
    }
    if (!finalGenre || !finalStyle) {
      setError("请填写题材和风格")
      return
    }

    setLoading(true)
    try {
      const project = await api.createProject({
        title: finalTitle,
        genre: finalGenre,
        style: finalStyle,
        lengthType,
        userSeedPrompt: seed.trim() || undefined,
      })
      router.push('/projects/' + project.id)
    } catch (e: unknown) {
      setError(getErrorMessage(e, "创建项目失败"))
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen p-4 flex items-center justify-center">
      <div className="w-full max-w-xl space-y-6">
        <header className="space-y-2 text-center">
          <h1 className="text-3xl font-bold">小说主创 Agent</h1>
          <p className="text-sm text-slate-400">填写项目名称，选择题材和风格后进入创作工作台。</p>
          <div className="flex justify-center gap-4 pt-2">
            <Link href="/projects" className="text-sm text-slate-400 hover:text-slate-200">查看已有项目</Link>
            <Link href="/settings" className="text-sm text-slate-400 hover:text-slate-200">配置大模型</Link>
            <Link href="/knowledge" className="text-sm text-slate-400 hover:text-slate-200">知识库</Link>
          </div>
        </header>

        <form onSubmit={handleCreate} className="bg-slate-800/50 rounded-lg p-6 space-y-5 border border-slate-700">
          <div>
            <label htmlFor="project-title" className="block text-sm font-medium mb-2 text-slate-300">
              项目名称 <span className="text-red-400">*</span>
            </label>
            <input
              id="project-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              placeholder="例如：深渊丹帝"
              className="w-full bg-slate-700 rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-indigo-500 invalid:border-red-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 text-slate-300">题材</label>
            <div className="flex flex-wrap gap-2">
              {GENRES.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setGenre(item)}
                  className={"px-3 py-1.5 rounded-lg text-sm transition " + (genre === item ? "bg-indigo-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600")}
                >
                  {item}
                </button>
              ))}
            </div>
            {genre === "自定义" && (
              <input
                value={customGenre}
                onChange={(event) => setCustomGenre(event.target.value)}
                required
                placeholder="输入自定义题材"
                className="mt-2 w-full bg-slate-700 rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-indigo-500 invalid:border-red-500 outline-none"
              />
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 text-slate-300">风格</label>
            <div className="flex flex-wrap gap-2">
              {STYLES.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setStyle(item)}
                  className={"px-3 py-1.5 rounded-lg text-sm transition " + (style === item ? "bg-indigo-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600")}
                >
                  {item}
                </button>
              ))}
            </div>
            {style === "自定义" && (
              <input
                value={customStyle}
                onChange={(event) => setCustomStyle(event.target.value)}
                required
                placeholder="输入自定义风格"
                className="mt-2 w-full bg-slate-700 rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-indigo-500 invalid:border-red-500 outline-none"
              />
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 text-slate-300">篇幅</label>
            <div className="flex flex-wrap gap-2">
              {LENGTHS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setLengthType(item)}
                  className={"px-3 py-1.5 rounded-lg text-sm transition " + (lengthType === item ? "bg-indigo-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600")}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 text-slate-300">灵感，可选</label>
            <input
              value={seed}
              onChange={(event) => setSeed(event.target.value)}
              placeholder="例如：废柴少年觉醒上古龙魂"
              className="w-full bg-slate-700 rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-indigo-500 outline-none"
            />
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={!canCreate}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 disabled:text-slate-400 disabled:cursor-not-allowed rounded-lg font-medium transition"
          >
            {loading ? "创建中..." : "创建项目"}
          </button>
        </form>
      </div>
    </main>
  )
}
