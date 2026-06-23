"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { useProjectId } from "@/lib/spa-params"
import { api, apiFetch } from "@/lib/api"
import { getErrorMessage } from "@/lib/utils"
import { usePollingWhen } from "@/lib/hooks"
import { AppShell } from "@/components/layout/AppShell"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { ProgressCard } from "@/components/business/Metric"
import { ErrorAlert } from "@/components/business/ErrorAlert"
import { PageLoading } from "@/components/business/LoadingOverlay"
import { ConfirmDialog } from "@/components/business/ConfirmDialog"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  BookOpen, ChevronDown, ChevronRight, Edit2, Trash2, Plus,
  Sparkles, Users, Globe, FileText, Loader2, CheckCircle2,
  XCircle, AlertTriangle, Zap, Target, Lightbulb,
} from "lucide-react"

const CHAR_FIELD_LABELS: Record<string, string> = {
  name: "姓名", role: "角色", identity: "身份", personality: "性格",
  goal: "目标", motivation: "动机", secret: "秘密", ability: "能力",
  weakness: "弱点", growthArc: "成长弧线", innerConflict: "内在矛盾",
}

const OUTLINE_FIELDS = [
  { key: "chapterTitle", label: "章节标题", type: "text" },
  { key: "chapterGoal", label: "章节目标", type: "text" },
  { key: "mainEvent", label: "主要事件", type: "text" },
  { key: "conflict", label: "冲突", type: "text" },
  { key: "characterChange", label: "人物变化", type: "text" },
  { key: "foreshadowing", label: "伏笔", type: "text" },
  { key: "hook", label: "钩子", type: "text" },
  { key: "tensionLevel", label: "张力等级", type: "number" },
  { key: "coolPointType", label: "爽点类型", type: "text" },
  { key: "expectedWordCount", label: "预计字数", type: "number" },
] as const

const FILTERS = [
  { key: "all", label: "全部" },
  { key: "notGenerated", label: "未生成正文" },
  { key: "generated", label: "已生成正文" },
  { key: "accepted", label: "已接受" },
  { key: "missingConflict", label: "缺冲突" },
  { key: "missingForeshadowing", label: "缺伏笔" },
  { key: "missingHook", label: "缺钩子" },
] as const

function hasText(value: unknown) {
  return typeof value === "string" && value.trim().length > 0
}

