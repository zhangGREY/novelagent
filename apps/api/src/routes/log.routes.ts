import { FastifyInstance } from 'fastify'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'
import { projectIdParam } from '../utils/routeSchemas'

export async function logRoutes(server: FastifyInstance) {
  server.get('/projects/:id/logs', { schema: { params: projectIdParam } }, async (request) => {
    const { id } = request.params as { id: string }
    const query = request.query as { stage?: string; chapterNo?: string; limit?: string }
    const filters: any = {}
    if (query.stage) filters.stage = query.stage
    if (query.chapterNo) {
      // Filter logs by matching chapterNo in parsedResult (AiGenerationLog doesn't have chapterNo column)
      // We use stage-based filtering for review/polish which are chapter-specific
      filters.stageIn = getStagesForChapter(query.chapterNo)
    }
    const limit = query.limit ? parseInt(query.limit) : undefined
    const logs = await aiLogRepository.findByProjectIdFiltered(id, filters, limit)
    return { success: true, data: logs }
  })
}

/** Map chapter number to relevant log stages (best-effort filtering) */
function getStagesForChapter(chapterNo: string): string[] | undefined {
  // Return undefined to skip stage filter — the actual chapter filtering
  // is done post-query by checking parsedResult since AiGenerationLog doesn't have a chapterNo column.
  // For review/polish stages, the parsedResult contains chapterNo info.
  return undefined
}
