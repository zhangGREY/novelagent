# V2.0 Temporal State and Memory Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade NovelAgent from "continuous chapter generation tool" to "long-form state and memory engine" by adding TemporalState, EventLog, StateSnapshot, ChapterVersion, LiveStateCache, and ContextBuilder 2.0.

**Architecture:** V2.0 adds 5 new Prisma models on top of V1.5 existing tables. A new MemoryPipelineService orchestrates the post-accept flow (version, summary, events, EventLog, character states, foreshadowing, TemporalState, cache, snapshot). ContextBuilder 2.0 enriches chapter generation with temporal state, snapshots, and event retrieval. Frontend gains new tabs for temporal state, event timeline, snapshots, and chapter versions.

**Tech Stack:** Fastify + Prisma (SQLite) + Next.js 14 + Tailwind CSS + TypeScript

**Key Constraints:**
- SQLite: No native Json or @db.Text - use String + JSON.stringify()/JSON.parse()
- UTF-8 without BOM for file writes
- Prisma migration: use init_v20.sql + better-sqlite3 (not prisma migrate dev)
- No test framework - verify manually via API and browser
- Frontend: "use client" pages, apiFetch/api from @/lib/api
- TemporalState updates use rule-based merging (no LLM call)

---

## Phase 1: Data Models and Service Skeletons

### Task 1: Add V2.0 Prisma Models

**Files:**
- Modify: prisma/schema.prisma
- Create: prisma/init_v20.sql
- Create: prisma/apply_v20_migration.js

- [ ] **Step 1: Add 5 new models to prisma/schema.prisma**

Append after ForeshadowingItem model. All JSON fields use String? type (SQLite compat). Add relations to NovelProject and NovelChapter.

New models:
- TemporalState: projectId (unique), currentChapterNo (Int default 0), currentVolumeNo?, globalStorySummary (String default ""), currentVolumeSummary?, currentArcSummary?, activeConflicts (String?), activeForeshadowing (String?), activeCharacters (String?), currentLocations (String?), worldState (String?), powerSystemState (String?), relationshipState (String?), lastEventId?, lastSnapshotId?. Index on projectId.
- EventLog: projectId, chapterNo, sceneNo?, eventType, title, detail (String), participants (String?), relatedCharacters (String?), relatedLocations (String?), relatedFactions (String?), relatedForeshadowing (String?), cause?, consequence?, impactScope?, importance (Int default 3), source (String default "chapter_accept"), sourceId?. Indexes on (projectId, chapterNo), (projectId, eventType), (projectId, importance).
- StateSnapshot: projectId, snapshotType, chapterNo, volumeNo?, title, summary (String), stateData (String), includedEvents (String?), includedChapters (String?), createdBy (String default "system"). Indexes on (projectId, chapterNo), (projectId, snapshotType).
- ChapterVersion: projectId, chapterId, chapterNo, versionNo (Int), versionType (String), title?, content (String), changeReason?, source (String default "system"). Unique on (chapterId, versionNo). Index on (projectId, chapterNo). Relation to NovelChapter via chapterId.
- LiveStateCache: projectId (unique), cacheData (String default "{}"), expiresAt?, version (Int default 1). Index on projectId.

NovelProject relations: temporalState TemporalState?, eventLogs EventLog[], snapshots StateSnapshot[], chapterVersions ChapterVersion[], liveStateCache LiveStateCache?
NovelChapter relations: versions ChapterVersion[]

- [ ] **Step 2: Generate init_v20.sql**

Run: npx prisma migrate diff --from-empty --to-schema-datamodel --script > prisma/init_v20.sql

- [ ] **Step 3: Create prisma/apply_v20_migration.js**

Node.js script using better-sqlite3 to execute incremental DDL (CREATE TABLE IF NOT EXISTS for the 5 new tables). This avoids wiping existing data.

- [ ] **Step 4: Run migration and regenerate Prisma Client**

Run: node prisma/apply_v20_migration.js then npx prisma generate

- [ ] **Step 5: Verify tables exist**

- [ ] **Step 6: Commit**

```bash
git add prisma/schema.prisma prisma/init_v20.sql prisma/apply_v20_migration.js
git commit -m "feat(v2): add V2.0 Prisma models"
```

---

### Task 2: Add V2.0 Error Codes

**Files:**
- Modify: apps/api/src/utils/errors.ts

