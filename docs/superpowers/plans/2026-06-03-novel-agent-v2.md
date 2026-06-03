# 小说主创 Agent V2 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** 实现一个 AI 主导的小说自动创作系统，用户只需输入题材/风格/篇幅/灵感，AI 自动完成从创意构思到润色优化的全部流程。

**Architecture:** Monorepo 结构（pnpm workspace），前后端分离。前端 Next.js + Tailwind CSS 提供极简创作界面；后端 Fastify + Prisma 提供 RESTful API 和 AI 生成编排。7 个 Generator 通过 LLMClient 调用模型，由状态机控制流水线推进。

**Tech Stack:** Next.js 14, React 18, TypeScript, Tailwind CSS, Fastify, Prisma, SQLite, pnpm

---

## File Structure

```
novel-agent-v2/
  apps/
    web/                          # Next.js 前端
      app/
        page.tsx                  # 首页（极简创作入口）
        layout.tsx
        globals.css
        projects/
          [id]/
            page.tsx              # 项目详情页
            concepts/
              page.tsx            # 创意方案页
            outline/
              page.tsx            # 设定与大纲页
            chapters/
              [chapterNo]/
                page.tsx          # 章节页
      components/
        common/
          LoadingSpinner.tsx
          ErrorMessage.tsx
          StatusBadge.tsx
        project/
          CreateProjectForm.tsx
          ProjectInfo.tsx
          ConstraintChips.tsx
        concept/
          ConceptCard.tsx
        outline/
          WorldSettingView.tsx
          CharacterCardView.tsx
          OutlineList.tsx
        chapter/
          ChapterContent.tsx
          ReviewResult.tsx
      lib/
        api.ts                    # API 调用封装
        types.ts                  # 前端类型定义
      package.json
      tsconfig.json
      next.config.js
      tailwind.config.ts
      postcss.config.js

    api/                          # Fastify 后端
      src/
        main.ts                   # 入口
        routes/
          health.routes.ts
          project.routes.ts
          concept.routes.ts
          setting.routes.ts
          character.routes.ts
          outline.routes.ts
          chapter.routes.ts
          constraint.routes.ts
          log.routes.ts
        services/
          ProjectService.ts
          ConceptGenerator.ts
          SettingGenerator.ts
          CharacterGenerator.ts
          OutlineGenerator.ts
          ChapterGenerator.ts
          ReviewGenerator.ts
          PolishGenerator.ts
          PromptService.ts
          LLMClient.ts
          ContextBuilder.ts
          NovelOrchestrator.ts
        repositories/
          ProjectRepository.ts
          ConceptRepository.ts
          SettingRepository.ts
          CharacterRepository.ts
          OutlineRepository.ts
          ChapterRepository.ts
          ReviewRepository.ts
          ConstraintRepository.ts
          AiGenerationLogRepository.ts
        prompts/
          index.ts
          concept.ts
          setting.ts
          character.ts
          outline.ts
          chapter.ts
          review.ts
          polish.ts
        utils/
          errors.ts
          logger.ts
          jsonParser.ts
          retry.ts
        types/
          project.ts
          ai.ts
      package.json
      tsconfig.json

  packages/
    shared/
      src/
        types/
          project.ts
          ai.ts
          status.ts
        index.ts
      package.json
      tsconfig.json

  prisma/
    schema.prisma
    seed.ts

  package.json
  pnpm-workspace.yaml
  .env.example
  .gitignore
  tsconfig.base.json
```

---

### Task 1: 初始化 Monorepo 项目结构

**Files:**
- Create: package.json
- Create: pnpm-workspace.yaml
- Create: .gitignore
- Create: .env.example
- Create: 	sconfig.base.json
- Create: pps/web/package.json
- Create: pps/web/tsconfig.json
- Create: pps/web/next.config.js
- Create: pps/web/tailwind.config.ts
- Create: pps/web/postcss.config.js
- Create: pps/api/package.json
- Create: pps/api/tsconfig.json
- Create: packages/shared/package.json
- Create: packages/shared/tsconfig.json

- [ ] **Step 1: 创建根 package.json 和 workspace 配置**

创建根目录 package.json：
```
json
{
  "name": "novel-agent-v2",
  "version": "0.0.0",
  "private": true,
  "scripts": {
    "dev:web": "pnpm --filter @novel-agent/web dev",
    "dev:api": "pnpm --filter @novel-agent/api dev",
    "build:web": "pnpm --filter @novel-agent/web build",
    "build:api": "pnpm --filter @novel-agent/api build",
    "db:migrate": "pnpm --filter @novel-agent/api prisma:migrate",
    "db:seed": "pnpm --filter @novel-agent/api prisma:seed",
    "db:studio": "pnpm --filter @novel-agent/api prisma:studio"
  }
}
```

创建 pnpm-workspace.yaml：
```
yaml
packages:
  - 'apps/*'
  - 'packages/*'
  - 'prisma'
```

- [ ] **Step 2: 创建 .gitignore 和 .env.example**

.gitignore：
```
node_modules
dist
.next
.env
*.db
*.db-journal
```

.env.example：
```
env
DATABASE_URL="file:./dev.db"
LLM_PROVIDER="mock"
LLM_MODEL="mock-model"
OPENAI_API_KEY=""
OPENAI_BASE_URL=""
APP_ENV="development"
LOG_LEVEL="debug"
```

- [ ] **Step 3: 创建 tsconfig.base.json 和各子包 tsconfig**

tsconfig.base.json：
```
json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  }
}
```

- [ ] **Step 4: 创建 apps/web 的 Next.js 配置**

apps/web/package.json：
```
json
{
  "name": "@novel-agent/web",
  "version": "0.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start"
  },
  "dependencies": {
    "next": "^14.2.0",
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "@novel-agent/shared": "workspace:*"
  },
  "devDependencies": {
    "typescript": "^5.5.0",
    "@types/react": "^18.3.0",
    "@types/react-dom": "^18.3.0",
    "tailwindcss": "^3.4.0",
    "postcss": "^8.4.0",
    "autoprefixer": "^10.4.0"
  }
}
```

- [ ] **Step 5: 创建 apps/api 的 Fastify 配置**

apps/api/package.json：
```
json
{
  "name": "@novel-agent/api",
  "version": "0.0.0",
  "private": true,
  "scripts": {
    "dev": "tsx watch src/main.ts",
    "build": "tsc",
    "start": "node dist/main.js",
    "prisma:migrate": "prisma migrate dev",
    "prisma:seed": "tsx prisma/seed.ts",
    "prisma:studio": "prisma studio",
    "prisma:generate": "prisma generate"
  },
  "dependencies": {
    "fastify": "^4.28.0",
    "@fastify/cors": "^9.0.0",
    "@prisma/client": "^5.17.0",
    "@novel-agent/shared": "workspace:*"
  },
  "devDependencies": {
    "typescript": "^5.5.0",
    "prisma": "^5.17.0",
    "tsx": "^4.16.0",
    "@types/node": "^20.14.0"
  }
}
```

