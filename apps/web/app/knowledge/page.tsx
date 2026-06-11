"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { api } from "@/lib/api"
import { getErrorMessage } from "@/lib/utils"

type TabId = "knowledge" | "genreRules" | "templates" | "style" | "experience"

type TabConfig = {
  id: TabId
  label: string
  description: string
  titleField: string
  contentField: string
  defaults: Record<string, any>
}

type AuthorCategory = {
  id: string
  label: string
  helper: string
  tab: TabId
  defaults: Record<string, any>
}

const TABS: TabConfig[] = [
  {
    id: "knowledge",
    label: "知识条目",
    description: "世界、人物、阶段目标和完结要求等长期上下文。",
    titleField: "title",
    contentField: "content",
    defaults: { title: "", content: "", category: "world_setting", scope: "system", priority: 3, tagsText: "" },
  },
  {
    id: "genreRules",
    label: "题材规则",
    description: "题材在开局、冲突、爽点、升级体系上的硬约束。",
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
    label: "风格样本",
    description: "对白、动作、描写等语气样本，用于约束生成风格。",
    titleField: "styleName",
    contentField: "sampleText",
    defaults: { styleName: "", genre: "通用", contentType: "narration", sampleText: "", tagsText: "" },
  },
  {
    id: "experience",
    label: "经验规则",
    description: "生成前后用于检查商业性、节奏、冲突和钩子的经验。",
    titleField: "ruleName",
    contentField: "content",
    defaults: { ruleName: "", genre: "通用", ruleCategory: "RHYTHM", applyStage: "BEFORE_GENERATION", content: "", weight: 3 },
  },
]

const AUTHOR_CATEGORIES: AuthorCategory[] = [
  {
    id: "world",
    label: "世界设定",
    helper: "地图、力量体系、势力、资源、禁区和世界规则。",
    tab: "knowledge",
    defaults: { title: "世界设定：", category: "world_setting", scope: "project", priority: 5, tagsText: "世界,设定" },
  },
  {
    id: "character",
    label: "人物设定",
    helper: "角色目标、底线、秘密、关系变化和成长限制。",
    tab: "knowledge",
    defaults: { title: "人物设定：", category: "character_setting", scope: "project", priority: 5, tagsText: "人物,关系" },
  },
  {
    id: "rule",
    label: "写作规则",
    helper: "题材套路、节奏要求、爽点密度和章节结构。",
    tab: "genreRules",
    defaults: { title: "写作规则：", genre: "通用", ruleType: "RHYTHM", content: "", priority: 4 },
  },
  {
    id: "forbidden",
    label: "禁止事项",
    helper: "不能写、不能改、不能遗忘的硬限制。",
    tab: "experience",
    defaults: { ruleName: "禁止事项：", genre: "通用", ruleCategory: "FORBIDDEN", applyStage: "BEFORE_GENERATION", content: "", weight: 5 },
  },
  {
    id: "stage",
    label: "阶段目标",
    helper: "开局、中段、后期、完结前的目标和风险。",
    tab: "knowledge",
    defaults: { title: "阶段目标：", category: "stage_goal", scope: "project", priority: 5, tagsText: "阶段,目标" },
  },
  {
    id: "ending",
    label: "完结要求",
    helper: "主线收束、伏笔回收、人物归宿和最终主题。",
    tab: "knowledge",
    defaults: { title: "完结要求：", category: "ending_requirement", scope: "project", priority: 5, tagsText: "完结,收束" },
  },
  {
    id: "style-sample",
    label: "风格样本",
    helper: "作者希望模型模仿的叙述、对白或动作片段。",
    tab: "style",
    defaults: { styleName: "项目风格样本", genre: "通用", contentType: "narration", sampleText: "", tagsText: "风格,样本" },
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
    return splitList(raw)
  }
}

