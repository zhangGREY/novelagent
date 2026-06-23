import { prisma } from './src/lib/prisma'

async function main() {
  const projectId = 'cmpzno9ek000ak7ps0nm3ne75' // 无敌爽文

  const project = await prisma.novelProject.findUnique({
    where: { id: projectId },
    select: { id: true, title: true, status: true, lastAcceptedChapterNo: true, lastGeneratedChapterNo: true }
  })

  console.log('=== 项目状态 ===')
  console.log(`status: ${project?.status}`)
  console.log(`lastAcceptedChapterNo: ${project?.lastAcceptedChapterNo}`)
  console.log(`lastGeneratedChapterNo: ${project?.lastGeneratedChapterNo}`)

  const chapters = await prisma.novelChapter.findMany({
    where: { projectId },
    select: { id: true, chapterNo: true, status: true, finalContent: true },
    orderBy: { chapterNo: 'desc' },
    take: 3
  })

  console.log('\n=== 最近章节 ===')
  chapters.forEach(c => {
    const hasFinal = Boolean(c.finalContent)
    const isAccepted = c.status === 'FINAL' || hasFinal
    console.log(`第${c.chapterNo}章: ${c.status}, finalContent=${hasFinal}`)
  })

  // 计算 acceptedChapterNo
  const acceptedFromChapters = chapters.filter(c => c.status === 'FINAL' || Boolean(c.finalContent))
    .reduce((max, c) => Math.max(max, c.chapterNo), 0)

  console.log(`\n从章节计算的 acceptedChapterNo: ${acceptedFromChapters}`)

  // 计算 generatedChapterNo
  const generatedChapterNo = chapters.reduce((max, c) => Math.max(max, c.chapterNo), 0)
  console.log(`generatedChapterNo: ${generatedChapterNo}`)

  // 计算 currentChapterNo
  const currentChapterNo = Math.max(1, generatedChapterNo || (acceptedFromChapters + 1) || 1)
  console.log(`currentChapterNo (DashboardService 计算): ${currentChapterNo}`)

  // 查找当前章节的自检结果
  const currentChapter = chapters.find(c => c.chapterNo === currentChapterNo)
  if (currentChapter) {
    const review = await prisma.chapterReview.findFirst({
      where: { projectId, chapterId: currentChapter.id }
    })
    console.log(`\n当前章节(第${currentChapterNo}章)的自检结果: ${review ? `overallScore=${review.overallScore}` : '无'}`)
  }

  // 查找最后已接受章节的自检结果
  const lastAcceptedChapter = chapters.find(c => c.chapterNo === acceptedFromChapters)
  if (lastAcceptedChapter) {
    const review = await prisma.chapterReview.findFirst({
      where: { projectId, chapterId: lastAcceptedChapter.id }
    })
    console.log(`最后已接受章节(第${acceptedFromChapters}章)的自检结果: ${review ? `overallScore=${review.overallScore}` : '无'}`)
  }

  // 查找张力曲线
  const tension = await prisma.tensionCurvePoint.findFirst({
    where: { projectId },
    orderBy: { chapterNo: 'desc' }
  })
  console.log(`\n最新张力点: ${tension ? `第${tension.chapterNo}章, overall=${tension.overallTension}` : '无'}`)

  await prisma.$disconnect()
}

main()