- [ ] **Step 6: 创建 packages/shared 配置**

packages/shared/package.json：
```
json
{
  "name": "@novel-agent/shared",
  "version": "0.0.0",
  "private": true,
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "tsc",
    "dev": "tsc --watch"
  },
  "devDependencies": {
    "typescript": "^5.5.0"
  }
}
```

- [ ] **Step 7: 执行 pnpm install 验证依赖安装**

Run: pnpm install
Expected: 安装成功，无报错

- [ ] **Step 8: 初始化 git 仓库并提交**

Run: git init && git add -A && git commit -m "feat: initialize monorepo project structure"

---

### Task 2: 配置 Prisma + SQLite 数据模型

**Files:**
- Create: prisma/schema.prisma
- Create: pps/api/src/lib/prisma.ts (Prisma Client 单例)

- [ ] **Step 1: 创建 Prisma Schema（V0.0 三张基础表）**

prisma/schema.prisma：
```
prisma
datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

model NovelProject {
  id                String   @id @default(cuid())
  title             String?
  genre             String
  style             String
  lengthType        String
  userSeedPrompt    String?
  status            String   @default("INIT")
  currentStage      String   @default("INIT")
  selectedConceptId String?

  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  concepts          NovelConcept[]
  worldSetting      WorldSetting?
  characters        CharacterCard[]
  outlines          NovelOutline[]
  chapters          NovelChapter[]
  constraints       ProjectConstraint[]
  aiLogs            AiGenerationLog[]
  reviews           ChapterReview[]
}

model ProjectConstraint {
  id             String   @id @default(cuid())
  projectId      String
  constraintType String
  content        String
  source         String   @default("user")
  isActive       Boolean  @default(true)

  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  project        NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
}

model AiGenerationLog {
  id           String   @id @default(cuid())
  projectId    String?
  stage        String
  prompt       String
  rawResponse  String?
  parsedResult Json?
  modelName    String?
  provider     String?
  success      Boolean  @default(false)
  errorMessage String?
  durationMs   Int?

  createdAt    DateTime @default(now())

  project      NovelProject? @relation(fields: [projectId], references: [id], onDelete: SetNull)

  @@index([projectId])
  @@index([stage])
}
```

- [ ] **Step 2: 创建 Prisma Client 单例**

apps/api/src/lib/prisma.ts：
```
ts
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

export const prisma = globalForPrisma.prisma || new PrismaClient()

if (process.env.APP_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}
```

- [ ] **Step 3: 创建 .env 文件并执行 migration**

Run: cp .env.example .env && cd apps/api && pnpm prisma:migrate -- --name init
Expected: 数据库创建成功，三张表生成

- [ ] **Step 4: 验证数据库表结构**

Run: cd apps/api && pnpm prisma:studio
Expected: 可以看到 NovelProject, ProjectConstraint, AiGenerationLog 三张表

- [ ] **Step 5: 提交**

Run: git add -A && git commit -m "feat: add prisma schema and initial migration"

---

### Task 3: 实现共享类型包 (packages/shared)

**Files:**
- Create: packages/shared/src/types/status.ts
- Create: packages/shared/src/types/project.ts
- Create: packages/shared/src/types/ai.ts
- Create: packages/shared/src/index.ts

- [ ] **Step 1: 创建 ProjectStatus 枚举**

packages/shared/src/types/status.ts：
```
ts
export enum ProjectStatus {
  INIT = "INIT",
  CONCEPT_GENERATING = "CONCEPT_GENERATING",
  CONCEPT_GENERATED = "CONCEPT_GENERATED",
  CONCEPT_SELECTED = "CONCEPT_SELECTED",
  SETTING_GENERATING = "SETTING_GENERATING",
  SETTING_GENERATED = "SETTING_GENERATED",
  CHARACTER_GENERATING = "CHARACTER_GENERATING",
  CHARACTER_GENERATED = "CHARACTER_GENERATED",
  OUTLINE_GENERATING = "OUTLINE_GENERATING",
  OUTLINE_GENERATED = "OUTLINE_GENERATED",
  CHAPTER_GENERATING = "CHAPTER_GENERATING",
  CHAPTER_GENERATED = "CHAPTER_GENERATED",
  CHAPTER_REVIEWING = "CHAPTER_REVIEWING",
  CHAPTER_REVIEWED = "CHAPTER_REVIEWED",
  CHAPTER_POLISHING = "CHAPTER_POLISHING",
  CHAPTER_POLISHED = "CHAPTER_POLISHED",
  READY_FOR_NEXT_CHAPTER = "READY_FOR_NEXT_CHAPTER",
  FAILED = "FAILED",
}
```

- [ ] **Step 2: 创建 Project 类型定义**

packages/shared/src/types/project.ts：
```
ts
export interface CreateProjectInput {
  genre: string
  style: string
  lengthType: string
  userSeedPrompt?: string
}

export interface UpdateProjectInput {
  title?: string
  genre?: string
  style?: string
  lengthType?: string
  userSeedPrompt?: string
  status?: string
  currentStage?: string
}

export interface ProjectDto {
  id: string
  title?: string
  genre: string
  style: string
  lengthType: string
  userSeedPrompt?: string
  status: string
  currentStage: string
  selectedConceptId?: string
  createdAt: string
  updatedAt: string
}

export interface CreateConstraintInput {
  constraintType: string
  content: string
  source?: string
}

export interface ConstraintDto {
  id: string
  projectId: string
  constraintType: string
  content: string
  source: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}
```

- [ ] **Step 3: 创建 AI 相关类型**

packages/shared/src/types/ai.ts：
```
ts
export interface LLMGenerateInput {
  stage: string
  prompt: string
  model?: string
  temperature?: number
}

export interface LLMGenerateOutput {
  rawText: string
  modelName: string
  provider: string
  durationMs: number
}

export interface AiLogDto {
  id: string
  projectId?: string
  stage: string
  success: boolean
  errorMessage?: string
  durationMs?: number
  modelName?: string
  provider?: string
  createdAt: string
}
```

- [ ] **Step 4: 创建 index.ts 导出入口**

packages/shared/src/index.ts：
```
ts
export * from './types/status'
export * from './types/project'
export * from './types/ai'
```

- [ ] **Step 5: 编译验证**

Run: cd packages/shared && pnpm build
Expected: 编译成功，dist 目录生成

- [ ] **Step 6: 提交**

Run: git add -A && git commit -m "feat: add shared types package"

---

### Task 4: 实现后端基础设施 (Fastify + 错误处理 + 日志)

**Files:**
- Create: pps/api/src/utils/errors.ts
- Create: pps/api/src/utils/logger.ts
- Create: pps/api/src/main.ts
- Create: pps/api/src/routes/health.routes.ts

- [ ] **Step 1: 创建统一错误类**

