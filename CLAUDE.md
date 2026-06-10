# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Quick Start

```bash
pnpm install
cd apps/api && npx prisma db push   # initialize SQLite database
pnpm dev:api  # Terminal 1: API on port 3001
pnpm dev:web  # Terminal 2: Next.js on port 3000
```

## Project Overview

NovelAgent V2 is an AI-driven automated Chinese web novel creation system. Users input genre, style, length, and inspiration; the AI generates concepts, world settings, character cards, outlines, chapters, performs self-review, and polishes content. All prompts and generated content are in Chinese. The system supports multi-chapter novels with temporal state tracking, event logs, and memory management across V1.0 → V2.0 → V2.5 → V3.0 layers.

## Commands

### Development

```bash
pnpm dev:api          # Fastify API server on port 3001
pnpm dev:web          # Next.js frontend on port 3000
pnpm test             # run all tests (vitest, single fork mode)
pnpm --filter @novel-agent/api vitest run test/workflow.test.ts   # single test file
pnpm --filter @novel-agent/api vitest watch                        # watch mode
pnpm --filter @novel-agent/api vitest run --coverage               # coverage report
```

### Database

```bash
cd apps/api && npx prisma db push           # init/reset SQLite schema
cd apps/api && npx prisma generate          # regenerate Prisma client
pnpm db:studio                              # Prisma Studio GUI
pnpm db:v25                                 # apply V2.5 knowledge migration
pnpm db:v30                                 # apply V3.0 scene migration
pnpm seed:v25                               # seed V2.5 knowledge data
```

### Build

```bash
pnpm build:web
pnpm build:api
```

## Architecture

### Monorepo Structure

- `apps/api/` — Fastify backend + Prisma ORM (SQLite)
- `apps/web/` — Next.js 14 App Router + Tailwind CSS
- `packages/shared/` — shared TypeScript types (`ProjectStatus` enum, `STATE_TRANSITIONS`, DTOs)
- `prisma/` — schema and migration scripts

### Backend (apps/api/src/)

Four-layer architecture, all types imported from `@novel-agent/shared` (the `types/` dir in api/src is empty):

| Layer | Dir | Role |
|-------|-----|------|
| Routes | `routes/` | Fastify handlers, 18 domain modules. Delegates to services. |
| Services | `services/` | Core business logic. Orchestrators, generators, memory pipeline. |
| Repositories | `repositories/` | Prisma database access, one repo per model. |
| Prompts | `prompts/` | Chinese-language `{{variable}}` templates registered at startup. |

**Key services (by size/complexity):**

| File | Role |
|------|------|
| `NovelOrchestrator.ts` | Main workflow coordinator — all generation steps, continuation chapter logic, post-accept pipeline |
| `LLMClient.ts` | Unified LLM interface — mock mode returns structured test data, openai mode calls API |
| `ContextBuilder.ts` | Assembles V2/V2.5 context for continuation chapters (summaries, events, states, foreshadowing, temporal state) |
| `MemoryPipelineService.ts` | Post-accept pipeline: summary → events → character states → foreshadowing → temporal state → cache → snapshot |
| `ProjectStateGuard.ts` | Enforces valid status transitions via `assertProjectInStatus()`. Transition map in `packages/shared`. |
| `TemporalStateService.ts` | Aggregates: current chapter, story summary, active conflicts, foreshadowing, character states, world state |
| `DashboardService.ts` | Dashboard aggregation (largest service) |
| `RiskSuggestionService.ts` | Risk/suggestion analysis |
| `V25KnowledgeServices.ts` | V2.5 experience evaluation and creative analysis |
| `scene/V30SceneServices.ts` | V3.0 reactive scene-by-scene generation |

**Generators** (each calls `promptService.render()` then `llmClient.generate()`):
- `ConceptGenerator.ts`, `SettingGenerator.ts`, `CharacterGenerator.ts`, `OutlineGenerator.ts`
- `ChapterGenerator.ts` — first chapter only
- `ReviewGenerator.ts`, `PolishGenerator.ts` — review and polish
- Continuation chapter logic is inline in `NovelOrchestrator.ts`, not a separate generator file

