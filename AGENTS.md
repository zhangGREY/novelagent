# Novel Agent V2 — Agent Guide

## Project Overview

AI-driven novel creation system. User inputs genre, style, and length; the system auto-generates concepts, world settings, characters, outlines, chapters, self-reviews, and polished versions.

Monorepo: pnpm workspace with two apps (`api`, `web`) and one shared package (`@novel-agent/shared`).

## Tech Stack

- **API**: Fastify + TypeScript + Prisma (SQLite) + tsx
- **Web**: Next.js 14 (App Router) + React 18 + Tailwind CSS + TypeScript
- **Shared**: Pure TypeScript types/DTOs
- **Package Manager**: pnpm
- **Database**: SQLite via Prisma (`prisma/schema.prisma` at root)

## Workspace Structure

```
├── apps/api          # Fastify backend (@novel-agent/api)
├── apps/web          # Next.js frontend (@novel-agent/web)
├── packages/shared   # Shared types and DTOs (@novel-agent/shared)
├── prisma/           # Prisma schema (single source, referenced by api)
└── doc/1.0/          # Design docs (Chinese)
```

## Essential Commands

Run from repo root:

```bash
# Install dependencies
pnpm install

# Dev servers
pnpm dev:api          # API on http://localhost:3001
pnpm dev:web          # Next.js on http://localhost:3000

# Database
pnpm db:migrate       # prisma migrate dev
pnpm db:seed          # tsx prisma/seed.ts
pnpm db:studio        # Prisma Studio

# Build
pnpm build:api        # tsc in apps/api
pnpm build:web        # next build in apps/web
```

## Environment Setup

Copy `.env.example` to `.env` at repo root. Key variables:

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | `file:./dev.db` | SQLite database path |
| `LLM_PROVIDER` | `mock` | `mock` or `openai` |
| `LLM_MODEL` | `mock-model` | Model name for OpenAI |
| `OPENAI_API_KEY` | `""` | Required if provider=openai |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | OpenAI-compatible base URL |
| `LOG_LEVEL` | `debug` | `debug`/`info`/`warn`/`error` |

## Architecture Notes

### API Layer (`apps/api/src/`)

- **Entry**: `main.ts` — Fastify server, registers all routes under `/api`
- **Routes**: Each domain has its own route file (`project.routes.ts`, `concept.routes.ts`, etc.)
- **Services**: Business logic + LLM orchestration (`ProjectService`, `ConceptGenerator`, etc.)
- **Repositories**: Prisma data access layer
- **Prompts**: Template registration in `prompts/index.ts` (side-effect imports)
- **LLM Client**: `services/LLMClient.ts` — supports `mock` (hardcoded responses) and `openai` providers
- **NovelOrchestrator**: `services/NovelOrchestrator.ts` — unified workflow orchestration with state guard validation
- **ProjectStateGuard**: `services/ProjectStateGuard.ts` — validates state transitions, throws `INVALID_PROJECT_STATE` (409) if violated
- **ContextBuilder**: `services/ContextBuilder.ts` — assembles AI input context per stage, including V1.5 continuation context

### Project State Machine

Defined in `packages/shared/src/types/status.ts`:

```
INIT → CONCEPT_GENERATING → CONCEPT_GENERATED → CONCEPT_SELECTED
  → SETTING_GENERATING → SETTING_GENERATED
  → CHARACTER_GENERATING → CHARACTER_GENERATED
  → OUTLINE_GENERATING → OUTLINE_GENERATED
  → CHAPTER_GENERATING → CHAPTER_GENERATED
  → CHAPTER_REVIEWING → CHAPTER_REVIEWED
  → CHAPTER_POLISHING → CHAPTER_POLISHED → CHAPTER_POST_PROCESSING → READY_FOR_NEXT_CHAPTER
```

Also: `FAILED` terminal state.

**V2.0 additions**: `CHAPTER_POST_PROCESSING`, `BATCH_GENERATING`, plus V2.0 data models: `TemporalState`, `EventLog`, `StateSnapshot`, `ChapterVersion`, `LiveStateCache`.

