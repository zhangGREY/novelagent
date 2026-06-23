"use client"

import { useEffect, useRef } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { api, apiFetch } from "@/lib/api"
import { toast } from "sonner"
import type { ProjectStatus, ResetTargetStage } from "@novel-agent/shared"

// ===== Query Keys =====
export const keys = {
  projects: ["projects"] as const,
  project: (id: string) => ["projects", id] as const,
  dashboard: (id: string) => ["projects", id, "dashboard"] as const,
  chapters: (id: string) => ["projects", id, "chapters"] as const,
  chapter: (id: string, no: number) => ["projects", id, "chapters", no] as const,
  chapterReviewState: (id: string, no: number) => ["projects", id, "chapters", no, "review-state"] as const,
  concepts: (id: string) => ["projects", id, "concepts"] as const,
  setting: (id: string) => ["projects", id, "setting"] as const,
  characters: (id: string) => ["projects", id, "characters"] as const,
  outlines: (id: string) => ["projects", id, "outlines"] as const,
  summaries: (id: string) => ["projects", id, "summaries"] as const,
  events: (id: string) => ["projects", id, "events"] as const,
  characterStates: (id: string) => ["projects", id, "character-states"] as const,
  foreshadowing: (id: string) => ["projects", id, "foreshadowing"] as const,
  temporalState: (id: string) => ["projects", id, "temporal-state"] as const,
  eventLogs: (id: string) => ["projects", id, "event-logs"] as const,
  snapshots: (id: string) => ["projects", id, "snapshots"] as const,
  chapterVersions: (id: string, no: number) => ["projects", id, "chapters", no, "versions"] as const,
  liveStateCache: (id: string) => ["projects", id, "live-state-cache"] as const,
  experienceEvaluations: (id: string) => ["projects", id, "experience-evaluations"] as const,
  tensionCurve: (id: string) => ["projects", id, "tension-curve"] as const,
  scenePlans: (id: string, no: number) => ["projects", id, "chapters", no, "scene-plans"] as const,
  sceneDrafts: (id: string, no: number) => ["projects", id, "chapters", no, "scene-drafts"] as const,
  sceneLoopRuns: (id: string, no: number) => ["projects", id, "chapters", no, "scene-loop-runs"] as const,
  sceneComposition: (id: string, no: number) => ["projects", id, "chapters", no, "scene-composition"] as const,
  logs: (id: string) => ["projects", id, "logs"] as const,
  constraints: (id: string) => ["projects", id, "constraints"] as const,
  allowedActions: (id: string) => ["projects", id, "allowed-actions"] as const,
  llmSettings: ["llm-settings"] as const,
  knowledge: ["knowledge"] as const,
  genreRules: ["genre-rules"] as const,
  writingTemplates: ["writing-templates"] as const,
  styleCorpus: ["style-corpus"] as const,
  experienceRules: ["experience-rules"] as const,
}

// ===== Project Queries =====
export function useProjects() {
  return useQuery({ queryKey: keys.projects, queryFn: () => api.listProjects() })
}

export function useProject(id: string) {
  return useQuery({ queryKey: keys.project(id), queryFn: () => api.getProject(id), enabled: !!id })
}

export function useDashboard(id: string) {
  return useQuery({ queryKey: keys.dashboard(id), queryFn: () => api.getProjectDashboard(id), enabled: !!id })
}

export function useChapters(id: string) {
  return useQuery({ queryKey: keys.chapters(id), queryFn: () => api.getChapters(id), enabled: !!id })
}

export function useChapter(id: string, chapterNo: number) {
  return useQuery({
    queryKey: keys.chapter(id, chapterNo),
    queryFn: () => api.getChapter(id, chapterNo),
    enabled: !!id && chapterNo > 0,
  })
}

export function useChapterReviewState(id: string, chapterNo: number) {
  return useQuery({
    queryKey: keys.chapterReviewState(id, chapterNo),
    queryFn: () => api.getChapterReviewState(id, chapterNo),
    enabled: !!id && chapterNo > 0,
  })
}

export function useConcepts(id: string) {
  return useQuery({ queryKey: keys.concepts(id), queryFn: () => api.getConcepts(id), enabled: !!id })
}

export function useSetting(id: string) {
  return useQuery({ queryKey: keys.setting(id), queryFn: () => api.getSetting(id), enabled: !!id })
}

export function useCharacters(id: string) {
  return useQuery({ queryKey: keys.characters(id), queryFn: () => api.getCharacters(id), enabled: !!id })
}

export function useOutlines(id: string) {
  return useQuery({ queryKey: keys.outlines(id), queryFn: () => api.getOutlines(id), enabled: !!id })
}

export function useSummaries(id: string) {
  return useQuery({ queryKey: keys.summaries(id), queryFn: () => api.getSummaries(id), enabled: !!id })
}