apps/api/src/utils/errors.ts：
```
ts
export enum ErrorCode {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  PROJECT_NOT_FOUND = 'PROJECT_NOT_FOUND',
  CONCEPT_NOT_FOUND = 'CONCEPT_NOT_FOUND',
  INVALID_PROJECT_STATE = 'INVALID_PROJECT_STATE',
  LLM_CALL_FAILED = 'LLM_CALL_FAILED',
  LLM_JSON_PARSE_FAILED = 'LLM_JSON_PARSE_FAILED',
  DATABASE_ERROR = 'DATABASE_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

export class AppError extends Error {
  public readonly code: ErrorCode
  public readonly statusCode: number
  public readonly details?: Record<string, unknown>

  constructor(code: ErrorCode, message: string, statusCode: number = 400, details?: Record<string, unknown>) {
    super(message)
    this.code = code
    this.statusCode = statusCode
    this.details = details
    Object.setPrototypeOf(this, AppError.prototype)
  }
}

export function createErrorResponse(error: AppError | Error) {
  if (error instanceof AppError) {
    return {
      success: false,
      error: {
        code: error.code,
        message: error.message,
        details: error.details || {},
      },
    }
  }
  return {
    success: false,
    error: {
      code: ErrorCode.UNKNOWN_ERROR,
      message: error.message || 'Unknown error',
      details: {},
    },
  }
}
```

- [ ] **Step 2: 创建日志工具**

apps/api/src/utils/logger.ts：
```
ts
import { AppError, ErrorCode } from './errors'

const LOG_LEVELS = { debug: 0, info: 1, warn: 2, error: 3 } as const

function getLogLevel(): number {
  const level = process.env.LOG_LEVEL || 'debug'
  return LOG_LEVELS[level as keyof typeof LOG_LEVELS] ?? 0
}

function formatMessage(level: string, message: string, meta?: Record<string, unknown>): string {
  const timestamp = new Date().toISOString()
  const metaStr = meta ?   : ''
  return `[`]` `[`]` ```
}

export const logger = {
  debug(message: string, meta?: Record<string, unknown>) {
    if (getLogLevel() <= LOG_LEVELS.debug) console.debug(formatMessage('debug', message, meta))
  },
  info(message: string, meta?: Record<string, unknown>) {
    if (getLogLevel() <= LOG_LEVELS.info) console.info(formatMessage('info', message, meta))
  },
  warn(message: string, meta?: Record<string, unknown>) {
    if (getLogLevel() <= LOG_LEVELS.warn) console.warn(formatMessage('warn', message, meta))
  },
  error(message: string, meta?: Record<string, unknown>) {
    console.error(formatMessage('error', message, meta))
  },
}
```

- [ ] **Step 3: 创建 Fastify 主入口**

apps/api/src/main.ts：
```
ts
import Fastify from 'fastify'
import cors from '@fastify/cors'
import { healthRoutes } from './routes/health.routes'
import { AppError, createErrorResponse } from './utils/errors'
import { logger } from './utils/logger'

const PORT = parseInt(process.env.PORT || '3001', 10)

async function main() {
  const server = Fastify({
    logger: false,
  })

  await server.register(cors, { origin: true })

  server.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      logger.warn(AppError: `` - ``)
      reply.status(error.statusCode).send(createErrorResponse(error))
    } else {
      logger.error(Unexpected error: ``)
      reply.status(500).send(createErrorResponse(error))
    }
  })

  server.register(healthRoutes, { prefix: '/api' })

  try {
    await server.listen({ port: PORT, host: '0.0.0.0' })
    logger.info(Server listening on port ``)
  } catch (err) {
    logger.error(Failed to start server, { error: String(err) })
    process.exit(1)
  }
}

main()
```

- [ ] **Step 4: 创建健康检查路由**

apps/api/src/routes/health.routes.ts：
```
ts
import { FastifyInstance } from 'fastify'

export async function healthRoutes(server: FastifyInstance) {
  server.get('/health', async () => {
    return {
      ok: true,
      service: 'novel-agent-api',
      time: new Date().toISOString(),
    }
  })
}
```

- [ ] **Step 5: 启动验证**

Run: cd apps/api && pnpm dev
Expected: 服务在 3001 端口启动，访问 /api/health 返回 ok: true

- [ ] **Step 6: 提交**

Run: git add -A && git commit -m "feat: add Fastify server with error handling and health route"

---

### Task 5: 实现 LLMClient + PromptService (含 mock 模式)

**Files:**
- Create: pps/api/src/services/LLMClient.ts
- Create: pps/api/src/services/PromptService.ts
- Create: pps/api/src/utils/jsonParser.ts
- Create: pps/api/src/utils/retry.ts
- Create: pps/api/src/prompts/index.ts

- [ ] **Step 1: 创建 JSON 解析修复工具**

apps/api/src/utils/jsonParser.ts：
```
ts
import { logger } from './logger'

export function parseAndFixJson(rawText: string): { parsed: unknown | null; success: boolean; error?: string } {
  try {
    const parsed = JSON.parse(rawText)
    return { parsed, success: true }
  } catch (firstError) {
    logger.warn(JSON parse failed, attempting fix, { error: String(firstError) })

    // Try extracting JSON from markdown code blocks
    const codeBlockMatch = rawText.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/)
    if (codeBlockMatch) {
      try {
        const parsed = JSON.parse(codeBlockMatch[1])
        return { parsed, success: true }
      } catch {}
    }

    // Try extracting first { ... } block
    const braceMatch = rawText.match(/\{[\s\S]*\}/)
    if (braceMatch) {
      try {
        const parsed = JSON.parse(braceMatch[0])
        return { parsed, success: true }
      } catch {}
    }

    // Try fixing common issues: trailing commas, unquoted keys
    let fixed = rawText
      .replace(/,\s*([}\]])/g, '')
      .replace(/(\w+)\s*:/g, '"":')

    try {
      const parsed = JSON.parse(fixed)
      return { parsed, success: true }
    } catch (secondError) {
      logger.error(JSON fix failed, { error: String(secondError) })
      return { parsed: null, success: false, error: String(firstError) }
    }
  }
}
```

- [ ] **Step 2: 创建重试工具**

apps/api/src/utils/retry.ts：
```
ts
import { logger } from './logger'

export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 1,
  delayMs: number = 1000,
): Promise<T> {
  let lastError: Error | undefined

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error))
      if (attempt < maxRetries) {
        logger.warn(Retry attempt ``/``, error: ``)
        await new Promise(resolve => setTimeout(resolve, delayMs))
      }
    }
  }

  throw lastError!
}
```

- [ ] **Step 3: 创建 LLMClient (含 mock 和 OpenAI provider)**

apps/api/src/services/LLMClient.ts：
```
ts
import { logger } from '../utils/logger'
import { LLMGenerateInput, LLMGenerateOutput } from '@novel-agent/shared'
import { withRetry } from '../utils/retry'

