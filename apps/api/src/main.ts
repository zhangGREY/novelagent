import './utils/loadEnv'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import { healthRoutes } from './routes/health.routes'
import { projectRoutes } from './routes/project.routes'
import { constraintRoutes } from './routes/constraint.routes'
import { logRoutes } from './routes/log.routes'
import { conceptRoutes } from './routes/concept.routes'
import { settingRoutes } from './routes/setting.routes'
import { characterRoutes } from './routes/character.routes'
import { outlineRoutes } from './routes/outline.routes'
import { chapterRoutes } from './routes/chapter.routes'
import { llmSettingsRoutes } from './routes/llmSettings.routes'
import { continuationRoutes } from './routes/continuation.routes'
import { temporalStateRoutes } from './routes/temporalState.routes'
import { eventLogRoutes } from './routes/eventLog.routes'
import { snapshotRoutes } from './routes/snapshot.routes'
import { chapterVersionRoutes } from './routes/chapterVersion.routes'
import { liveStateCacheRoutes } from './routes/liveStateCache.routes'
import { v25Routes } from './routes/v25.routes'
import { sceneRoutes } from './routes/scene.routes'
import { AppError, createErrorResponse } from './utils/errors'
import { logger } from './utils/logger'
import { registerAllPrompts } from './prompts/index'

const PORT = parseInt(process.env.PORT || '3001', 10)

async function main() {
  registerAllPrompts()

  const server = Fastify({ logger: false })
  await server.register(cors, { origin: true })

  server.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      logger.warn('AppError: ' + error.code + ' - ' + error.message)
      reply.status(error.statusCode).send(createErrorResponse(error))
    } else {
      logger.error('Unexpected error: ' + error.message)
      reply.status(500).send(createErrorResponse(error))
    }
  })

  server.register(healthRoutes, { prefix: '/api' })
  server.register(projectRoutes, { prefix: '/api' })
  server.register(constraintRoutes, { prefix: '/api' })
  server.register(logRoutes, { prefix: '/api' })
  server.register(conceptRoutes, { prefix: '/api' })
  server.register(settingRoutes, { prefix: '/api' })
  server.register(characterRoutes, { prefix: '/api' })
  server.register(outlineRoutes, { prefix: '/api' })
  server.register(chapterRoutes, { prefix: '/api' })
  server.register(llmSettingsRoutes, { prefix: '/api' })
  server.register(continuationRoutes, { prefix: '/api' })
  server.register(temporalStateRoutes, { prefix: '/api' })
  server.register(eventLogRoutes, { prefix: '/api' })
  server.register(snapshotRoutes, { prefix: '/api' })
  server.register(chapterVersionRoutes, { prefix: '/api' })
  server.register(liveStateCacheRoutes, { prefix: '/api' })
  server.register(v25Routes, { prefix: '/api' })
  server.register(sceneRoutes, { prefix: '/api' })

  try {
    await server.listen({ port: PORT, host: '0.0.0.0' })
    logger.info('Server listening on port ' + PORT)
  } catch (err) {
    logger.error('Failed to start server', { error: String(err) })
    process.exit(1)
  }
}

main()
