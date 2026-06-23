import { FastifyInstance } from 'fastify'
import { projectLock } from '../utils/projectLock'

export async function lockRoutes(server: FastifyInstance) {
  /**
   * GET /admin/locks
   * Returns diagnostics for all currently held locks.
   * Useful for debugging stuck operations.
   */
  server.get('/admin/locks', async () => {
    return { success: true, data: projectLock.getAllDiagnostics() }
  })

  /**
   * GET /admin/locks/:projectId
   * Returns diagnostics for a specific project's lock.
   */
  server.get('/admin/locks/:projectId', async (request) => {
    const { projectId } = request.params as { projectId: string }
    const diagnostics = projectLock.getLockDiagnostics(projectId)
    if (!diagnostics) {
      return { success: true, data: null }
    }
    return { success: true, data: diagnostics }
  })

  /**
   * DELETE /admin/locks/:projectId
   * Force-releases a lock for a given project.
   * This is a recovery tool — use with care.
   */
  server.delete('/admin/locks/:projectId', async (request) => {
    const { projectId } = request.params as { projectId: string }
    const released = projectLock.forceRelease(projectId)
    return { success: true, data: { released } }
  })
}