import { FastifyInstance } from 'fastify'

export async function healthRoutes(server: FastifyInstance) {
  server.get('/health', async () => {
    return { ok: true, service: 'novel-agent-api', time: new Date().toISOString() }
  })
}