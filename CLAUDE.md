# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

NovelAgent V2 is an AI-driven automated novel creation system. Users input genre, style, length, and inspiration, and the AI automatically generates creative concepts, world settings, character cards, outlines, chapters, performs self-review, and polishes the content. The system supports multi-chapter novels with temporal state tracking, event logs, and memory management.

## Commands

### Development

```bash
# Start API server (port 3001)
pnpm dev:api

# Start web frontend (port 3000)
pnpm dev:web

# Run tests
pnpm test

# Run single test file
pnpm --filter @novel-agent/api vitest run test/workflow.test.ts
```

### Database

```bash
# Initialize database
cd apps/api && npx prisma db push

# Run migrations
pnpm db:migrate

# Seed database
pnpm db:seed

# Open Prisma Studio
pnpm db:studio

# V2.0 migration
pnpm db:v25

# V3.0 migration
pnpm db:v30

# Seed V2.5 knowledge data
pnpm seed:v25
```

### Build

```bash
# Build web frontend
pnpm build:web

# Build API
pnpm build:api
```

## Architecture

### Monorepo Structure

- `apps/api/` - Fastify backend with Prisma ORM
- `apps/web/` - Next.js 14 frontend with Tailwind CSS
- `packages/shared/` - Shared TypeScript type definitions
- `prisma/` - Database schema and migrations

### Backend Architecture (apps/api/src/)

**Routes Layer** (`routes/`)
- Fastify route handlers
- One file per domain (concept, character, chapter, etc.)
- Delegates to services layer

**Services Layer** (`services/`)
- Core business logic
- Key orchestrator: `NovelOrchestrator.ts` - coordinates the novel generation workflow
- State management: `ProjectStateGuard.ts` - enforces valid state transitions
- Context building: `ContextBuilder.ts` - assembles prompts with chapter summaries, events, character states
- Memory pipeline: `MemoryPipelineService.ts` - processes accepted chapters (summary, events, states, foreshadowing)

**Generators** (in `services/`)
- `ConceptGenerator.ts`, `SettingGenerator.ts`, `CharacterGenerator.ts`, `OutlineGenerator.ts`
- `ChapterGenerator.ts` - generates first chapter
- `ContinuationChapterGenerator.ts` - generates subsequent chapters with context
- `ReviewGenerator.ts`, `PolishGenerator.ts` - review and polish chapters

**Repositories Layer** (`repositories/`)
- Database access via Prisma Client
- One repository per domain model

**Prompts** (`prompts/`)
- AI prompt templates for each generation stage
- Registered via `registerAllPrompts()` at startup
- Custom prompt template system (not standard LLM prompts)

### V2.0+ Features (Temporal State & Memory)

**TemporalState** (`services/TemporalStateService.ts`)
- Aggregates: current chapter, story summary, active conflicts, active foreshadowing, character states, world state

**EventLog** (`services/EventLogService.ts`)
- Long-term searchable event logs from chapters
- Filterable by type, importance, characters

**StateSnapshot** (`services/SnapshotService.ts`)
- Auto-generated every 5 chapters
- Manual snapshots supported

**ChapterVersion** (`services/ChapterVersionService.ts`)
- Tracks generation, polish, accept, restore versions
- Version history and rollback

**LiveStateCache** (`services/LiveStateCacheService.ts`)
- Fast-read cache for ContextBuilder

**Memory Pipeline** (triggered on chapter acceptance)
1. Generate chapter summary
2. Extract story events
3. Update character states
4. Track foreshadowing
5. Update temporal state
6. Refresh live cache
7. Create snapshot (if at interval)

### V3.0 Scene-Level Generation (`services/scene/V30SceneServices.ts`)

Reactive scene-by-scene generation:
1. Plan 3-7 scenes per chapter
2. Generate each scene
3. Validate scene (8 dimensions)
4. Repair if needed (with retry loop)
5. Extract state patches
6. Compose scenes into full chapter

Use `mode: 'scene'` in chapter generation API.

### Frontend Architecture (apps/web/)

**Pages** (`app/`)
- Next.js 14 App Router
- Project list, project detail, concept selection, outline editing, chapter viewing
- Diagnostics page for temporal state, events, snapshots

**API Client** (`lib/api.ts`)
- Centralized API calls to backend
- Uses shared types from `@novel-agent/shared`

