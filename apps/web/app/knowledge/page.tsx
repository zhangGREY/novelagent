"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { api } from "@/lib/api"
import { getErrorMessage } from "@/lib/utils"
import { AppShell } from "@/components/layout/AppShell"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { ErrorAlert } from "@/components/business/ErrorAlert"
import { PageLoading } from "@/components/business/LoadingOverlay"
import { ConfirmDialog } from "@/components/business/ConfirmDialog"
import { Separator } from "@/components/ui/separator"
import {
  Plus, Edit2, Trash2, RefreshCw, Database, BookOpen,
  Sparkles, Shield, Target, Palette, Globe,
} from "lucide-react"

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
  icon: React.ElementType
  tab: TabId
  defaults: Record<string, any>
}

const TABS: TabConfig[] = [
  {
    id: "knowledge", label: "知识条目",
    description: "世界、人物、阶段目标和完结要求等长期上下文。",
    titleField: "title", contentField: "content",
    defaults: { title: "", content: "", category: "world_setting", scope: "system", priority: 3, tagsText: "" },
  },
  {
    id: "genreRules", label: "题材规则",
    description: "题材在开局、冲突、爽点、升级体系上的硬约束。",
    titleField: "title", contentField: "content",
    defaults: { title: "", genre: "通用", ruleType: "PLOT", content: "", priority: 3 },
  },
  {
    id: "templates", label: "写作模板",
    description: "打脸、危机、反转、钩子等可复用章节结构。",
    titleField: "name", contentField: "description",
    defaults: { name: "", genre: "通用", templateType: "CHAPTER", description: "", structureText: "{}", triggerTagsText: "" },
  },
  {
    id: "style", label: "风格样本",
    description: "对白、动作、描写等语气样本，用于约束生成风格。",
    titleField: "styleName", contentField: "sampleText",
    defaults: { styleName: "", genre: "通用", contentType: "narration", sampleText: "", tagsText: "" },
  },
  {
    id: "experience", label: "经验规则",
    description: "生成前后用于检查商业性、节奏、冲突和钩子的经验。",
    titleField: "ruleName", contentField: "content",
    defaults: { ruleName: "", genre: "通用", ruleCategory: "RHYTHM", applyStage: "BEFORE_GENERATION", content: "", weight: 3 },
  },
]

const AUTHOR_CATEGORIES: AuthorCategory[] = [
  {
    id: "world", label: "世界设定", helper: "地图、力量体系、势力、资源、禁区和世界规则。",
    icon: Globe, tab: "knowledge",
    defaults: { title: "世界设定：", category: "world_setting", scope: "project", priority: 5, tagsText: "世界,设定" },
  },
  {
    id: "character", label: "人物设定", helper: "角色目标、底线、秘密、关系变化和成长限制。",
    icon: BookOpen, tab: "knowledge",
    defaults: { title: "人物设定：", category: "character_setting", scope: "project", priority: 5, tagsText: "人物,关系" },
  },
  {
    id: "rule", label: "写作规则", helper: "题材套路、节奏要求、爽点密度和章节结构。",
    icon: Shield, tab: "genreRules",
    defaults: { title: "写作规则：", genre: "通用", ruleType: "RHYTHM", content: "", priority: 4 },
  },
  {
    id: "forbidden", label: "禁止事项", helper: "不能写、不能改、不能遗忘的硬限制。",
    icon: Shield, tab: "experience",
    defaults: { ruleName: "禁止事项：", genre: "通用", ruleCategory: "FORBIDDEN", applyStage: "BEFORE_GENERATION", content: "", weight: 5 },
  },
  {
    id: "stage", label: "阶段目标", helper: "开局、中段、后期、完结前的目标和风险。",
    icon: Target, tab: "knowledge",
    defaults: { title: "阶段目标：", category: "stage_goal", scope: "project", priority: 5, tagsText: "阶段,目标" },
  },
  {
    id: "ending", label: "完结要求", helper: "主线收束、伏笔回收、人物归宿和最终主题。",
    icon: Target, tab: "knowledge",
    defaults: { title: "完结要求：", category: "ending_requirement", scope: "project", priority: 5, tagsText: "完结,收束" },
  },
  {
    id: "style-sample", label: "风格样本", helper: "作者希望模型模仿的叙述、对白或动作片段。",
    icon: Palette, tab: "style",
    defaults: { styleName: "项目风格样本", genre: "通用", contentType: "narration", sampleText: "", tagsText: "风格,样本" },
  },
]