**V1.5 additions**: `CHAPTER_POST_PROCESSING`, `BATCH_GENERATING`.

State guard rules (enforced by `ProjectStateGuard`):

| Action | Allowed From |
|---|---|
| generateConcepts | INIT, FAILED |
| selectConcept | CONCEPT_GENERATED |
| generateSetting | CONCEPT_SELECTED |
| generateCharacters | SETTING_GENERATED |
| generateOutline | CHARACTER_GENERATED |
| generateChapter | OUTLINE_GENERATED, READY_FOR_NEXT_CHAPTER |
| reviewChapter | CHAPTER_GENERATED |
| polishChapter | CHAPTER_REVIEWED |
| acceptChapter | CHAPTER_POLISHED |
| generateNextChapter | READY_FOR_NEXT_CHAPTER |
| batchGenerateChapters | READY_FOR_NEXT_CHAPTER |

### Database

- Single Prisma schema at `prisma/schema.prisma`
- SQLite provider
- Key models: `NovelProject`, `NovelConcept`, `WorldSetting`, `CharacterCard`, `NovelOutline`, `NovelChapter`, `ChapterReview`, `ProjectConstraint`, `AiGenerationLog`
- **V1.5 additions**: `ChapterSummary`, `StoryEvent`, `CharacterState`, `ForeshadowingItem`
- `NovelProject` has `lastGeneratedChapterNo` and `lastAcceptedChapterNo` fields
- API package references it via `"prisma.schema": "../../prisma/schema.prisma"`

### Web Frontend (`apps/web/`)

- Next.js App Router with route groups
- Key routes: `/` (create project), `/projects/[id]/concepts`, `/projects/[id]/outline`, `/projects/[id]/chapters/[chapterNo]`
- API client: `lib/api.ts` — talks to `NEXT_PUBLIC_API_URL` (default `http://localhost:3001/api`)

## Important Conventions

### Mock Mode

Default `LLM_PROVIDER=mock` returns hardcoded JSON responses for all generation stages (concept, setting, character, outline, chapter, review, polish). This is intentional for offline development. Switch to `openai` for real LLM calls.

### Prisma Schema Location

The schema is at **repo root** `prisma/schema.prisma`, not inside `apps/api/`. The API package references it via `"../../prisma/schema.prisma"`. Do not move it without updating `apps/api/package.json` prisma config.

### Shared Package

`@novel-agent/shared` exports types from `packages/shared/src/index.ts`. It must be built (`pnpm --filter @novel-agent/shared build`) before other packages can use its declarations in some contexts, though workspace linking handles most cases.

### API Response Format

All API routes return `{ success: true, data: ... }` or `{ success: false, error: { code, message, details } }`. The web client (`lib/api.ts`) expects this shape.

### Error Handling

Custom `AppError` class in `apps/api/src/utils/errors.ts` with `ErrorCode` enum. Fastify error handler converts these to structured responses.

## Development Workflow

1. `pnpm install`
2. `cp .env.example .env`
3. `pnpm db:migrate` (creates SQLite DB)
4. `pnpm dev:api` (in one terminal)
5. `pnpm dev:web` (in another terminal)

## Testing / Verification

There are no test suites configured yet. Verify by:

- `curl http://localhost:3001/api/health` — should return health status
- Create a project via web UI at `http://localhost:3000`
- Check Prisma Studio (`pnpm db:studio`) to inspect data

## Known Quirks

- **No ESLint/Prettier config** — project relies on TypeScript strict mode (`strict: true` in base tsconfig)
- **No CI/CD** — local development only
- **tsx for dev**: API uses `tsx watch src/main.ts` for hot reload in development; production uses compiled `dist/main.js`
- **Logger**: Custom simple logger in `apps/api/src/utils/logger.ts`, not Winston/Pino. Controlled by `LOG_LEVEL` env var.
