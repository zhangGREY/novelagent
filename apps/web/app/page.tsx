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
const EMOTIONAL_TONES = ["热血励志", "黑暗压抑", "轻松治愈", "悬疑紧张"]
const PACING_PREFERENCES = ["快节奏爽文", "慢热铺垫", "悬疑反转", "日常温馨"]
const MORAL_ALIGNMENTS = ["正派热血", "亦正亦邪", "反派崛起", "灰色生存"]
const RELATIONSHIP_FOCUSES = ["无CP专注事业", "1v1感情线", "群像友情", "师徒传承"]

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

  // 个人诉求（全部非必填）
  const [showPreferences, setShowPreferences] = useState(false)
  const [preferredTropes, setPreferredTropes] = useState("")
  const [avoidedTropes, setAvoidedTropes] = useState("")
  const [emotionalTone, setEmotionalTone] = useState("")
  const [pacingPreference, setPacingPreference] = useState("")
  const [moralAlignment, setMoralAlignment] = useState("")
  const [relationshipFocus, setRelationshipFocus] = useState("")
  const [contentWarnings, setContentWarnings] = useState("")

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

    // 拼接 preferences（只包含有值的字段）
    const preferences: Record<string, any> = {}
    const parsedPreferred = preferredTropes.split(/[,，]/).map(s => s.trim()).filter(Boolean)
    const parsedAvoided = avoidedTropes.split(/[,，]/).map(s => s.trim()).filter(Boolean)
    const parsedWarnings = contentWarnings.split(/[,，]/).map(s => s.trim()).filter(Boolean)
    if (parsedPreferred.length) preferences.preferredTropes = parsedPreferred
    if (parsedAvoided.length) preferences.avoidedTropes = parsedAvoided
    if (emotionalTone) preferences.emotionalTone = emotionalTone
    if (pacingPreference) preferences.pacingPreference = pacingPreference
    if (moralAlignment) preferences.moralAlignment = moralAlignment
    if (relationshipFocus) preferences.relationshipFocus = relationshipFocus
    if (parsedWarnings.length) preferences.contentWarnings = parsedWarnings

    setLoading(true)
    try {
      const project = await api.createProject({
        title: finalTitle,
        genre: finalGenre,
        style: finalStyle,
        lengthType,
        userSeedPrompt: seed.trim() || undefined,
        preferences: Object.keys(preferences).length > 0 ? preferences : undefined,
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

          {/* 个人创作诉求 — 折叠区域 */}
          <div className="border-t border-slate-700 pt-4">
            <button
              type="button"
              onClick={() => setShowPreferences(!showPreferences)}
              className="flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200 transition"
            >
              <span className={"transition-transform " + (showPreferences ? "rotate-90" : "")}>&#9654;</span>
              个人创作诉求（可选）
            </button>

            {showPreferences && (
              <div className="mt-4 space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1 text-slate-300">喜欢的套路</label>
                  <input
                    value={preferredTropes}
                    onChange={(event) => setPreferredTropes(event.target.value)}
                    placeholder="逗号分隔，例如：废柴逆袭，身份反转，系统流"
                    className="w-full bg-slate-700 rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1 text-slate-300">排斥的套路</label>
                  <input
                    value={avoidedTropes}
                    onChange={(event) => setAvoidedTropes(event.target.value)}
                    placeholder="逗号分隔，例如：后宫，虐主，绿帽"
                    className="w-full bg-slate-700 rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1 text-slate-300">情感基调</label>
                  <div className="flex flex-wrap gap-2">
                    {EMOTIONAL_TONES.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setEmotionalTone(emotionalTone === item ? "" : item)}
                        className={"px-3 py-1.5 rounded-lg text-xs transition " + (emotionalTone === item ? "bg-indigo-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600")}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1 text-slate-300">节奏偏好</label>
                  <div className="flex flex-wrap gap-2">
                    {PACING_PREFERENCES.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setPacingPreference(pacingPreference === item ? "" : item)}
                        className={"px-3 py-1.5 rounded-lg text-xs transition " + (pacingPreference === item ? "bg-indigo-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600")}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1 text-slate-300">主角道德立场</label>
                  <div className="flex flex-wrap gap-2">
                    {MORAL_ALIGNMENTS.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setMoralAlignment(moralAlignment === item ? "" : item)}
                        className={"px-3 py-1.5 rounded-lg text-xs transition " + (moralAlignment === item ? "bg-indigo-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600")}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1 text-slate-300">关系线侧重</label>
                  <div className="flex flex-wrap gap-2">
                    {RELATIONSHIP_FOCUSES.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setRelationshipFocus(relationshipFocus === item ? "" : item)}
                        className={"px-3 py-1.5 rounded-lg text-xs transition " + (relationshipFocus === item ? "bg-indigo-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600")}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1 text-slate-300">内容禁区</label>
                  <input
                    value={contentWarnings}
                    onChange={(event) => setContentWarnings(event.target.value)}
                    placeholder="逗号分隔，例如：血腥暴力，降智反派"
                    className="w-full bg-slate-700 rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>
            )}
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
