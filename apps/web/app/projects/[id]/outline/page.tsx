"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { apiFetch } from "@/lib/api"
import { getErrorMessage } from "@/lib/utils"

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

function FieldLine(props: { label: string; value?: string | number }) {
  return (
    <div className="rounded-md border border-slate-700 bg-slate-900/60 p-3">
      <div className="text-xs text-slate-500">{props.label}</div>
      <div className="mt-1 text-sm leading-6 text-slate-200">{props.value || "未填写"}</div>
    </div>
  )
}

export default function OutlinePage() {
  const { id } = useParams<{ id: string }>()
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

  const load = useCallback(async () => {
    setLoading(true)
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
    } catch (e: unknown) {
      setError(getErrorMessage(e, "加载失败"))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { load() }, [load])

  const chapterByNo = useMemo(() => new Map(chapters.map((chapter) => [Number(chapter.chapterNo), chapter])), [chapters])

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
      plannedCount: outlines.filter((outline) => Number(outline.chapterNo) >= start && Number(outline.chapterNo) <= start + 29).length,
      generatedCount: chapters.filter((chapter) => Number(chapter.chapterNo) >= start && Number(chapter.chapterNo) <= start + 29).length,
      acceptedCount: chapters.filter((chapter) => Number(chapter.chapterNo) >= start && Number(chapter.chapterNo) <= start + 29 && (chapter.status === "FINAL" || chapter.finalContent)).length,
    }))
  }, [chapters, outlines, visibleOutlines])

  const deleteChar = async (charId: string) => {
    if (!confirm("确定删除此角色？")) return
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
      name: char.name || "",
      role: char.role || "",
      identity: char.identity || "",
      personality: char.personality || "",
      goal: char.goal || "",
      motivation: char.motivation || "",
      secret: char.secret || "",
      ability: char.ability || "",
      weakness: char.weakness || "",
      growthArc: char.growthArc || "",
      innerConflict: char.innerConflict || "",
    })
  }

  const saveEditChar = async () => {
    if (!editingCharId) return
    try {
      await apiFetch("/projects/" + id + "/characters/" + editingCharId, {
        method: "PATCH",
        body: JSON.stringify(editCharForm),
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
    const startChapterNo = outlines.reduce((max, outline) => Math.max(max, Number(outline.chapterNo || 0)), 0) + 1
    setGenerating("扩展大纲")
    setError("")
    try {
      await apiFetch("/projects/" + id + "/outlines/extend", {
        method: "POST",
        body: JSON.stringify({ startChapterNo, count: 30 }),
      })
      setOpenStages((prev) => ({ ...prev, [startChapterNo]: true }))
      await load()
    } catch (e: unknown) {
      setError(getErrorMessage(e, "扩展大纲失败"))
    } finally {
      setGenerating("")
    }
  }

  const genChapter = async () => {
    const nextOutline = outlines.find((outline) => !chapterByNo.has(Number(outline.chapterNo))) || outlines[0]
    if (!nextOutline) return
    setGenerating("章节")
    setError("")
    try {
      const data = await apiFetch<any>("/projects/" + id + "/chapters/generate", {
        method: "POST",
        body: JSON.stringify({ chapterNo: Number(nextOutline.chapterNo) }),
      })
      if (data) router.push("/projects/" + id + "/chapters/" + Number(nextOutline.chapterNo))
    } catch (e: unknown) {
      setError(getErrorMessage(e, "生成章节失败"))
    } finally {
      setGenerating("")
    }
  }

  const startEdit = (outline: any) => {
    setEditingId(outline.id)
    const form: Record<string, string | number> = {}
    OUTLINE_FIELDS.forEach((field) => { form[field.key] = outline[field.key] ?? "" })
    setEditForm(form)
  }

  const saveEdit = async (outlineId: string) => {
    try {
      await apiFetch("/projects/" + id + "/outlines/" + outlineId, {
        method: "PATCH",
        body: JSON.stringify(editForm),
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
      <main className="min-h-screen bg-slate-950 p-6 text-slate-100">
        <div className="mx-auto max-w-6xl rounded-lg border border-slate-800 bg-slate-900 p-8">
          <div className="h-6 w-48 animate-pulse rounded bg-slate-800" />
          <div className="mt-6 h-64 animate-pulse rounded bg-slate-800/70" />
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-slate-950 p-6 text-slate-100">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <button onClick={() => router.push("/projects/" + id)} className="text-sm text-slate-400 hover:text-slate-200">返回项目工作台</button>
            <h1 className="mt-2 text-2xl font-semibold">大纲状态与章节规划</h1>
            <p className="mt-1 text-sm text-slate-400">检查每章的目标、事件、冲突、人物变化、伏笔、钩子和预计字数。</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!setting && characters.length === 0 && outlines.length === 0 && (
              <button onClick={() => gen("settings", "世界观")} disabled={!!generating} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium hover:bg-indigo-500 disabled:bg-slate-700">
                {generating === "世界观" ? "生成中..." : "生成世界观"}
              </button>
            )}
            {setting && characters.length === 0 && outlines.length === 0 && (
              <button onClick={() => gen("characters", "人物")} disabled={!!generating} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium hover:bg-indigo-500 disabled:bg-slate-700">
                {generating === "人物" ? "生成中..." : "生成人物"}
              </button>
            )}
            {characters.length > 0 && outlines.length === 0 && (
              <button onClick={() => gen("outlines", "大纲")} disabled={!!generating} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium hover:bg-indigo-500 disabled:bg-slate-700">
                {generating === "大纲" ? "生成中..." : "生成前 30 章大纲"}
              </button>
            )}
            {outlines.length > 0 && (
              <button onClick={extendOutlines} disabled={!!generating} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium hover:bg-indigo-500 disabled:bg-slate-700">
                {generating === "扩展大纲" ? "扩展中..." : "扩展后续 30 章"}
              </button>
            )}
            {outlines.length > 0 && (
              <button onClick={genChapter} disabled={!!generating} className="rounded-md border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-900 disabled:text-slate-500">
                {generating === "章节" ? "生成中..." : "生成下一章正文"}
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">
            {error}
          </div>
        )}

        <section className="grid gap-4 md:grid-cols-4">
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-4">
            <div className="text-xs text-slate-500">已规划大纲</div>
            <div className="mt-1 text-2xl font-semibold">{outlines.length}</div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-4">
            <div className="text-xs text-slate-500">已生成正文</div>
            <div className="mt-1 text-2xl font-semibold">{chapters.length}</div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-4">
            <div className="text-xs text-slate-500">已接受章节</div>
            <div className="mt-1 text-2xl font-semibold">{chapters.filter((chapter) => chapter.status === "FINAL" || chapter.finalContent).length}</div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-4">
            <div className="text-xs text-slate-500">当前筛选结果</div>
            <div className="mt-1 text-2xl font-semibold">{visibleOutlines.length}</div>
          </div>
        </section>

        <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-5">
          <div className="mb-4 flex flex-wrap gap-2">
            {FILTERS.map((item) => (
              <button
                key={item.key}
                onClick={() => setFilter(item.key)}
                className={"rounded-full px-3 py-1.5 text-sm " + (filter === item.key ? "bg-indigo-500 text-white" : "bg-slate-800 text-slate-300 hover:bg-slate-700")}
              >
                {item.label}
              </button>
            ))}
          </div>

          {outlines.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">
              {!setting && characters.length === 0 ? "请先依次生成世界观、人物，再生成大纲。点击上方按钮开始。" : characters.length === 0 ? "请先生成人物，再生成大纲。点击上方按钮开始。" : "暂无大纲。生成前 30 章大纲后，这里会显示每章的冲突、伏笔和钩子。"}
            </div>
          ) : groupedOutlines.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">
              当前筛选没有匹配章节。
            </div>
          ) : (
            <div className="space-y-4">
              {groupedOutlines.map((group) => {
                const isOpen = openStages[group.start] !== false
                return (
                  <div key={group.start} className="rounded-lg border border-slate-800 bg-slate-900/50">
                    <button
                      onClick={() => setOpenStages((prev) => ({ ...prev, [group.start]: !isOpen }))}
                      className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left"
                    >
                      <div>
                        <div className="font-medium">第 {group.start}-{group.end} 章</div>
                        <div className="mt-1 text-xs text-slate-500">规划 {group.plannedCount}/30，正文 {group.generatedCount}，已接受 {group.acceptedCount}</div>
                      </div>
                      <span className="text-sm text-slate-400">{isOpen ? "收起" : "展开"}</span>
                    </button>
                    {isOpen && (
                      <div className="space-y-3 border-t border-slate-800 p-4">
                        {group.items.map((outline) => {
                          const chapter = chapterByNo.get(Number(outline.chapterNo))
                          const accepted = chapter?.status === "FINAL" || Boolean(chapter?.finalContent)
                          return (
                            <div key={outline.id} className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
                              {editingId === outline.id ? (
                                <div className="space-y-3">
                                  <div className="flex items-center justify-between">
                                    <span className="text-sm font-medium text-indigo-300">编辑第 {outline.chapterNo} 章</span>
                                    <div className="flex gap-2">
                                      <button onClick={() => saveEdit(outline.id)} className="rounded bg-indigo-600 px-3 py-1 text-xs font-medium hover:bg-indigo-500">保存</button>
                                      <button onClick={() => { setEditingId(null); setEditForm({}) }} className="rounded bg-slate-700 px-3 py-1 text-xs font-medium hover:bg-slate-600">取消</button>
                                    </div>
                                  </div>
                                  <div className="grid gap-3 md:grid-cols-2">
                                    {OUTLINE_FIELDS.map((field) => (
                                      <label key={field.key} className="block">
                                        <span className="mb-1 block text-xs text-slate-400">{field.label}</span>
                                        <input
                                          type={field.type}
                                          value={editForm[field.key] ?? ""}
                                          onChange={(event) => setEditForm({ ...editForm, [field.key]: field.type === "number" ? Number(event.target.value) : event.target.value })}
                                          className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400"
                                        />
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              ) : (
                                <div className="space-y-3">
                                  <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                      <div className="font-medium">第 {outline.chapterNo} 章：{outline.chapterTitle}</div>
                                      <div className="mt-1 flex flex-wrap gap-2 text-xs">
                                        <span className={chapter ? "rounded bg-blue-500/15 px-2 py-1 text-blue-200" : "rounded bg-slate-800 px-2 py-1 text-slate-400"}>{chapter ? "已生成正文" : "未生成正文"}</span>
                                        <span className={accepted ? "rounded bg-emerald-500/15 px-2 py-1 text-emerald-200" : "rounded bg-slate-800 px-2 py-1 text-slate-400"}>{accepted ? "已接受" : "未接受"}</span>
                                        {!hasText(outline.conflict) && <span className="rounded bg-amber-500/15 px-2 py-1 text-amber-200">缺冲突</span>}
                                        {!hasText(outline.foreshadowing) && <span className="rounded bg-amber-500/15 px-2 py-1 text-amber-200">缺伏笔</span>}
                                        {!hasText(outline.hook) && <span className="rounded bg-amber-500/15 px-2 py-1 text-amber-200">缺钩子</span>}
                                        {outline.tensionLevel && <span className="rounded bg-violet-500/15 px-2 py-1 text-violet-200">张力 {outline.tensionLevel}/10</span>}
                                        {outline.coolPointType && <span className="rounded bg-cyan-500/15 px-2 py-1 text-cyan-200">{outline.coolPointType}</span>}
                                      </div>
                                    </div>
                                    <button onClick={() => startEdit(outline)} className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800">编辑</button>
                                  </div>
                                  <div className="grid gap-3 md:grid-cols-2">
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
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-5">
            <h2 className="text-base font-semibold">世界观</h2>
            {setting ? (
              <div className="mt-3 space-y-2 text-sm text-slate-300">
                <p>{setting.worldview}</p>
                {setting.powerSystem && <p><span className="text-slate-500">力量体系：</span>{setting.powerSystem}</p>}
                {setting.conflictSource && <p><span className="text-slate-500">核心冲突：</span>{setting.conflictSource}</p>}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">生成世界观后会在这里展示核心规则。</p>
            )}
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">人物</h2>
              {characters.length > 0 && (
                <button onClick={() => setShowAiCharInput(!showAiCharInput)} className="rounded bg-emerald-600 px-3 py-1 text-xs font-medium hover:bg-emerald-500">+ 添加角色</button>
              )}
            </div>
            {showAiCharInput && (
              <div className="mt-3 flex gap-2">
                <input value={aiCharRequirement} onChange={(e) => setAiCharRequirement(e.target.value)} placeholder="描述新角色需求（如：需要一个中期的魔道盟友）" className="flex-1 rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 placeholder:text-slate-600" />
                <button onClick={addCharAi} disabled={addingChar} className="rounded bg-emerald-600 px-4 py-2 text-sm font-medium hover:bg-emerald-500 disabled:bg-slate-700">{addingChar ? "生成中..." : "AI生成"}</button>
                <button onClick={() => { setShowAiCharInput(false); setAiCharRequirement("") }} className="rounded bg-slate-700 px-3 py-2 text-sm hover:bg-slate-600">取消</button>
              </div>
            )}
            {characters.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">生成人物后会展示主角和关键角色。</p>
            ) : (
              <div className="mt-3 grid gap-2">
                {characters.map((character) => (
                  <div key={character.id} className="rounded-md border border-slate-800 bg-slate-900/70 p-3">
                    {editingCharId === character.id ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-indigo-300">编辑角色</span>
                          <div className="flex gap-2">
                            <button onClick={saveEditChar} className="rounded bg-indigo-600 px-3 py-1 text-xs font-medium hover:bg-indigo-500">保存</button>
                            <button onClick={() => { setEditingCharId(null); setEditCharForm({}) }} className="rounded bg-slate-700 px-3 py-1 text-xs font-medium hover:bg-slate-600">取消</button>
                          </div>
                        </div>
                        <div className="grid gap-2 md:grid-cols-2">
                          {Object.entries(editCharForm).map(([key, val]) => (
                            <div key={key}>
                              <label className="text-xs text-slate-500">{CHAR_FIELD_LABELS[key] || key}</label>
                              <input value={val} onChange={(e) => setEditCharForm((prev) => ({ ...prev, [key]: e.target.value }))} className="w-full rounded border border-slate-700 bg-slate-800 px-2 py-1 text-sm text-slate-200" />
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="flex items-center justify-between">
                          <div className="text-sm font-medium">{character.name} <span className="text-xs text-indigo-300">{character.role}</span></div>
                          <div className="flex gap-1">
                            <button onClick={() => startEditChar(character)} className="rounded px-2 py-0.5 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-200">编辑</button>
                            <button onClick={() => deleteChar(character.id)} className="rounded px-2 py-0.5 text-xs text-red-400 hover:bg-red-900/30 hover:text-red-300">删除</button>
                          </div>
                        </div>
                        <div className="mt-1 text-xs text-slate-500">{character.goal || character.identity || "未填写目标"}</div>
                        {character.innerConflict && <div className="mt-1 text-xs text-amber-400/70">内在矛盾：{character.innerConflict}</div>}
                        {(character.motivation || character.ability || character.weakness) && (
                          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500">
                            {character.motivation && <span>动机：{character.motivation}</span>}
                            {character.ability && <span>能力：{character.ability}</span>}
                            {character.weakness && <span>弱点：{character.weakness}</span>}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
