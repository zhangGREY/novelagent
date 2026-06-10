const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const projectId = process.argv[2];

  if (!projectId) {
    console.error('Usage: node check-memory.js <projectId>');
    process.exit(1);
  }

  console.log('\n=== Chapter Summaries ===');
  const summaries = await prisma.chapterSummary.findMany({
    where: { projectId },
    orderBy: { chapterNo: 'asc' },
  });
  console.log(`Total: ${summaries.length}`);
  summaries.forEach(s => console.log(`  Chapter ${s.chapterNo}: ${s.summary?.substring(0, 50)}...`));

  console.log('\n=== Story Events ===');
  const events = await prisma.storyEvent.findMany({
    where: { projectId },
    orderBy: { chapterNo: 'asc' },
  });
  console.log(`Total: ${events.length}`);
  const eventsByChapter = {};
  events.forEach(e => {
    eventsByChapter[e.chapterNo] = (eventsByChapter[e.chapterNo] || 0) + 1;
  });
  Object.keys(eventsByChapter).sort((a, b) => a - b).forEach(ch => {
    console.log(`  Chapter ${ch}: ${eventsByChapter[ch]} events`);
  });

  console.log('\n=== Character States ===');
  const charStates = await prisma.characterState.findMany({
    where: { projectId },
    orderBy: { chapterNo: 'desc' },
  });
  console.log(`Total: ${charStates.length}`);
  const statesByChapter = {};
  charStates.forEach(s => {
    statesByChapter[s.chapterNo] = (statesByChapter[s.chapterNo] || 0) + 1;
  });
  Object.keys(statesByChapter).sort((a, b) => a - b).forEach(ch => {
    console.log(`  Chapter ${ch}: ${statesByChapter[ch]} states`);
  });

  console.log('\n=== Foreshadowing ===');
  const foreshadowing = await prisma.foreshadowingItem.findMany({
    where: { projectId },
  });
  console.log(`Total: ${foreshadowing.length}`);
  const foreshadowByChapter = {};
  foreshadowing.forEach(f => {
    foreshadowByChapter[f.createdChapterNo] = (foreshadowByChapter[f.createdChapterNo] || 0) + 1;
  });
  Object.keys(foreshadowByChapter).sort((a, b) => a - b).forEach(ch => {
    console.log(`  Created in Chapter ${ch}: ${foreshadowByChapter[ch]} items`);
  });

  console.log('\n=== Temporal State ===');
  const temporal = await prisma.temporalState.findUnique({
    where: { projectId },
  });
  if (temporal) {
    console.log(`Current chapter: ${temporal.currentChapterNo}`);
    console.log(`Last updated: ${temporal.updatedAt}`);
  } else {
    console.log('No temporal state found');
  }

  console.log('\n=== Event Logs ===');
  const eventLogs = await prisma.eventLog.findMany({
    where: { projectId },
    orderBy: { chapterNo: 'asc' },
  });
  console.log(`Total: ${eventLogs.length}`);
  const logsByChapter = {};
  eventLogs.forEach(e => {
    logsByChapter[e.chapterNo] = (logsByChapter[e.chapterNo] || 0) + 1;
  });
  Object.keys(logsByChapter).sort((a, b) => a - b).forEach(ch => {
    console.log(`  Chapter ${ch}: ${logsByChapter[ch]} logs`);
  });

  console.log('\n=== Snapshots ===');
  const snapshots = await prisma.stateSnapshot.findMany({
    where: { projectId },
    orderBy: { chapterNo: 'asc' },
  });
  console.log(`Total: ${snapshots.length}`);
  snapshots.forEach(s => console.log(`  Chapter ${s.chapterNo}: ${s.snapshotType} - ${s.title}`));

  console.log('\n=== Chapters ===');
  const chapters = await prisma.novelChapter.findMany({
    where: { projectId },
    orderBy: { chapterNo: 'asc' },
  });
  console.log(`Total: ${chapters.length}`);
  chapters.forEach(c => console.log(`  Chapter ${c.chapterNo}: ${c.status}`));
}

main()
  .then(() => prisma.$disconnect())
  .catch(e => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
