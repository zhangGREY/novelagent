import { prisma, PrismaTransaction } from '../lib/prisma'

export class TemporalStateRepository {
  async create(data: any, tx?: PrismaTransaction) {
    const d = { ...data }
    if (d.activeConflicts && typeof d.activeConflicts !== 'string') d.activeConflicts = JSON.stringify(d.activeConflicts)
    if (d.activeForeshadowing && typeof d.activeForeshadowing !== 'string') d.activeForeshadowing = JSON.stringify(d.activeForeshadowing)
    if (d.activeCharacters && typeof d.activeCharacters !== 'string') d.activeCharacters = JSON.stringify(d.activeCharacters)
    if (d.currentLocations && typeof d.currentLocations !== 'string') d.currentLocations = JSON.stringify(d.currentLocations)
    if (d.worldState && typeof d.worldState !== 'string') d.worldState = JSON.stringify(d.worldState)
    if (d.powerSystemState && typeof d.powerSystemState !== 'string') d.powerSystemState = JSON.stringify(d.powerSystemState)
    if (d.relationshipState && typeof d.relationshipState !== 'string') d.relationshipState = JSON.stringify(d.relationshipState)
    return (tx ?? prisma).temporalState.create({ data: d })
  }

  async findByProjectId(projectId: string, tx?: PrismaTransaction) {
    return (tx ?? prisma).temporalState.findUnique({ where: { projectId } })
  }

  async update(id: string, data: any, tx?: PrismaTransaction) {
    const d = { ...data }
    if (d.activeConflicts && typeof d.activeConflicts !== 'string') d.activeConflicts = JSON.stringify(d.activeConflicts)
    if (d.activeForeshadowing && typeof d.activeForeshadowing !== 'string') d.activeForeshadowing = JSON.stringify(d.activeForeshadowing)
    if (d.activeCharacters && typeof d.activeCharacters !== 'string') d.activeCharacters = JSON.stringify(d.activeCharacters)
    if (d.currentLocations && typeof d.currentLocations !== 'string') d.currentLocations = JSON.stringify(d.currentLocations)
    if (d.worldState && typeof d.worldState !== 'string') d.worldState = JSON.stringify(d.worldState)
    if (d.powerSystemState && typeof d.powerSystemState !== 'string') d.powerSystemState = JSON.stringify(d.powerSystemState)
    if (d.relationshipState && typeof d.relationshipState !== 'string') d.relationshipState = JSON.stringify(d.relationshipState)
    return (tx ?? prisma).temporalState.update({ where: { id }, data: d })
  }

  async upsertByProjectId(projectId: string, data: any, tx?: PrismaTransaction) {
    const d = { ...data }
    if (d.activeConflicts && typeof d.activeConflicts !== 'string') d.activeConflicts = JSON.stringify(d.activeConflicts)
    if (d.activeForeshadowing && typeof d.activeForeshadowing !== 'string') d.activeForeshadowing = JSON.stringify(d.activeForeshadowing)
    if (d.activeCharacters && typeof d.activeCharacters !== 'string') d.activeCharacters = JSON.stringify(d.activeCharacters)
    if (d.currentLocations && typeof d.currentLocations !== 'string') d.currentLocations = JSON.stringify(d.currentLocations)
    if (d.worldState && typeof d.worldState !== 'string') d.worldState = JSON.stringify(d.worldState)
    if (d.powerSystemState && typeof d.powerSystemState !== 'string') d.powerSystemState = JSON.stringify(d.powerSystemState)
    if (d.relationshipState && typeof d.relationshipState !== 'string') d.relationshipState = JSON.stringify(d.relationshipState)
    return (tx ?? prisma).temporalState.upsert({
      where: { projectId },
      create: { projectId, ...d },
      update: d,
    })
  }
}

export const temporalStateRepository = new TemporalStateRepository()
