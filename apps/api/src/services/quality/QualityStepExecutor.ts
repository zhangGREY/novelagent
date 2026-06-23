import {
  QualityModelRole,
  QualityRunStatus,
  QualityStepStatus,
  QualityStepType,
} from '@novel-agent/shared'
import { prisma } from '../../lib/prisma'
import { aiLogRepository } from '../../repositories/AiGenerationLogRepository'
import { llmClient } from '../LLMClient'
import { parseAndFixJson } from '../../utils/jsonParser'
import { AppError, ErrorCode } from '../../utils/errors'
import { qualityJobRunner } from './QualityJobRunner'
import { llmRoleConfigService } from './LLMRoleConfigService'

export interface ExecuteQualityStepInput {
  runId: string
  stepType: QualityStepType
  role: QualityModelRole
  stage: string
  prompt: string
  round?: number
  input?: unknown
}

function calculateCost(
  inputTokens: number,
  outputTokens: number,
  inputPrice?: number,
  outputPrice?: number,
) {
  if (inputPrice === undefined && outputPrice === undefined) return undefined
  return (inputTokens / 1_000_000) * (inputPrice || 0)
    + (outputTokens / 1_000_000) * (outputPrice || 0)
}

export class QualityStepExecutor {
  async execute<T = any>(input: ExecuteQualityStepInput): Promise<{ stepId: string; data: T }> {
    const round = input.round || 1
    const idempotencyKey = `${input.runId}:${input.stepType}:${round}`
    const existing = await prisma.qualityStep.findUnique({ where: { idempotencyKey } })
    if (existing?.status === QualityStepStatus.PASSED && existing.outputJson) {
      return { stepId: existing.id, data: JSON.parse(existing.outputJson) as T }
    }

    const run = await qualityJobRunner.assertCanContinue(input.runId)
    if (run.callCount >= run.callBudget) {
      throw new AppError(
        ErrorCode.LLM_CALL_FAILED,
        `质量运行已达到调用预算 ${run.callBudget}`,
        409,
      )
    }
    const roleConfig = await llmRoleConfigService.resolve(input.role)
    const startedAt = new Date()
    const step = existing
      ? await prisma.qualityStep.update({
          where: { id: existing.id },
          data: {
            status: QualityStepStatus.RUNNING,
            prompt: input.prompt,
            inputJson: input.input === undefined ? null : JSON.stringify(input.input),
            attemptCount: { increment: 1 },
            errorCategory: null,
            errorMessage: null,
            startedAt: existing.startedAt || startedAt,
            completedAt: null,
          },
        })
      : await prisma.qualityStep.create({
          data: {
            runId: run.id,
            projectId: run.projectId,
            chapterNo: run.chapterNo,
            stepType: input.stepType,
            round,
            role: input.role,
            status: QualityStepStatus.RUNNING,
            idempotencyKey,
            prompt: input.prompt,
            inputJson: input.input === undefined ? null : JSON.stringify(input.input),
            attemptCount: 1,
            startedAt,
          },
        })

    await prisma.qualityRun.update({
      where: { id: run.id },
      data: {
        status: QualityRunStatus.RUNNING,
        currentStep: input.stepType,
        startedAt: run.startedAt || startedAt,
        heartbeatAt: startedAt,
      },
    })

    try {
      const output = await llmClient.generate({
        stage: input.stage,
        prompt: input.prompt,
        provider: roleConfig.provider,
        model: roleConfig.model,
        temperature: roleConfig.temperature,
        maxTokens: roleConfig.maxTokens,
      })
      const parsed = parseAndFixJson(output.rawText)
      const isStructured = output.rawText.trim().startsWith('{')
        || output.rawText.trim().startsWith('```')
      if (!parsed.success || !parsed.parsed || !isStructured) {
        throw new AppError(ErrorCode.LLM_JSON_PARSE_FAILED, '质量步骤输出不是有效的结构化 JSON')
      }
      const inputTokens = output.inputTokens ?? Math.ceil(input.prompt.length / 2)
      const outputTokens = output.outputTokens ?? Math.ceil(output.rawText.length / 2)
      const estimatedCost = calculateCost(
        inputTokens,
        outputTokens,
        roleConfig.inputPricePerMillion,
        roleConfig.outputPricePerMillion,
      )
      const completedAt = new Date()

      await prisma.$transaction(async (tx) => {
        await tx.qualityStep.update({
          where: { id: step.id },
          data: {
            status: QualityStepStatus.PASSED,
            outputJson: JSON.stringify(parsed.parsed),
            rawResponse: output.rawText,
            modelName: output.modelName,
            provider: output.provider,
            inputTokens,
            outputTokens,
            estimatedCost,
            durationMs: output.durationMs,
            completedAt,
          },
        })
        await tx.qualityRun.update({
          where: { id: run.id },
          data: {
            callCount: { increment: 1 },
            heartbeatAt: completedAt,
          },
        })
        await aiLogRepository.create({
          projectId: run.projectId,
          stage: input.stage,
          prompt: input.prompt,
          rawResponse: output.rawText,
          parsedResult: JSON.stringify(parsed.parsed),
          modelName: output.modelName,
          provider: output.provider,
          success: true,
          durationMs: output.durationMs,
          qualityRunId: run.id,
          qualityStepId: step.id,
          inputTokens,
          outputTokens,
          retryCount: Math.max(0, step.attemptCount - 1),
        }, tx)
      })
      return { stepId: step.id, data: parsed.parsed as T }
    } catch (error) {
      const errorCategory = error instanceof AppError ? error.code : ErrorCode.LLM_CALL_FAILED
      const errorMessage = error instanceof Error ? error.message : String(error)
      await prisma.$transaction(async (tx) => {
        await tx.qualityStep.update({
          where: { id: step.id },
          data: {
            status: QualityStepStatus.FAILED,
            errorCategory,
            errorMessage,
            completedAt: new Date(),
          },
        })
        await aiLogRepository.create({
          projectId: run.projectId,
          stage: input.stage,
          prompt: input.prompt,
          success: false,
          errorMessage,
          qualityRunId: run.id,
          qualityStepId: step.id,
          retryCount: Math.max(0, step.attemptCount - 1),
          errorCategory,
        }, tx)
      })
      throw error
    }
  }