### State Machine

Project status flows: `INIT → CONCEPT_GENERATED → CONCEPT_SELECTED → SETTING_GENERATED → CHARACTER_GENERATED → OUTLINE_GENERATED → (READY_FOR_NEXT_CHAPTER ↔ CHAPTER_GENERATED → CHAPTER_REVIEWED → CHAPTER_POLISHED) → COMPLETED`

State transitions enforced by `ProjectStateGuard.assertProjectInStatus()`.

### LLM Integration

**Configuration** (`.env`)
- `LLM_PROVIDER`: "mock" or "openai"
- `LLM_MODEL`: model name
- `OPENAI_API_KEY`, `OPENAI_BASE_URL`: for OpenAI-compatible APIs

**Client** (`services/LLMClient.ts`)
- Unified LLM interface
- Mock mode returns structured test data
- OpenAI mode calls API with prompts

## Database Schema

SQLite database with Prisma ORM. Key models:
- `NovelProject` - main project entity with status tracking
- `NovelConcept`, `WorldSetting`, `CharacterCard`, `NovelOutline` - planning phase
- `NovelChapter`, `ChapterReview` - chapter content and reviews
- `ChapterSummary`, `StoryEvent`, `CharacterState`, `ForeshadowingItem` - memory pipeline outputs
- `TemporalState`, `EventLog`, `StateSnapshot`, `ChapterVersion`, `LiveStateCache` - V2.0 memory system
- `ScenePlan`, `SceneDraft`, `SceneValidation`, `SceneRepair` - V3.0 scene generation

## Testing

- Framework: Vitest
- Config: `apps/api/vitest.config.ts`
- Single fork mode, no parallelism (due to database state)
- Test file: `apps/api/test/workflow.test.ts`
- Tests cover full workflow from concept to accepted chapter with memory pipeline

## Environment Variables

Required in `.env`:
```
DATABASE_URL="file:<absolute-path>/prisma/dev.db"
LLM_PROVIDER="mock" | "openai"
LLM_MODEL="<model-name>"
OPENAI_API_KEY="<key>"
OPENAI_BASE_URL="<url>"
APP_ENV="development"
LOG_LEVEL="debug"
```

## Important Patterns

### Workflow Recovery

If a workflow fails mid-step, `WorkflowRecoveryService.ts` can infer the correct project status from database state. Used to recover from crashes and restore valid status.

### Context Building

For chapter 2+, `ContextBuilder.ts` assembles:
- Previous chapter summaries
- Recent story events
- Current character states
- Active foreshadowing
- Temporal state

This context is injected into continuation chapter prompts.

### Prompt Template System

Prompts in `prompts/` are not raw LLM prompts. They use a custom template system. Register templates with `registerAllPrompts()` before making LLM calls.

### Error Handling

Custom error codes in `utils/errors.ts`. `AppError` with `ErrorCode` enum. All routes use centralized error handler that returns structured error responses.

## Development Notes

**Next.js Cache Issue**: Don't run `next build` while `next dev` is active. This can corrupt the `.next` directory. If this happens:
```bash
# Stop web server, then:
Remove-Item -Recurse -Force apps/web/.next
pnpm dev:web
```

**Database Initialization**: Use `npx prisma db push` in `apps/api` directory, or run the SQL in `prisma/init.sql` with sql.js.

**Migration Scripts**:
- `apps/api/scripts/migrate-v15-to-v20.ts` - migrates old projects to V2.0 schema
- `prisma/apply_v25_migration.js` - applies V2.5 knowledge schema
- `prisma/apply_v30_migration.js` - applies V3.0 scene schema

**Shared Types**: Always import types from `@novel-agent/shared` rather than duplicating between frontend and backend.

## Key Files to Understand

- `apps/api/src/services/NovelOrchestrator.ts` - main workflow coordinator
- `apps/api/src/services/ProjectStateGuard.ts` - state machine enforcement
- `apps/api/src/services/ContextBuilder.ts` - context assembly for chapter generation
- `apps/api/src/services/MemoryPipelineService.ts` - post-acceptance memory updates
- `apps/api/src/prompts/index.ts` - prompt registration system
- `prisma/schema.prisma` - complete database schema
- `packages/shared/src/types/project.ts` - core type definitions