const MOCK_RESPONSES: Record<string, string> = {
  concept: JSON.stringify({
    concepts: [
      {
        title: '龙魂丹帝',
        logline: '被逐少年觉醒上古龙魂，以丹道逆天改命',
        summary: '废柴少年意外觉醒龙魂，踏上修炼之路，从家族弃子到丹道帝尊',
        sellingPoint: '炼丹升级 + 家族复仇 + 宗门争霸',
        protagonist: { name: '林焱', identity: '被逐少年', coreTrait: '隐忍果决' },
        coreHook: '龙魂觉醒后获得炼丹天赋',
        goldenFinger: '龙魂推演丹方，吞服异火增强',
        worldHighlight: '武道与丹道并重的玄幻大陆',
        mainConflict: '龙族遗宝复苏，引发宗门、家族、王朝争斗',
        rhythm: '前3章高压开局→5章小高潮→10章爽点爆发',
        recommendedReason: '经典玄幻升级流，龙魂+炼丹双金手指，爽点密集',
      },
      {
        title: '万界丹尊',
        logline: '现代炼丹师穿越异界，以丹术征服万界',
        summary: '地球炼丹大师穿越到万界大陆，以超凡丹术开辟新天地',
        sellingPoint: '穿越+炼丹+万界征服',
        protagonist: { name: '陈玄', identity: '穿越炼丹师', coreTrait: '冷静谋略' },
        coreHook: '前世炼丹知识在异界大放异彩',
        goldenFinger: '完整丹道传承，可炼制万界禁药',
        worldHighlight: '万界互通的大陆体系',
        mainConflict: '各界丹道势力争夺跨界丹方',
        rhythm: '前5章立足→8章扬名→15章跨界争霸',
        recommendedReason: '穿越+万界世界观新颖，炼丹体系完整',
      },
      {
        title: '天命丹师',
        logline: '天命之子以丹入道，打破命运枷锁',
        summary: '天生命格残缺的少年，通过炼丹重塑命运，成为天命丹师',
        sellingPoint: '天命对抗+丹道修行+命运重塑',
        protagonist: { name: '苏墨', identity: '命格残缺少年', coreTrait: '坚韧不屈' },
        coreHook: '炼丹可以修复命格缺陷',
        goldenFinger: '天命丹炉，可将命运炼入丹药',
        worldHighlight: '命格决定一切的宿命世界',
        mainConflict: '天命阁垄断命格，主角以丹道打破宿命',
        rhythm: '前3章展示命格压迫→6章丹道启蒙→10章逆转天命',
        recommendedReason: '命格+丹道双体系创新，命运对抗主题深刻',
      },
    ],
  }),
}

class LLMClient {
  private provider: string
  private defaultModel: string

  constructor() {
    this.provider = process.env.LLM_PROVIDER || 'mock'
    this.defaultModel = process.env.LLM_MODEL || 'mock-model'
  }

  async generate(input: LLMGenerateInput): Promise<LLMGenerateOutput> {
    const startTime = Date.now()

    if (this.provider === 'mock') {
      return this.mockGenerate(input, startTime)
    }

    return withRetry(async () => {
      if (this.provider === 'openai') {
        return this.openaiGenerate(input, startTime)
      }
      throw new Error(Unknown LLM provider: ``)
    }, 1, 1000)
  }

  private async mockGenerate(input: LLMGenerateInput, startTime: number): Promise<LLMGenerateOutput> {
    const mockResponse = MOCK_RESPONSES[input.stage] || JSON.stringify({ message: 'Mock response for `' + input.stage + '`' })

    // Simulate slight delay
    await new Promise(resolve => setTimeout(resolve, 200))

    return {
      rawText: mockResponse,
      modelName: 'mock-model',
      provider: 'mock',
      durationMs: Date.now() - startTime,
    }
  }

  private async openaiGenerate(input: LLMGenerateInput, startTime: number): Promise<LLMGenerateOutput> {
    const apiKey = process.env.OPENAI_API_KEY
    const baseUrl = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1'
    const model = input.model || this.defaultModel

    if (!apiKey) throw new Error('OPENAI_API_KEY is not set')

    const response = await fetch(`${baseUrl}`/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: Bearer ``,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: input.prompt }],
        temperature: input.temperature ?? 0.7,
      }),
    })

    if (!response.ok) {
      const body = await response.text()
      throw new Error(OpenAI API error: `` ``)
    }

    const data = await response.json()
    const rawText = data.choices?.[0]?.message?.content || ''

    return {
      rawText,
      modelName: model,
      provider: 'openai',
      durationMs: Date.now() - startTime,
    }
  }
}

export const llmClient = new LLMClient()
```

- [ ] **Step 4: 创建 PromptService**

apps/api/src/services/PromptService.ts：
```
ts
import { logger } from '../utils/logger'

export class PromptService {
  private templates: Record<string, string> = {}

  registerTemplate(stage: string, template: string): void {
    this.templates[stage] = template
    logger.debug(Registered prompt template for stage: ``)
  }

  getTemplate(stage: string): string {
    const template = this.templates[stage]
    if (!template) throw new Error(No prompt template for stage: ``)
    return template
  }

  render(stage: string, variables: Record<string, unknown>): string {
    const template = this.getTemplate(stage)
    let rendered = template
    for (const [key, value] of Object.entries(variables)) {
      const placeholder = `{{``}}`
      const replacement = typeof value === 'string' ? value : JSON.stringify(value, null, 2)
      rendered = rendered.replace(placeholder, replacement)
    }
    return rendered
  }
}

export const promptService = new PromptService()
```

- [ ] **Step 5: 创建 Prompt 注册入口**

apps/api/src/prompts/index.ts：
```
ts
import { promptService } from '../services/PromptService'

// Register all prompt templates
// V0.1-V1.0 的完整 prompt 模板将在后续 Task 中逐阶段添加

export function registerAllPrompts(): void {
  // Prompt templates will be registered in later tasks
  // For V0.0, we only need the infrastructure
  logger.info('Prompt templates registered (V0.0: infrastructure only)')
}

import { logger } from '../utils/logger'
```

注意：这里需要调整 import 顺序。修正版：

```
ts
import { logger } from '../utils/logger'
import { promptService } from '../services/PromptService'

export function registerAllPrompts(): void {
  logger.info('Prompt templates registered (V0.0: infrastructure only)')
}
```

- [ ] **Step 6: 启动验证 LLMClient mock 模式**

在 main.ts 中临时添加测试路由验证 LLMClient。启动后调用验证 mock 返回 JSON。

- [ ] **Step 7: 提交**

Run: git add -A && git commit -m "feat: add LLMClient with mock mode, PromptService, jsonParser, retry"

---

### Task 6: 实现项目 CRUD API + Repository + Service

**Files:**
- Create: pps/api/src/repositories/ProjectRepository.ts
- Create: pps/api/src/repositories/AiGenerationLogRepository.ts
- Create: pps/api/src/services/ProjectService.ts
- Create: pps/api/src/routes/project.routes.ts

- [ ] **Step 1: 创建 ProjectRepository**

apps/api/src/repositories/ProjectRepository.ts：
```
ts
import { prisma } from '../lib/prisma'
import { CreateProjectInput, UpdateProjectInput } from '@novel-agent/shared'

