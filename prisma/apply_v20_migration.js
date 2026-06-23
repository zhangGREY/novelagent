const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');
const dbPath = path.join(__dirname, 'dev.db');
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
const statements = [
  "CREATE TABLE IF NOT EXISTS TemporalState (id TEXT PRIMARY KEY NOT NULL, projectId TEXT NOT NULL UNIQUE, currentChapterNo INTEGER NOT NULL DEFAULT 0, currentVolumeNo INTEGER, globalStorySummary TEXT NOT NULL DEFAULT '', currentVolumeSummary TEXT, currentArcSummary TEXT, activeConflicts TEXT, activeForeshadowing TEXT, activeCharacters TEXT, currentLocations TEXT, worldState TEXT, powerSystemState TEXT, relationshipState TEXT, lastEventId TEXT, lastSnapshotId TEXT, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL, FOREIGN KEY (projectId) REFERENCES NovelProject(id) ON DELETE CASCADE ON UPDATE CASCADE)",
  "CREATE INDEX IF NOT EXISTS TemporalState_projectId_idx ON TemporalState(projectId)",
  "CREATE TABLE IF NOT EXISTS EventLog (id TEXT PRIMARY KEY NOT NULL, projectId TEXT NOT NULL, chapterNo INTEGER NOT NULL, sceneNo INTEGER, eventType TEXT NOT NULL, title TEXT NOT NULL, detail TEXT NOT NULL, participants TEXT, relatedCharacters TEXT, relatedLocations TEXT, relatedFactions TEXT, relatedForeshadowing TEXT, cause TEXT, consequence TEXT, impactScope TEXT, importance INTEGER NOT NULL DEFAULT 3, source TEXT NOT NULL DEFAULT 'chapter_accept', sourceId TEXT, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (projectId) REFERENCES NovelProject(id) ON DELETE CASCADE ON UPDATE CASCADE)",
  "CREATE INDEX IF NOT EXISTS EventLog_projectId_chapterNo_idx ON EventLog(projectId, chapterNo)",
  "CREATE INDEX IF NOT EXISTS EventLog_projectId_eventType_idx ON EventLog(projectId, eventType)",
  "CREATE INDEX IF NOT EXISTS EventLog_projectId_importance_idx ON EventLog(projectId, importance)",
  "CREATE TABLE IF NOT EXISTS StateSnapshot (id TEXT PRIMARY KEY NOT NULL, projectId TEXT NOT NULL, snapshotType TEXT NOT NULL, chapterNo INTEGER NOT NULL, volumeNo INTEGER, title TEXT NOT NULL, summary TEXT NOT NULL, stateData TEXT NOT NULL, includedEvents TEXT, includedChapters TEXT, createdBy TEXT NOT NULL DEFAULT 'system', createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (projectId) REFERENCES NovelProject(id) ON DELETE CASCADE ON UPDATE CASCADE)",
  "CREATE INDEX IF NOT EXISTS StateSnapshot_projectId_chapterNo_idx ON StateSnapshot(projectId, chapterNo)",
  "CREATE INDEX IF NOT EXISTS StateSnapshot_projectId_snapshotType_idx ON StateSnapshot(projectId, snapshotType)",
  "CREATE TABLE IF NOT EXISTS ChapterVersion (id TEXT PRIMARY KEY NOT NULL, projectId TEXT NOT NULL, chapterId TEXT NOT NULL, chapterNo INTEGER NOT NULL, versionNo INTEGER NOT NULL, versionType TEXT NOT NULL, title TEXT, content TEXT NOT NULL, changeReason TEXT, source TEXT NOT NULL DEFAULT 'system', createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (projectId) REFERENCES NovelProject(id) ON DELETE CASCADE ON UPDATE CASCADE, FOREIGN KEY (chapterId) REFERENCES NovelChapter(id) ON DELETE CASCADE ON UPDATE CASCADE, UNIQUE(chapterId, versionNo))",
  "CREATE INDEX IF NOT EXISTS ChapterVersion_projectId_chapterNo_idx ON ChapterVersion(projectId, chapterNo)",
  "CREATE TABLE IF NOT EXISTS LiveStateCache (id TEXT PRIMARY KEY NOT NULL, projectId TEXT NOT NULL UNIQUE, cacheData TEXT NOT NULL DEFAULT '{}', expiresAt DATETIME, version INTEGER NOT NULL DEFAULT 1, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL, FOREIGN KEY (projectId) REFERENCES NovelProject(id) ON DELETE CASCADE ON UPDATE CASCADE)",
  "CREATE INDEX IF NOT EXISTS LiveStateCache_projectId_idx ON LiveStateCache(projectId)",
];
const transaction = db.transaction(() => { for (const sql of statements) { db.exec(sql); } });
try { transaction(); console.log('V2.0 migration applied successfully'); } catch (err) { console.error('Migration failed:', err.message); process.exit(1); } finally { db.close(); }
