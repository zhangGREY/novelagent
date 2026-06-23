"use client"

import { useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { useProjectId } from "@/lib/spa-params"
import { useConcepts, useGenerateConcepts, useSelectConcept, useResetToStage, useConstraints } from "@/lib/hooks"
import { api, apiFetch } from "@/lib/api"
import { AppShell } from "@/components/layout/AppShell"
import { StatusBadge } from "@/components/business/StatusBadge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ErrorAlert } from "@/components/business/ErrorAlert"
import { PageLoading } from "@/components/business/LoadingOverlay"
import { ConfirmDialog } from "@/components/business/ConfirmDialog"
import { Separator } from "@/components/ui/separator"
import {
  Sparkles, CheckCircle2, Users, Target, Zap, AlertTriangle,
  RefreshCw, ArrowRight, Tag, Star, Shield, Plus, Trash2, Pencil, X, Check,
} from "lucide-react"
import type { Constraint } from "@/lib/api-types"

const QUICK_CONSTRAINTS = ["不要系统流", "主角更狠一点", "节奏更快", "减少感情线", "反派更有压迫感"]

const CONSTRAINT_TYPE_LABELS: Record<string, string> = {
  style: "风格",
  plot: "情节",
  character: "人物",
  world: "世界观",
  tone: "基调",
  other: "其他",
}

export default function ConceptsPage() {
  const id = useProjectId()
  const router = useRouter()
  const { data: concepts, isLoading, error, refetch } = useConcepts(id)
  const generateMutation = useGenerateConcepts(id)
  const selectMutation = useSelectConcept(id)
  const resetMutation = useResetToStage(id)
  const { data: constraintsData, refetch: refetchConstraints } = useConstraints(id)
  const constraints = constraintsData || []

  const [regenerateConfirm, setRegenerateConfirm] = useState(false)
  const [resetConfirm, setResetConfirm] = useState(false)
  const [customConstraint, setCustomConstraint] = useState("")
  const [customType, setCustomType] = useState("style")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingContent, setEditingContent] = useState("")
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [constraintError, setConstraintError] = useState("")

  const handleGenerate = async () => {
    // If concepts exist, reset to INIT first
    if (concepts && concepts.length > 0) {
      await resetMutation.mutateAsync("INIT")
    }
    await generateMutation.mutateAsync()
    refetch()
  }

  const handleSelect = async (conceptId: string) => {
    await selectMutation.mutateAsync(conceptId)
    router.push("/projects/" + id + "/outline")
  }

  const handleAddConstraint = async (content: string, constraintType = "style") => {
    setConstraintError("")
    try {
      await api.addConstraint(id, { constraintType, content })
      await refetchConstraints()
    } catch (err: unknown) {
      setConstraintError(err instanceof Error ? err.message : "添加约束失败")
    }
  }

  const handleAddCustomConstraint = async () => {
    const content = customConstraint.trim()
    if (!content) return
    await handleAddConstraint(content, customType)
    setCustomConstraint("")
  }

  const handleToggleActive = async (constraint: Constraint) => {
    setConstraintError("")
    try {
      await api.updateConstraint(id, constraint.id, { isActive: !constraint.isActive })
      await refetchConstraints()
    } catch (err: unknown) {
      setConstraintError(err instanceof Error ? err.message : "更新约束失败")
    }
  }

  const handleStartEdit = (constraint: Constraint) => {
    setEditingId(constraint.id)
    setEditingContent(constraint.content)
  }

  const handleSaveEdit = async () => {
    if (!editingId) return
    const content = editingContent.trim()
    if (!content) return
    setConstraintError("")
    try {
      await api.updateConstraint(id, editingId, { content })
      setEditingId(null)
      setEditingContent("")
      await refetchConstraints()
    } catch (err: unknown) {
      setConstraintError(err instanceof Error ? err.message : "更新约束失败")
    }
  }

  const handleCancelEdit = () => {
    setEditingId(null)
    setEditingContent("")
  }

  const handleDeleteConstraint = async (constraintId: string) => {
    setConstraintError("")
    try {
      await api.deleteConstraint(id, constraintId)
      setDeleteConfirmId(null)
      await refetchConstraints()
    } catch (err: unknown) {
      setConstraintError(err instanceof Error ? err.message : "删除约束失败")
    }
  }

  const handleResetToConcepts = async () => {
    await resetMutation.mutateAsync("CONCEPT_GENERATED")
    refetch()
  }

  if (isLoading) {
    return (
      <AppShell projectId={id}>
        <PageLoading />
      </AppShell>
    )
  }

  const conceptList = concepts || []
  const isGenerating = generateMutation.isPending || resetMutation.isPending

  return (
    <AppShell projectId={id}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">选择创意方案</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              AI 已为你构思了多个故事方向，选择最心仪的一个开始创作
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => router.push("/projects/" + id)}>
            返回项目
          </Button>
        </div>

        {/* Error */}
        {(error || generateMutation.error || selectMutation.error || resetMutation.error) && (
          <ErrorAlert
            message={(error || generateMutation.error || selectMutation.error || resetMutation.error)?.message || "操作失败"}
            onRetry={() => refetch()}
          />
        )}

        {/* Constraint error */}
        {constraintError && (
          <ErrorAlert message={constraintError} onRetry={() => setConstraintError("")} />
        )}

        {/* Empty state - no concepts yet */}
        {conceptList.length === 0 && !isGenerating && (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-16">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
                <Sparkles className="h-8 w-8 text-primary" />
              </div>
              <p className="mb-1 text-lg font-medium">还没有创意方案</p>
              <p className="mb-6 text-sm text-muted-foreground">让 AI 帮你构思几个不同方向的故事创意</p>
              <Button onClick={handleGenerate} loading={isGenerating}>
                <Sparkles className="mr-1.5 h-4 w-4" />
                生成创意方案
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Generating state */}
        {isGenerating && conceptList.length === 0 && (
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="flex items-center gap-3 py-8">
              <Sparkles className="h-6 w-6 animate-pulse text-primary" />
              <div>
                <p className="font-medium text-primary">AI 正在构思创意方案...</p>
                <p className="text-sm text-muted-foreground">通常需要 10-30 秒</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Concepts list */}
        {conceptList.length > 0 && (
          <div className="grid gap-4">
            {conceptList.map((c, i) => (
              <Card key={c.id} className="group transition-all duration-200 hover:border-primary/30 hover:shadow-lg">
                <CardContent className="p-5">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                          {i + 1}
                        </span>
                        <h2 className="text-lg font-bold">{c.title}</h2>
                      </div>
                      {c.sellingPoint && (
                        <Badge variant="purple" className="mt-1.5">{c.sellingPoint}</Badge>
                      )}
                    </div>
                  </div>

                  <p className="mb-2 text-sm leading-relaxed text-foreground/90">{c.logline}</p>
                  <p className="mb-4 text-sm text-muted-foreground">{c.summary}</p>

                  <div className="mb-4 grid grid-cols-2 gap-2 text-xs">
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Users className="h-3 w-3" />
                      <span>主角：{c.protagonistName || "—"}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Zap className="h-3 w-3" />
                      <span>金手指：{c.goldenFinger || "—"}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Target className="h-3 w-3" />
                      <span>核心冲突：{c.mainConflict || "—"}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Shield className="h-3 w-3" />
                      <span>节奏：{c.rhythm || "—"}</span>
                    </div>
                  </div>

                  {c.recommendedReason && (
                    <div className="mb-3 flex items-start gap-1.5 rounded-md bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
                      <Star className="mt-0.5 h-3 w-3 shrink-0" />
                      <span>推荐：{c.recommendedReason}</span>
                    </div>
                  )}

                  <div className="mb-4 flex flex-wrap gap-1.5">
                    {c.targetAudience && (
                      <Badge variant="secondary">{c.targetAudience}</Badge>
                    )}
                    {c.differentiation && (
                      <Badge variant="success">{c.differentiation}</Badge>
                    )}
                    {Array.isArray(c.riskFlags) && c.riskFlags.length > 0 && c.riskFlags.map((flag: string) => (
                      <Badge key={flag} variant="danger">
                        <AlertTriangle className="mr-1 h-3 w-3" />
                        {flag}
                      </Badge>
                    ))}
                  </div>

                  <Button
                    className="w-full"
                    loading={selectMutation.isPending}
                    onClick={() => handleSelect(c.id)}
                  >
                    <CheckCircle2 className="mr-1.5 h-4 w-4" />
                    使用这个方案
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Constraint management */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">约束管理</CardTitle>
            <CardDescription>添加、编辑或删除约束，让 AI 更贴近你的想法。重新生成创意方案后约束生效。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Existing constraints list */}
            {constraints.length > 0 && (
              <div className="space-y-2">
                {constraints.map((c) => (
                  <div
                    key={c.id}
                    className={`flex items-center gap-2 rounded-md border p-2.5 text-sm transition-colors ${
                      c.isActive ? "border-slate-700 bg-slate-900/60" : "border-slate-800 bg-slate-900/30 opacity-50"
                    }`}
                  >
                    {/* Active toggle */}
                    <button
                      onClick={() => handleToggleActive(c)}
                      className={`flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                        c.isActive ? "bg-emerald-600" : "bg-slate-700"
                      }`}
                      title={c.isActive ? "点击停用" : "点击启用"}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                          c.isActive ? "translate-x-4" : "translate-x-0.5"
                        }`}
                      />
                    </button>

                    {/* Type badge */}
                    <Badge variant="outline" className="shrink-0 text-xs">
                      {CONSTRAINT_TYPE_LABELS[c.constraintType] || c.constraintType}
                    </Badge>

                    {/* Content — editable or display */}
                    {editingId === c.id ? (
                      <div className="flex flex-1 items-center gap-1.5">
                        <input
                          type="text"
                          value={editingContent}
                          onChange={(e) => setEditingContent(e.target.value)}
                          className="flex-1 rounded border border-slate-600 bg-slate-800 px-2 py-1 text-sm text-slate-100 outline-none focus:border-blue-500"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleSaveEdit()
                            if (e.key === "Escape") handleCancelEdit()
                          }}
                          autoFocus
                        />
                        <button onClick={handleSaveEdit} className="rounded p-1 text-emerald-400 hover:bg-slate-800">
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button onClick={handleCancelEdit} className="rounded p-1 text-slate-400 hover:bg-slate-800">
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className={`flex-1 ${c.isActive ? "text-slate-200" : "text-slate-500 line-through"}`}>
                        {c.content}
                      </span>
                    )}

                    {/* Action buttons */}
                    {editingId !== c.id && (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          onClick={() => handleStartEdit(c)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                          title="编辑"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteConfirmId(c.id)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-red-400"
                          title="删除"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <Separator />

            {/* Custom constraint input */}
            <div className="flex gap-2">
              <select
                value={customType}
                onChange={(e) => setCustomType(e.target.value)}
                className="shrink-0 rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-sm text-slate-200 outline-none focus:border-blue-500"
              >
                {Object.entries(CONSTRAINT_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              <input
                type="text"
                value={customConstraint}
                onChange={(e) => setCustomConstraint(e.target.value)}
                placeholder="输入自定义约束…"
                className="flex-1 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-200 placeholder:text-slate-500 outline-none focus:border-blue-500"
                onKeyDown={(e) => { if (e.key === "Enter") handleAddCustomConstraint() }}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={handleAddCustomConstraint}
                disabled={!customConstraint.trim()}
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                添加
              </Button>
            </div>

            {/* Quick constraints */}
            <div>
              <div className="mb-2 text-xs text-muted-foreground">快捷添加：</div>
              <div className="flex flex-wrap gap-2">
                {QUICK_CONSTRAINTS.map((c) => (
                  <Button
                    key={c}
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => handleAddConstraint(c)}
                  >
                    <Tag className="mr-1 h-3 w-3" />
                    {c}
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Regenerate / Reset buttons */}
        {conceptList.length > 0 && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setRegenerateConfirm(true)}
              disabled={isGenerating}
            >
              <RefreshCw className="mr-1.5 h-4 w-4" />
              重新生成创意方案
            </Button>
            <Button
              variant="ghost"
              className="flex-1 text-warning"
              onClick={() => setResetConfirm(true)}
              disabled={isGenerating}
            >
              更换概念（回退到选择阶段）
            </Button>
          </div>
        )}
      </div>

      {/* Regenerate confirm */}
      <ConfirmDialog
        open={regenerateConfirm}
        onOpenChange={setRegenerateConfirm}
        title="重新生成创意方案"
        description="重新生成将清除已选概念和所有下游设定，此操作不可撤销。"
        variant="warning"
        confirmLabel="确认重新生成"
        onConfirm={() => { handleGenerate(); setRegenerateConfirm(false) }}
      />

      {/* Reset to concepts confirm */}
      <ConfirmDialog
        open={resetConfirm}
        onOpenChange={setResetConfirm}
        title="回退到创意选择"
        description="回退将清除当前世界观、人物和大纲数据。"
        variant="warning"
        confirmLabel="确认回退"
        onConfirm={() => { handleResetToConcepts(); setResetConfirm(false) }}
      />

      {/* Delete constraint confirm */}
      <ConfirmDialog
        open={!!deleteConfirmId}
        onOpenChange={(open) => { if (!open) setDeleteConfirmId(null) }}
        title="删除约束"
        description="确定要删除此约束吗？此操作不可撤销。"
        variant="destructive"
        confirmLabel="确认删除"
        onConfirm={() => { if (deleteConfirmId) handleDeleteConstraint(deleteConfirmId) }}
      />
    </AppShell>
  )
}
