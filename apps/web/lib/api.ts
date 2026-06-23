/**
 * Unified API client entry point.
 *
 * Re-exports all domain modules and shared utilities.
 * Existing imports (e.g. `import { api, apiFetch } from '@/lib/api'`) continue to work.
 *
 * Domain-specific methods are also available under named exports for tree-shaking:
 *   import { projectsApi } from '@/lib/api'
 *   import { chaptersApi } from '@/lib/api'
 */

// Re-export shared fetch utilities
export { apiFetch, apiFetchPaginated } from './api/client'
export type { PaginationInfo, PaginatedResponse } from './api/client'

// Re-export domain modules
export { projectsApi } from './api/projects'
export { charactersApi } from './api/characters'
export { outlinesApi } from './api/outlines'
export { chaptersApi } from './api/chapters'
export { memoryApi } from './api/memory'
export { qualityApi } from './api/quality'
export { settingsApi } from './api/settings'
export { knowledgeApi } from './api/knowledge'
export { scenesApi } from './api/scenes'

// Legacy unified API object — combines all domain methods for backward compatibility
import { projectsApi } from './api/projects'
import { charactersApi } from './api/characters'
import { outlinesApi } from './api/outlines'
import { chaptersApi } from './api/chapters'
import { memoryApi } from './api/memory'
import { qualityApi } from './api/quality'
import { settingsApi } from './api/settings'
import { knowledgeApi } from './api/knowledge'
import { scenesApi } from './api/scenes'
import { API_BASE } from './api/client'

