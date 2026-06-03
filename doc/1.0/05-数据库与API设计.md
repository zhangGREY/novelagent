# 数据库与 API 设计

## 1. Prisma Schema 完整建议版

```prisma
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

model NovelConcept {
  id                  String   @id @default(cuid())
  projectId           String
  title               String
  logline             String
  summary             String
  sellingPoint        String
  protagonistName     String?
  protagonistSetting  String?
  coreHook            String?
  goldenFinger        String?
  worldHighlight      String?
  mainConflict        String?
  rhythm              String?
  recommendedReason   String?
  rawResponse         String?

  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt

  project             NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
}

model WorldSetting {
  id                 String   @id @default(cuid())
  projectId          String   @unique
  worldview          String
  powerSystem        String?
  cultivationLevels  Json?
  geography          Json?
  factions           Json?
  resources          Json?
  rules              Json?
  forbiddenRules     Json?
  conflictSource     String?
  rawResponse        String?

  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt

  project            NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)
}

model CharacterCard {
  id                       String   @id @default(cuid())
  projectId                String
  name                     String
  role                     String
  identity                 String?
  personality              String?
  goal                     String?
  motivation               String?
  secret                   String?
  ability                  String?
  weakness                 String?
  relationship             Json?
  growthArc                String?
  firstAppearanceChapter   Int?
  rawResponse              String?

  createdAt                DateTime @default(now())
  updatedAt                DateTime @updatedAt

  project                  NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
  @@index([role])
}

model NovelOutline {
  id                 String   @id @default(cuid())
  projectId          String
  volumeNo           Int      @default(1)
  chapterNo          Int
  chapterTitle       String
  chapterGoal        String?
  mainEvent          String?
  conflict           String?
  characterChange    String?
  foreshadowing      String?
  hook               String?
  expectedWordCount  Int?
  rawResponse        String?

  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt

  project            NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
  @@unique([projectId, chapterNo])
}

model NovelChapter {
  id              String   @id @default(cuid())
  projectId       String
  chapterNo       Int
  title           String
  outlineId       String?
  content         String
  polishedContent String?
  finalContent    String?
  status          String   @default("DRAFT")
  wordCount       Int?
  rawResponse     String?

  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  project         NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)
  reviews         ChapterReview[]

  @@index([projectId])
  @@unique([projectId, chapterNo])
}

model ChapterReview {
  id                    String   @id @default(cuid())
  projectId             String
  chapterId             String

  characterConsistency  Json?
  worldConsistency      Json?
  plotLogic             Json?
  rhythm                Json?
  conflictStrength      Json?
  sellingPointScore     Json?
  foreshadowing         Json?
  endingHook            Json?

  problems              Json?
  suggestions           Json?
  rewriteFocus          Json?
  overallScore          Int?
  rawResponse           String?

  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt

  project               NovelProject @relation(fields: [projectId], references: [id], onDelete: Cascade)
  chapter               NovelChapter @relation(fields: [chapterId], references: [id], onDelete: Cascade)

  @@index([projectId])
  @@index([chapterId])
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

## 2. API 路由总览

### 2.1 Health

```http
GET /api/health
```

### 2.2 Project

```http
POST /api/projects
GET /api/projects
GET /api/projects/:id
PATCH /api/projects/:id
```

### 2.3 Concept

```http
POST /api/projects/:id/concepts/generate
GET /api/projects/:id/concepts
POST /api/projects/:id/concepts/:conceptId/select
```

### 2.4 Setting

```http
POST /api/projects/:id/settings/generate
GET /api/projects/:id/settings
```

### 2.5 Character

```http
POST /api/projects/:id/characters/generate
GET /api/projects/:id/characters
```

### 2.6 Outline

```http
POST /api/projects/:id/outlines/generate
GET /api/projects/:id/outlines
PATCH /api/projects/:id/outlines/:outlineId
```

### 2.7 Chapter

```http
POST /api/projects/:id/chapters/generate
GET /api/projects/:id/chapters
GET /api/projects/:id/chapters/:chapterNo
PATCH /api/projects/:id/chapters/:chapterNo
```

### 2.8 Review

```http
POST /api/projects/:id/chapters/:chapterNo/review
```

### 2.9 Polish

```http
POST /api/projects/:id/chapters/:chapterNo/polish
```

### 2.10 Constraint

```http
POST /api/projects/:id/constraints
GET /api/projects/:id/constraints
PATCH /api/projects/:id/constraints/:constraintId
DELETE /api/projects/:id/constraints/:constraintId
```

### 2.11 Logs

```http
GET /api/projects/:id/logs
```

## 3. API 响应规范

### 3.1 成功响应

```json
{
  "success": true,
  "data": {}
}
```

### 3.2 失败响应

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "genre is required",
    "details": {}
  }
}
```

