"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { Card } from "@/components/common/Card"
import { ConfirmDialog } from "@/components/business/ConfirmDialog"
import { api } from "@/lib/api"
import type { KnowledgeEntryDto, GenreRuleDto, WritingTemplateDto, StyleCorpusDto, ExperienceRuleDto } from "@/lib/api-types"

type SubTab = "knowledge" | "genre" | "templates" | "style" | "rules"

const SUB_TABS: { key: SubTab; label: string }[] = [
  { key: "knowledge", label: "知识条目" },
  { key: "genre", label: "类型规则" },
  { key: "templates", label: "写作模板" },
  { key: "style", label: "风格样本" },
  { key: "rules", label: "经验规则" },
]

export function KnowledgePanel({ projectId }: { projectId: string }) {
  const [subTab, setSubTab] = useState<SubTab>("knowledge")
  const [knowledge, setKnowledge] = useState<KnowledgeEntryDto[]>([])
  const [genreRules, setGenreRules] = useState<GenreRuleDto[]>([])
  const [templates, setTemplates] = useState<WritingTemplateDto[]>([])
  const [styleCorpus, setStyleCorpus] = useState<StyleCorpusDto[]>([])
  const [experienceRules, setExperienceRules] = useState<ExperienceRuleDto[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [deleteTarget, setDeleteTarget] = useState<{ type: string; id: string; name: string } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [k, g, t, s, e] = await Promise.all([
        api.getKnowledge({ scope: "project" }).catch(() => []),
        api.getGenreRules().catch(() => []),
        api.getWritingTemplates().catch(() => []),
        api.getStyleCorpus().catch(() => []),
        api.getExperienceRules().catch(() => []),
      ])
      setKnowledge(k as KnowledgeEntryDto[])
      setGenreRules(g as GenreRuleDto[])
      setTemplates(t as WritingTemplateDto[])
      setStyleCorpus(s as StyleCorpusDto[])
      setExperienceRules(e as ExperienceRuleDto[])
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "加载知识数据失败")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const activeCount = (items: { isActive?: boolean }[]) => items.filter((i) => i.isActive !== false).length
  const totalCount = (items: unknown[]) => items.length

  const handleToggleActive = async (type: string, id: string, currentActive: boolean) => {
    setTogglingId(id)
    try {
      const patch = { isActive: !currentActive }
      if (type === "knowledge") await api.updateKnowledge(id, patch)
      else if (type === "genre") await api.updateGenreRule(id, patch)
      else if (type === "templates") await api.updateWritingTemplate(id, patch)
      else if (type === "style") await api.updateStyleCorpus(id, patch)
      else if (type === "rules") await api.updateExperienceRule(id, patch)
      await load()
    } catch {
      // silent
    } finally {
      setTogglingId(null)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      if (deleteTarget.type === "knowledge") await api.deleteKnowledge(deleteTarget.id)
      else if (deleteTarget.type === "genre") await api.deleteGenreRule(deleteTarget.id)
      else if (deleteTarget.type === "templates") await api.deleteWritingTemplate(deleteTarget.id)
      else if (deleteTarget.type === "style") await api.deleteStyleCorpus(deleteTarget.id)
      else if (deleteTarget.type === "rules") await api.deleteExperienceRule(deleteTarget.id)
      setDeleteTarget(null)
      await load()
    } catch {
      // silent
    } finally {
      setDeleting(false)
    }
  }

  const renderToggle = (type: string, id: string, isActive: boolean) => (
    <button
      onClick={() => handleToggleActive(type, id, isActive)}
      disabled={togglingId === id}
      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${isActive ? "bg-emerald-600" : "bg-slate-700"} ${togglingId === id ? "opacity-50" : ""}`}
    >
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${isActive ? "left-[18px]" : "left-0.5"}`} />
    </button>
  )

  const renderDeleteBtn = (type: string, id: string, name: string) => (
    <button
      onClick={() => setDeleteTarget({ type, id, name })}
      className="rounded border border-slate-700 px-2 py-0.5 text-xs text-red-300 hover:bg-red-900/30 hover:border-red-700"
    >
      删除
    </button>
  )

  return (
    <div className="grid gap-5">
      {/* Stats overview */}
      <Card title="知识库概览" desc="知识库为 AI 生成提供类型规则、写作模板、风格样本和经验规则。">
        <div className="grid gap-3 md:grid-cols-5">
          <div className="rounded-md border border-slate-800 bg-slate-900/60 p-3 text-center">
            <div className="text-2xl font-bold text-slate-100">{totalCount(knowledge)}</div>
            <div className="text-xs text-slate-500">知识条目</div>
            <div className="mt-1 text-xs text-emerald-400">{activeCount(knowledge)} 启用</div>
          </div>
          <div className="rounded-md border border-slate-800 bg-slate-900/60 p-3 text-center">
            <div className="text-2xl font-bold text-slate-100">{totalCount(genreRules)}</div>
            <div className="text-xs text-slate-500">类型规则</div>
            <div className="mt-1 text-xs text-emerald-400">{activeCount(genreRules)} 启用</div>
          </div>
          <div className="rounded-md border border-slate-800 bg-slate-900/60 p-3 text-center">
            <div className="text-2xl font-bold text-slate-100">{totalCount(templates)}</div>
            <div className="text-xs text-slate-500">写作模板</div>
            <div className="mt-1 text-xs text-emerald-400">{activeCount(templates)} 启用</div>
          </div>
          <div className="rounded-md border border-slate-800 bg-slate-900/60 p-3 text-center">
            <div className="text-2xl font-bold text-slate-100">{totalCount(styleCorpus)}</div>
            <div className="text-xs text-slate-500">风格样本</div>
            <div className="mt-1 text-xs text-emerald-400">{activeCount(styleCorpus)} 启用</div>
          </div>
          <div className="rounded-md border border-slate-800 bg-slate-900/60 p-3 text-center">
            <div className="text-2xl font-bold text-slate-100">{totalCount(experienceRules)}</div>
            <div className="text-xs text-slate-500">经验规则</div>
            <div className="mt-1 text-xs text-emerald-400">{activeCount(experienceRules)} 启用</div>
          </div>
        </div>
      </Card>

      {/* Sub-tab navigation */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {SUB_TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setSubTab(tab.key)}
            className={`shrink-0 rounded-md px-3 py-1.5 text-sm transition-colors ${
              subTab === tab.key
                ? "bg-slate-700 text-slate-100"
                : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-md border border-red-800 bg-red-900/20 p-3 text-sm text-red-400">
          {error}
          <button onClick={load} className="ml-2 underline">重试</button>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="py-8 text-center text-sm text-slate-500">加载中…</div>
      )}

      {/* Content */}
      {!loading && subTab === "knowledge" && (
        <Card title="知识条目" desc="项目级知识条目，包括世界设定、人物禁忌、阶段目标等。">
          {knowledge.length === 0 ? (
            <div className="py-6 text-center text-sm text-slate-500">
              暂无项目级知识条目。
              <Link href="/knowledge" className="ml-1 text-blue-400 underline">前往知识库添加</Link>
            </div>
          ) : (
            <div className="space-y-2">
              {knowledge.map((entry) => (
                <div key={entry.id} className={`rounded-md border p-3 text-sm ${entry.isActive ? "border-slate-800 bg-slate-900/60" : "border-slate-800/50 bg-slate-900/30 opacity-50"}`}>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-100">{entry.title}</span>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">{entry.category}</span>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">{entry.scope}</span>
                    <div className="ml-auto flex items-center gap-2">
                      {renderToggle("knowledge", entry.id, entry.isActive)}
                      {renderDeleteBtn("knowledge", entry.id, entry.title)}
                    </div>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-slate-400">{entry.content}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {!loading && subTab === "genre" && (
        <Card title="类型规则" desc="按小说类型定义的写作规则，如玄幻的升级体系、都市的情感节奏等。">
          {genreRules.length === 0 ? (
            <div className="py-6 text-center text-sm text-slate-500">
              暂无类型规则。
              <Link href="/knowledge" className="ml-1 text-blue-400 underline">前往知识库添加</Link>
            </div>
          ) : (
            <div className="space-y-2">
              {genreRules.map((rule) => (
                <div key={rule.id} className={`rounded-md border p-3 text-sm ${rule.isActive ? "border-slate-800 bg-slate-900/60" : "border-slate-800/50 bg-slate-900/30 opacity-50"}`}>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-100">{rule.title}</span>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">{rule.genre}</span>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">{rule.ruleType}</span>
                    <div className="ml-auto flex items-center gap-2">
                      {renderToggle("genre", rule.id, rule.isActive)}
                      {renderDeleteBtn("genre", rule.id, rule.title)}
                    </div>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-slate-400">{rule.content}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {!loading && subTab === "templates" && (
        <Card title="写作模板" desc="预定义的章节结构模板，如高潮章、转折章、日常章等。">
          {templates.length === 0 ? (
            <div className="py-6 text-center text-sm text-slate-500">
              暂无写作模板。
              <Link href="/knowledge" className="ml-1 text-blue-400 underline">前往知识库添加</Link>
            </div>
          ) : (
            <div className="space-y-2">
              {templates.map((tpl) => (
                <div key={tpl.id} className={`rounded-md border p-3 text-sm ${tpl.isActive ? "border-slate-800 bg-slate-900/60" : "border-slate-800/50 bg-slate-900/30 opacity-50"}`}>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-100">{tpl.name}</span>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">{tpl.templateType}</span>
                    {tpl.genre && <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">{tpl.genre}</span>}
                    <div className="ml-auto flex items-center gap-2">
                      {renderToggle("templates", tpl.id, tpl.isActive)}
                      {renderDeleteBtn("templates", tpl.id, tpl.name)}
                    </div>
                  </div>
                  <p className="mt-1.5 text-slate-400">{tpl.description}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {!loading && subTab === "style" && (
        <Card title="风格样本" desc="参考风格文本样本，帮助 AI 模仿特定写作风格。">
          {styleCorpus.length === 0 ? (
            <div className="py-6 text-center text-sm text-slate-500">
              暂无风格样本。
              <Link href="/knowledge" className="ml-1 text-blue-400 underline">前往知识库添加</Link>
            </div>
          ) : (
            <div className="space-y-2">
              {styleCorpus.map((corpus) => (
                <div key={corpus.id} className={`rounded-md border p-3 text-sm ${corpus.isActive ? "border-slate-800 bg-slate-900/60" : "border-slate-800/50 bg-slate-900/30 opacity-50"}`}>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-100">{corpus.styleName}</span>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">{corpus.contentType}</span>
                    {corpus.genre && <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">{corpus.genre}</span>}
                    <div className="ml-auto flex items-center gap-2">
                      {renderToggle("style", corpus.id, corpus.isActive)}
                      {renderDeleteBtn("style", corpus.id, corpus.styleName)}
                    </div>
                  </div>
                  <p className="mt-1.5 line-clamp-3 text-slate-400">{corpus.sampleText}</p>
                  {corpus.styleNotes && <p className="mt-1 text-xs text-slate-500">备注：{corpus.styleNotes}</p>}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {!loading && subTab === "rules" && (
        <Card title="经验规则" desc="从历史生成中总结的经验规则，用于指导后续章节生成。">
          {experienceRules.length === 0 ? (
            <div className="py-6 text-center text-sm text-slate-500">
              暂无经验规则。接受章节后系统会自动积累。
            </div>
          ) : (
            <div className="space-y-2">
              {experienceRules.map((rule) => (
                <div key={rule.id} className={`rounded-md border p-3 text-sm ${rule.isActive ? "border-slate-800 bg-slate-900/60" : "border-slate-800/50 bg-slate-900/30 opacity-50"}`}>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-100">{rule.ruleName}</span>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">{rule.ruleCategory}</span>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">{rule.applyStage}</span>
                    {rule.genre && <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">{rule.genre}</span>}
                    <div className="ml-auto flex items-center gap-2">
                      {renderToggle("rules", rule.id, rule.isActive)}
                      {renderDeleteBtn("rules", rule.id, rule.ruleName)}
                    </div>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-slate-400">{rule.content}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Quick actions */}
      <Card title="操作">
        <div className="grid gap-2 sm:grid-cols-2">
          <Link href="/knowledge" className="rounded-md bg-indigo-500 px-4 py-2 text-center text-sm text-white hover:bg-indigo-400">
            打开知识库管理
          </Link>
          <Link href={`/projects/${projectId}/outline`} className="rounded-md border border-slate-700 px-4 py-2 text-center text-sm text-slate-100 hover:bg-slate-900">
            编辑大纲缺项
          </Link>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          知识库不是越多越好。优先补会影响后续连续性的内容：主线规则、人物不能做什么、伏笔回收计划、阶段目标、风格样本。
        </p>
      </Card>

      {/* Delete confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="删除确认"
        description={deleteTarget ? `确认删除「${deleteTarget.name}」？此操作不可撤销。` : ""}
        variant="destructive"
        confirmLabel="删除"
        onConfirm={handleDelete}
      />
    </div>
  )
}