- [ ] **Step 1: Add new error codes to ErrorCode enum**

TEMPORAL_STATE_NOT_FOUND, SNAPSHOT_NOT_FOUND, CHAPTER_VERSION_NOT_FOUND, VERSION_RESTORE_FAILED, MEMORY_PIPELINE_FAILED, EVENT_LOG_NOT_FOUND

- [ ] **Step 2: Commit**

```bash
git add apps/api/src/utils/errors.ts
git commit -m "feat(v2): add V2.0 error codes"
```

---

### Task 3: Implement TemporalStateService

**Files:**
- Create: apps/api/src/repositories/TemporalStateRepository.ts
- Create: apps/api/src/services/TemporalStateService.ts

- [ ] **Step 1: Create TemporalStateRepository.ts**

CRUD: create(data), findByProjectId(projectId), update(id, data), upsertByProjectId(projectId, data). All JSON fields use JSON.stringify before save, JSON.parse when reading.

- [ ] **Step 2: Create TemporalStateService.ts**

Methods:
- initProjectState(projectId): Create initial TemporalState with defaults (currentChapterNo=0, globalStorySummary="项目刚创建，尚未生成正式章节。", activeConflicts=[], etc.)
- getByProjectId(projectId): Read and parse JSON fields
- updateAfterChapterAccepted(input): Rule-based merge - increment currentChapterNo, append to globalStorySummary from chapterSummary, merge activeConflicts from events (CONFLICT_START/ESCALATE adds, CONFLICT_RESOLVE removes), update activeForeshadowing from ForeshadowingItem OPEN items, update activeCharacters from CharacterState latest, update relationshipState, worldState
- rebuildFromHistory(projectId): Read all ChapterSummaries, StoryEvents, CharacterStates, ForeshadowingItems in order, re-derive TemporalState from scratch
- getStateForContext(projectId): Return parsed TemporalState for ContextBuilder

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/repositories/TemporalStateRepository.ts apps/api/src/services/TemporalStateService.ts
git commit -m "feat(v2): implement TemporalStateService and repository"
```

---

### Task 4: Implement EventLogService

**Files:**
- Create: apps/api/src/repositories/EventLogRepository.ts
- Create: apps/api/src/services/EventLogService.ts

- [ ] **Step 1: Create EventLogRepository.ts**

CRUD: create(data), findMany(query with filters), findById(id). JSON stringify for participants, relatedCharacters, relatedLocations, relatedFactions, relatedForeshadowing.

- [ ] **Step 2: Create EventLogService.ts**

Methods:
- createFromStoryEvents(projectId, chapterNo, storyEvents): Convert each StoryEvent to EventLog with enriched fields. Mark source as "story_event_sync", sourceId as StoryEvent.id for idempotency.
- listByProject(projectId, query?): Delegate to repository with filters
- getImportantEventsForContext(projectId, currentChapterNo, limit=10): Get importance >= 4, ordered by chapterNo DESC
- getRelatedEvents(projectId, characterNames?, foreshadowingIds?, locationNames?, minImportance?, limit=10): Search by JSON field content, filtered by importance

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/repositories/EventLogRepository.ts apps/api/src/services/EventLogService.ts
git commit -m "feat(v2): implement EventLogService and repository"
```

---

### Task 5: Implement SnapshotService

**Files:**
- Create: apps/api/src/repositories/SnapshotRepository.ts
- Create: apps/api/src/services/SnapshotService.ts

- [ ] **Step 1: Create SnapshotRepository.ts**

CRUD: create(data), findMany(projectId), findById(id), findLatestBeforeChapter(projectId, chapterNo). JSON stringify for stateData, includedEvents, includedChapters.

- [ ] **Step 2: Create SnapshotService.ts**

Methods:
- maybeCreateAutoSnapshot(projectId, chapterNo): If chapterNo % 5 === 0, create AUTO_CHAPTER_INTERVAL snapshot. Assemble from current TemporalState + recent EventLog + ChapterSummaries + CharacterStates + ForeshadowingItems.
- createSnapshot(input): Manual snapshot creation with custom snapshotType.
- listByProject(projectId): All snapshots
- getById(snapshotId): Single snapshot with parsed JSON
- getLatestBeforeChapter(projectId, chapterNo): For ContextBuilder 2.0