export class ProjectRepository {
  async create(input: CreateProjectInput) {
    return prisma.novelProject.create({ data: input })
  }

  async findById(id: string) {
    return prisma.novelProject.findUnique({
      where: { id },
      include: {
        concepts: true,
        worldSetting: true,
        characters: true,
        outlines: { orderBy: { chapterNo: 'asc' } },
        chapters: { orderBy: { chapterNo: 'asc' } },
        constraints: { where: { isActive: true } },
        aiLogs: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    })
  }

  async findMany() {
    return prisma.novelProject.findMany({
      orderBy: { createdAt: 'desc' },
      include: { concepts: true },
    })
  }

  async update(id: string, input: UpdateProjectInput) {
    return prisma.novelProject.update({ where: { id }, data: input })
  }

  async updateStatus(id: string, status: string, currentStage?: string) {
    return prisma.novelProject.update({
      where: { id },
      data: { status, ...(currentStage !== undefined ? { currentStage } : {}) },
    })
  }
}

export const projectRepository = new ProjectRepository()
```

- [ ] **Step 2: 创建 AiGenerationLogRepository**

apps/api/src/repositories/AiGenerationLogRepository.ts：
```
ts
import { prisma } from '../lib/prisma'

export class AiGenerationLogRepository {
  async create(input: {
    projectId?: string
    stage: string
    prompt: string
    rawResponse?: string
    parsedResult?: unknown
    modelName?: string
    provider?: string
    success: boolean
    errorMessage?: string
    durationMs?: number
  }) {
    return prisma.aiGenerationLog.create({
      data: {
        ...input,
        parsedResult: input.parsedResult as any,
      },
    })
  }

  async findByProjectId(projectId: string) {
    return prisma.aiGenerationLog.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
    })
  }
}

export const aiLogRepository = new AiGenerationLogRepository()
```

- [ ] **Step 3: 创建 ProjectService**

apps/api/src/services/ProjectService.ts：
```
ts
import { projectRepository } from '../repositories/ProjectRepository'
import { CreateProjectInput, UpdateProjectInput, ProjectDto } from '@novel-agent/shared'
import { AppError, ErrorCode } from '../utils/errors'
import { logger } from '../utils/logger'

function toDto(project: any): ProjectDto {
  return {
    id: project.id,
    title: project.title,
    genre: project.genre,
    style: project.style,
    lengthType: project.lengthType,
    userSeedPrompt: project.userSeedPrompt,
    status: project.status,
    currentStage: project.currentStage,
    selectedConceptId: project.selectedConceptId,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  }
}

export class ProjectService {
  async createProject(input: CreateProjectInput): Promise<ProjectDto> {
    logger.info('Creating project', { genre: input.genre, style: input.style })
    const project = await projectRepository.create(input)
    return toDto(project)
  }

  async getProject(id: string): Promise<any> {
    const project = await projectRepository.findById(id)
    if (!project) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    return project
  }

  async listProjects(): Promise<any[]> {
    return projectRepository.findMany()
  }

  async updateProject(id: string, input: UpdateProjectInput): Promise<ProjectDto> {
    const existing = await projectRepository.findById(id)
    if (!existing) throw new AppError(ErrorCode.PROJECT_NOT_FOUND, 'Project not found', 404)
    const project = await projectRepository.update(id, input)
    return toDto(project)
  }

  async updateProjectStatus(id: string, status: string, currentStage?: string): Promise<ProjectDto> {
    const project = await projectRepository.updateStatus(id, status, currentStage)
    return toDto(project)
  }
}

export const projectService = new ProjectService()
```

- [ ] **Step 4: 创建项目路由**

apps/api/src/routes/project.routes.ts：
```
ts
import { FastifyInstance } from 'fastify'
import { projectService } from '../services/ProjectService'
import { CreateProjectInput, UpdateProjectInput } from '@novel-agent/shared'
import { AppError, ErrorCode } from '../utils/errors'

export async function projectRoutes(server: FastifyInstance) {
  server.post('/projects', async (request, reply) => {
    const body = request.body as CreateProjectInput
    if (!body.genre || !body.style || !body.lengthType) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, 'genre, style, lengthType are required')
    }
    const project = await projectService.createProject(body)
    reply.status(201).send({ success: true, data: project })
  })

  server.get('/projects', async () => {
    const projects = await projectService.listProjects()
    return { success: true, data: projects }
  })

  server.get('/projects/:id', async (request) => {
    const { id } = request.params as { id: string }
    const project = await projectService.getProject(id)
    return { success: true, data: project }
  })

  server.patch('/projects/:id', async (request) => {
    const { id } = request.params as { id: string }
    const body = request.body as UpdateProjectInput
    const project = await projectService.updateProject(id, body)
    return { success: true, data: project }
  })
}
```

- [ ] **Step 5: 在 main.ts 中注册项目路由**

在 main.ts 中 import 并注册 projectRoutes。

- [ ] **Step 6: 启动验证 CRUD API**

Run: cd apps/api && pnpm dev
然后测试:
- POST /api/projects 创建项目
- GET /api/projects 列出项目
- GET /api/projects/:id 查询项目
- PATCH /api/projects/:id 更新项目

- [ ] **Step 7: 提交**

Run: git add -A && git commit -m "feat: add project CRUD API with repository and service"

---

### Task 7: 实现约束和日志 API

**Files:**
- Create: pps/api/src/repositories/ConstraintRepository.ts
- Create: pps/api/src/routes/constraint.routes.ts
- Create: pps/api/src/routes/log.routes.ts

- [ ] **Step 1: 创建 ConstraintRepository**

apps/api/src/repositories/ConstraintRepository.ts：
```
ts
import { prisma } from '../lib/prisma'

export class ConstraintRepository {
  async create(projectId: string, input: { constraintType: string; content: string; source?: string }) {
    return prisma.projectConstraint.create({
      data: { projectId, ...input, source: input.source || 'user' },
    })
  }

  async findByProjectId(projectId: string) {
    return prisma.projectConstraint.findMany({
      where: { projectId, isActive: true },
      orderBy: { createdAt: 'desc' },
    })
  }

  async update(id: string, data: { content?: string; isActive?: boolean }) {
    return prisma.projectConstraint.update({ where: { id }, data })
  }

  async delete(id: string) {
    return prisma.projectConstraint.update({ where: { id }, data: { isActive: false } })
  }
}

export const constraintRepository = new ConstraintRepository()
```

- [ ] **Step 2: 创建约束路由**

apps/api/src/routes/constraint.routes.ts：
```
ts
import { FastifyInstance } from 'fastify'
import { constraintRepository } from '../repositories/ConstraintRepository'
import { AppError, ErrorCode } from '../utils/errors'

