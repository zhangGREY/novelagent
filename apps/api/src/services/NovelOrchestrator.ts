import { conceptGenerator } from './ConceptGenerator'
import { settingGenerator } from './SettingGenerator'
import { characterGenerator } from './CharacterGenerator'
import { outlineGenerator } from './OutlineGenerator'
import { chapterGenerator } from './ChapterGenerator'
import { reviewGenerator } from './ReviewGenerator'
import { polishGenerator } from './PolishGenerator'
import { projectRepository } from '../repositories/ProjectRepository'
import { chapterRepository } from '../repositories/ChapterRepository'
import { conceptRepository } from '../repositories/ConceptRepository'
import { ProjectStateGuard } from './ProjectStateGuard'
import { AppError, ErrorCode } from '../utils/errors'

export class NovelOrchestrator {
  async generateConcepts(projectId: string) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['INIT', 'FAILED'], 'generateConcepts')
    try {
      return await conceptGenerator.generate(projectId)
    } catch (e) {
      await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED')
      throw e
    }
  }

  async selectConcept(projectId: string, conceptId: string) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['CONCEPT_GENERATED'], 'selectConcept')
    return projectRepository.update(projectId, {
      selectedConceptId: conceptId,
      status: 'CONCEPT_SELECTED',
      currentStage: 'CONCEPT_SELECTED',
    })
  }

  async generateSetting(projectId: string) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['CONCEPT_SELECTED'], 'generateSetting')
    try {
      return await settingGenerator.generate(projectId)
    } catch (e) {
      await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED')
      throw e
    }
  }

  async generateCharacters(projectId: string) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['SETTING_GENERATED'], 'generateCharacters')
    try {
      return await characterGenerator.generate(projectId)
    } catch (e) {
      await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED')
      throw e
    }
  }

  async generateOutline(projectId: string) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['CHARACTER_GENERATED'], 'generateOutline')
    try {
      return await outlineGenerator.generate(projectId)
    } catch (e) {
      await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED')
      throw e
    }
  }

  async generateChapter(projectId: string, chapterNo: number) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['OUTLINE_GENERATED', 'READY_FOR_NEXT_CHAPTER'], 'generateChapter')
    try {
      return await chapterGenerator.generate(projectId, chapterNo)
    } catch (e) {
      await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED')
      throw e
    }
  }

  async reviewChapter(projectId: string, chapterNo: number) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['CHAPTER_GENERATED'], 'reviewChapter')
    try {
      return await reviewGenerator.generate(projectId, chapterNo)
    } catch (e) {
      await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED')
      throw e
    }
  }

  async polishChapter(projectId: string, chapterNo: number) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['CHAPTER_REVIEWED'], 'polishChapter')
    try {
      return await polishGenerator.generate(projectId, chapterNo)
    } catch (e) {
      await projectRepository.updateStatus(projectId, 'FAILED', 'FAILED')
      throw e
    }
  }

  async acceptChapter(projectId: string, chapterNo: number) {
    const project = await projectRepository.findById(projectId)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    ProjectStateGuard.assertProjectInStatus(project, ['CHAPTER_POLISHED'], 'acceptChapter')
    const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
    if (chapter?.polishedContent) {
      await chapterRepository.update(projectId, chapterNo, {
        finalContent: chapter.polishedContent,
        status: 'FINAL',
      })
    }
    await projectRepository.updateStatus(projectId, 'READY_FOR_NEXT_CHAPTER', 'READY_FOR_NEXT_CHAPTER')
  }

  async runMvpFlow(projectId: string) {
    await this.generateConcepts(projectId)
    const concepts = await conceptRepository.findByProjectId(projectId)
    const firstConcept = concepts[0]
    if (!firstConcept) throw new AppError(ErrorCode.CONCEPT_NOT_FOUND, 'No concepts generated', 404)
    await this.selectConcept(projectId, firstConcept.id)
    await this.generateSetting(projectId)
    await this.generateCharacters(projectId)
    await this.generateOutline(projectId)
    await this.generateChapter(projectId, 1)
    await this.reviewChapter(projectId, 1)
    await this.polishChapter(projectId, 1)
    await this.acceptChapter(projectId, 1)
  }
}

export const orchestrator = new NovelOrchestrator()
