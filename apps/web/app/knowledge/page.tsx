"use client"

import { useEffect, useMemo, useState } from "react"
import { api } from "@/lib/api"

type TabId = "knowledge" | "genreRules" | "templates" | "style" | "experience"

type TabConfig = {
  id: TabId
  label: string
  description: string
  titleField: string
  contentField: string
  defaults: Record<string, any>
}

const TABS: TabConfig[] = [
  {
    id: "knowledge",
    label: "知识条目",
    description: "题材设定、写法经验和项目专属资料，会在章节生成前被检索。",
    titleField: "title",
    contentField: "content",
    defaults: { title: "", content: "", category: "genre", scope: "system", priority: 3, tagsText: "" },
  },
  {
    id: "genreRules",
    label: "题材规则",
    description: "不同题材在开局、冲突、爽点、升级体系上的硬约束。",
    titleField: "title",
    contentField: "content",
    defaults: { title: "", genre: "通用", ruleType: "PLOT", content: "", priority: 3 },
  },
  {
    id: "templates",
    label: "写作模板",
    description: "打脸、危机、反转、钩子等可复用章节结构。",
    titleField: "name",
    contentField: "description",
    defaults: { name: "", genre: "通用", templateType: "CHAPTER", description: "", structureText: "{}", triggerTagsText: "" },
  },
  {
    id: "style",
    label: "风格语料",
    description: "对白、动作、描写等风格样本，用于约束生成语气。",
    titleField: "styleName",
    contentField: "sampleText",
    defaults: { styleName: "", genre: "通用", contentType: "narration", sampleText: "", tagsText: "" },
  },
  {
    id: "experience",
    label: "经验规则",
    description: "生成前后用于检查商业性、节奏、冲突和钩子的经验规则。",
    titleField: "ruleName",
    contentField: "content",
    defaults: { ruleName: "", genre: "通用", ruleCategory: "RHYTHM", applyStage: "BEFORE_GENERATION", content: "", weight: 3 },
  },
]

const EMPTY_ROWS: Record<TabId, any[]> = {
  knowledge: [],
  genreRules: [],
  templates: [],
  style: [],
  experience: [],
}

function splitList(value: string) {
  return value.split(/[,，\n]/).map((item) => item.trim()).filter(Boolean)
}

