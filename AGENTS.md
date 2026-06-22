# AGENTS.md — NovelAgent

## What This Is

AI-driven Chinese novel creation system. Monorepo: pnpm workspace with `apps/api` (Fastify), `apps/web` (Next.js 14 App Router), `packages/shared` (TypeScript types/DTOs). All prompts and generated content are in Chinese.

## Commands

```bash
pnpm install                          # install all workspace deps
pnpm dev:api                          # API on :3001 (tsx watch)
pnpm dev:web                          # Next.js on :3000
pnpm build:api                        # tsc in apps/api
pnpm build:web                        # next build in apps/web

# Database
cd apps/api && npx prisma db push     # init/reset SQLite schema
cd apps/api && npx prisma generate    # regenerate Prisma client
pnpm db:studio                        # Prisma Studio GUI

# Version migrations (run after db push if upgrading)
pnpm db:v25                           # apply V2.5 knowledge migration
pnpm db:v30                           # apply V3.0 scene migration
pnpm seed:v25                         # seed V2.5 knowledge data

# Desktop build
pnpm build:desktop                    # bundles API+web for Electron/desktop

# Tests
pnpm test                             # vitest run (single fork, 5-min timeout)
pnpm --filter @novel-agent/api vitest run test/workflow.test.ts   # single file
pnpm --filter @novel-agent/api vitest watch                        # watch mode
```

## Critical Gotchas

- **Prisma schema lives at repo root** (`prisma/schema.prisma`), not inside `apps/api/`. The API references it via `"prisma": {"schema": "../../prisma/schema.prisma"}` in its package.json. Do not move it without updating that path.
- **`apps/api/src/types/` is empty.** All shared types come from `@novel-agent/shared`. Never duplicate types between frontend and backend — always import from the shared package.
- **Shared package must be built** (`pnpm --filter @novel-agent/shared build`) before other packages can resolve its `.d.ts` declarations. Workspace linking handles runtime, but TypeScript may not find types until the shared package is compiled.
- **Prompt template system uses `{{variable}}` placeholders.** Only `promptService.render(stage, variables)` is valid — there is no `getPrompt()` or `fillTemplate()`. `registerAllPrompts()` is called in `main.ts` at startup; LLM calls will fail if it hasn't run.
- **No `COMPLETED` status exists.** Projects loop between `READY_FOR_NEXT_CHAPTER` and chapter generation indefinitely.
- **Intermediate generating states** (e.g., `CONCEPT_GENERATING`, `CHAPTER_GENERATING`, `CHAPTER_POST_PROCESSING`) are set transiently during async operations and are **not** in the `STATE_TRANSITIONS` map in the shared package.
- **Don't run `next build` while `next dev` is active.** It corrupts the `.next` cache and causes 500s. If it happens: stop the dev server, delete `apps/web/.next`, restart.
- **Default `LLM_PROVIDER=mock`** returns hardcoded structured responses. Switch to `openai` in `.env` for real LLM calls.
- **DATABASE_URL in vitest** is auto-set to `../../prisma/dev.db` by `apps/api/vitest.config.ts`. Don't override it manually.

## Architecture

### Backend (apps/api/src/) — Four Layers

| Layer | Dir | Role |
|-------|-----|------|
| Routes | `routes/` (18 modules) | Fastify handlers, delegates to services |
| Services | `services/` | Business logic, orchestrators, generators, memory pipeline |
| Repositories | `repositories/` | Prisma data access, one per model |
| Prompts | `prompts/` | Chinese `{{variable}}` templates, side-effect registered at startup |

Key services:

- `NovelOrchestrator.ts` — main workflow coordinator + continuation chapter logic (continuation is inline here, not a separate generator file)
- `ProjectStateGuard.ts` — enforces valid status transitions via `assertProjectInStatus()`. Transition map lives in `packages/shared`.
- `ContextBuilder.ts` — assembles chapter context with fallback chain: V2.5 → V2 → V1.5
- `MemoryPipelineService.ts` — post-accept pipeline: summary → events → character states → foreshadowing → temporal state → cache → snapshot
- `LLMClient.ts` — unified interface: `mock` (hardcoded) or `openai` (real API)
- `scene/V30SceneServices.ts` — V3.0 reactive scene-by-scene generation

### State Machine (source of truth: `packages/shared/src/types/status.ts`)