  async recordExternal<T>(input: ExecuteQualityStepInput & {
    operation: () => Promise<T>
  }): Promise<{ stepId: string; data: T | undefined }> {
    const round = input.round || 1
    const idempotencyKey = `${input.runId}:${input.stepType}:${round}`
    const existing = await prisma.qualityStep.findUnique({ where: { idempotencyKey } })
    if (existing?.status === QualityStepStatus.PASSED) {
      return {
        stepId: existing.id,
        data: existing.outputJson ? JSON.parse(existing.outputJson) as T : undefined,
      }
    }
    const run = await qualityJobRunner.assertCanContinue(input.runId)
    if (run.callCount >= run.callBudget) {
      throw new AppError(ErrorCode.LLM_CALL_FAILED, `质量运行已达到调用预算 ${run.callBudget}`, 409)
    }
    const roleConfig = await llmRoleConfigService.resolve(input.role)
    const startedAt = new Date()
    const step = existing
      ? await prisma.qualityStep.update({
          where: { id: existing.id },
          data: {
            status: QualityStepStatus.RUNNING,
            attemptCount: { increment: 1 },
            startedAt: existing.startedAt || startedAt,
            completedAt: null,
            errorCategory: null,
            errorMessage: null,
          },
        })
      : await prisma.qualityStep.create({
          data: {
            runId: run.id,
            projectId: run.projectId,
            chapterNo: run.chapterNo,
            stepType: input.stepType,
            round,
            role: input.role,
            status: QualityStepStatus.RUNNING,
            idempotencyKey,
            prompt: input.prompt,
            inputJson: input.input === undefined ? null : JSON.stringify(input.input),
            attemptCount: 1,
            startedAt,
          },
        })
    await prisma.qualityRun.update({
      where: { id: run.id },
      data: {
        status: QualityRunStatus.RUNNING,
        currentStep: input.stepType,
        heartbeatAt: startedAt,
      },
    })
    let operationResult: T | undefined
    let operationSucceeded = false
    try {
      // If a prior successful log exists for this step (retry scenario), skip the operation
      const priorLog = existing ? await prisma.aiGenerationLog.findFirst({
        where: {
          projectId: run.projectId,
          stage: input.stage,
          success: true,
          createdAt: { gte: step.startedAt || startedAt },
        },
        orderBy: { createdAt: 'desc' },
      }) : null
      if (!priorLog) {
        operationResult = await input.operation()
        operationSucceeded = true
      }
      // Find the log created by the operation (or reuse the prior log)
      const log = priorLog || await prisma.aiGenerationLog.findFirst({
        where: {
          projectId: run.projectId,
          stage: input.stage,
          createdAt: { gte: step.startedAt || startedAt },
        },
        orderBy: { createdAt: 'desc' },
      })
      // If operation executed and returned data, trust it even if the log lookup fails
      if (!log && !operationSucceeded) {
        throw new AppError(
          ErrorCode.LLM_JSON_PARSE_FAILED,
          `场景步骤 ${input.stage} 未产生有效结构化输出：无日志且操作未执行`,
        )
      }
      if (log && !log.success && !operationSucceeded) {
        throw new AppError(
          ErrorCode.LLM_JSON_PARSE_FAILED,
          log.errorMessage || `场景步骤 ${input.stage} 未产生有效结构化输出`,
        )
      }
      // If operation succeeded, use its result; otherwise try to parse from log
      const data = operationSucceeded ? operationResult : (log?.parsedResult ? JSON.parse(log.parsedResult) as T : undefined)
      const inputTokens = log?.inputTokens ?? Math.ceil((log?.prompt || input.prompt).length / 2)
      const outputTokens = log?.outputTokens ?? Math.ceil((log?.rawResponse || '').length / 2)
      const estimatedCost = calculateCost(
        inputTokens,
        outputTokens,
        roleConfig.inputPricePerMillion,
        roleConfig.outputPricePerMillion,
      )
      const completedAt = new Date()
      await prisma.$transaction([
        prisma.qualityStep.update({
          where: { id: step.id },
          data: {
            status: QualityStepStatus.PASSED,
            outputJson: data === undefined ? null : JSON.stringify(data),
            rawResponse: log?.rawResponse || null,
            modelName: log?.modelName || null,
            provider: log?.provider || null,
            inputTokens,
            outputTokens,
            estimatedCost,
            durationMs: log?.durationMs || null,
            completedAt,
          },
        }),
        prisma.qualityRun.update({
          where: { id: run.id },
          data: { callCount: { increment: 1 }, heartbeatAt: completedAt },
        }),
        ...(log ? [prisma.aiGenerationLog.update({
          where: { id: log.id },
          data: {
            qualityRunId: run.id,
            qualityStepId: step.id,
            inputTokens,
            outputTokens,
          },
        })] : []),
      ])
      return { stepId: step.id, data }
    } catch (error) {
      await prisma.qualityStep.update({
        where: { id: step.id },
        data: {
          status: QualityStepStatus.FAILED,
          errorCategory: error instanceof AppError ? error.code : ErrorCode.LLM_CALL_FAILED,
          errorMessage: error instanceof Error ? error.message : String(error),
          completedAt: new Date(),
        },
      })
      throw error
    }
  }
}

export const qualityStepExecutor = new QualityStepExecutor()