const EMPTY_ROWS: Record<TabId, any[]> = {
  knowledge: [], genreRules: [], templates: [], style: [], experience: [],
}

function splitList(value: string) {
  return value.split(/[,，\n]/).map((item) => item.trim()).filter(Boolean)
}

function parseJsonInput(value: string, fallback: any) {
  if (!value.trim()) return fallback
  try { return JSON.parse(value) } catch { return fallback }
}

function parseList(raw?: string | string[]) {
  if (!raw) return []
  if (Array.isArray(raw)) return raw
  try { const value = JSON.parse(raw); return Array.isArray(value) ? value : [] } catch { return splitList(raw) }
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
    return { title: form.title, content: form.content, category: form.category || "world_setting", scope: form.scope || "system", priority: Number(form.priority || 3), tags: splitList(form.tagsText || "") }
  }
  if (tabId === "genreRules") {
    return { title: form.title, genre: form.genre || "通用", ruleType: form.ruleType || "PLOT", content: form.content, priority: Number(form.priority || 3) }
  }
  if (tabId === "templates") {
    return { name: form.name, genre: form.genre || "通用", templateType: form.templateType || "CHAPTER", description: form.description, structure: parseJsonInput(form.structureText || "{}", {}), triggerTags: splitList(form.triggerTagsText || ""), priority: Number(form.priority || 3) }
  }
  if (tabId === "style") {
    return { styleName: form.styleName, genre: form.genre || "通用", contentType: form.contentType || "narration", sampleText: form.sampleText, tags: splitList(form.tagsText || "") }
  }
  return { ruleName: form.ruleName, genre: form.genre || "通用", ruleCategory: form.ruleCategory || "RHYTHM", applyStage: form.applyStage || "BEFORE_GENERATION", content: form.content, weight: Number(form.weight || 3) }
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
  const [deactivateConfirm, setDeactivateConfirm] = useState<any | null>(null)

  const tab = useMemo(() => tabById(activeTab), [activeTab])
  const activeRows = rows[activeTab] || []

  const load = async () => {
    setLoading(true)
    setError("")
    try {
      const filters = genreFilter ? { genre: genreFilter } : undefined
      const [knowledge, genreRules, templates, style, experience] = await Promise.all([
        api.getKnowledge(), api.getGenreRules(filters), api.getWritingTemplates(filters),
        api.getStyleCorpus(filters), api.getExperienceRules(filters),
      ])
      setRows({ knowledge, genreRules, templates, style, experience })
    } catch (err: unknown) {
      setError(getErrorMessage(err, "加载知识库失败"))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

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
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Database className="h-4 w-4" />
              V2.5 创作知识库
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">作者记忆与规则中心</h1>
            <p className="mt-1 text-sm text-muted-foreground">用作者能理解的分类管理知识，底层自动映射到检索类型</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              刷新
            </Button>
            <Button size="sm" onClick={seed} loading={seeding}>
              <Sparkles className="mr-1.5 h-3.5 w-3.5" />
              初始化默认数据
            </Button>
          </div>
        </div>

        {/* Error */}
        {error && <ErrorAlert message={error} />}

        {/* Author categories */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">作者分类</CardTitle>
                <CardDescription>新手优先从这里创建条目，不需要理解底层表结构</CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => chooseAuthorCategory(AUTHOR_CATEGORIES[2])}>新增主线规则</Button>
                <Button variant="outline" size="sm" onClick={() => chooseAuthorCategory(AUTHOR_CATEGORIES[3])}>新增人物禁忌</Button>
                <Button variant="outline" size="sm" onClick={() => chooseAuthorCategory(AUTHOR_CATEGORIES[4])}>新增阶段目标</Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {AUTHOR_CATEGORIES.map((category) => {
                const Icon = category.icon
                return (
                  <button
                    key={category.id}
                    onClick={() => chooseAuthorCategory(category)}
                    className="group rounded-lg border bg-card p-4 text-left transition-all duration-200 hover:border-primary/40 hover:shadow-md"
                  >
                    <div className="mb-2 flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary/20">
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="font-medium">{category.label}</span>
                    </div>
                    <p className="text-sm leading-relaxed text-muted-foreground">{category.helper}</p>
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Main content: sidebar + form/list */}
        <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
          {/* Tab sidebar */}
          <aside className="h-fit rounded-lg border bg-card p-2">
            <div className="px-2 pb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">底层类型</div>
            {TABS.map((item) => (
              <button
                key={item.id}
                onClick={() => switchTab(item.id)}
                className={
                  "w-full rounded-md px-3 py-2 text-left text-sm transition-colors " +
                  (activeTab === item.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground")
                }
              >
                {item.label}
                <span className="ml-2 text-xs opacity-70">{rows[item.id]?.length || 0}</span>
              </button>
            ))}
          </aside>

          {/* Form + List */}
          <div className="space-y-4">
            {/* Edit/Create form */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <CardTitle className="text-base">{editing ? "编辑" : "新增"}{tab.label}</CardTitle>
                    <CardDescription>{tab.description}</CardDescription>
                  </div>
                  {activeTab !== "knowledge" && (
                    <Input
                      value={genreFilter}
                      onChange={(e) => setGenreFilter(e.target.value)}
                      onBlur={load}
                      placeholder="按题材筛选"
                      className="w-40"
                    />
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label className="text-xs text-muted-foreground">
                      {tab.id === "templates" ? "模板名称" : tab.id === "experience" ? "规则名称" : "标题"}
                    </Label>
                    <Input
                      value={form[tab.titleField] || ""}
                      onChange={(e) => updateField(tab.titleField, e.target.value)}
                      className="mt-1"
                    />
                  </div>
                  {activeTab === "knowledge" ? (
                    <div>
                      <Label className="text-xs text-muted-foreground">范围</Label>
                      <select
                        value={form.scope || "system"}
                        onChange={(e) => updateField("scope", e.target.value)}
                        className="mt-1 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      >
                        <option value="system">系统通用</option>
                        <option value="genre">题材通用</option>
                        <option value="project">项目专属</option>
                      </select>
                    </div>
                  ) : (
                    <div>
                      <Label className="text-xs text-muted-foreground">题材</Label>
                      <Input
                        value={form.genre || ""}
                        onChange={(e) => updateField("genre", e.target.value)}
                        placeholder="如 通用/玄幻"
                        className="mt-1"
                      />
                    </div>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  {activeTab === "knowledge" && (
                    <div>
                      <Label className="text-xs text-muted-foreground">底层分类</Label>
                      <Input value={form.category || ""} onChange={(e) => updateField("category", e.target.value)} className="mt-1" />
                    </div>
                  )}
                  {activeTab === "genreRules" && (
                    <div>
                      <Label className="text-xs text-muted-foreground">规则类型</Label>
                      <Input value={form.ruleType || ""} onChange={(e) => updateField("ruleType", e.target.value)} className="mt-1" />
                    </div>
                  )}
                  {activeTab === "templates" && (
                    <div>
                      <Label className="text-xs text-muted-foreground">模板类型</Label>
                      <Input value={form.templateType || ""} onChange={(e) => updateField("templateType", e.target.value)} className="mt-1" />
                    </div>
                  )}
                  {activeTab === "style" && (
                    <div>
                      <Label className="text-xs text-muted-foreground">语料类型</Label>
                      <Input value={form.contentType || ""} onChange={(e) => updateField("contentType", e.target.value)} className="mt-1" />
                    </div>
                  )}
                  {activeTab === "experience" && (
                    <>
                      <div>
                        <Label className="text-xs text-muted-foreground">规则分类</Label>
                        <Input value={form.ruleCategory || ""} onChange={(e) => updateField("ruleCategory", e.target.value)} className="mt-1" />
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">应用阶段</Label>
                        <Input value={form.applyStage || ""} onChange={(e) => updateField("applyStage", e.target.value)} className="mt-1" />
                      </div>
                    </>
                  )}
                  {(activeTab === "knowledge" || activeTab === "genreRules" || activeTab === "templates") && (
                    <div>
                      <Label className="text-xs text-muted-foreground">优先级</Label>
                      <Input type="number" value={form.priority ?? 3} onChange={(e) => updateField("priority", e.target.value)} className="mt-1" />
                    </div>
                  )}
                  {activeTab === "experience" && (
                    <div>
                      <Label className="text-xs text-muted-foreground">权重</Label>
                      <Input type="number" value={form.weight ?? 3} onChange={(e) => updateField("weight", e.target.value)} className="mt-1" />
                    </div>
                  )}
                </div>

                <div>
                  <Label className="text-xs text-muted-foreground">内容</Label>
                  <Textarea
                    value={form[tab.contentField] || ""}
                    onChange={(e) => updateField(tab.contentField, e.target.value)}
                    rows={6}
                    className="mt-1"
                  />
                </div>

                {(activeTab === "knowledge" || activeTab === "style") && (
                  <div>
                    <Label className="text-xs text-muted-foreground">标签（逗号或换行分隔）</Label>
                    <Input value={form.tagsText || ""} onChange={(e) => updateField("tagsText", e.target.value)} className="mt-1" />
                  </div>
                )}
                {activeTab === "templates" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label className="text-xs text-muted-foreground">模板结构 JSON</Label>
                      <Textarea value={form.structureText || "{}"} onChange={(e) => updateField("structureText", e.target.value)} rows={4} className="mt-1 font-mono text-xs" />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">触发标签（逗号或换行分隔）</Label>
                      <Textarea value={form.triggerTagsText || ""} onChange={(e) => updateField("triggerTagsText", e.target.value)} rows={4} className="mt-1" />
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  <Button onClick={save} disabled={saving || !form[tab.titleField] || !form[tab.contentField]} loading={saving}>
                    {editing ? "保存修改" : "新增条目"}
                  </Button>
                  {editing && (
                    <Button variant="ghost" onClick={cancelEdit}>取消编辑</Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Data list */}
            {loading ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  <RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin" />
                  正在加载知识数据...
                </CardContent>
              </Card>
            ) : activeRows.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  暂无数据。可以从作者分类创建条目，或初始化默认数据。
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {activeRows.map((row: any) => {
                  const tags = parseList(row.tags || row.triggerTags)
                  return (
                    <Card key={row.id} className="group transition-colors hover:border-border">
                      <CardContent className="p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="mb-2 flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-medium">{rowTitle(row)}</h3>
                              {row.genre && <Badge variant="secondary">{row.genre}</Badge>}
                              {(row.ruleType || row.templateType || row.applyStage || row.contentType || row.scope || row.category) && (
                                <Badge variant="info">{row.ruleType || row.templateType || row.applyStage || row.contentType || row.scope || row.category}</Badge>
                              )}
                            </div>
                            <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{rowContent(row)}</p>
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => startEdit(row)}>
                              <Edit2 className="mr-1 h-3 w-3" />
                              编辑
                            </Button>
                            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs text-destructive" onClick={() => setDeactivateConfirm(row)}>
                              <Trash2 className="mr-1 h-3 w-3" />
                              停用
                            </Button>
                          </div>
                        </div>
                        {tags.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1">
                            {tags.map((tag: string) => (
                              <Badge key={tag} variant="outline" className="text-[10px]">{tag}</Badge>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Deactivate confirm */}
      <ConfirmDialog
        open={!!deactivateConfirm}
        onOpenChange={(open) => !open && setDeactivateConfirm(null)}
        title="停用条目"
        description="停用后不再参与生成检索，是否继续？"
        variant="destructive"
        confirmLabel="确认停用"
        onConfirm={() => { if (deactivateConfirm) deactivate(deactivateConfirm); setDeactivateConfirm(null) }}
      />
    </AppShell>
  )
}