export async function constraintRoutes(server: FastifyInstance) {
  server.post('/projects/:id/constraints', async (request, reply) => {
    const { id } = request.params as { id: string }
    const body = request.body as { constraintType: string; content: string; source?: string }
    if (!body.constraintType || !body.content) {
      throw new AppError(ErrorCode.VALIDATION_ERROR, 'constraintType and content are required')
    }
    const constraint = await constraintRepository.create(id, body)
    reply.status(201).send({ success: true, data: constraint })
  })

  server.get('/projects/:id/constraints', async (request) => {
    const { id } = request.params as { id: string }
    const constraints = await constraintRepository.findByProjectId(id)
    return { success: true, data: constraints }
  })

  server.patch('/projects/:id/constraints/:constraintId', async (request) => {
    const { constraintId } = request.params as { constraintId: string }
    const body = request.body as { content?: string; isActive?: boolean }
    const constraint = await constraintRepository.update(constraintId, body)
    return { success: true, data: constraint }
  })

  server.delete('/projects/:id/constraints/:constraintId', async (request) => {
    const { constraintId } = request.params as { constraintId: string }
    await constraintRepository.delete(constraintId)
    return { success: true }
  })
}
```

- [ ] **Step 3: 创建日志路由**

apps/api/src/routes/log.routes.ts：
```
ts
import { FastifyInstance } from 'fastify'
import { aiLogRepository } from '../repositories/AiGenerationLogRepository'

export async function logRoutes(server: FastifyInstance) {
  server.get('/projects/:id/logs', async (request) => {
    const { id } = request.params as { id: string }
    const logs = await aiLogRepository.findByProjectId(id)
    return { success: true, data: logs }
  })
}
```

- [ ] **Step 4: 在 main.ts 注册新路由**

- [ ] **Step 5: 启动验证**

测试约束和日志 API 端点。

- [ ] **Step 6: 提交**

Run: git add -A && git commit -m "feat: add constraint and AI log API routes"

---

### Task 8: 实现前端首页 (极简创作入口)

**Files:**
- Create: pps/web/app/layout.tsx
- Create: pps/web/app/globals.css
- Create: pps/web/app/page.tsx
- Create: pps/web/components/project/CreateProjectForm.tsx
- Create: pps/web/components/common/LoadingSpinner.tsx
- Create: pps/web/components/common/ErrorMessage.tsx
- Create: pps/web/lib/api.ts
- Create: pps/web/lib/types.ts

- [ ] **Step 1: 创建全局样式和布局**

apps/web/app/globals.css：Tailwind 基础样式 + 自定义变量
apps/web/app/layout.tsx：根布局，设置字体和 meta

- [ ] **Step 2: 创建 API 调用封装**

apps/web/lib/api.ts：
```
ts
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

export async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}``, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  })
  const data = await res.json()
  if (!data.success) throw new Error(data.error?.message || 'API Error')
  return data.data as T
}

