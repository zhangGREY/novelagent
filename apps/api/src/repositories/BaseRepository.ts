import { prisma, PrismaTransaction } from '../lib/prisma'

/**
 * Base repository class that provides the tx-or-default pattern.
 * All repositories extend this to support optional Prisma transaction context.
 */
export abstract class BaseRepository {
  protected getClient(tx?: PrismaTransaction): PrismaTransaction {
    return tx ?? prisma
  }
}
