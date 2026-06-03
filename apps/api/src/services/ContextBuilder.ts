import { prisma } from '../lib/prisma'

export class ContextBuilder {
  async buildConceptContext(projectId: string) {
    const project = await prisma.novelProject.findUnique({
      where: { id: projectId },
      include: { constraints: { where: { isActive: true } } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    return { project, constraints: project.constraints }
  }

  async buildSettingContext(projectId: string) {
    const project = await prisma.novelProject.findUnique({
      where: { id: projectId },
      include: { concepts: true, constraints: { where: { isActive: true } } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    const selectedConcept = project.concepts.find(c => c.id === project.selectedConceptId)
    return { project, selectedConcept, constraints: project.constraints }
  }

  async buildCharacterContext(projectId: string) {
    const project = await prisma.novelProject.findUnique({
      where: { id: projectId },
      include: { concepts: true, worldSetting: true, constraints: { where: { isActive: true } } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    const selectedConcept = project.concepts.find(c => c.id === project.selectedConceptId)
    return { project, selectedConcept, worldSetting: project.worldSetting, constraints: project.constraints }
  }

  async buildOutlineContext(projectId: string) {
    const project = await prisma.novelProject.findUnique({
      where: { id: projectId },
      include: { concepts: true, worldSetting: true, characters: true, constraints: { where: { isActive: true } } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    const selectedConcept = project.concepts.find(c => c.id === project.selectedConceptId)
    return { project, selectedConcept, worldSetting: project.worldSetting, characters: project.characters, constraints: project.constraints }
  }

  async buildChapterContext(projectId: string, chapterNo: number) {
    const project = await prisma.novelProject.findUnique({
      where: { id: projectId },
      include: { concepts: true, worldSetting: true, characters: true, outlines: { where: { chapterNo } }, constraints: { where: { isActive: true } } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    const selectedConcept = project.concepts.find(c => c.id === project.selectedConceptId)
    const currentOutline = project.outlines[0]
    return { project, selectedConcept, worldSetting: project.worldSetting, characters: project.characters, currentOutline, constraints: project.constraints }
  }

  async buildReviewContext(projectId: string, chapterNo: number) {
    const chapter = await prisma.novelChapter.findUnique({ where: { projectId_chapterNo: { projectId, chapterNo } } })
    const outline = await prisma.novelOutline.findFirst({ where: { projectId, chapterNo } })
    const project = await prisma.novelProject.findUnique({
      where: { id: projectId },
      include: { worldSetting: true, characters: true, constraints: { where: { isActive: true } } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    return { project, chapterContent: chapter?.content || '', currentOutline: outline, worldSetting: project.worldSetting, characters: project.characters, constraints: project.constraints }
  }

  async buildPolishContext(projectId: string, chapterNo: number) {
    const chapter = await prisma.novelChapter.findUnique({ where: { projectId_chapterNo: { projectId, chapterNo } } })
    const review = chapter ? await prisma.chapterReview.findFirst({ where: { chapterId: chapter.id }, orderBy: { createdAt: 'desc' } }) : null
    const project = await prisma.novelProject.findUnique({
      where: { id: projectId },
      include: { worldSetting: true, characters: true, constraints: { where: { isActive: true } } },
    })
    if (!project) throw new Error('Project not found: ' + projectId)
    return { project, chapterContent: chapter?.content || '', reviewResult: review, worldSetting: project.worldSetting, characters: project.characters, constraints: project.constraints }
  }
}

export const contextBuilder = new ContextBuilder()