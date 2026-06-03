import { prisma } from '../lib/prisma'

export class SettingRepository {
  async create(data: any) {
    return prisma.worldSetting.create({ data })
  }

  async findByProjectId(projectId: string) {
    return prisma.worldSetting.findUnique({ where: { projectId } })
  }

  async updateByProjectId(projectId: string, data: any) {
    return prisma.worldSetting.update({ where: { projectId }, data })
  }
}

export const settingRepository = new SettingRepository()