export default function OutlinePage() {
  const id = useProjectId()
  const router = useRouter()
  const [setting, setSetting] = useState<any>(null)
  const [characters, setCharacters] = useState<any[]>([])
  const [outlines, setOutlines] = useState<any[]>([])
  const [chapters, setChapters] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState("")
  const [error, setError] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<Record<string, string | number>>({})
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all")
  const [openStages, setOpenStages] = useState<Record<number, boolean>>({ 1: true })
  const [editingCharId, setEditingCharId] = useState<string | null>(null)
  const [editCharForm, setEditCharForm] = useState<Record<string, string>>({})
  const [addingChar, setAddingChar] = useState(false)
  const [aiCharRequirement, setAiCharRequirement] = useState("")
  const [showAiCharInput, setShowAiCharInput] = useState(false)
  const [deleteCharConfirm, setDeleteCharConfirm] = useState<string | null>(null)
  const [generationMode, setGenerationMode] = useState<{ recommendedMode: 'normal' | 'scene'; label: string; reasons: string[]; chapterNo: number } | null>(null)
  const [workflowMode, setWorkflowMode] = useState<'QUALITY' | 'CLASSIC'>('QUALITY')

  const load = useCallback(async (silent?: boolean) => {
    if (!silent) setLoading(true)
    setError("")
    try {
      const [sData, cData, oData, chData] = await Promise.all([
        apiFetch("/projects/" + id + "/settings"),
        apiFetch("/projects/" + id + "/characters"),
        apiFetch("/projects/" + id + "/outlines"),
        apiFetch("/projects/" + id + "/chapters"),
      ])
      setSetting(sData as any)
      setCharacters((cData as any[]) || [])
      setOutlines((oData as any[]) || [])
      setChapters((chData as any[]) || [])
      // Load generation mode recommendation
      try {
        const dashData = await apiFetch("/projects/" + id + "/dashboard") as any
        if (dashData?.generationMode) setGenerationMode(dashData.generationMode)
        if (dashData?.project?.workflowMode) setWorkflowMode(dashData.project.workflowMode)
      } catch { /* non-critical */ }
    } catch (e: unknown) {
      if (!silent) setError(getErrorMessage(e, "加载失败"))
    } finally {
      if (!silent) setLoading(false)
    }
  }, [id])

  useEffect(() => { load() }, [load])

  // Auto-poll while AI is generating (silent to avoid full-page reload flash)
  usePollingWhen(() => load(true), !!generating, 5000)

  const chapterByNo = useMemo(() => new Map(chapters.map((ch) => [Number(ch.chapterNo), ch])), [chapters])

  const visibleOutlines = useMemo(() => {
    return outlines.filter((outline) => {
      const chapter = chapterByNo.get(Number(outline.chapterNo))
      if (filter === "notGenerated") return !chapter
      if (filter === "generated") return Boolean(chapter)
      if (filter === "accepted") return chapter?.status === "FINAL" || Boolean(chapter?.finalContent)
      if (filter === "missingConflict") return !hasText(outline.conflict)
      if (filter === "missingForeshadowing") return !hasText(outline.foreshadowing)
      if (filter === "missingHook") return !hasText(outline.hook)
      return true
    })
  }, [chapterByNo, filter, outlines])

  const groupedOutlines = useMemo(() => {
    const groups = new Map<number, any[]>()
    for (const outline of visibleOutlines) {
      const stageStart = Math.floor((Number(outline.chapterNo) - 1) / 30) * 30 + 1
      if (!groups.has(stageStart)) groups.set(stageStart, [])
      groups.get(stageStart)!.push(outline)
    }
    return Array.from(groups.entries()).map(([start, items]) => ({
      start,
      end: start + 29,
      items,
      plannedCount: outlines.filter((o) => Number(o.chapterNo) >= start && Number(o.chapterNo) <= start + 29).length,
      generatedCount: chapters.filter((c) => Number(c.chapterNo) >= start && Number(c.chapterNo) <= start + 29).length,
      acceptedCount: chapters.filter((c) => Number(c.chapterNo) >= start && Number(c.chapterNo) <= start + 29 && (c.status === "FINAL" || c.finalContent)).length,
    }))
  }, [chapters, outlines, visibleOutlines])

  const deleteChar = async (charId: string) => {
    try {
      await apiFetch("/projects/" + id + "/characters/" + charId, { method: "DELETE" })
      setCharacters((prev) => prev.filter((c) => c.id !== charId))
    } catch (e: unknown) {
      setError(getErrorMessage(e, "删除角色失败"))
    }
  }

  const startEditChar = (char: any) => {
    setEditingCharId(char.id)
    setEditCharForm({
      name: char.name || "", role: char.role || "", identity: char.identity || "",
      personality: char.personality || "", goal: char.goal || "", motivation: char.motivation || "",
      secret: char.secret || "", ability: char.ability || "", weakness: char.weakness || "",
      growthArc: char.growthArc || "", innerConflict: char.innerConflict || "",
    })
  }

  const saveEditChar = async () => {
    if (!editingCharId) return
    try {
      await apiFetch("/projects/" + id + "/characters/" + editingCharId, {
        method: "PATCH", body: JSON.stringify(editCharForm),
      })
      setEditingCharId(null)
      setEditCharForm({})
      await load()
    } catch (e: unknown) {
      setError(getErrorMessage(e, "保存角色失败"))
    }
  }

  const addCharAi = async () => {
    if (!aiCharRequirement.trim()) return
    setAddingChar(true)
    setError("")
    try {
      const data = await apiFetch("/projects/" + id + "/characters/add", {
        method: "POST",
        body: JSON.stringify({ aiGenerate: true, requirement: aiCharRequirement }),
      })
      setCharacters((data as any[]) || characters)
      setAiCharRequirement("")
      setShowAiCharInput(false)
    } catch (e: unknown) {
      setError(getErrorMessage(e, "AI生成角色失败"))
    } finally {
      setAddingChar(false)
    }
  }

  const gen = async (stage: string, label: string) => {
    setGenerating(label)
    setError("")
    try {
      await apiFetch("/projects/" + id + "/" + stage + "/generate", { method: "POST" })
      await load()
    } catch (e: unknown) {
      setError(getErrorMessage(e, label + "失败"))
    } finally {
      setGenerating("")
    }
  }

  const extendOutlines = async () => {
    const startChapterNo = outlines.reduce((max, o) => Math.max(max, Number(o.chapterNo || 0)), 0) + 1
    setGenerating("扩展大纲")
    setError("")
    try {
      await apiFetch("/projects/" + id + "/outlines/extend", {
        method: "POST", body: JSON.stringify({ startChapterNo, count: 30 }),
      })
      setOpenStages((prev) => ({ ...prev, [startChapterNo]: true }))
      await load()
    } catch (e: unknown) {
      setError(getErrorMessage(e, "扩展大纲失败"))
    } finally {
      setGenerating("")
    }
  }

  const genChapter = async (mode?: 'chapter' | 'scene') => {
    const nextOutline = outlines.find((o) => !chapterByNo.has(Number(o.chapterNo))) || outlines[0]
    if (!nextOutline) return
    setGenerating("章节")
    setError("")
    try {
      const chapterNo = Number(nextOutline.chapterNo)
      if (workflowMode === 'QUALITY') {
        await api.startQualityRun(id, chapterNo, mode || 'chapter')
        router.push("/projects/" + id + "/chapters/" + chapterNo)
      } else {
        const data = await apiFetch<any>("/projects/" + id + "/chapters/next", {
          method: "POST",
          body: JSON.stringify({ mode: mode || 'chapter' }),
          timeoutMs: 600_000,
        })
        if (data) router.push("/projects/" + id + "/chapters/" + (data?.chapterNo || chapterNo))
      }
    } catch (e: unknown) {
      setError(getErrorMessage(e, "生成章节失败"))
    } finally {
      setGenerating("")
    }
  }

  const startEdit = (outline: any) => {
    setEditingId(outline.id)
    const form: Record<string, string | number> = {}
    OUTLINE_FIELDS.forEach((f) => { form[f.key] = outline[f.key] ?? "" })
    setEditForm(form)
  }

  const saveEdit = async (outlineId: string) => {
    try {
      await apiFetch("/projects/" + id + "/outlines/" + outlineId, {
        method: "PATCH", body: JSON.stringify(editForm),
      })
      setEditingId(null)
      setEditForm({})
      await load()
    } catch (e: unknown) {
      setError(getErrorMessage(e, "保存失败"))
    }
  }

  if (loading) {
    return (
      <AppShell projectId={id}>
        <PageLoading />
      </AppShell>
    )
  }

  return (
    <AppShell projectId={id}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">大纲状态与章节规划</h1>
            <p className="mt-1 text-sm text-muted-foreground">检查每章的目标、事件、冲突、人物变化、伏笔、钩子和预计字数</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!setting && characters.length === 0 && outlines.length === 0 && (
              <Button onClick={() => gen("settings", "世界观")} loading={generating === "世界观"}>
                <Globe className="mr-1.5 h-4 w-4" />
                生成世界观
              </Button>
            )}
            {setting && characters.length === 0 && outlines.length === 0 && (
              <Button onClick={() => gen("characters", "人物")} loading={generating === "人物"}>
                <Users className="mr-1.5 h-4 w-4" />
                生成人物
              </Button>
            )}
            {characters.length > 0 && outlines.length === 0 && (
              <Button onClick={() => gen("outlines", "大纲")} loading={generating === "大纲"}>
                <FileText className="mr-1.5 h-4 w-4" />
                生成前 30 章大纲
              </Button>
            )}
            {outlines.length > 0 && (
              <Button variant="outline" onClick={extendOutlines} loading={generating === "扩展大纲"}>
                扩展后续 30 章
              </Button>
            )}
            {outlines.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <div className="flex gap-2">
                  <Button variant={generationMode?.recommendedMode === "normal" ? "default" : "outline"} onClick={() => genChapter("chapter")} loading={generating === "章节"}>
                    {workflowMode === 'QUALITY' ? '普通质量流程' : '普通生成'}
                  </Button>
                  <Button variant={generationMode?.recommendedMode === "scene" ? "default" : "outline"} onClick={() => genChapter("scene")} loading={generating === "章节"}>
                    {workflowMode === 'QUALITY' ? '场景质量流程' : '场景级生成'}
                  </Button>
                </div>
                {generationMode && (
                  <div className="flex items-start gap-1.5 text-xs text-muted-foreground">
                    <Lightbulb className="h-3.5 w-3.5 mt-0.5 shrink-0 text-amber-500" />
                    <span className="font-medium text-amber-600">{generationMode.label}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Error */}
        {error && <ErrorAlert message={error} onRetry={load} />}

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <ProgressCard title="已规划大纲" current={outlines.length} total={outlines.length} />
          <ProgressCard title="已生成正文" current={chapters.length} total={outlines.length} />
          <ProgressCard
            title="已接受章节"
            current={chapters.filter((c) => c.status === "FINAL" || c.finalContent).length}
            total={outlines.length}
          />
          <Card>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">筛选结果</div>
              <div className="mt-1 text-2xl font-bold">{visibleOutlines.length}</div>
            </CardContent>
          </Card>
        </div>

        {/* Filter + Outlines */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-base">章节大纲</CardTitle>
              <div className="flex flex-wrap gap-1.5">
                {FILTERS.map((f) => (
                  <Button
                    key={f.key}
                    variant={filter === f.key ? "default" : "ghost"}
                    size="sm"
                    className="h-7 rounded-full px-3 text-xs"
                    onClick={() => setFilter(f.key)}
                  >
                    {f.label}
                  </Button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {outlines.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                {!setting && characters.length === 0
                  ? "请先依次生成世界观、人物，再生成大纲。点击上方按钮开始。"
                  : characters.length === 0
                  ? "请先生成人物，再生成大纲。点击上方按钮开始。"
                  : "暂无大纲。生成前 30 章大纲后，这里会显示每章的冲突、伏笔和钩子。"}
              </div>
            ) : groupedOutlines.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                当前筛选没有匹配章节
              </div>
            ) : (
              <div className="space-y-3">
                {groupedOutlines.map((group) => {
                  const isOpen = openStages[group.start] !== false
                  return (
                    <Collapsible
                      key={group.start}
                      open={isOpen}
                      onOpenChange={(open) => setOpenStages((prev) => ({ ...prev, [group.start]: open }))}
                    >
                      <CollapsibleTrigger asChild>
                        <button className="flex w-full items-center justify-between rounded-lg border bg-card px-4 py-3 text-left transition-colors hover:bg-accent">
                          <div className="flex items-center gap-2">
                            {isOpen ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                            <span className="font-medium">第 {group.start}-{group.end} 章</span>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground">
                            <span>规划 {group.plannedCount}/30</span>
                            <span>正文 {group.generatedCount}</span>
                            <span>已接受 {group.acceptedCount}</span>
                          </div>
                        </button>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <div className="mt-2 space-y-2">
                          {group.items.map((outline) => {
                            const chapter = chapterByNo.get(Number(outline.chapterNo))
                            const accepted = chapter?.status === "FINAL" || Boolean(chapter?.finalContent)
                            return (
                              <Card key={outline.id} className="border-border/50">
                                <CardContent className="p-4">
                                  {editingId === outline.id ? (
                                    <div className="space-y-3">
                                      <div className="flex items-center justify-between">
                                        <span className="text-sm font-medium text-primary">编辑第 {outline.chapterNo} 章</span>
                                        <div className="flex gap-2">
                                          <Button size="sm" onClick={() => saveEdit(outline.id)}>保存</Button>
                                          <Button size="sm" variant="ghost" onClick={() => { setEditingId(null); setEditForm({}) }}>取消</Button>
                                        </div>
                                      </div>
                                      <div className="grid gap-3 md:grid-cols-2">
                                        {OUTLINE_FIELDS.map((field) => (
                                          <div key={field.key}>
                                            <Label className="text-xs text-muted-foreground">{field.label}</Label>
                                            <Input
                                              type={field.type}
                                              value={editForm[field.key] ?? ""}
                                              onChange={(e) => setEditForm({ ...editForm, [field.key]: field.type === "number" ? Number(e.target.value) : e.target.value })}
                                              className="mt-1"
                                            />
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="space-y-3">
                                      <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                          <div className="font-medium">第 {outline.chapterNo} 章：{outline.chapterTitle}</div>
                                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                                            {chapter ? (
                                              <Badge variant="info">已生成正文</Badge>
                                            ) : (
                                              <Badge variant="secondary">未生成正文</Badge>
                                            )}
                                            {accepted ? (
                                              <Badge variant="success">已接受</Badge>
                                            ) : (
                                              <Badge variant="secondary">未接受</Badge>
                                            )}
                                            {!hasText(outline.conflict) && (
                                              <Badge variant="warning"><AlertTriangle className="mr-1 h-3 w-3" />缺冲突</Badge>
                                            )}
                                            {!hasText(outline.foreshadowing) && (
                                              <Badge variant="warning"><AlertTriangle className="mr-1 h-3 w-3" />缺伏笔</Badge>
                                            )}
                                            {!hasText(outline.hook) && (
                                              <Badge variant="warning"><AlertTriangle className="mr-1 h-3 w-3" />缺钩子</Badge>
                                            )}
                                            {outline.tensionLevel && (
                                              <Badge variant="purple">张力 {outline.tensionLevel}/10</Badge>
                                            )}
                                            {outline.coolPointType && (
                                              <Badge variant="cyan">{outline.coolPointType}</Badge>
                                            )}
                                          </div>
                                        </div>
                                        <div className="flex gap-2">
                                          {chapter && (
                                            <Button variant="ghost" size="sm" onClick={() => router.push("/projects/" + id + "/chapters/" + outline.chapterNo)}>
                                              <BookOpen className="mr-1 h-3 w-3" />
                                              查看章节
                                            </Button>
                                          )}
                                          <Button variant="ghost" size="sm" onClick={() => startEdit(outline)}>
                                            <Edit2 className="mr-1 h-3 w-3" />
                                            编辑
                                          </Button>
                                        </div>
                                      </div>
                                      <div className="grid gap-2 md:grid-cols-2">
                                        <FieldLine label="章节目标" value={outline.chapterGoal} />
                                        <FieldLine label="主要事件" value={outline.mainEvent} />
                                        <FieldLine label="冲突" value={outline.conflict} />
                                        <FieldLine label="人物变化" value={outline.characterChange} />
                                        <FieldLine label="伏笔" value={outline.foreshadowing} />
                                        <FieldLine label="钩子" value={outline.hook} />
                                        <FieldLine label="张力等级" value={outline.tensionLevel ? `${outline.tensionLevel}/10` : undefined} />
                                        <FieldLine label="爽点类型" value={outline.coolPointType} />
                                        <FieldLine label="预计字数" value={outline.expectedWordCount} />
                                        <FieldLine label="正文状态" value={chapter ? (accepted ? "已接受" : "已生成，待处理") : "未生成"} />
                                      </div>
                                    </div>
                                  )}
                                </CardContent>
                              </Card>
                            )
                          })}
                        </div>
                      </CollapsibleContent>
                    </Collapsible>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Setting + Characters */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* World Setting */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Globe className="h-4 w-4 text-primary" />
                世界观
              </CardTitle>
            </CardHeader>
            <CardContent>
              {setting ? (
                <div className="space-y-2 text-sm">
                  <p className="text-foreground/90">{setting.worldview}</p>
                  {setting.powerSystem && (
                    <p><span className="text-muted-foreground">力量体系：</span>{setting.powerSystem}</p>
                  )}
                  {setting.conflictSource && (
                    <p><span className="text-muted-foreground">核心冲突：</span>{setting.conflictSource}</p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">生成世界观后会在这里展示核心规则</p>
              )}
            </CardContent>
          </Card>

          {/* Characters */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="h-4 w-4 text-primary" />
                  人物
                </CardTitle>
                {characters.length > 0 && (
                  <Button variant="outline" size="sm" className="h-7" onClick={() => setShowAiCharInput(!showAiCharInput)}>
                    <Plus className="mr-1 h-3 w-3" />
                    添加角色
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {showAiCharInput && (
                <div className="mb-3 flex gap-2">
                  <Input
                    value={aiCharRequirement}
                    onChange={(e) => setAiCharRequirement(e.target.value)}
                    placeholder="描述新角色需求（如：需要一个中期的魔道盟友）"
                    className="flex-1"
                  />
                  <Button size="sm" onClick={addCharAi} loading={addingChar}>
                    AI生成
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setShowAiCharInput(false); setAiCharRequirement("") }}>
                    取消
                  </Button>
                </div>
              )}
              {characters.length === 0 ? (
                <p className="text-sm text-muted-foreground">生成人物后会展示主角和关键角色</p>
              ) : (
                <div className="space-y-2">
                  {characters.map((char) => (
                    <div key={char.id} className="rounded-lg border bg-card p-3">
                      {editingCharId === char.id ? (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium text-primary">编辑角色</span>
                            <div className="flex gap-2">
                              <Button size="sm" onClick={saveEditChar}>保存</Button>
                              <Button size="sm" variant="ghost" onClick={() => { setEditingCharId(null); setEditCharForm({}) }}>取消</Button>
                            </div>
                          </div>
                          <div className="grid gap-2 md:grid-cols-2">
                            {Object.entries(editCharForm).map(([key, val]) => (
                              <div key={key}>
                                <Label className="text-xs text-muted-foreground">{CHAR_FIELD_LABELS[key] || key}</Label>
                                <Input
                                  value={val}
                                  onChange={(e) => setEditCharForm((prev) => ({ ...prev, [key]: e.target.value }))}
                                  className="mt-0.5"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="flex items-center justify-between">
                            <div className="text-sm font-medium">
                              {char.name}
                              {char.role && <Badge variant="info" className="ml-2">{char.role}</Badge>}
                            </div>
                            <div className="flex gap-1">
                              <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => startEditChar(char)}>
                                <Edit2 className="mr-1 h-3 w-3" />
                                编辑
                              </Button>
                              <Button variant="ghost" size="sm" className="h-6 px-2 text-xs text-destructive" onClick={() => setDeleteCharConfirm(char.id)}>
                                <Trash2 className="mr-1 h-3 w-3" />
                                删除
                              </Button>
                            </div>
                          </div>
                          <div className="mt-1 text-xs text-muted-foreground">{char.goal || char.identity || "未填写目标"}</div>
                          {char.innerConflict && (
                            <div className="mt-1 text-xs text-warning">{char.innerConflict}</div>
                          )}
                          {(char.motivation || char.ability || char.weakness) && (
                            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                              {char.motivation && <span>动机：{char.motivation}</span>}
                              {char.ability && <span>能力：{char.ability}</span>}
                              {char.weakness && <span>弱点：{char.weakness}</span>}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Delete character confirm */}
      <ConfirmDialog
        open={!!deleteCharConfirm}
        onOpenChange={(open) => !open && setDeleteCharConfirm(null)}
        title="删除角色"
        description="确定要删除此角色吗？此操作不可撤销。"
        variant="destructive"
        confirmLabel="确认删除"
        onConfirm={() => { if (deleteCharConfirm) deleteChar(deleteCharConfirm); setDeleteCharConfirm(null) }}
      />
    </AppShell>
  )
}

function FieldLine({ label, value }: { label: string; value?: string | number }) {
  return (
    <div className="rounded-md border bg-card/50 p-2.5">
      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-sm leading-relaxed">{value || <span className="text-muted-foreground">未填写</span>}</div>
    </div>
  )
}
