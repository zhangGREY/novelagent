-- CreateTable
CREATE TABLE "NovelProject" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT,
    "genre" TEXT NOT NULL,
    "style" TEXT NOT NULL,
    "lengthType" TEXT NOT NULL,
    "userSeedPrompt" TEXT,
    "status" TEXT NOT NULL DEFAULT 'INIT',
    "currentStage" TEXT NOT NULL DEFAULT 'INIT',
    "selectedConceptId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "NovelConcept" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "logline" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "sellingPoint" TEXT NOT NULL,
    "protagonistName" TEXT,
    "protagonistSetting" TEXT,
    "coreHook" TEXT,
    "goldenFinger" TEXT,
    "worldHighlight" TEXT,
    "mainConflict" TEXT,
    "rhythm" TEXT,
    "recommendedReason" TEXT,
    "rawResponse" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "NovelConcept_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "NovelProject" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WorldSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "worldview" TEXT NOT NULL,
    "powerSystem" TEXT,
    "cultivationLevels" TEXT,
    "geography" TEXT,
    "factions" TEXT,
    "resources" TEXT,
    "rules" TEXT,
    "forbiddenRules" TEXT,
    "conflictSource" TEXT,
    "rawResponse" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WorldSetting_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "NovelProject" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CharacterCard" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "identity" TEXT,
    "personality" TEXT,
    "goal" TEXT,
    "motivation" TEXT,
    "secret" TEXT,
    "ability" TEXT,
    "weakness" TEXT,
    "relationship" TEXT,
    "growthArc" TEXT,
    "firstAppearanceChapter" INTEGER,
    "rawResponse" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CharacterCard_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "NovelProject" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "NovelOutline" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "volumeNo" INTEGER NOT NULL DEFAULT 1,
    "chapterNo" INTEGER NOT NULL,
    "chapterTitle" TEXT NOT NULL,
    "chapterGoal" TEXT,
    "mainEvent" TEXT,
    "conflict" TEXT,
    "characterChange" TEXT,
    "foreshadowing" TEXT,
    "hook" TEXT,
    "expectedWordCount" INTEGER,
    "rawResponse" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "NovelOutline_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "NovelProject" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "NovelChapter" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "chapterNo" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "outlineId" TEXT,
    "content" TEXT NOT NULL,
    "polishedContent" TEXT,
    "finalContent" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "wordCount" INTEGER,
    "rawResponse" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "NovelChapter_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "NovelProject" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ChapterReview" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "chapterId" TEXT NOT NULL,
    "characterConsistency" TEXT,
    "worldConsistency" TEXT,
    "plotLogic" TEXT,
    "rhythm" TEXT,
    "conflictStrength" TEXT,
    "sellingPointScore" TEXT,
    "foreshadowing" TEXT,
    "endingHook" TEXT,
    "problems" TEXT,
    "suggestions" TEXT,
    "rewriteFocus" TEXT,
    "overallScore" INTEGER,
    "rawResponse" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ChapterReview_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "NovelProject" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ChapterReview_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "NovelChapter" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProjectConstraint" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "constraintType" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'user',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ProjectConstraint_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "NovelProject" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AiGenerationLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT,
    "stage" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "rawResponse" TEXT,
    "parsedResult" TEXT,
    "modelName" TEXT,
    "provider" TEXT,
    "success" BOOLEAN NOT NULL DEFAULT false,
    "errorMessage" TEXT,
    "durationMs" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiGenerationLog_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "NovelProject" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "NovelConcept_projectId_idx" ON "NovelConcept"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "WorldSetting_projectId_key" ON "WorldSetting"("projectId");

-- CreateIndex
CREATE INDEX "CharacterCard_projectId_idx" ON "CharacterCard"("projectId");

-- CreateIndex
CREATE INDEX "CharacterCard_role_idx" ON "CharacterCard"("role");

-- CreateIndex
CREATE INDEX "NovelOutline_projectId_idx" ON "NovelOutline"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "NovelOutline_projectId_chapterNo_key" ON "NovelOutline"("projectId", "chapterNo");

-- CreateIndex
CREATE INDEX "NovelChapter_projectId_idx" ON "NovelChapter"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "NovelChapter_projectId_chapterNo_key" ON "NovelChapter"("projectId", "chapterNo");

-- CreateIndex
CREATE INDEX "ChapterReview_projectId_idx" ON "ChapterReview"("projectId");

-- CreateIndex
CREATE INDEX "ChapterReview_chapterId_idx" ON "ChapterReview"("chapterId");

-- CreateIndex
CREATE INDEX "ProjectConstraint_projectId_idx" ON "ProjectConstraint"("projectId");

-- CreateIndex
CREATE INDEX "AiGenerationLog_projectId_idx" ON "AiGenerationLog"("projectId");

-- CreateIndex
CREATE INDEX "AiGenerationLog_stage_idx" ON "AiGenerationLog"("stage");