Snapshot assembly: Read TemporalState (parsed) + EventLog (importance >= 3, up to currentChapterNo) + recent 5 ChapterSummaries + latest CharacterStates + ForeshadowingItem (OPEN). Build stateData object. Stringify all JSON fields.

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/repositories/SnapshotRepository.ts apps/api/src/services/SnapshotService.ts
git commit -m "feat(v2): implement SnapshotService and repository"
```

---

### Task 6: Implement ChapterVersionService

**Files:**
- Create: apps/api/src/repositories/ChapterVersionRepository.ts
- Create: apps/api/src/services/ChapterVersionService.ts

- [ ] **Step 1: Create ChapterVersionRepository.ts**

CRUD: create(data) with versionNo auto-increment (max+1 for given chapterId), findMany(projectId, chapterNo?), findById(id), findMaxVersionNo(chapterId).

- [ ] **Step 2: Create ChapterVersionService.ts**

Methods:
- createVersion(input): Auto-increment versionNo. Types: RAW_GENERATED, POLISHED, ACCEPTED, MANUAL_EDIT, REGENERATED, RESTORED
- listVersions(projectId, chapterNo): All versions for a chapter
- restoreVersion(projectId, chapterNo, versionId): Read version content, save current chapter content as RESTORED version, update chapter finalContent with restored content, create new ChapterVersion(RESTORED)

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/repositories/ChapterVersionRepository.ts apps/api/src/services/ChapterVersionService.ts
git commit -m "feat(v2): implement ChapterVersionService and repository"
```

---

### Task 7: Implement LiveStateCacheService

**Files:**
- Create: apps/api/src/repositories/LiveStateCacheRepository.ts
- Create: apps/api/src/services/LiveStateCacheService.ts

- [ ] **Step 1: Create LiveStateCacheRepository.ts**

CRUD: create(data), findByProjectId(projectId), upsert(projectId, data), update(id, data) with version increment.

- [ ] **Step 2: Create LiveStateCacheService.ts**

Methods:
- init(projectId): Create initial cache from project data
- get(projectId): Read and parse cacheData
- refresh(projectId): Rebuild cache from current TemporalState + recent data. Increment version.
- updateCacheData(projectId, data): Partial update