export const api = {
  // ===== Projects =====
  createProject: projectsApi.create,
  getProject: projectsApi.get,
  getProjectDashboard: projectsApi.getDashboard,
  getRiskSuggestions: projectsApi.getRiskSuggestions,
  applyRiskSuggestion: projectsApi.applyRiskSuggestion,
  listProjects: projectsApi.list,
  listProjectsPaginated: projectsApi.listPaginated,
  exportChaptersUrl: projectsApi.exportChaptersUrl,
  updateProject: projectsApi.update,
  recoverWorkflowState: projectsApi.recoverWorkflow,
  resetToStage: projectsApi.resetToStage,

  // ===== Constraints =====
  getConstraints: projectsApi.getConstraints,
  addConstraint: projectsApi.addConstraint,
  updateConstraint: projectsApi.updateConstraint,
  deleteConstraint: projectsApi.deleteConstraint,

  // ===== Concepts =====
  generateConcepts: projectsApi.generateConcepts,
  getConcepts: projectsApi.getConcepts,
  selectConcept: projectsApi.selectConcept,

  // ===== World Setting =====
  generateSetting: projectsApi.generateSetting,
  getSetting: projectsApi.getSetting,

  // ===== Characters =====
  generateCharacters: charactersApi.generate,
  getCharacters: charactersApi.list,
  addCharacter: charactersApi.add,
  updateCharacter: charactersApi.update,
  deleteCharacter: charactersApi.delete,

  // ===== Outlines =====
  generateOutlines: outlinesApi.generate,
  getOutlines: outlinesApi.list,
  extendOutlines: outlinesApi.extend,
  updateOutline: outlinesApi.update,

  // ===== Chapters =====
  generateChapter: chaptersApi.generate,
  getChapters: chaptersApi.list,
  getChapter: chaptersApi.get,
  getChapterReviewState: chaptersApi.getReviewState,
  reviewChapter: chaptersApi.review,
  reviewPolishedChapter: chaptersApi.reviewPolished,
  polishChapter: chaptersApi.polish,
  acceptChapter: chaptersApi.accept,
  acceptOriginalChapter: chaptersApi.acceptOriginal,
  useOriginalFinal: chaptersApi.useOriginalFinal,
  repolishHistorical: chaptersApi.repolishHistorical,

  // ===== Quality Pipeline =====
  startQualityRun: qualityApi.startRun,
  getQualityRun: qualityApi.getRun,
  getQualityRuns: qualityApi.getRuns,
  getActiveQualityRuns: qualityApi.getActiveRuns,
  retryQualityRun: qualityApi.retryRun,
  cancelQualityRun: qualityApi.cancelRun,
  decideQualityRun: qualityApi.decideRun,
  getCanonFacts: qualityApi.getCanonFacts,

  // ===== Continuation / Next Chapter =====
  generateNextChapter: chaptersApi.generateNext,
  batchGenerateChapters: chaptersApi.batchGenerate,

  // ===== Post-processing =====
  postProcessChapter: chaptersApi.postProcess,
  postProcessSingleStep: chaptersApi.postProcessSingleStep,
  retryPostProcess: chaptersApi.retryPostProcess,

  // ===== Allowed Actions =====
  getAllowedActions: projectsApi.getAllowedActions,

  // ===== Memory =====
  getSummaries: memoryApi.getSummaries,
  getSummary: memoryApi.getSummary,
  getEvents: memoryApi.getEvents,
  updateEvent: memoryApi.updateEvent,
  getCharacterStates: memoryApi.getCharacterStates,
  getForeshadowing: memoryApi.getForeshadowing,
  updateForeshadowing: memoryApi.updateForeshadowing,

  // ===== V2.0 Temporal / EventLog / Snapshots =====
  getTemporalState: memoryApi.getTemporalState,
  rebuildTemporalState: memoryApi.rebuildTemporalState,
  getEventLogs: memoryApi.getEventLogs,
  getEventLog: memoryApi.getEventLog,
  getSnapshots: memoryApi.getSnapshots,
  createSnapshot: memoryApi.createSnapshot,
  getSnapshot: memoryApi.getSnapshot,
  getChapterVersions: memoryApi.getChapterVersions,
  restoreChapterVersion: memoryApi.restoreChapterVersion,
  getLiveStateCache: memoryApi.getLiveStateCache,
  refreshLiveStateCache: memoryApi.refreshLiveStateCache,

  // ===== Logs =====
  getLogs: projectsApi.getLogs,

  // ===== LLM Settings =====
  getLLMSettings: settingsApi.get,
  saveLLMSettings: settingsApi.save,
  testLLMSettings: settingsApi.test,
  getLLMRoleConfigs: settingsApi.getRoles,
  saveLLMRoleConfigs: settingsApi.saveRoles,

  // ===== V2.5 Knowledge =====
  seedV25Defaults: knowledgeApi.seedDefaults,
  getKnowledge: knowledgeApi.getKnowledge,
  createKnowledge: knowledgeApi.createKnowledge,
  updateKnowledge: knowledgeApi.updateKnowledge,
  deleteKnowledge: knowledgeApi.deleteKnowledge,
  getGenreRules: knowledgeApi.getGenreRules,
  createGenreRule: knowledgeApi.createGenreRule,
  updateGenreRule: knowledgeApi.updateGenreRule,
  deleteGenreRule: knowledgeApi.deleteGenreRule,
  getWritingTemplates: knowledgeApi.getWritingTemplates,
  createWritingTemplate: knowledgeApi.createWritingTemplate,
  updateWritingTemplate: knowledgeApi.updateWritingTemplate,
  deleteWritingTemplate: knowledgeApi.deleteWritingTemplate,
  getStyleCorpus: knowledgeApi.getStyleCorpus,
  createStyleCorpus: knowledgeApi.createStyleCorpus,
  updateStyleCorpus: knowledgeApi.updateStyleCorpus,
  deleteStyleCorpus: knowledgeApi.deleteStyleCorpus,
  getExperienceRules: knowledgeApi.getExperienceRules,
  createExperienceRule: knowledgeApi.createExperienceRule,
  updateExperienceRule: knowledgeApi.updateExperienceRule,
  deleteExperienceRule: knowledgeApi.deleteExperienceRule,

  // ===== V2.5 Experience & Tension =====
  evaluateChapterExperience: knowledgeApi.evaluateChapter,
  getChapterExperienceEvaluation: knowledgeApi.getChapterEvaluation,
  getExperienceEvaluations: knowledgeApi.getEvaluations,
  getTensionCurve: knowledgeApi.getTensionCurve,
  createTensionCurvePoint: knowledgeApi.createTensionPoint,
  getTensionAnalysis: knowledgeApi.getTensionAnalysis,
  getCreativeAnalysis: knowledgeApi.getCreativeAnalysis,
  generateCreativeAnalysis: knowledgeApi.generateCreativeAnalysis,

  // ===== V3.0 Scene Generation =====
  planScenes: scenesApi.plan,
  getScenePlans: scenesApi.getPlans,
  generateScene: scenesApi.generate,
  getSceneDrafts: scenesApi.getDrafts,
  getSceneDetail: scenesApi.getDetail,
  validateScene: scenesApi.validate,
  repairScene: scenesApi.repair,
  generateSceneLoop: scenesApi.generateLoop,
  getSceneLoopRuns: scenesApi.getLoopRuns,
  composeScenes: scenesApi.compose,
  getSceneComposition: scenesApi.getComposition,
}