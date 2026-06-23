const Database = require('better-sqlite3')
const path = require('path')

const dbPath = path.join(__dirname, 'dev.db')
const db = new Database(dbPath)
db.pragma('journal_mode = WAL')

const statements = [
  "CREATE TABLE IF NOT EXISTS ScenePlan (id TEXT PRIMARY KEY NOT NULL, projectId TEXT NOT NULL, chapterNo INTEGER NOT NULL, outlineId TEXT, sceneNo INTEGER NOT NULL, sceneTitle TEXT NOT NULL, sceneType TEXT NOT NULL, sceneGoal TEXT NOT NULL, location TEXT, characters TEXT, conflict TEXT, tensionTarget INTEGER NOT NULL DEFAULT 50, coolPointTarget INTEGER NOT NULL DEFAULT 50, hookRequirement TEXT, requiredEvents TEXT, requiredStateChanges TEXT, relatedTemplates TEXT, relatedForeshadowing TEXT, status TEXT NOT NULL DEFAULT 'PLANNED', rawResponse TEXT, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (projectId) REFERENCES NovelProject(id) ON DELETE CASCADE ON UPDATE CASCADE)",
  "CREATE UNIQUE INDEX IF NOT EXISTS ScenePlan_projectId_chapterNo_sceneNo_key ON ScenePlan(projectId, chapterNo, sceneNo)",
  "CREATE INDEX IF NOT EXISTS ScenePlan_projectId_chapterNo_idx ON ScenePlan(projectId, chapterNo)",
  "CREATE INDEX IF NOT EXISTS ScenePlan_status_idx ON ScenePlan(status)",

  "CREATE TABLE IF NOT EXISTS SceneDraft (id TEXT PRIMARY KEY NOT NULL, projectId TEXT NOT NULL, chapterId TEXT, chapterNo INTEGER NOT NULL, scenePlanId TEXT NOT NULL, sceneNo INTEGER NOT NULL, content TEXT NOT NULL, wordCount INTEGER NOT NULL DEFAULT 0, generationMode TEXT NOT NULL DEFAULT 'scene', usedContext TEXT, usedTemplates TEXT, usedRules TEXT, status TEXT NOT NULL DEFAULT 'GENERATED', rawResponse TEXT, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (projectId) REFERENCES NovelProject(id) ON DELETE CASCADE ON UPDATE CASCADE, FOREIGN KEY (chapterId) REFERENCES NovelChapter(id) ON DELETE SET NULL ON UPDATE CASCADE, FOREIGN KEY (scenePlanId) REFERENCES ScenePlan(id) ON DELETE CASCADE ON UPDATE CASCADE)",
  "CREATE INDEX IF NOT EXISTS SceneDraft_projectId_chapterNo_idx ON SceneDraft(projectId, chapterNo)",
  "CREATE INDEX IF NOT EXISTS SceneDraft_scenePlanId_idx ON SceneDraft(scenePlanId)",

  "CREATE TABLE IF NOT EXISTS SceneValidation (id TEXT PRIMARY KEY NOT NULL, projectId TEXT NOT NULL, chapterNo INTEGER NOT NULL, scenePlanId TEXT NOT NULL, sceneDraftId TEXT NOT NULL, overallScore INTEGER NOT NULL, goalAchieved BOOLEAN NOT NULL DEFAULT false, consistencyScore INTEGER NOT NULL DEFAULT 0, characterScore INTEGER NOT NULL DEFAULT 0, conflictScore INTEGER NOT NULL DEFAULT 0, rhythmScore INTEGER NOT NULL DEFAULT 0, tensionScore INTEGER NOT NULL DEFAULT 0, hookScore INTEGER NOT NULL DEFAULT 0, problems TEXT, suggestions TEXT, needsRepair BOOLEAN NOT NULL DEFAULT false, repairInstructions TEXT, rawResponse TEXT, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (projectId) REFERENCES NovelProject(id) ON DELETE CASCADE ON UPDATE CASCADE, FOREIGN KEY (scenePlanId) REFERENCES ScenePlan(id) ON DELETE CASCADE ON UPDATE CASCADE, FOREIGN KEY (sceneDraftId) REFERENCES SceneDraft(id) ON DELETE CASCADE ON UPDATE CASCADE)",
  "CREATE INDEX IF NOT EXISTS SceneValidation_projectId_chapterNo_idx ON SceneValidation(projectId, chapterNo)",
  "CREATE INDEX IF NOT EXISTS SceneValidation_needsRepair_idx ON SceneValidation(needsRepair)",

  "CREATE TABLE IF NOT EXISTS SceneRepair (id TEXT PRIMARY KEY NOT NULL, projectId TEXT NOT NULL, chapterNo INTEGER NOT NULL, scenePlanId TEXT NOT NULL, sceneDraftId TEXT NOT NULL, repairRound INTEGER NOT NULL DEFAULT 1, beforeContent TEXT NOT NULL, afterContent TEXT NOT NULL, repairReason TEXT NOT NULL, repairResult TEXT, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (projectId) REFERENCES NovelProject(id) ON DELETE CASCADE ON UPDATE CASCADE, FOREIGN KEY (scenePlanId) REFERENCES ScenePlan(id) ON DELETE CASCADE ON UPDATE CASCADE, FOREIGN KEY (sceneDraftId) REFERENCES SceneDraft(id) ON DELETE CASCADE ON UPDATE CASCADE)",
  "CREATE INDEX IF NOT EXISTS SceneRepair_projectId_chapterNo_idx ON SceneRepair(projectId, chapterNo)",
  "CREATE INDEX IF NOT EXISTS SceneRepair_scenePlanId_idx ON SceneRepair(scenePlanId)",

  "CREATE TABLE IF NOT EXISTS SceneStatePatch (id TEXT PRIMARY KEY NOT NULL, projectId TEXT NOT NULL, chapterNo INTEGER NOT NULL, sceneNo INTEGER NOT NULL, sceneDraftId TEXT NOT NULL, characterChanges TEXT, locationChanges TEXT, conflictChanges TEXT, foreshadowingChanges TEXT, itemChanges TEXT, powerChanges TEXT, relationshipChanges TEXT, eventCandidates TEXT, appliedToLiveState BOOLEAN NOT NULL DEFAULT false, appliedAt DATETIME, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (projectId) REFERENCES NovelProject(id) ON DELETE CASCADE ON UPDATE CASCADE, FOREIGN KEY (sceneDraftId) REFERENCES SceneDraft(id) ON DELETE CASCADE ON UPDATE CASCADE)",
  "CREATE INDEX IF NOT EXISTS SceneStatePatch_projectId_chapterNo_idx ON SceneStatePatch(projectId, chapterNo)",
  "CREATE INDEX IF NOT EXISTS SceneStatePatch_sceneNo_idx ON SceneStatePatch(sceneNo)",

  "CREATE TABLE IF NOT EXISTS SceneLoopRun (id TEXT PRIMARY KEY NOT NULL, projectId TEXT NOT NULL, chapterNo INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'RUNNING', totalScenes INTEGER NOT NULL DEFAULT 0, completedScenes INTEGER NOT NULL DEFAULT 0, repairedScenes INTEGER NOT NULL DEFAULT 0, failedScenes INTEGER NOT NULL DEFAULT 0, startedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, finishedAt DATETIME, errorMessage TEXT, FOREIGN KEY (projectId) REFERENCES NovelProject(id) ON DELETE CASCADE ON UPDATE CASCADE)",
  "CREATE INDEX IF NOT EXISTS SceneLoopRun_projectId_chapterNo_idx ON SceneLoopRun(projectId, chapterNo)",
  "CREATE INDEX IF NOT EXISTS SceneLoopRun_status_idx ON SceneLoopRun(status)",

  "CREATE TABLE IF NOT EXISTS ChapterComposition (id TEXT PRIMARY KEY NOT NULL, projectId TEXT NOT NULL, chapterId TEXT, chapterNo INTEGER NOT NULL, loopRunId TEXT, sceneDraftIds TEXT NOT NULL, composedContent TEXT NOT NULL, transitionNotes TEXT, polishNotes TEXT, wordCount INTEGER NOT NULL DEFAULT 0, rawResponse TEXT, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (projectId) REFERENCES NovelProject(id) ON DELETE CASCADE ON UPDATE CASCADE, FOREIGN KEY (chapterId) REFERENCES NovelChapter(id) ON DELETE SET NULL ON UPDATE CASCADE)",
  "CREATE INDEX IF NOT EXISTS ChapterComposition_projectId_chapterNo_idx ON ChapterComposition(projectId, chapterNo)",
]

const transaction = db.transaction(() => {
  for (const sql of statements) db.exec(sql)
})

try {
  transaction()
  console.log('V3.0 migration applied successfully')
} catch (err) {
  console.error('Migration failed:', err.message)
  process.exit(1)
} finally {
  db.close()
}