```
INIT → CONCEPT_GENERATING → CONCEPT_GENERATED → CONCEPT_SELECTED
  → SETTING_GENERATING → SETTING_GENERATED → CHARACTER_GENERATING → CHARACTER_GENERATED
  → OUTLINE_GENERATING → OUTLINE_GENERATED
  → (READY_FOR_NEXT_CHAPTER ↔ CHAPTER_GENERATING → CHAPTER_GENERATED
    → CHAPTER_REVIEWING → CHAPTER_REVIEWED → CHAPTER_POLISHING → CHAPTER_POLISHED
    → CHAPTER_POST_PROCESSING → READY_FOR_NEXT_CHAPTER)
  ↔ FAILED (recoverable via WorkflowRecoveryService)
```

Post-processing failure: `CHAPTER_POST_PROCESSING_FAILED` — retry via `retryPostProcess` action.

### Frontend (apps/web/)

Next.js 14 App Router. Large single-file pages: `diagnostics/page.tsx` (~50KB) and `chapters/[chapterNo]/page.tsx` (~45KB). API client in `lib/api.ts` talks to `NEXT_PUBLIC_API_URL`.

### Desktop Mode

Set `NOVEL_AGENT_DESKTOP=1` to activate. API serves static web files from a `web/` directory with SPA fallback. `scripts/build-desktop.ts` handles bundling.

## Database

SQLite via Prisma. 28+ models across version layers:
- **Planning**: `NovelProject`, `NovelConcept`, `WorldSetting`, `CharacterCard`, `NovelOutline`
- **Chapter**: `NovelChapter`, `ChapterReview`
- **Memory/V2.0**: `ChapterSummary`, `StoryEvent`, `CharacterState`, `ForeshadowingItem`, `TemporalState`, `EventLog`, `StateSnapshot`, `ChapterVersion`, `LiveStateCache`
- **V2.5 Knowledge**: `KnowledgeEntry`, `GenreRule`, `WritingTemplate`, `StyleCorpus`, `ExperienceRule`, `ExperienceEvaluation`, `TensionCurvePoint`
- **V3.0 Scene**: `ScenePlan`, `SceneDraft`, `SceneValidation`, `SceneRepair`, `SceneStatePatch`, `SceneLoopRun`, `ChapterComposition`
- **Other**: `ProjectConstraint`, `AiGenerationLog`, `LLMSettings`, `RetrievalLog`

## API Response Format

All routes return `{ success: true, data: ... }` or `{ success: false, error: { code, message, details } }`. Web client (`lib/api.ts`) expects this shape. Errors use `AppError` + `ErrorCode` enum from `utils/errors.ts`. State guard violations return 409.

## Testing

- Vitest with `singleFork: true`, `fileParallelism: false`, 5-min test timeout (LLM calls are slow). Do not change these — parallelism causes database conflicts.
- One test file: `apps/api/test/workflow.test.ts`
- Helper: `buildProjectToOutline()` for workflow setup in tests
- Uses `TEST_PREFIX` for project naming, `afterAll()` cleanup

## Environment

Copy `.env.example` to `.env`. Key variables:

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | `file:./dev.db` | SQLite path |
| `LLM_PROVIDER` | `mock` | `mock` or `openai` |
| `LLM_MODEL` | `mock-model` | Model name |
| `OPENAI_API_KEY` | `""` | Required if provider=openai |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | OpenAI-compatible base URL |
| `APP_ENV` | `development` | |
| `LOG_LEVEL` | `debug` | `debug`/`info`/`warn`/`error` |
| `NOVEL_AGENT_DESKTOP` | — | Set to `1` for desktop mode |

## Troubleshooting

- **Port conflict (3000/3001)**: `netstat -ano | findstr :3001` then `taskkill /PID <pid> /F`, or `PORT=3002 pnpm dev:api`
- **Prisma client errors**: Delete `node_modules/.prisma` in both root and `apps/api`, then `pnpm install && cd apps/api && npx prisma generate`
- **Next.js cache corruption**: Stop dev server, `Remove-Item -Recurse -Force apps/web/.next`, restart
- **Debug logging**: `LOG_LEVEL=debug pnpm dev:api`. AI generation logs stored in `AiGenerationLog` table (view via `pnpm db:studio`)

## Conventions

- No ESLint or Prettier config — TypeScript strict mode only
- No CI/CD — local development only
- Git: conventional commits (`feat:`, `fix:`, `refactor:`, etc.); branches: `feat/`, `fix/`, `v2.0/`, `v3.0/`, `codex/`
