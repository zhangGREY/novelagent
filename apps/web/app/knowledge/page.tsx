"use client"

import { useEffect, useState } from "react"
import { api } from "@/lib/api"

type TabId = "knowledge" | "genreRules" | "templates" | "style" | "experience"

const TABS: { id: TabId; label: string }[] = [
  { id: "knowledge", label: "知识条目" },
  { id: "genreRules", label: "题材规则" },
  { id: "templates", label: "写作模板" },
  { id: "style", label: "风格语料" },
  { id: "experience", label: "经验规则" },
]

function parseList(raw?: string) {
  if (!raw) return []
  try {
    const value = JSON.parse(raw)
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

export default function KnowledgePage() {
  const [activeTab, setActiveTab] = useState<TabId>("knowledge")
  const [knowledge, setKnowledge] = useState<any[]>([])
  const [genreRules, setGenreRules] = useState<any[]>([])
  const [templates, setTemplates] = useState<any[]>([])
  const [styleCorpus, setStyleCorpus] = useState<any[]>([])
  const [experienceRules, setExperienceRules] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [seeding, setSeeding] = useState(false)
  const [error, setError] = useState("")

  const load = async () => {
    setLoading(true)
    setError("")
    try {
      const [k, g, t, s, e] = await Promise.all([
        api.getKnowledge(),
        api.getGenreRules(),
        api.getWritingTemplates(),
        api.getStyleCorpus(),
        api.getExperienceRules(),
      ])
      setKnowledge(k || [])
      setGenreRules(g || [])
      setTemplates(t || [])
      setStyleCorpus(s || [])
      setExperienceRules(e || [])
    } catch (err: any) {
      setError(err.message || "加载知识经验数据失败")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const seed = async () => {
    setSeeding(true)
    setError("")
    try {
      await api.seedV25Defaults()
      await load()
    } catch (err: any) {
      setError(err.message || "初始化默认数据失败")
    } finally {
      setSeeding(false)
    }
  }

  const rows =
    activeTab === "knowledge" ? knowledge :
    activeTab === "genreRules" ? genreRules :
    activeTab === "templates" ? templates :
    activeTab === "style" ? styleCorpus :
    experienceRules

  return (
    <main className="max-w-6xl mx-auto p-6 space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">创作经验工作台</h1>
          <p className="text-sm text-slate-400 mt-1">管理 V2.5 的知识库、题材规则、模板、风格样本和经验规则。</p>
        </div>
        <div className="flex gap-2">
          <a href="/projects" className="px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm text-slate-200">项目列表</a>
          <button onClick={seed} disabled={seeding} className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 rounded-lg text-sm text-white">
            {seeding ? "初始化中..." : "初始化默认数据"}
          </button>
        </div>
      </header>

      {error && <div className="bg-red-900/20 border border-red-700/30 rounded-lg p-3 text-sm text-red-300">{error}</div>}

      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={activeTab === tab.id ? "px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-sm" : "px-3 py-1.5 bg-slate-700 text-slate-300 hover:bg-slate-600 rounded-lg text-sm"}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-slate-800/40 rounded-lg p-8 border border-slate-700 text-sm text-slate-400">加载中...</div>
      ) : rows.length === 0 ? (
        <div className="bg-slate-800/40 rounded-lg p-8 border border-slate-700 text-sm text-slate-400">暂无数据。点击“初始化默认数据”创建 V2.5 基础规则和模板。</div>
      ) : (
        <div className="space-y-3">
          {rows.map((row: any) => (
            <article key={row.id} className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <h2 className="text-sm font-medium text-slate-100">{row.title || row.name || row.ruleName || row.styleName}</h2>
                {row.genre && <span className="px-2 py-0.5 rounded bg-slate-700 text-xs text-slate-300">{row.genre}</span>}
                {(row.ruleType || row.templateType || row.applyStage || row.contentType || row.scope) && (
                  <span className="px-2 py-0.5 rounded bg-indigo-600/20 text-xs text-indigo-300">{row.ruleType || row.templateType || row.applyStage || row.contentType || row.scope}</span>
                )}
              </div>
              <p className="text-sm text-slate-300 whitespace-pre-wrap">{row.content || row.description || row.sampleText}</p>
              {row.triggerTags && parseList(row.triggerTags).length > 0 && (
                <div className="flex flex-wrap gap-1 mt-3">
                  {parseList(row.triggerTags).map((tag: string) => <span key={tag} className="px-2 py-0.5 rounded bg-slate-700 text-xs text-slate-400">{tag}</span>)}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </main>
  )
}
