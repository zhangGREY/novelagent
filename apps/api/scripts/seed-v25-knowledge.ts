import path from 'node:path'

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = 'file:' + path.resolve(__dirname, '../../../prisma/dev.db').replace(/\\/g, '/')
}

async function main() {
  const { registerAllPrompts } = await import('../src/prompts')
  const { v25SeedDataService } = await import('../src/services/V25KnowledgeServices')
  const { prisma } = await import('../src/lib/prisma')

  registerAllPrompts()
  const result = await v25SeedDataService.seedDefaults()
  console.log(JSON.stringify(result, null, 2))
  await prisma.$disconnect()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