Cache data structure: { activeCharacters, activeLocations, activeConflicts, activeForeshadowing, recentEvents, recentSummaries, lastRefreshedAt }

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/repositories/LiveStateCacheRepository.ts apps/api/src/services/LiveStateCacheService.ts
git commit -m "feat(v2): implement LiveStateCacheService and repository"
```

---

## Phase 2: MemoryPipeline

### Task 8: Implement MemoryPipelineService

**Files:**
- Create: apps/api/src/services/MemoryPipelineService.ts

- [ ] **Step 1: Create MemoryPipelineService.ts**

Single method: runAfterChapterAccepted({ projectId, chapterNo }): Promise<MemoryPipelineResult>

Pipeline steps (each wrapped in try/catch, failures logged but don't stop pipeline unless all critical steps fail):
1. Create ChapterVersion(ACCEPTED) from chapter.finalContent or polishedContent
2. Ensure ChapterSummary exists (call chapterSummaryGenerator if not)
3. Ensure StoryEvents exist (call storyEventExtractor if not)
4. Sync StoryEvents to EventLog (call eventLogService.createFromStoryEvents)
5. Ensure CharacterStates exist (call characterStateUpdater if not)
6. Ensure ForeshadowingItems exist (call foreshadowingTracker if not)
7. Update TemporalState (call temporalStateService.updateAfterChapterAccepted)
8. Refresh LiveStateCache (call liveStateCacheService.refresh)
9. Maybe create auto Snapshot (call snapshotService.maybeCreateAutoSnapshot)

Return MemoryPipelineResult: { chapterVersionCreated, chapterSummaryId?, eventLogCount, characterStateCount, foreshadowingCount, temporalStateUpdated, snapshotCreated, snapshotId?, liveStateCacheUpdated, errors: string[] }

- [ ] **Step 2: Commit**

```bash
git add apps/api/src/services/MemoryPipelineService.ts
git commit -m "feat(v2): implement MemoryPipelineService"
```

---

### Task 9: Modify ProjectService to Init V2.0 State on Project Creation

**Files:**
- Modify: apps/api/src/services/ProjectService.ts

- [ ] **Step 1: Add TemporalState and LiveStateCache initialization on project creation**
- [ ] **Step 2: Commit**

---

### Task 10: Modify acceptChapter to Use MemoryPipeline

**Files:**
- Modify: apps/api/src/services/NovelOrchestrator.ts

- [ ] **Step 1: Replace postProcessAcceptedChapter with MemoryPipelineService.runAfterChapterAccepted**

Replace the current post-processing block in acceptChapter with memoryPipelineService.runAfterChapterAccepted(). Log pipeline result. Keep error handling (CHAPTER_POST_PROCESSING_FAILED on failure).

- [ ] **Step 2: Add ChapterVersion creation at chapter generate and polish time**

After chapterGenerator.generate() succeeds, create ChapterVersion(RAW_GENERATED). After polishGenerator.generate() succeeds, create ChapterVersion(POLISHED). Same in generateNextChapter.

- [ ] **Step 3: Commit**

---

## Phase 3: ContextBuilder 2.0

### Task 11: Implement ContextBuilder 2.0

**Files:**
- Modify: apps/api/src/services/ContextBuilder.ts
- Modify: apps/api/src/services/NovelOrchestrator.ts
- Modify: apps/api/src/prompts/ (V2 prompt template)

- [ ] **Step 1: Add buildChapterContextV2 method**

Assemble: projectInfo + selectedConcept + TemporalState + latestSnapshot + recentSummaries + importantEvents + relatedEvents + characterStates + activeForeshadowing + currentOutline + constraints + contextMeta. Apply 24000 char budget. Trim priority: low importance events first, then old summaries, then non-active characters, then low importance foreshadowing, then snapshot detail. Never trim: current outline, constraints, TemporalState core summary.

- [ ] **Step 2: Modify NovelOrchestrator to use V2 context with fallback**

In generateNextChapter, try buildChapterContextV2 first. On failure, fallback to buildContinuationChapterContext (V1.5). Use continuation_chapter_v2 prompt template when V2 context is available.

- [ ] **Step 3: Register continuation_chapter_v2 prompt template**

New prompt including: TemporalState, latestSnapshot, importantEvents, relatedEvents sections alongside existing V1.5 sections. Includes rules: must not repeat past events, must not conflict with temporal state, must continue active conflicts, must not arbitrarily resolve active foreshadowing.

- [ ] **Step 4: Commit**

---

## Phase 4: API Routes

### Task 12: TemporalState API Routes

- Create: apps/api/src/routes/temporalState.routes.ts
- Modify: apps/api/src/main.ts

GET /api/projects/:id/temporal-state - Return parsed TemporalState (200 with null if not found for old projects)
POST /api/projects/:id/temporal-state/rebuild - Call rebuildFromHistory, return rebuilt state

### Task 13: EventLog API Routes

- Create: apps/api/src/routes/eventLog.routes.ts
- Modify: apps/api/src/main.ts

GET /api/projects/:id/event-logs - List with query filters (chapterNo, eventType, minImportance, characterName, limit default 50)
GET /api/projects/:id/event-logs/:eventId - Single event with parsed JSON

### Task 14: Snapshot API Routes

- Create: apps/api/src/routes/snapshot.routes.ts
- Modify: apps/api/src/main.ts

GET /api/projects/:id/snapshots - List all snapshots with parsed JSON
POST /api/projects/:id/snapshots - Manual snapshot creation. Body: { chapterNo, snapshotType, title? }
GET /api/projects/:id/snapshots/:snapshotId - Single snapshot with parsed JSON

### Task 15: ChapterVersion API Routes

- Create: apps/api/src/routes/chapterVersion.routes.ts
- Modify: apps/api/src/main.ts

GET /api/projects/:id/chapters/:chapterNo/versions - List versions for a chapter
POST /api/projects/:id/chapters/:chapterNo/versions/:versionId/restore - Restore a version

### Task 16: LiveStateCache API Routes

- Create: apps/api/src/routes/liveStateCache.routes.ts
- Modify: apps/api/src/main.ts

GET /api/projects/:id/live-state-cache - Return parsed cache
POST /api/projects/:id/live-state-cache/refresh - Refresh and return updated cache

Each task: Create route file, register in main.ts, commit.

---

## Phase 5: Frontend

### Task 17: Add V2.0 Types and API Methods

- Modify: apps/web/lib/types.ts (TemporalState, EventLogEntry, StateSnapshotEntry, ChapterVersionEntry interfaces)
- Modify: apps/web/lib/api.ts (11 new API methods: getTemporalState, rebuildTemporalState, getEventLogs, getEventLog, getSnapshots, createSnapshot, getSnapshot, getChapterVersions, restoreChapterVersion, getLiveStateCache, refreshLiveStateCache)

### Task 18: Upgrade Project Detail Page

- Modify: apps/web/app/projects/[id]/page.tsx

New tabs: temporalState, eventTimeline, snapshots

Temporal State tab: Card layout showing current progress (currentChapterNo, currentVolumeNo), global summary, current arc, active conflicts, active foreshadowing, active characters, world state, relationship state. Buttons: Refresh, Rebuild from History. Empty state: "暂无时间态数据。可以点击'从历史重建时间态'。"

Event Timeline tab: Timeline grouped by chapterNo. Each event: eventType badge, title, detail, participants, importance stars. Filters: eventType dropdown, minImportance, chapterNo.

Snapshots tab: List with title, snapshotType badge, chapterNo, summary preview, createdAt. "Create Snapshot" button. Click to view snapshot detail (modal/expandable). Empty state: "暂无状态快照。系统会每5章自动生成，也可以手动创建。"

### Task 19: Upgrade Chapter Page

- Modify: apps/web/app/projects/[id]/chapters/[chapterNo]/page.tsx

Version history: Collapsible section. Version list with versionNo, versionType badge (RAW_GENERATED="原始生成", POLISHED="AI润色", ACCEPTED="已接受", MANUAL_EDIT="手动编辑", REGENERATED="重新生成", RESTORED="恢复版"), title, changeReason, createdAt. View full content modal. Restore button with confirmation dialog.

MemoryPipeline result display: After accepting a chapter, show result panel with checkmarks for each pipeline step (version created, summary created, event logs count, character states count, foreshadowing count, temporal state updated, snapshot created/not yet, live state cache refreshed).

---

## Phase 6: Mock Mode, Migration, Documentation

### Task 20: Update Mock Responses

- Modify: apps/api/src/services/LLMClient.ts

Add temporal_state_update, event_log, snapshot, continuation_chapter_v2 mock responses (Chinese content, incrementally different per chapter).

### Task 21: Create Migration Script

- Create: apps/api/scripts/migrate-v15-to-v20.ts

Idempotent script: create TemporalState, sync StoryEvents to EventLog, create ChapterVersions, auto-generate Snapshots, create LiveStateCache for existing projects. Run with: npx tsx apps/api/scripts/migrate-v15-to-v20.ts

### Task 22: Update README and AGENTS.md

V2.0 features, new API endpoints, new DB models, new services, updated state machine.

---

## Phase 7: End-to-End Verification

### Task 23: Full Flow Verification with Real LLM

- [ ] Step 1: Create new project, verify TemporalState init via GET /api/projects/:id/temporal-state
- [ ] Step 2: Run full MVP flow (concepts to chapter 1)
- [ ] Step 3: Accept chapter 1, verify MemoryPipeline (ChapterVersion, EventLog, TemporalState, LiveStateCache)
- [ ] Step 4: Generate and accept chapters 2-5, verify ContextBuilder V2 usage in AI logs
- [ ] Step 5: Verify auto snapshot at chapter 5 via GET /api/projects/:id/snapshots
- [ ] Step 6: Verify version restore (list versions, restore, verify content change, verify RESTORED version created)
- [ ] Step 7: Verify TemporalState rebuild
- [ ] Step 8: Verify all frontend tabs render correctly
- [ ] Step 9: Verify illegal state transitions still blocked
- [ ] Step 10: Document and fix any issues found

---

## Summary

| Phase | Tasks | New Files | Modified Files |
|---|---|---|---|
| 1. Data Models | Tasks 1-7 | 11 | 2 |
| 2. MemoryPipeline | Tasks 8-10 | 1 | 2 |
| 3. ContextBuilder 2.0 | Task 11 | 0 | 2-3 |
| 4. API Routes | Tasks 12-16 | 5 | 1 |
| 5. Frontend | Tasks 17-19 | 0 | 4 |
| 6. Mock/Migration/Docs | Tasks 20-22 | 1 | 3 |
| 7. Verification | Task 23 | 0 | 0 |

Total: 23 tasks, ~18 new files, ~14 modified files