### Prompt Template System

Templates use `{{variable}}` placeholders, not standard LLM prompts. **Must call `registerAllPrompts()` before any LLM call** (done in `main.ts` startup).

```typescript
// Correct usage
const prompt = promptService.render('concept', { genre, style, length })
const result = await llmClient.generate({ prompt, ... })
```

There is no `getPrompt()` or `fillTemplate()` method — use `promptService.render(stage, variables)` only.

### State Machine

22 statuses defined in `packages/shared/src/types/status.ts`. The transition map (`STATE_TRANSITIONS`) maps actions to allowed source statuses. **Intermediate generating states** (e.g., `CONCEPT_GENERATING`, `CHAPTER_GENERATING`, `CHAPTER_POST_PROCESSING`) exist but are not in the transition map — they are set transiently during async operations.

Complete lifecycle:
```
INIT → CONCEPT_GENERATING → CONCEPT_GENERATED → CONCEPT_SELECTED → SETTING_GENERATING → SETTING_GENERATED → CHARACTER_GENERATING → CHARACTER_GENERATED → OUTLINE_GENERATING → OUTLINE_GENERATED →
(READY_FOR_NEXT_CHAPTER ↔ CHAPTER_GENERATING → CHAPTER_GENERATED → CHAPTER_REVIEWING → CHAPTER_REVIEWED → CHAPTER_POLISHING → CHAPTER_POLISHED → CHAPTER_POST_PROCESSING → READY_FOR_NEXT_CHAPTER)
↔ FAILED (recoverable via WorkflowRecoveryService)
```

Post-processing states: `CHAPTER_POST_PROCESSING` and `CHAPTER_POST_PROCESSING_FAILED` occur between polish acceptance and `READY_FOR_NEXT_CHAPTER`. Retry via `retryPostProcess` action.

There is no `COMPLETED` status in the enum — projects loop between `READY_FOR_NEXT_CHAPTER` and chapter generation indefinitely.

### V2.0+ Memory System (triggered on chapter acceptance)

1. Generate chapter summary → `ChapterSummary`
2. Extract story events → `StoryEvent` + `EventLog`
3. Update character states → `CharacterState`
4. Track foreshadowing → `ForeshadowingItem`
5. Update temporal state → `TemporalState`
6. Refresh live cache → `LiveStateCache`
7. Create snapshot (if at 5-chapter interval) → `StateSnapshot`
8. V2.5: experience evaluation → `ExperienceEvaluation` + `TensionCurvePoint`

### V3.0 Scene-Level Generation

In `scene/V30SceneServices.ts`: plan scenes → generate each → validate (8 dimensions) → repair if needed → extract state patches → compose into full chapter. Use `mode: 'scene'` in chapter generation API.

### Frontend (apps/web/)

Next.js 14 App Router. Key pages under `app/projects/[id]/`: detail, concepts, outline, chapters, diagnostics. Large single-file components: `diagnostics/page.tsx` (50KB) and `chapters/[chapterNo]/page.tsx` (45KB). API client centralized in `lib/api.ts` using shared types.

## Database

SQLite via Prisma. 28 models total. Schema in `prisma/schema.prisma`. Key model groups:

- **Planning**: `NovelProject`, `NovelConcept`, `WorldSetting`, `CharacterCard`, `NovelOutline`
- **Chapter**: `NovelChapter`, `ChapterReview`
- **Memory/V2.0**: `ChapterSummary`, `StoryEvent`, `CharacterState`, `ForeshadowingItem`, `TemporalState`, `EventLog`, `StateSnapshot`, `ChapterVersion`, `LiveStateCache`
- **V2.5 Knowledge**: `KnowledgeEntry`, `GenreRule`, `WritingTemplate`, `StyleCorpus`, `ExperienceRule`, `ExperienceEvaluation`, `TensionCurvePoint`
- **V3.0 Scene**: `ScenePlan`, `SceneDraft`, `SceneValidation`, `SceneRepair`, `SceneStatePatch`, `SceneLoopRun`, `ChapterComposition`
- **Other**: `ProjectConstraint`, `AiGenerationLog`, `LLMSettings`, `RetrievalLog`