## 4. 错误码建议

| 错误码 | 含义 |
|---|---|
| VALIDATION_ERROR | 参数校验失败 |
| PROJECT_NOT_FOUND | 项目不存在 |
| CONCEPT_NOT_FOUND | 创意方案不存在 |
| INVALID_PROJECT_STATE | 当前状态不允许执行该操作 |
| LLM_CALL_FAILED | 模型调用失败 |
| LLM_JSON_PARSE_FAILED | AI JSON 解析失败 |
| DATABASE_ERROR | 数据库错误 |
| UNKNOWN_ERROR | 未知错误 |

## 5. 状态流转校验

| API | 允许前置状态 | 成功后状态 |
|---|---|---|
| generate concepts | INIT / FAILED | CONCEPT_GENERATED |
| select concept | CONCEPT_GENERATED | CONCEPT_SELECTED |
| generate settings | CONCEPT_SELECTED | SETTING_GENERATED |
| generate characters | SETTING_GENERATED | CHARACTER_GENERATED |
| generate outlines | CHARACTER_GENERATED | OUTLINE_GENERATED |
| generate chapter | OUTLINE_GENERATED / READY_FOR_NEXT_CHAPTER | CHAPTER_GENERATED |
| review chapter | CHAPTER_GENERATED | CHAPTER_REVIEWED |
| polish chapter | CHAPTER_REVIEWED | CHAPTER_POLISHED |
| accept polished chapter | CHAPTER_POLISHED | READY_FOR_NEXT_CHAPTER |

## 6. 前端调用流程

### 6.1 首页

1. 用户填写题材、风格、篇幅、灵感。
2. 调用 `POST /api/projects`。
3. 成功后跳转 `/projects/:id/concepts`。
4. 自动或手动调用 `POST /api/projects/:id/concepts/generate`。

### 6.2 创意方案页

1. 查询 `GET /api/projects/:id/concepts`。
2. 展示方案。
3. 用户选择方案。
4. 调用 `POST /api/projects/:id/concepts/:conceptId/select`。
5. 跳转 `/projects/:id/outline`。

### 6.3 设定与大纲页

1. 用户点击生成设定。
2. 调用 settings generate。
3. 调用 characters generate。
4. 调用 outlines generate。
5. 展示结果。
6. 用户确认后生成第一章。

### 6.4 章节页

1. 调用 chapter generate。
2. 展示正文。
3. 调用 review。
4. 展示自检。
5. 调用 polish。
6. 展示优化版。
7. 用户接受优化版。

## 7. ContextBuilder 设计

### 7.1 构建创意上下文

```ts
buildConceptContext(projectId)
```

返回：

- project
- constraints

### 7.2 构建设定上下文

```ts
buildSettingContext(projectId)
```

返回：

- project
- selectedConcept
- constraints

### 7.3 构建人物上下文

```ts
buildCharacterContext(projectId)
```

返回：

- project
- selectedConcept
- worldSetting
- constraints

### 7.4 构建大纲上下文

```ts
buildOutlineContext(projectId)
```

返回：

- project
- selectedConcept
- worldSetting
- characters
- constraints

### 7.5 构建章节上下文

```ts
buildChapterContext(projectId, chapterNo)
```

返回：

- project
- selectedConcept
- worldSetting
- characters
- currentOutline
- previousChapters，V1.2 再增强
- constraints

## 8. Repository 清单

| Repository | 职责 |
|---|---|
| ProjectRepository | 项目 CRUD |
| ConceptRepository | 创意方案保存与查询 |
| SettingRepository | 世界观保存与查询 |
| CharacterRepository | 人物保存与查询 |
| OutlineRepository | 大纲保存与查询 |
| ChapterRepository | 章节保存与查询 |
| ReviewRepository | 自检结果保存与查询 |
| ConstraintRepository | 用户约束 |
| AiGenerationLogRepository | AI 日志 |

## 9. Service 清单

| Service | 职责 |
|---|---|
| ProjectService | 项目业务 |
| ConstraintService | 约束业务 |
| PromptService | Prompt 模板 |
| LLMClient | 模型调用 |
| NovelOrchestrator | AI 流程编排 |
| ContextBuilder | 上下文组装 |
