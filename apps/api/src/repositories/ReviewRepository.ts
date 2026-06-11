import { prisma, PrismaTransaction } from '../lib/prisma'

export class ReviewRepository {
  async create(data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).chapterReview.create({ data })
  }

  async findByChapterId(chapterId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).chapterReview.findFirst({ where: { chapterId }, orderBy: { createdAt: 'desc' } })
  }

  async findByProjectAndChapterId(projectId: string, chapterId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).chapterReview.findFirst({
      where: { projectId, chapterId },
      orderBy: { createdAt: 'desc' },
    })
  }
}

export const reviewRepository = new ReviewRepository()