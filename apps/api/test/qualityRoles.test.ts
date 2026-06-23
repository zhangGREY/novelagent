import { afterAll, describe, expect, it } from 'vitest'
import { QualityStepType } from '@novel-agent/shared'
import { prisma } from '../src/lib/prisma'
import { llmRoleConfigService } from '../src/services/quality/LLMRoleConfigService'
import { qualityRunService } from '../src/services/quality/QualityRunService'
import { qualityStepExecutor } from '../src/services/quality/QualityStepExecutor'

const TEST_PREFIX = '__TEST__质量角色__'

afterAll(async () => {
  await prisma.lLMRoleConfig.deleteMany({
    where: { role: { in: ['planner', 'writer'] } },
  })
  await prisma.novelProject.deleteMany({
    where: { title: { startsWith: TEST_PREFIX } },
  })
})

describe('Quality model routing and cost accounting', () => {
  it('inherits the default provider and model until a role override is configured', async () => {
    await prisma.lLMRoleConfig.deleteMany({ where: { role: 'writer' } })
    const inherited = await llmRoleConfigService.resolve('writer')
    expect(inherited.inherited).toBe(true)
    expect(inherited.provider).toBeTruthy()
    expect(inherited.model).toBeTruthy()

    await llmRoleConfigService.update([{
      role: 'writer',
      provider: 'mock',
      model: 'writer-special',
      temperature: 0.35,
      maxTokens: 4096,
    }])
    const configured = await llmRoleConfigService.resolve('writer')
    expect(configured).toMatchObject({
      inherited: false,
      provider: 'mock',
      model: 'writer-special',
      temperature: 0.35,
      maxTokens: 4096,
    })
  })

  it('records tokens and computes configured per-role estimated cost', async () => {
    const project = await prisma.novelProject.create({
      data: {
        title: TEST_PREFIX + 'cost',
        genre: '玄幻',
        style: '热血',
        lengthType: '长篇',
      },
    })
    await llmRoleConfigService.update([{
      role: 'planner',
      provider: 'mock',
      model: 'mock-model',
      inputPricePerMillion: 2,
      outputPricePerMillion: 4,
    }])
    const run = await qualityRunService.createOrGetActive({
      projectId: project.id,
      chapterNo: 1,
      mode: 'chapter',
    })
    await qualityStepExecutor.execute({
      runId: run.id,
      stepType: QualityStepType.BRIEF,
      role: 'planner',
      stage: 'quality_brief',
      prompt: JSON.stringify({ chapterNo: 1, prompt: 'cost-accounting' }),
    })
    const step = await prisma.qualityStep.findFirstOrThrow({
      where: { runId: run.id, stepType: QualityStepType.BRIEF },
    })
    expect(step.inputTokens).toBeGreaterThan(0)
    expect(step.outputTokens).toBeGreaterThan(0)
    expect(step.estimatedCost).toBeGreaterThan(0)
  })
})