function tabById(id: TabId) {
  return TABS.find((item) => item.id === id) || TABS[0]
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
      category: form.category || "world_setting",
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

function rowTitle(row: any) {
  return row.title || row.name || row.ruleName || row.styleName || "未命名条目"
}

function rowContent(row: any) {
  return row.content || row.description || row.sampleText || ""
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

  const tab = useMemo(() => tabById(activeTab), [activeTab])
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
    } catch (err: unknown) {
      setError(getErrorMessage(err, "加载知识库失败"))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const switchTab = (id: TabId, patch?: Record<string, any>) => {
    const nextTab = tabById(id)
    setActiveTab(id)
    setEditing(null)
    setForm({ ...toForm(nextTab), ...(patch || {}) })
  }

  const chooseAuthorCategory = (category: AuthorCategory) => {
    switchTab(category.tab, category.defaults)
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
    } catch (err: unknown) {
      setError(getErrorMessage(err, "初始化默认数据失败"))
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
    } catch (err: unknown) {
      setError(getErrorMessage(err, "保存失败"))
    } finally {
      setSaving(false)
    }
  }

  const deactivate = async (row: any) => {
    if (!confirm("停用后不再参与生成检索，是否继续？")) return
    setError("")
    try {
      if (activeTab === "knowledge") await api.deleteKnowledge(row.id)
      else if (activeTab === "genreRules") await api.deleteGenreRule(row.id)
      else if (activeTab === "templates") await api.deleteWritingTemplate(row.id)
      else if (activeTab === "style") await api.deleteStyleCorpus(row.id)
      else await api.deleteExperienceRule(row.id)
      await load()
    } catch (err: unknown) {
      setError(getErrorMessage(err, "停用失败"))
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
    <main className="min-h-screen bg-slate-950 px-6 py-6 text-slate-100">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-slate-500">V2.5 创作知识库</p>
            <h1 className="mt-1 text-2xl font-semibold">作者记忆与规则中心</h1>
            <p className="mt-1 text-sm text-slate-400">用作者能理解的分类管理知识，底层自动映射到检索类型。</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/projects" className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-900">项目列表</Link>
            <button onClick={load} disabled={loading} className="rounded-md border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-900 disabled:text-slate-500">刷新</button>
            <button onClick={seed} disabled={seeding} className="rounded-md bg-indigo-500 px-3 py-2 text-sm text-white hover:bg-indigo-400 disabled:bg-slate-700">
              {seeding ? "初始化中..." : "初始化默认数据"}
            </button>
          </div>
        </header>

        {error && <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-100">{error}</div>}

        <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">作者分类</h2>
              <p className="mt-1 text-sm text-slate-500">新手优先从这里创建条目，不需要理解底层表结构。</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => chooseAuthorCategory(AUTHOR_CATEGORIES[2])} className="rounded-md bg-slate-800 px-3 py-2 text-sm text-slate-100 hover:bg-slate-700">新增主线规则</button>
              <button onClick={() => chooseAuthorCategory(AUTHOR_CATEGORIES[3])} className="rounded-md bg-slate-800 px-3 py-2 text-sm text-slate-100 hover:bg-slate-700">新增人物禁忌</button>
              <button onClick={() => chooseAuthorCategory(AUTHOR_CATEGORIES[4])} className="rounded-md bg-slate-800 px-3 py-2 text-sm text-slate-100 hover:bg-slate-700">新增阶段目标</button>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {AUTHOR_CATEGORIES.map((category) => (
              <button
                key={category.id}
                onClick={() => chooseAuthorCategory(category)}
                className="rounded-lg border border-slate-800 bg-slate-900/70 p-4 text-left hover:border-indigo-500/60 hover:bg-slate-900"
              >
                <div className="font-medium text-slate-100">{category.label}</div>
                <p className="mt-2 text-sm leading-6 text-slate-400">{category.helper}</p>
              </button>
            ))}
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
          <aside className="h-fit rounded-lg border border-slate-800 bg-slate-950/70 p-2">
            <div className="px-2 pb-2 text-xs text-slate-500">底层类型</div>
            {TABS.map((item) => (
              <button
                key={item.id}
                onClick={() => switchTab(item.id)}
                className={activeTab === item.id ? "w-full rounded-md bg-indigo-500 px-3 py-2 text-left text-sm text-white" : "w-full rounded-md px-3 py-2 text-left text-sm text-slate-300 hover:bg-slate-800"}
              >
                {item.label}
                <span className="ml-2 text-xs opacity-70">{rows[item.id]?.length || 0}</span>
              </button>
            ))}
          </aside>

          <div className="space-y-4">
            <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-4">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold">{editing ? "编辑" : "新增"}{tab.label}</h2>
                  <p className="mt-1 text-sm text-slate-400">{tab.description}</p>
                </div>
                {activeTab !== "knowledge" && (
                  <input
                    value={genreFilter}
                    onChange={(event) => setGenreFilter(event.target.value)}
                    onBlur={load}
                    placeholder="按题材筛选"
                    className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
                  />
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={form[tab.titleField] || ""}
                  onChange={(event) => updateField(tab.titleField, event.target.value)}
                  placeholder={tab.id === "templates" ? "模板名称" : tab.id === "experience" ? "规则名称" : "标题"}
                  className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
                />
                {activeTab === "knowledge" ? (
                  <select value={form.scope || "system"} onChange={(event) => updateField("scope", event.target.value)} className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100">
                    <option value="system">系统通用</option>
                    <option value="genre">题材通用</option>
                    <option value="project">项目专属</option>
                  </select>
                ) : (
                  <input value={form.genre || ""} onChange={(event) => updateField("genre", event.target.value)} placeholder="题材，如 通用/玄幻" className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />
                )}
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {activeTab === "knowledge" && <input value={form.category || ""} onChange={(event) => updateField("category", event.target.value)} placeholder="底层分类" className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />}
                {activeTab === "genreRules" && <input value={form.ruleType || ""} onChange={(event) => updateField("ruleType", event.target.value)} placeholder="规则类型" className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />}
                {activeTab === "templates" && <input value={form.templateType || ""} onChange={(event) => updateField("templateType", event.target.value)} placeholder="模板类型" className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />}
                {activeTab === "style" && <input value={form.contentType || ""} onChange={(event) => updateField("contentType", event.target.value)} placeholder="语料类型" className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />}
                {activeTab === "experience" && <input value={form.ruleCategory || ""} onChange={(event) => updateField("ruleCategory", event.target.value)} placeholder="规则分类" className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />}
                {activeTab === "experience" && <input value={form.applyStage || ""} onChange={(event) => updateField("applyStage", event.target.value)} placeholder="应用阶段" className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />}
                {(activeTab === "knowledge" || activeTab === "genreRules" || activeTab === "templates") && <input type="number" value={form.priority ?? 3} onChange={(event) => updateField("priority", event.target.value)} placeholder="优先级" className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />}
                {activeTab === "experience" && <input type="number" value={form.weight ?? 3} onChange={(event) => updateField("weight", event.target.value)} placeholder="权重" className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />}
              </div>

              <textarea
                value={form[tab.contentField] || ""}
                onChange={(event) => updateField(tab.contentField, event.target.value)}
                placeholder="填写内容"
                rows={6}
                className="mt-3 w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
              />

              {(activeTab === "knowledge" || activeTab === "style") && (
                <input value={form.tagsText || ""} onChange={(event) => updateField("tagsText", event.target.value)} placeholder="标签，用逗号或换行分隔" className="mt-3 w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />
              )}
              {activeTab === "templates" && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <textarea value={form.structureText || "{}"} onChange={(event) => updateField("structureText", event.target.value)} placeholder="模板结构 JSON" rows={4} className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />
                  <textarea value={form.triggerTagsText || ""} onChange={(event) => updateField("triggerTagsText", event.target.value)} placeholder="触发标签，用逗号或换行分隔" rows={4} className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500" />
                </div>
              )}

              <div className="mt-4 flex gap-2">
                <button onClick={save} disabled={saving || !form[tab.titleField] || !form[tab.contentField]} className="rounded-md bg-indigo-500 px-4 py-2 text-sm text-white hover:bg-indigo-400 disabled:bg-slate-700 disabled:text-slate-500">
                  {saving ? "保存中..." : editing ? "保存修改" : "新增条目"}
                </button>
                {editing && <button onClick={cancelEdit} className="rounded-md border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-900">取消编辑</button>}
              </div>
            </section>

            {loading ? (
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-8 text-sm text-slate-400">正在加载知识数据...</div>
            ) : activeRows.length === 0 ? (
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-8 text-sm text-slate-400">暂无数据。可以从作者分类创建条目，或初始化默认数据。</div>
            ) : (
              <div className="space-y-3">
                {activeRows.map((row: any) => {
                  const tags = parseList(row.tags || row.triggerTags)
                  return (
                    <article key={row.id} className="rounded-lg border border-slate-800 bg-slate-950/70 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="mb-2 flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-medium text-slate-100">{rowTitle(row)}</h3>
                            {row.genre && <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-300">{row.genre}</span>}
                            {(row.ruleType || row.templateType || row.applyStage || row.contentType || row.scope || row.category) && (
                              <span className="rounded bg-indigo-500/15 px-2 py-0.5 text-xs text-indigo-200">{row.ruleType || row.templateType || row.applyStage || row.contentType || row.scope || row.category}</span>
                            )}
                          </div>
                          <p className="whitespace-pre-wrap text-sm leading-6 text-slate-300">{rowContent(row)}</p>
                        </div>
                        <div className="flex shrink-0 gap-2">
                          <button onClick={() => startEdit(row)} className="rounded bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700">编辑</button>
                          <button onClick={() => deactivate(row)} className="rounded bg-red-500/15 px-3 py-1.5 text-xs text-red-200 hover:bg-red-500/25">停用</button>
                        </div>
                      </div>
                      {tags.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1">
                          {tags.map((tag: string) => (
                            <span key={tag} className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-400">{tag}</span>
                          ))}
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
