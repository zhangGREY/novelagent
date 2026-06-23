"use client"

import type { FormEvent } from "react"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { AppShell } from "@/components/layout/AppShell"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ChipSelect } from "@/components/business/ChipSelect"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { useCreateProject } from "@/lib/hooks"
import { Sparkles, ChevronDown, Wand2 } from "lucide-react"
import { cn } from "@/lib/cn"
import { api } from "@/lib/api"
import type { QualityRunDto } from "@/lib/api-types"

const GENRES = ["玄幻", "仙侠", "都市", "科幻", "悬疑", "历史", "末世", "自定义"]
const STYLES = ["热血爽文", "权谋成长", "黑暗复仇", "轻松搞笑", "群像史诗", "自定义"]
const LENGTHS = ["短篇", "中篇", "长篇", "系列文"]
const EMOTIONAL_TONES = ["热血励志", "黑暗压抑", "轻松治愈", "悬疑紧张"]
const PACING_PREFERENCES = ["快节奏爽文", "慢热铺垫", "悬疑反转", "日常温馨"]
const MORAL_ALIGNMENTS = ["正派热血", "亦正亦邪", "反派崛起", "灰色生存"]
const RELATIONSHIP_FOCUSES = ["无CP专注事业", "1v1感情线", "群像友情", "师徒传承"]