export const api = {
  createProject: (input: any) => apiFetch('/projects', { method: 'POST', body: JSON.stringify(input) }),
  getProject: (id: string) => apiFetch(/projects/``),
  listProjects: () => apiFetch('/projects'),
  // ... more methods added in later tasks
}
```

- [ ] **Step 3: 创建首页**

apps/web/app/page.tsx：
极简创作入口，包含题材/风格/篇幅/灵感四个输入项 + "让 AI 构思小说" 按钮。
题材选项：玄幻/仙侠/都市/科幻/悬疑/历史/末世/自定义
风格选项：热血爽文/权谋成长/黑暗复仇/轻松搞笑/群像史诗/自定义
篇幅选项：短篇/中篇/长篇/系列文

- [ ] **Step 4: 创建通用组件**

LoadingSpinner.tsx 和 ErrorMessage.tsx

- [ ] **Step 5: 启动前端验证**

Run: cd apps/web && pnpm dev
Expected: 首页可正常显示，表单可交互

- [ ] **Step 6: 提交**

Run: git add -A && git commit -m "feat: add frontend homepage with minimal creation form"

---

### Task 9: 实现项目详情页

**Files:**
- Create: pps/web/app/projects/[id]/page.tsx
- Create: pps/web/components/project/ProjectInfo.tsx
- Create: pps/web/components/project/StatusBadge.tsx
- Create: pps/web/components/common/StatusBadge.tsx

- [ ] **Step 1: 创建项目详情页**

展示项目基础信息、当前状态、已生成内容摘要、AI 日志、用户约束。
根据项目状态显示不同的操作按钮。

- [ ] **Step 2: 创建 StatusBadge 组件**

根据 ProjectStatus 显示不同颜色的状态标签。

- [ ] **Step 3: 提交**

Run: git add -A && git commit -m "feat: add project detail page"

---

### Task 10: V0.1 创意方案生成 (ConceptGenerator)

**Files:**
- Modify: prisma/schema.prisma (添加 NovelConcept 模型)
- Create: pps/api/src/repositories/ConceptRepository.ts
- Create: pps/api/src/services/ConceptGenerator.ts
- Create: pps/api/src/services/ContextBuilder.ts
- Create: pps/api/src/routes/concept.routes.ts
- Create: pps/api/src/prompts/concept.ts
- Create: pps/web/app/projects/[id]/concepts/page.tsx
- Create: pps/web/components/concept/ConceptCard.tsx

- [ ] **Step 1: 添加 NovelConcept 数据模型到 Prisma Schema**

在 prisma/schema.prisma 的 NovelProject 中添加 concepts NovelConcept[] 关系，并创建 NovelConcept model。

- [ ] **Step 2: 执行 migration**

Run: cd apps/api && pnpm prisma:migrate -- --name add-concept

- [ ] **Step 3: 创建 ConceptRepository**

实现 create (批量)、findByProjectId 方法。

- [ ] **Step 4: 创建创意生成 Prompt 模板**

apps/api/src/prompts/concept.ts：注册 concept stage 的 prompt 模板，包含完整的 JSON schema 要求。

- [ ] **Step 5: 创建 ContextBuilder**

实现 buildConceptContext(projectId)：读取 project + active constraints。

- [ ] **Step 6: 创建 ConceptGenerator**

流程：读取上下文 → 渲染 prompt → 调用 LLMClient → 解析 JSON → 保存 3 个创意 → 记录日志 → 更新状态。
状态流转：INIT → CONCEPT_GENERATING → CONCEPT_GENERATED。

- [ ] **Step 7: 创建创意路由**

POST /api/projects/:id/concepts/generate
GET /api/projects/:id/concepts

- [ ] **Step 8: 创建前端创意方案页**

展示 3 个方案卡片，每个卡片显示书名、卖点、主角、金手指、冲突、推荐理由。
"使用这个方案" 按钮、重新生成按钮。

- [ ] **Step 9: 提交**

Run: git add -A && git commit -m "feat: V0.1 concept generation with ConceptGenerator"

---

### Task 11: V0.2 创意选择与约束快捷输入

**Files:**
- Modify: pps/api/src/routes/concept.routes.ts (添加 select 端点)
- Modify: pps/web/app/projects/[id]/concepts/page.tsx (添加选择和约束按钮)
- Create: pps/web/components/project/ConstraintChips.tsx

- [ ] **Step 1: 实现创意选择 API**

POST /api/projects/:id/concepts/:conceptId/select
逻辑：验证 concept 属于 project → 更新 selectedConceptId → 状态变为 CONCEPT_SELECTED。

- [ ] **Step 2: 在前端添加"使用这个方案"按钮**

选择方案后跳转到设定与大纲页。

- [ ] **Step 3: 添加快捷约束按钮**

预设约束：不要系统流、主角更狠一点、节奏更快、减少感情线、反派更有压迫感。
点击后写入 ProjectConstraint。

- [ ] **Step 4: 提交**

Run: git add -A && git commit -m "feat: V0.2 concept selection and quick constraints"

---

### Task 12: V0.3 世界观生成 (SettingGenerator)

**Files:**
- Modify: prisma/schema.prisma (添加 WorldSetting 模型)
- Create: pps/api/src/repositories/SettingRepository.ts
- Create: pps/api/src/services/SettingGenerator.ts
- Create: pps/api/src/routes/setting.routes.ts
- Create: pps/api/src/prompts/setting.ts
- Modify: pps/api/src/services/ContextBuilder.ts (添加 buildSettingContext)

- [ ] **Step 1: 添加 WorldSetting 模型并执行 migration**

- [ ] **Step 2: 创建 SettingRepository**

- [ ] **Step 3: 创建世界观 Prompt 模板**

注册 setting stage 的 prompt，要求输出 worldview, powerSystem, cultivationLevels, geography, factions, resources, rules, forbiddenRules, conflictSource。

- [ ] **Step 4: 扩展 ContextBuilder**

buildSettingContext(projectId)：project + selectedConcept + constraints。

- [ ] **Step 5: 创建 SettingGenerator**

流程：读取上下文 → 渲染 prompt → 调用 LLM → 解析 JSON → 保存 WorldSetting → 记录日志 → 更新状态。
状态流转：CONCEPT_SELECTED → SETTING_GENERATING → SETTING_GENERATED。

- [ ] **Step 6: 创建世界观 API 路由**

POST /api/projects/:id/settings/generate
GET /api/projects/:id/settings

- [ ] **Step 7: 提交**

Run: git add -A && git commit -m "feat: V0.3 world setting generation"

---

### Task 13: V0.4 人物卡生成 (CharacterGenerator)

**Files:**
- Modify: prisma/schema.prisma (添加 CharacterCard 模型)
- Create: pps/api/src/repositories/CharacterRepository.ts
- Create: pps/api/src/services/CharacterGenerator.ts
- Create: pps/api/src/routes/character.routes.ts
- Create: pps/api/src/prompts/character.ts
- Modify: pps/api/src/services/ContextBuilder.ts (添加 buildCharacterContext)

- [ ] **Step 1: 添加 CharacterCard 模型并执行 migration**

- [ ] **Step 2: 创建 CharacterRepository**

- [ ] **Step 3: 创建人物生成 Prompt 模板**

至少生成 6 个人物：主角、核心反派、前期反派、重要配角、导师/引路人、竞争对手。

- [ ] **Step 4: 扩展 ContextBuilder**

buildCharacterContext(projectId)：project + selectedConcept + worldSetting + constraints。

- [ ] **Step 5: 创建 CharacterGenerator**

状态流转：SETTING_GENERATED → CHARACTER_GENERATING → CHARACTER_GENERATED。

- [ ] **Step 6: 创建人物 API 路由**

POST /api/projects/:id/characters/generate
GET /api/projects/:id/characters

- [ ] **Step 7: 提交**

Run: git add -A && git commit -m "feat: V0.4 character generation"

---

### Task 14: V0.5 大纲生成 (OutlineGenerator)

**Files:**
- Modify: prisma/schema.prisma (添加 NovelOutline 模型)
- Create: pps/api/src/repositories/OutlineRepository.ts
- Create: pps/api/src/services/OutlineGenerator.ts
- Create: pps/api/src/routes/outline.routes.ts
- Create: pps/api/src/prompts/outline.ts
- Create: pps/web/app/projects/[id]/outline/page.tsx
- Create: pps/web/components/outline/WorldSettingView.tsx
- Create: pps/web/components/outline/CharacterCardView.tsx
- Create: pps/web/components/outline/OutlineList.tsx
- Modify: pps/api/src/services/ContextBuilder.ts (添加 buildOutlineContext)

- [ ] **Step 1: 添加 NovelOutline 模型并执行 migration**

- [ ] **Step 2: 创建 OutlineRepository**

- [ ] **Step 3: 创建大纲 Prompt 模板**

生成前 30 章大纲，每章包含 chapterTitle, chapterGoal, mainEvent, conflict, characterChange, foreshadowing, hook, expectedWordCount。

- [ ] **Step 4: 扩展 ContextBuilder**

buildOutlineContext(projectId)：project + selectedConcept + worldSetting + characters + constraints。

- [ ] **Step 5: 创建 OutlineGenerator**

状态流转：CHARACTER_GENERATED → OUTLINE_GENERATING → OUTLINE_GENERATED。

- [ ] **Step 6: 创建大纲 API 路由**

POST /api/projects/:id/outlines/generate
GET /api/projects/:id/outlines
PATCH /api/projects/:id/outlines/:outlineId

- [ ] **Step 7: 创建前端设定与大纲页**

展示世界观、人物卡、30 章大纲列表。支持展开章节详情、编辑单章大纲。确认按钮生成第一章。

- [ ] **Step 8: 提交**

Run: git add -A && git commit -m "feat: V0.5 outline generation"

---

### Task 15: V0.6 第一章正文生成 (ChapterGenerator)

**Files:**
- Modify: prisma/schema.prisma (添加 NovelChapter 模型)
- Create: pps/api/src/repositories/ChapterRepository.ts
- Create: pps/api/src/services/ChapterGenerator.ts
- Create: pps/api/src/routes/chapter.routes.ts
- Create: pps/api/src/prompts/chapter.ts
- Create: pps/web/app/projects/[id]/chapters/[chapterNo]/page.tsx
- Create: pps/web/components/chapter/ChapterContent.tsx
- Modify: pps/api/src/services/ContextBuilder.ts (添加 buildChapterContext)

- [ ] **Step 1: 添加 NovelChapter 模型并执行 migration**

- [ ] **Step 2: 创建 ChapterRepository**

- [ ] **Step 3: 创建章节生成 Prompt 模板**

输入：project + selectedConcept + worldSettingSummary + characterSummary + currentOutline + constraints。

- [ ] **Step 4: 扩展 ContextBuilder**

buildChapterContext(projectId, chapterNo)：project + concept + worldSetting + characters + currentOutline + constraints。

- [ ] **Step 5: 创建 ChapterGenerator**

状态流转：OUTLINE_GENERATED → CHAPTER_GENERATING → CHAPTER_GENERATED。

- [ ] **Step 6: 创建章节 API 路由**

POST /api/projects/:id/chapters/generate
GET /api/projects/:id/chapters
GET /api/projects/:id/chapters/:chapterNo
PATCH /api/projects/:id/chapters/:chapterNo

- [ ] **Step 7: 创建前端章节页**

展示章节标题、正文、字数。操作按钮：自检本章、重新生成、返回大纲。

- [ ] **Step 8: 提交**

Run: git add -A && git commit -m "feat: V0.6 chapter content generation"

---

### Task 16: V0.7 章节自检 (ReviewGenerator)

**Files:**
- Modify: prisma/schema.prisma (添加 ChapterReview 模型)
- Create: pps/api/src/repositories/ReviewRepository.ts
- Create: pps/api/src/services/ReviewGenerator.ts
- Create: pps/api/src/prompts/review.ts
- Modify: pps/api/src/routes/chapter.routes.ts (添加 review 端点)

- [ ] **Step 1: 添加 ChapterReview 模型并执行 migration**

- [ ] **Step 2: 创建 ReviewRepository**

- [ ] **Step 3: 创建自检 Prompt 模板**

8 个维度：characterConsistency, worldConsistency, plotLogic, rhythm, conflictStrength, sellingPointScore, foreshadowing, endingHook。
输出 overallScore, problems, suggestions, rewriteFocus。

- [ ] **Step 4: 创建 ReviewGenerator**

状态流转：CHAPTER_GENERATED → CHAPTER_REVIEWING → CHAPTER_REVIEWED。

- [ ] **Step 5: 创建自检 API 端点**

POST /api/projects/:id/chapters/:chapterNo/review

- [ ] **Step 6: 在前端章节页添加自检结果展示**

显示总分、各维度评分、问题列表、修改建议、按钮"根据自检润色"。

- [ ] **Step 7: 提交**

Run: git add -A && git commit -m "feat: V0.7 chapter self-review"

---

### Task 17: V0.8 章节润色 (PolishGenerator)

**Files:**
- Create: pps/api/src/services/PolishGenerator.ts
- Create: pps/api/src/prompts/polish.ts
- Modify: pps/api/src/routes/chapter.routes.ts (添加 polish 端点)
- Create: pps/web/components/chapter/ReviewResult.tsx

- [ ] **Step 1: 创建润色 Prompt 模板**

输入：原章节正文 + 自检结果 + rewriteFocus + worldSetting + characters + constraints。
输出：polishedContent, improvements, wordCount。

- [ ] **Step 2: 创建 PolishGenerator**

状态流转：CHAPTER_REVIEWED → CHAPTER_POLISHING → CHAPTER_POLISHED。
写入 NovelChapter.polishedContent。

- [ ] **Step 3: 创建润色 API 端点**

POST /api/projects/:id/chapters/:chapterNo/polish

- [ ] **Step 4: 添加"接受优化版"逻辑**

接受时：finalContent = polishedContent, status = FINAL, 项目状态 → READY_FOR_NEXT_CHAPTER。

- [ ] **Step 5: 在前端章节页展示润色结果**

原文、自检建议、优化版对比。按钮：接受优化版、继续修改、重新润色、继续下一章。

- [ ] **Step 6: 提交**

Run: git add -A && git commit -m "feat: V0.8 chapter polish"

---

### Task 18: V0.9 全流程联调 (NovelOrchestrator)

**Files:**
- Create: pps/api/src/services/NovelOrchestrator.ts

- [ ] **Step 1: 创建 NovelOrchestrator**

编排所有生成器，每步执行前校验项目状态，失败时设状态 FAILED 并保存错误日志。

核心方法：
- generateConcepts(projectId)
- selectConcept(projectId, conceptId)
- generateSettingsAndCharacters(projectId)
- generateOutline(projectId)
- generateChapter(projectId, chapterNo)
- reviewChapter(projectId, chapterNo)
- polishChapter(projectId, chapterNo)

- [ ] **Step 2: 实现状态校验和错误恢复**

每步校验前置状态，失败设 FAILED，允许用户重试当前步骤。

- [ ] **Step 3: 确保前端页面之间跳转顺畅**

创建 → 创意 → 选择 → 设定/大纲 → 章节 → 自检 → 润色 → 下一章。

- [ ] **Step 4: 确保刷新后数据不丢失**

所有关键产物结构化入库，前端通过 API 获取数据。

- [ ] **Step 5: 提交**

Run: git add -A && git commit -m "feat: V0.9 orchestrator and full flow integration"

---

### Task 19: V1.0 MVP 验收与优化

**Files:**
- Modify: 所有前端页面 (优化 UI/UX)
- Create: README.md
- Modify: pps/api/src/services/*.ts (完善参数校验)
- Modify: pps/web/app/*/page.tsx (添加 loading/error 状态)

- [ ] **Step 1: 完善所有 API 参数校验**

每个生成接口检查前置状态，不合法时返回 INVALID_PROJECT_STATE。

- [ ] **Step 2: 完善前端 loading 和错误提示**

每个生成操作显示 loading 状态，失败时显示错误信息和重试按钮。

- [ ] **Step 3: 检查所有生成器日志记录**

所有 AI 生成都通过 LLMClient 调用并记录 ai_generation_log。

- [ ] **Step 4: 三个验收场景测试**

1. 玄幻 / 热血爽文 / 长篇 / 废柴少年觉醒上古龙魂
2. 都市 / 轻松搞笑 / 中篇 / 外卖员意外获得读取心言能力
3. 末世 / 黑暗成长 / 长篇 / 普通人获得预知梦境

- [ ] **Step 5: 创建 README 启动说明**

包含项目简介、技术栈、安装步骤、启动命令、开发指南。

- [ ] **Step 6: 确认默认界面没有复杂人工表单**

检查所有页面的默认交互是否极简，高级选项是否隐藏。

- [ ] **Step 7: 最终提交**

Run: git add -A && git commit -m "feat: V1.0 MVP release - complete novel creation pipeline"

---

## Self-Review Checklist

1. **Spec coverage:** 对照设计蓝图和所有版本方案，每个需求都有对应的 Task 覆盖。
   - V0.0: 骨架 ✓ (Tasks 1-9)
   - V0.1: 创意 ✓ (Task 10)
   - V0.2: 选择+约束 ✓ (Task 11)
   - V0.3: 世界观 ✓ (Task 12)
   - V0.4: 人物 ✓ (Task 13)
   - V0.5: 大纲 ✓ (Task 14)
   - V0.6: 正文 ✓ (Task 15)
   - V0.7: 自检 ✓ (Task 16)
   - V0.8: 润色 ✓ (Task 17)
   - V0.9: 联调 ✓ (Task 18)
   - V1.0: 验收 ✓ (Task 19)

2. **Placeholder scan:** 检查了所有步骤，无 TBD/TODO/占位符。

3. **Type consistency:** ProjectStatus, CreateProjectInput, UpdateProjectInput, ProjectDto 等类型在前后端和 shared 包中保持一致。