## Testing

- Vitest, single fork mode (`singleFork: true`), no parallelism (database state conflicts)
- 5-minute test timeout (LLM calls are slow)
- Only one test file: `apps/api/test/workflow.test.ts`
- Uses `TEST_PREFIX` for project naming, `afterAll()` cleanup
- Helper: `buildProjectToOutline()` for workflow setup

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

Mock mode (`LLM_PROVIDER="mock"`): returns structured test data, no API calls needed.

## Important Patterns

### Workflow Recovery

`WorkflowRecoveryService.ts` infers correct project status from database state after crashes. `NovelOrchestrator` calls `preserveRecoverableStatus()` on failure to auto-recover.

### Context Building (V2/V2.5)

For chapter 2+, `ContextBuilder.ts` assembles: project info, selected concept, temporal state, latest snapshot, recent chapter summaries, important events, related events, character states, active foreshadowing, current outline, constraints, knowledge context. Falls back from V2.5 → V2 → V1.5 context if earlier versions are unavailable.

### Error Handling

`AppError` with `ErrorCode` enum in `utils/errors.ts`. All routes use centralized error handler returning `{success: false, error: {code, message}}`. Use `ProjectStateGuard` for 409 status transition errors.

### Shared Types

Always import from `@novel-agent/shared` — never duplicate types between frontend and backend. The shared package defines `ProjectStatus`, `STATE_TRANSITIONS`, `getAllowedActions()`, all DTO interfaces.

## Troubleshooting

**Port conflict (3000/3001)**: `netstat -ano | findstr :3001` then `taskkill /PID <pid> /F`, or use `PORT=3002 pnpm dev:api`.

**Prisma client errors**: `rm -rf node_modules/.prisma && rm -rf apps/api/node_modules/.prisma && pnpm install && cd apps/api && npx prisma generate`.

**Next.js cache corruption**: Stop dev server, `Remove-Item -Recurse -Force apps/web/.next`, restart. Never run `next build` while `next dev` is active.

**Debug mode**: `LOG_LEVEL=debug pnpm dev:api`. AI generation logs in `AiGenerationLog` table (view via `pnpm db:studio`).

## Development Notes

- No project-level ESLint or Prettier config exists
- Migration scripts: `apps/api/scripts/migrate-v15-to-v20.ts` (V2.0), `prisma/apply_v25_migration.js` (V2.5), `prisma/apply_v30_migration.js` (V3.0)
- `pnpm-workspace.yaml` includes `allowBuilds` for native modules (better-sqlite3, prisma)

## Git Workflow

Conventional commit format: `<type>: <description>`. Types: feat, fix, refactor, docs, test, chore, perf, ci. Branch naming: `feat/`, `fix/`, `refactor/`, `v2.0/`, `v3.0/`, `codex/`.

## Key Files

- [NovelOrchestrator.ts](apps/api/src/services/NovelOrchestrator.ts) — workflow coordinator + continuation logic
- [ProjectStateGuard.ts](apps/api/src/services/ProjectStateGuard.ts) — state machine enforcement
- [ContextBuilder.ts](apps/api/src/services/ContextBuilder.ts) — chapter context assembly
- [MemoryPipelineService.ts](apps/api/src/services/MemoryPipelineService.ts) — post-acceptance memory updates
- [LLMClient.ts](apps/api/src/services/LLMClient.ts) — unified LLM interface
- [PromptService.ts](apps/api/src/services/PromptService.ts) — template rendering
- [status.ts](packages/shared/src/types/status.ts) — state machine definitions (the source of truth)
- [project.ts](packages/shared/src/types/project.ts) — all DTO interfaces
- [schema.prisma](prisma/schema.prisma) — complete database schema