export function useEvents(id: string) {
  return useQuery({ queryKey: keys.events(id), queryFn: () => api.getEvents(id), enabled: !!id })
}

export function useCharacterStates(id: string) {
  return useQuery({ queryKey: keys.characterStates(id), queryFn: () => api.getCharacterStates(id), enabled: !!id })
}

export function useForeshadowing(id: string) {
  return useQuery({ queryKey: keys.foreshadowing(id), queryFn: () => api.getForeshadowing(id), enabled: !!id })
}

export function useExperienceEvaluations(id: string) {
  return useQuery({ queryKey: keys.experienceEvaluations(id), queryFn: () => api.getExperienceEvaluations(id), enabled: !!id })
}

export function useTensionCurve(id: string) {
  return useQuery({ queryKey: keys.tensionCurve(id), queryFn: () => api.getTensionCurve(id), enabled: !!id })
}

export function useChapterVersions(id: string, chapterNo: number) {
  return useQuery({
    queryKey: keys.chapterVersions(id, chapterNo),
    queryFn: () => api.getChapterVersions(id, chapterNo),
    enabled: !!id && chapterNo > 0,
  })
}

export function useAllowedActions(id: string) {
  return useQuery({ queryKey: keys.allowedActions(id), queryFn: () => api.getAllowedActions(id), enabled: !!id })
}

export function useLogs(id: string) {
  return useQuery({ queryKey: keys.logs(id), queryFn: () => api.getLogs(id), enabled: !!id })
}

export function useConstraints(id: string) {
  return useQuery({ queryKey: keys.constraints(id), queryFn: () => api.getConstraints(id), enabled: !!id })
}

// ===== LLM Settings =====
export function useLLMSettings() {
  return useQuery({ queryKey: keys.llmSettings, queryFn: () => api.getLLMSettings() })
}

// ===== Knowledge =====
export function useKnowledge(filters?: { scope?: string; category?: string }) {
  return useQuery({ queryKey: [...keys.knowledge, filters], queryFn: () => api.getKnowledge(filters) })
}

export function useGenreRules(filters?: { genre?: string }) {
  return useQuery({ queryKey: [...keys.genreRules, filters], queryFn: () => api.getGenreRules(filters) })
}

export function useWritingTemplates(filters?: { genre?: string }) {
  return useQuery({ queryKey: [...keys.writingTemplates, filters], queryFn: () => api.getWritingTemplates(filters) })
}

export function useStyleCorpus(filters?: { genre?: string }) {
  return useQuery({ queryKey: [...keys.styleCorpus, filters], queryFn: () => api.getStyleCorpus(filters) })
}

export function useExperienceRules(filters?: { genre?: string }) {
  return useQuery({ queryKey: [...keys.experienceRules, filters], queryFn: () => api.getExperienceRules(filters) })
}

// ===== Mutations with auto-invalidation =====
const qc = () => useQueryClient()

export function useCreateProject() {
  const queryClient = qc()
  return useMutation({
    mutationFn: (input: Parameters<typeof api.createProject>[0]) => api.createProject(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.projects })
      toast.success("项目创建成功")
    },
    onError: (err: Error) => toast.error(err.message || "创建项目失败"),
  })
}

export function useGenerateConcepts(id: string) {
  const queryClient = qc()
  return useMutation({
    mutationFn: () => api.generateConcepts(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.concepts(id) })
      queryClient.invalidateQueries({ queryKey: keys.dashboard(id) })
      toast.success("创意方案生成完成")
    },
    onError: (err: Error) => toast.error(err.message || "生成创意方案失败"),
  })
}

export function useSelectConcept(id: string) {
  const queryClient = qc()
  return useMutation({
    mutationFn: (conceptId: string) => api.selectConcept(id, conceptId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.concepts(id) })
      queryClient.invalidateQueries({ queryKey: keys.dashboard(id) })
      toast.success("创意方案已选择")
    },
    onError: (err: Error) => toast.error(err.message || "选择创意方案失败"),
  })
}

export function useGenerateSetting(id: string) {
  const queryClient = qc()
  return useMutation({
    mutationFn: () => api.generateSetting(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.setting(id) })
      queryClient.invalidateQueries({ queryKey: keys.dashboard(id) })
      toast.success("世界观生成完成")
    },
    onError: (err: Error) => toast.error(err.message || "生成世界观失败"),
  })
}

export function useGenerateCharacters(id: string) {
  const queryClient = qc()
  return useMutation({
    mutationFn: () => api.generateCharacters(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.characters(id) })
      queryClient.invalidateQueries({ queryKey: keys.dashboard(id) })
      toast.success("人物卡生成完成")
    },
    onError: (err: Error) => toast.error(err.message || "生成人物卡失败"),
  })
}

export function useGenerateOutlines(id: string) {
  const queryClient = qc()
  return useMutation({
    mutationFn: () => api.generateOutlines(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.outlines(id) })
      queryClient.invalidateQueries({ queryKey: keys.dashboard(id) })
      toast.success("大纲生成完成")
    },
    onError: (err: Error) => toast.error(err.message || "生成大纲失败"),
  })
}

