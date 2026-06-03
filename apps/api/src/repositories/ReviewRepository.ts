import { prisma } from '../lib/prisma'

export class ReviewRepository {
  async create(data: any) {
    return prisma.chapterReview.create({ data })
  }

  async findByChapterId(chapterId: string) {
    return prisma.chapterReview.findFirst({ where: { chapterId }, orderBy: { createdAt: 'desc' } })
  }
}

export const reviewRepository = new ReviewRepository()