function parseJsonInput(value: string, fallback: any) {
  if (!value.trim()) return fallback
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

function parseList(raw?: string | string[]) {
  if (!raw) return []
  if (Array.isArray(raw)) return raw
  try {
    const value = JSON.parse(raw)
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

function toForm(tab: TabConfig, row?: any) {
  if (!row) return { ...tab.defaults }
  if (tab.id === "knowledge") return { ...tab.defaults, ...row, tagsText: parseList(row.tags).join(", ") }
  if (tab.id === "templates") return { ...tab.defaults, ...row, structureText: row.structure || "{}", triggerTagsText: parseList(row.triggerTags).join(", ") }
  if (tab.id === "style") return { ...tab.defaults, ...row, tagsText: parseList(row.tags).join(", ") }
  return { ...tab.defaults, ...row }
}

function toPayload(tabId: TabId, form: Record<string, any>) {
  if (tabId === "knowledge") {
    return {
      title: form.title,
      content: form.content,
      category: form.category || "genre",
      scope: form.scope || "system",
      priority: Number(form.priority || 3),
      tags: splitList(form.tagsText || ""),
    }
  }
  if (tabId === "genreRules") {
    return {
      title: form.title,
      genre: form.genre || "通用",
      ruleType: form.ruleType || "PLOT",
      content: form.content,
      priority: Number(form.priority || 3),
    }
  }
  if (tabId === "templates") {
    return {
      name: form.name,
      genre: form.genre || "通用",
      templateType: form.templateType || "CHAPTER",
      description: form.description,
      structure: parseJsonInput(form.structureText || "{}", {}),
      triggerTags: splitList(form.triggerTagsText || ""),
      priority: Number(form.priority || 3),
    }
  }
  if (tabId === "style") {
    return {
      styleName: form.styleName,
      genre: form.genre || "通用",
      contentType: form.contentType || "narration",
      sampleText: form.sampleText,
      tags: splitList(form.tagsText || ""),
    }
  }
  return {
    ruleName: form.ruleName,
    genre: form.genre || "通用",
    ruleCategory: form.ruleCategory || "RHYTHM",
    applyStage: form.applyStage || "BEFORE_GENERATION",
    content: form.content,
    weight: Number(form.weight || 3),
  }
}

export default function KnowledgePage() {
  const [activeTab, setActiveTab] = useState<TabId>("knowledge")
  const [rows, setRows] = useState<Record<TabId, any[]>>(EMPTY_ROWS)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [seeding, setSeeding] = useState(false)
  const [error, setError] = useState("")
  const [editing, setEditing] = useState<any | null>(null)
  const [form, setForm] = useState<Record<string, any>>(toForm(TABS[0]))
  const [genreFilter, setGenreFilter] = useState("")

  const tab = useMemo(() => TABS.find((item) => item.id === activeTab) || TABS[0], [activeTab])
  const activeRows = rows[activeTab] || []

  const load = async () => {
    setLoading(true)
    setError("")
    try {
      const filters = genreFilter ? { genre: genreFilter } : undefined
      const [knowledge, genreRules, templates, style, experience] = await Promise.all([
        api.getKnowledge(),
        api.getGenreRules(filters),
        api.getWritingTemplates(filters),
        api.getStyleCorpus(filters),
        api.getExperienceRules(filters),
      ])
      setRows({ knowledge, genreRules, templates, style, experience })
    } catch (err: any) {
      setError(err.message || "加载知识经验数据失败")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const switchTab = (id: TabId) => {
    const nextTab = TABS.find((item) => item.id === id) || TABS[0]
    setActiveTab(id)
    setEditing(null)
    setForm(toForm(nextTab))
  }

  const updateField = (key: string, value: any) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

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

  const save = async () => {
    setSaving(true)
    setError("")
    try {
      const payload = toPayload(activeTab, form)
      if (activeTab === "knowledge") {
        editing ? await api.updateKnowledge(editing.id, payload) : await api.createKnowledge(payload)
      } else if (activeTab === "genreRules") {
        editing ? await api.updateGenreRule(editing.id, payload) : await api.createGenreRule(payload)
      } else if (activeTab === "templates") {
        editing ? await api.updateWritingTemplate(editing.id, payload) : await api.createWritingTemplate(payload)
      } else if (activeTab === "style") {
        editing ? await api.updateStyleCorpus(editing.id, payload) : await api.createStyleCorpus(payload)
      } else {
        editing ? await api.updateExperienceRule(editing.id, payload) : await api.createExperienceRule(payload)
      }
      setEditing(null)
      setForm(toForm(tab))
      await load()
    } catch (err: any) {
      setError(err.message || "保存失败")
    } finally {
      setSaving(false)
    }
  }

  const deactivate = async (row: any) => {
    if (!confirm("停用后不会再参与生成检索，是否继续？")) return
    setError("")
    try {
      if (activeTab === "knowledge") await api.deleteKnowledge(row.id)
      else if (activeTab === "genreRules") await api.deleteGenreRule(row.id)
      else if (activeTab === "templates") await api.deleteWritingTemplate(row.id)
      else if (activeTab === "style") await api.deleteStyleCorpus(row.id)
      else await api.deleteExperienceRule(row.id)
      await load()
    } catch (err: any) {
      setError(err.message || "停用失败")
    }
  }

  const startEdit = (row: any) => {
    setEditing(row)
    setForm(toForm(tab, row))
  }

  const cancelEdit = () => {
    setEditing(null)
    setForm(toForm(tab))
  }

  return (
    <main className="max-w-6xl mx-auto p-6 space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">创作经验工作台</h1>
          <p className="text-sm text-slate-400 mt-1">管理 V2.5 知识库、题材规则、写作模板、风格语料和经验规则。</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/projects" className="px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm text-slate-200">项目列表</a>
          <button onClick={load} disabled={loading} className="px-3 py-2 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-800 rounded-lg text-sm text-slate-200">刷新数据</button>
          <button onClick={seed} disabled={seeding} className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 rounded-lg text-sm text-white">
            {seeding ? "初始化中..." : "初始化默认数据"}
          </button>
        </div>
      </header>

      {error && <div className="bg-red-900/20 border border-red-700/30 rounded-lg p-3 text-sm text-red-300">{error}</div>}

      <section className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <aside className="bg-slate-800/50 rounded-lg border border-slate-700 p-2 h-fit">
          {TABS.map((item) => (
            <button
              key={item.id}
              onClick={() => switchTab(item.id)}
              className={activeTab === item.id ? "w-full text-left px-3 py-2 rounded-md bg-indigo-600 text-white text-sm" : "w-full text-left px-3 py-2 rounded-md text-slate-300 hover:bg-slate-700 text-sm"}
            >
              {item.label}
              <span className="ml-2 text-xs opacity-70">{rows[item.id]?.length || 0}</span>
            </button>
          ))}
        </aside>

        <div className="space-y-4">
          <section className="bg-slate-800/50 rounded-lg border border-slate-700 p-4 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold">{tab.label}</h2>
                <p className="text-sm text-slate-400 mt-1">{tab.description}</p>
              </div>
              {activeTab !== "knowledge" && (
                <input
                  value={genreFilter}
                  onChange={(event) => setGenreFilter(event.target.value)}
                  onBlur={load}
                  placeholder="按题材筛选"
                  className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
                />
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={form[tab.titleField] || ""}
                onChange={(event) => updateField(tab.titleField, event.target.value)}
                placeholder={tab.id === "templates" ? "模板名称" : tab.id === "experience" ? "规则名称" : "标题"}
                className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
              />
              {activeTab === "knowledge" && (
                <select value={form.scope || "system"} onChange={(event) => updateField("scope", event.target.value)} className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100">
                  <option value="system">系统通用</option>
                  <option value="genre">题材通用</option>
                  <option value="project">项目专属</option>
                </select>
              )}
              {activeTab !== "knowledge" && (
                <input value={form.genre || ""} onChange={(event) => updateField("genre", event.target.value)} placeholder="题材，如 通用/玄幻" className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {activeTab === "knowledge" && <input value={form.category || ""} onChange={(event) => updateField("category", event.target.value)} placeholder="分类" className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />}
              {activeTab === "genreRules" && <input value={form.ruleType || ""} onChange={(event) => updateField("ruleType", event.target.value)} placeholder="规则类型" className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />}
              {activeTab === "templates" && <input value={form.templateType || ""} onChange={(event) => updateField("templateType", event.target.value)} placeholder="模板类型" className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />}
              {activeTab === "style" && <input value={form.contentType || ""} onChange={(event) => updateField("contentType", event.target.value)} placeholder="语料类型" className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />}
              {activeTab === "experience" && <input value={form.ruleCategory || ""} onChange={(event) => updateField("ruleCategory", event.target.value)} placeholder="规则分类" className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />}
              {activeTab === "experience" && <input value={form.applyStage || ""} onChange={(event) => updateField("applyStage", event.target.value)} placeholder="应用阶段" className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />}
              {(activeTab === "knowledge" || activeTab === "genreRules" || activeTab === "templates" || activeTab === "experience") && <input type="number" value={form.priority ?? form.weight ?? 3} onChange={(event) => updateField(activeTab === "experience" ? "weight" : "priority", event.target.value)} placeholder="优先级" className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />}
            </div>

            <textarea
              value={form[tab.contentField] || ""}
              onChange={(event) => updateField(tab.contentField, event.target.value)}
              placeholder="填写内容"
              rows={5}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
            />

            {(activeTab === "knowledge" || activeTab === "style") && (
              <input value={form.tagsText || ""} onChange={(event) => updateField("tagsText", event.target.value)} placeholder="标签，用逗号分隔" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />
            )}
            {activeTab === "templates" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <textarea value={form.structureText || "{}"} onChange={(event) => updateField("structureText", event.target.value)} placeholder="模板结构 JSON" rows={4} className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />
                <textarea value={form.triggerTagsText || ""} onChange={(event) => updateField("triggerTagsText", event.target.value)} placeholder="触发标签，用逗号分隔" rows={4} className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />
              </div>
            )}

            <div className="flex gap-2">
              <button onClick={save} disabled={saving || !form[tab.titleField] || !form[tab.contentField]} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-500 rounded-lg text-sm text-white">
                {saving ? "保存中..." : editing ? "保存修改" : "新增条目"}
              </button>
              {editing && <button onClick={cancelEdit} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm text-slate-200">取消编辑</button>}
            </div>
          </section>

          {loading ? (
            <div className="bg-slate-800/40 rounded-lg p-8 border border-slate-700 text-sm text-slate-400">加载知识经验数据中...</div>
          ) : activeRows.length === 0 ? (
            <div className="bg-slate-800/40 rounded-lg p-8 border border-slate-700 text-sm text-slate-400">暂无数据。可以新增条目，或初始化默认数据。</div>
          ) : (
            <div className="space-y-3">
              {activeRows.map((row: any) => (
                <article key={row.id} className="bg-slate-800/50 rounded-lg p-4 border border-slate-700">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <h3 className="text-sm font-medium text-slate-100">{row.title || row.name || row.ruleName || row.styleName}</h3>
                        {row.genre && <span className="px-2 py-0.5 rounded bg-slate-700 text-xs text-slate-300">{row.genre}</span>}
                        {(row.ruleType || row.templateType || row.applyStage || row.contentType || row.scope) && (
                          <span className="px-2 py-0.5 rounded bg-indigo-600/20 text-xs text-indigo-300">{row.ruleType || row.templateType || row.applyStage || row.contentType || row.scope}</span>
                        )}
                      </div>
                      <p className="text-sm text-slate-300 whitespace-pre-wrap">{row.content || row.description || row.sampleText}</p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button onClick={() => startEdit(row)} className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded text-xs text-slate-200">编辑</button>
                      <button onClick={() => deactivate(row)} className="px-3 py-1.5 bg-red-900/40 hover:bg-red-900/60 rounded text-xs text-red-200">停用</button>
                    </div>
                  </div>
                  {parseList(row.tags || row.triggerTags).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-3">
                      {parseList(row.tags || row.triggerTags).map((tag: string) => <span key={tag} className="px-2 py-0.5 rounded bg-slate-700 text-xs text-slate-400">{tag}</span>)}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
