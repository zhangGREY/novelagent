import { chapterVersionRepository } from '../repositories/ChapterVersionRepository'
import { chapterRepository } from '../repositories/ChapterRepository'
import { PrismaTransaction } from '../lib/prisma'
import { logger } from '../utils/logger'
import { AppError, ErrorCode } from '../utils/errors'

export class ChapterVersionService {
  async createVersion(input: {
    projectId: string
    chapterId: string
    chapterNo: number
    versionType: string
    title?: string
    content: string
    changeReason?: string
    source?: string
    operationKey?: string
    qualityRunId?: string
  }, tx?: PrismaTransaction) {
    if (input.operationKey) {
      const existing = await chapterVersionRepository.findByOperationKey(input.operationKey, tx)
      if (existing) return existing
    }
    const maxVersion = await chapterVersionRepository.findMaxVersionNo(input.chapterId, tx)
    const versionNo = maxVersion + 1

    const version = await chapterVersionRepository.create({
      ...input,
      versionNo,
    }, tx)

    logger.info('ChapterVersion created: project=' + input.projectId + ' chapter=' + input.chapterNo + ' type=' + input.versionType + ' v' + versionNo)
    return version
  }

  async listVersions(projectId: string, chapterNo: number) {
    return chapterVersionRepository.findMany(projectId, chapterNo)
  }

  async restoreVersion(projectId: string, chapterNo: number, versionId: string) {
    const version = await chapterVersionRepository.findById(versionId)
    if (!version) throw new AppError(ErrorCode.CHAPTER_VERSION_NOT_FOUND, 'Version not found', 404)

    const chapter = await chapterRepository.findByProjectAndNo(projectId, chapterNo)
    if (!chapter) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Chapter not found', 404)

    // Save current content as RESTORED version first
    const currentContent = chapter.finalContent || chapter.polishedContent || chapter.content
    if (currentContent) {
      await this.createVersion({
        projectId,
        chapterId: chapter.id,
        chapterNo,
        versionType: 'RESTORED',
        content: currentContent,
        changeReason: 'Before restoring version ' + version.versionNo,
        source: 'version_restore',
      })
    }

    // Update chapter with restored content
    await chapterRepository.update(projectId, chapterNo, {
      finalContent: version.content,
    })

    logger.info('ChapterVersion restored: project=' + projectId + ' chapter=' + chapterNo + ' version=' + version.versionNo)
    return chapterRepository.findByProjectAndNo(projectId, chapterNo)
  }
}

export const chapterVersionService = new ChapterVersionService()
