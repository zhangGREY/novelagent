import { prisma, PrismaTransaction } from '../lib/prisma'

export class SettingRepository {
  async create(data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).worldSetting.create({ data })
  }

  async findByProjectId(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).worldSetting.findUnique({ where: { projectId } })
  }

  async updateByProjectId(projectId: string, data: any, tx?: PrismaTransaction) {
    return (tx ?? prisma).worldSetting.update({ where: { projectId }, data })
  }

  async deleteByProjectId(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).worldSetting.deleteMany({ where: { projectId } })
  }
}

export const settingRepository = new SettingRepository()