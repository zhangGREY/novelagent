import './utils/loadEnv'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import fastifyStatic from '@fastify/static'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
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
import { qualityRoutes } from './routes/quality.routes'
import { lockRoutes } from './routes/lock.routes'
import { logger } from './utils/logger'
import { handleHttpError } from './utils/httpErrorHandler'
import { registerAllPrompts } from './prompts/index'
import { qualityWorkerService } from './services/quality/QualityWorkerService'

const PORT = parseInt(process.env.PORT || '3001', 10)
const IS_DESKTOP = (process.env.NOVEL_AGENT_DESKTOP || '').trim() === '1'

function getAppDir(): string {
  return IS_DESKTOP ? process.cwd() : dirname(process.execPath)
}

async function main() {
  if (!process.env.DATABASE_URL) {
    const appDir = getAppDir()
    const dataDir = resolve(appDir, 'data')
    if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true })
    process.env.DATABASE_URL = `file:${resolve(dataDir, 'novel.db')}`
  } else if (process.env.NOVEL_AGENT_DESKTOP === '1' && !process.env.DATABASE_URL.startsWith('file:')) {
    // In desktop mode, DATABASE_URL might be a relative path from .env - convert to absolute
    const appDir = getAppDir()
    const dataDir = resolve(appDir, 'data')
    if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true })
    process.env.DATABASE_URL = `file:${resolve(dataDir, 'novel.db')}`
  }

  // Desktop mode: verify database is accessible
  if (IS_DESKTOP) {
    const dbFile = process.env.DATABASE_URL.replace(/^file:/, '')
    if (!existsSync(dbFile)) {
      logger.error(`Database not found at: ${dbFile}`)
      logger.error('Please re-install or run: npx prisma db push --skip-generate')
      process.exit(1)
    }
    logger.info(`Database: ${dbFile}`)
  }

  registerAllPrompts()

  const server = Fastify({ logger: false })
  await server.register(cors, { origin: true })

  server.setErrorHandler(handleHttpError)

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
  server.register(qualityRoutes, { prefix: '/api' })
  server.register(lockRoutes, { prefix: '/api' })

  // Desktop mode: serve static web files + SPA fallback.
  // API routes (registered above) are matched first by Fastify's router.
  // setNotFoundHandler MUST be at root scope — not inside any register/plugin callback.
  if (IS_DESKTOP) {
    const webDir = resolve(getAppDir(), 'web')
    if (existsSync(webDir)) {
      const { readFileSync, existsSync: fExists, statSync } = require('node:fs')
      const { join, extname } = require('node:path')

      const MIME: Record<string, string> = {
        '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
        '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
        '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff': 'font/woff',
        '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.map': 'application/json',
      }

      function tryServe(absPath: string) {
        if (!fExists(absPath)) return null
        try { if (!statSync(absPath).isFile()) return null } catch { return null }
        return { body: readFileSync(absPath), ct: MIME[extname(absPath)] || 'application/octet-stream' }
      }

      function spaFallback(url: string): string {
        if (/^\/projects\/[^/]+\/chapters\/\d+\/?$/.test(url))
          return join(webDir, 'projects/placeholder/chapters/1/index.html')
        if (/^\/projects\/[^/]+\/concepts\/?$/.test(url))
          return join(webDir, 'projects/demo/concepts/index.html')
        if (/^\/projects\/[^/]+\/outline\/?$/.test(url))
          return join(webDir, 'projects/placeholder/outline/index.html')
        if (/^\/projects\/[^/]+\/diagnostics\/?$/.test(url))
          return join(webDir, 'projects/placeholder/diagnostics/index.html')
        if (/^\/projects\/[^/]+\/?$/.test(url))
          return join(webDir, 'projects/demo/index.html')
        return join(webDir, 'index.html')
      }

      // Register the notFoundHandler at root scope.
      // We close over the local variables defined above.
      server.setNotFoundHandler((request, reply) => {
        const url = decodeURIComponent(request.url.split('?')[0])

        if (url.startsWith('/api')) {
          return reply.code(404).send({ success: false, error: { message: 'Not found' } })
        }

        const f1 = tryServe(join(webDir, url))
        if (f1) return reply.type(f1.ct).send(f1.body)

        const f2 = tryServe(join(webDir, url, 'index.html'))
        if (f2) return reply.type(f2.ct).send(f2.body)

        if (/\.[^/]+$/.test(url)) {
          return reply.code(404).send({ success: false, error: { message: 'Not found' } })
        }

        const f3 = tryServe(spaFallback(url))
        if (f3) {
          logger.debug(`SPA fallback: ${url}`)
          return reply.type(f3.ct).send(f3.body)
        }

        return reply.code(404).send({ success: false, error: { message: 'Not found' } })
      })
    }
  }

  const host = IS_DESKTOP ? '127.0.0.1' : '0.0.0.0'
  try {
    await server.listen({ port: PORT, host })
    await qualityWorkerService.start()
    logger.info(`Server listening on ${host}:${PORT}`)
  } catch (err) {
    logger.error('Failed to start server', { error: String(err) })
    process.exit(1)
  }

  const shutdown = async () => {
    qualityWorkerService.stop()
    await server.close()
    process.exit(0)
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

main()
