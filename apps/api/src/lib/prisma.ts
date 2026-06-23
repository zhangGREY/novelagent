import '../utils/loadEnv'
import { PrismaClient, Prisma } from '@prisma/client'
import { resolve, dirname } from 'node:path'
import { existsSync } from 'node:fs'

if (process.env.NOVEL_AGENT_DESKTOP === '1' && !process.env.PRISMA_QUERY_ENGINE_LIBRARY) {
  // In desktop mode, query engine is in the app root (cwd), not next to node.exe
  const enginePath = resolve(process.cwd(), 'query_engine-windows.dll.node')
  if (existsSync(enginePath)) {
    process.env.PRISMA_QUERY_ENGINE_LIBRARY = enginePath
  }
}

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

export const prisma = globalForPrisma.prisma || new PrismaClient()

if (process.env.APP_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}

/** Transaction client type — same interface as PrismaClient, used in $transaction callbacks */
export type PrismaTransaction = Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'>
