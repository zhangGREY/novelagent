import { orchestrator } from './NovelOrchestrator'

export class ChapterOrchestrator {
  async reviewAndPolish(projectId: string, chapterNo: number) {
    await orchestrator.reviewChapter(projectId, chapterNo)
    await orchestrator.polishChapter(projectId, chapterNo)
  }
}

export const chapterOrchestrator = new ChapterOrchestrator()