export default function HomePage() {
  const router = useRouter()
  const createProject = useCreateProject()

  const [title, setTitle] = useState("")
  const [genre, setGenre] = useState("玄幻")
  const [customGenre, setCustomGenre] = useState("")
  const [style, setStyle] = useState("热血爽文")
  const [customStyle, setCustomStyle] = useState("")
  const [lengthType, setLengthType] = useState("长篇")
  const [seed, setSeed] = useState("")
  const [error, setError] = useState("")
  const [activeRuns, setActiveRuns] = useState<Array<QualityRunDto & { project?: { title?: string } }>>([])

  // Preferences (optional, collapsible)
  const [preferencesOpen, setPreferencesOpen] = useState(false)
  const [preferredTropes, setPreferredTropes] = useState("")
  const [avoidedTropes, setAvoidedTropes] = useState("")
  const [emotionalTone, setEmotionalTone] = useState("")
  const [pacingPreference, setPacingPreference] = useState("")
  const [moralAlignment, setMoralAlignment] = useState("")
  const [relationshipFocus, setRelationshipFocus] = useState("")
  const [contentWarnings, setContentWarnings] = useState("")

  const canCreate = Boolean(title.trim()) && !createProject.isPending

  useEffect(() => {
    let cancelled = false
    const loadActiveRuns = () => {
      api.getActiveQualityRuns()
        .then((runs) => { if (!cancelled) setActiveRuns(runs) })
        .catch(() => { /* optional discovery surface */ })
    }
    loadActiveRuns()
    const timer = setInterval(loadActiveRuns, 3000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [])

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")

    const finalTitle = title.trim()
    const finalGenre = genre === "自定义" ? customGenre.trim() : genre
    const finalStyle = style === "自定义" ? customStyle.trim() : style

    if (!finalTitle) { setError("请填写项目名称"); return }
    if (!finalGenre || !finalStyle) { setError("请填写题材和风格"); return }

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

    try {
      const project = await createProject.mutateAsync({
        title: finalTitle,
        genre: finalGenre,
        style: finalStyle,
        lengthType,
        userSeedPrompt: seed.trim() || undefined,
        preferences: Object.keys(preferences).length > 0 ? preferences : undefined,
      })
      router.push('/projects/' + project.id)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "创建项目失败")
    }
  }

  return (
    <AppShell>
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="w-full max-w-lg space-y-6">
          {/* Hero */}
          <div className="text-center space-y-3">
            <div className="inline-flex items-center justify-center h-16 w-16 rounded-2xl bg-primary/15 shadow-lg shadow-primary/20 mb-2">
              <Sparkles className="h-8 w-8 text-primary" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight">
              <span className="gradient-text">小说主创</span> Agent
            </h1>
            <p className="text-muted-foreground">
              AI 驱动的长篇小说自动创作引擎，填写项目信息后进入工作台
            </p>
          </div>

          {activeRuns.length > 0 && (
            <Card className="border-primary/30 bg-primary/5">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">进行中 / 待恢复的质量任务</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {activeRuns.map((run) => (
                  <button
                    type="button"
                    key={run.id}
                    className="flex w-full items-center justify-between rounded-lg border bg-card/70 p-3 text-left hover:bg-accent/50"
                    onClick={() => router.push(`/projects/${run.projectId}/chapters/${run.chapterNo}`)}
                  >
                    <div>
                      <div className="text-sm font-medium">{run.project?.title || "未命名项目"} · 第 {run.chapterNo} 章</div>
                      <div className="text-xs text-muted-foreground">{run.status} · {run.callCount}/{run.callBudget} 次调用</div>
                    </div>
                    <span className="text-sm text-primary">继续 →</span>
                  </button>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Create Form */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 text-base">
                <Wand2 className="h-4 w-4 text-primary" />
                创建新项目
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="space-y-5">
                {/* Title */}
                <div className="space-y-2">
                  <Label htmlFor="project-title">
                    项目名称 <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="project-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    placeholder="例如：深渊丹帝"
                  />
                </div>

                {/* Genre */}
                <div className="space-y-2">
                  <Label>题材</Label>
                  <ChipSelect options={GENRES} value={genre} onChange={setGenre} />
                  {genre === "自定义" && (
                    <Input
                      value={customGenre}
                      onChange={(e) => setCustomGenre(e.target.value)}
                      required
                      placeholder="输入自定义题材"
                      className="mt-2"
                    />
                  )}
                </div>

                {/* Style */}
                <div className="space-y-2">
                  <Label>风格</Label>
                  <ChipSelect options={STYLES} value={style} onChange={setStyle} />
                  {style === "自定义" && (
                    <Input
                      value={customStyle}
                      onChange={(e) => setCustomStyle(e.target.value)}
                      required
                      placeholder="输入自定义风格"
                      className="mt-2"
                    />
                  )}
                </div>

                {/* Length */}
                <div className="space-y-2">
                  <Label>篇幅</Label>
                  <ChipSelect options={LENGTHS} value={lengthType} onChange={setLengthType} size="sm" />
                </div>

                {/* Seed */}
                <div className="space-y-2">
                  <Label>灵感 <span className="text-muted-foreground font-normal">(可选)</span></Label>
                  <Input
                    value={seed}
                    onChange={(e) => setSeed(e.target.value)}
                    placeholder="例如：废柴少年觉醒上古龙魂"
                  />
                </div>

                {/* Preferences (collapsible) */}
                <Collapsible open={preferencesOpen} onOpenChange={setPreferencesOpen}>
                  <CollapsibleTrigger className="flex w-full items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-colors">
                    <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", preferencesOpen && "rotate-180")} />
                    个人创作诉求（可选）
                  </CollapsibleTrigger>
                  <CollapsibleContent className="mt-4 space-y-4">
                    <div className="space-y-2">
                      <Label>喜欢的套路</Label>
                      <Input
                        value={preferredTropes}
                        onChange={(e) => setPreferredTropes(e.target.value)}
                        placeholder="逗号分隔，例如：废柴逆袭，身份反转，系统流"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>排斥的套路</Label>
                      <Input
                        value={avoidedTropes}
                        onChange={(e) => setAvoidedTropes(e.target.value)}
                        placeholder="逗号分隔，例如：后宫，虐主，绿帽"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>情感基调</Label>
                      <ChipSelect options={EMOTIONAL_TONES} value={emotionalTone} onChange={(v) => setEmotionalTone(emotionalTone === v ? "" : v)} size="sm" />
                    </div>
                    <div className="space-y-2">
                      <Label>节奏偏好</Label>
                      <ChipSelect options={PACING_PREFERENCES} value={pacingPreference} onChange={(v) => setPacingPreference(pacingPreference === v ? "" : v)} size="sm" />
                    </div>
                    <div className="space-y-2">
                      <Label>主角道德立场</Label>
                      <ChipSelect options={MORAL_ALIGNMENTS} value={moralAlignment} onChange={(v) => setMoralAlignment(moralAlignment === v ? "" : v)} size="sm" />
                    </div>
                    <div className="space-y-2">
                      <Label>关系线侧重</Label>
                      <ChipSelect options={RELATIONSHIP_FOCUSES} value={relationshipFocus} onChange={(v) => setRelationshipFocus(relationshipFocus === v ? "" : v)} size="sm" />
                    </div>
                    <div className="space-y-2">
                      <Label>内容禁区</Label>
                      <Input
                        value={contentWarnings}
                        onChange={(e) => setContentWarnings(e.target.value)}
                        placeholder="逗号分隔，例如：血腥暴力，降智反派"
                      />
                    </div>
                  </CollapsibleContent>
                </Collapsible>

                {/* Error */}
                {error && (
                  <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                    {error}
                  </div>
                )}

                {/* Submit */}
                <Button
                  type="submit"
                  variant="glow"
                  size="xl"
                  className="w-full"
                  disabled={!canCreate}
                  loading={createProject.isPending}
                >
                  {createProject.isPending ? "创建中..." : "创建项目"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  )
}