export function useGenerateNextChapter(id: string) {
  const queryClient = qc()
  return useMutation({
    mutationFn: (mode?: 'chapter' | 'scene') => api.generateNextChapter(id, mode),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.chapters(id) })
      queryClient.invalidateQueries({ queryKey: keys.dashboard(id) })
      toast.success("章节生成完成")
    },
    onError: (err: Error) => toast.error(err.message || "生成章节失败"),
  })
}

export function useReviewChapter(id: string) {
  const queryClient = qc()
  return useMutation({
    mutationFn: (chapterNo: number) => api.reviewChapter(id, chapterNo),
    onSuccess: (_data, chapterNo) => {
      queryClient.invalidateQueries({ queryKey: keys.chapterReviewState(id, chapterNo) })
      queryClient.invalidateQueries({ queryKey: keys.chapter(id, chapterNo) })
      queryClient.invalidateQueries({ queryKey: keys.dashboard(id) })
      toast.success("自检完成")
    },
    onError: (err: Error) => toast.error(err.message || "自检失败"),
  })
}

export function usePolishChapter(id: string) {
  const queryClient = qc()
  return useMutation({
    mutationFn: (chapterNo: number) => api.polishChapter(id, chapterNo),
    onSuccess: (_data, chapterNo) => {
      queryClient.invalidateQueries({ queryKey: keys.chapter(id, chapterNo) })
      queryClient.invalidateQueries({ queryKey: keys.dashboard(id) })
      toast.success("润色完成")
    },
    onError: (err: Error) => toast.error(err.message || "润色失败"),
  })
}

export function useAcceptChapter(id: string) {
  const queryClient = qc()
  return useMutation({
    mutationFn: (chapterNo: number) => api.acceptChapter(id, chapterNo),
    onSuccess: (_data, chapterNo) => {
      queryClient.invalidateQueries({ queryKey: keys.chapter(id, chapterNo) })
      queryClient.invalidateQueries({ queryKey: keys.chapters(id) })
      queryClient.invalidateQueries({ queryKey: keys.dashboard(id) })
      queryClient.invalidateQueries({ queryKey: keys.summaries(id) })
      queryClient.invalidateQueries({ queryKey: keys.events(id) })
      queryClient.invalidateQueries({ queryKey: keys.characterStates(id) })
      queryClient.invalidateQueries({ queryKey: keys.foreshadowing(id) })
      queryClient.invalidateQueries({ queryKey: keys.experienceEvaluations(id) })
      queryClient.invalidateQueries({ queryKey: keys.tensionCurve(id) })
      toast.success("章节已接受，记忆写入完成")
    },
    onError: (err: Error) => toast.error(err.message || "接受章节失败"),
  })
}

export function useResetToStage(id: string) {
  const queryClient = qc()
  return useMutation({
    mutationFn: (targetStage: ResetTargetStage) => api.resetToStage(id, targetStage),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.dashboard(id) })
      queryClient.invalidateQueries({ queryKey: keys.concepts(id) })
      queryClient.invalidateQueries({ queryKey: keys.setting(id) })
      queryClient.invalidateQueries({ queryKey: keys.characters(id) })
      queryClient.invalidateQueries({ queryKey: keys.outlines(id) })
      queryClient.invalidateQueries({ queryKey: keys.chapters(id) })
      toast.success("阶段回退完成")
    },
    onError: (err: Error) => toast.error(err.message || "回退失败"),
  })
}

export function useSaveLLMSettings() {
  const queryClient = qc()
  return useMutation({
    mutationFn: (input: Parameters<typeof api.saveLLMSettings>[0]) => api.saveLLMSettings(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keys.llmSettings })
      toast.success("模型设置已保存")
    },
    onError: (err: Error) => toast.error(err.message || "保存设置失败"),
  })
}

export function useTestLLMSettings() {
  return useMutation({
    mutationFn: (input?: Parameters<typeof api.testLLMSettings>[0]) => api.testLLMSettings(input),
    onSuccess: (result) => {
      if (result.success) toast.success("连接测试成功")
      else toast.error("连接测试失败")
    },
    onError: (err: Error) => toast.error(err.message || "测试连接失败"),
  })
}

/**
 * Polls `fn` every `intervalMs` while `active` is true.
 * Stops polling when `active` becomes false.
 * Typical usage: poll dashboard while AI is generating.
 */
export function usePollingWhen(fn: () => Promise<void>, active: boolean, intervalMs = 4000) {
  const fnRef = useRef(fn)
  fnRef.current = fn

  useEffect(() => {
    if (!active) return
    const id = setInterval(() => { fnRef.current() }, intervalMs)
    return () => clearInterval(id)
  }, [active, intervalMs])
}
