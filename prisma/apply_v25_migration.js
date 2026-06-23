const Database = require('better-sqlite3')
const path = require('path')
const dbPath = path.join(__dirname, 'dev.db')
const db = new Database(dbPath)
db.pragma('journal_mode = WAL')

const statements = [
  "CREATE TABLE IF NOT EXISTS KnowledgeEntry (id TEXT PRIMARY KEY NOT NULL, projectId TEXT, scope TEXT NOT NULL DEFAULT 'system', category TEXT NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL, tags TEXT, priority INTEGER NOT NULL DEFAULT 3, isActive BOOLEAN NOT NULL DEFAULT true, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (projectId) REFERENCES NovelProject(id) ON DELETE CASCADE ON UPDATE CASCADE)",
  "CREATE INDEX IF NOT EXISTS KnowledgeEntry_projectId_idx ON KnowledgeEntry(projectId)",
  "CREATE INDEX IF NOT EXISTS KnowledgeEntry_scope_category_idx ON KnowledgeEntry(scope, category)",
  "CREATE INDEX IF NOT EXISTS KnowledgeEntry_isActive_idx ON KnowledgeEntry(isActive)",
  "CREATE TABLE IF NOT EXISTS GenreRule (id TEXT PRIMARY KEY NOT NULL, genre TEXT NOT NULL, ruleType TEXT NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL, examples TEXT, priority INTEGER NOT NULL DEFAULT 3, isActive BOOLEAN NOT NULL DEFAULT true, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE INDEX IF NOT EXISTS GenreRule_genre_idx ON GenreRule(genre)",
  "CREATE INDEX IF NOT EXISTS GenreRule_ruleType_idx ON GenreRule(ruleType)",
  "CREATE INDEX IF NOT EXISTS GenreRule_isActive_idx ON GenreRule(isActive)",
  "CREATE TABLE IF NOT EXISTS WritingTemplate (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, templateType TEXT NOT NULL, genre TEXT, description TEXT NOT NULL, structure TEXT NOT NULL, triggerTags TEXT, avoidWhen TEXT, examples TEXT, priority INTEGER NOT NULL DEFAULT 3, isActive BOOLEAN NOT NULL DEFAULT true, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE INDEX IF NOT EXISTS WritingTemplate_templateType_idx ON WritingTemplate(templateType)",
  "CREATE INDEX IF NOT EXISTS WritingTemplate_genre_idx ON WritingTemplate(genre)",
  "CREATE INDEX IF NOT EXISTS WritingTemplate_isActive_idx ON WritingTemplate(isActive)",
  "CREATE TABLE IF NOT EXISTS StyleCorpus (id TEXT PRIMARY KEY NOT NULL, projectId TEXT, styleName TEXT NOT NULL, genre TEXT, contentType TEXT NOT NULL, sampleText TEXT NOT NULL, styleNotes TEXT, tags TEXT, isActive BOOLEAN NOT NULL DEFAULT true, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (projectId) REFERENCES NovelProject(id) ON DELETE CASCADE ON UPDATE CASCADE)",
  "CREATE INDEX IF NOT EXISTS StyleCorpus_projectId_idx ON StyleCorpus(projectId)",
  "CREATE INDEX IF NOT EXISTS StyleCorpus_styleName_idx ON StyleCorpus(styleName)",
  "CREATE INDEX IF NOT EXISTS StyleCorpus_genre_idx ON StyleCorpus(genre)",
  "CREATE INDEX IF NOT EXISTS StyleCorpus_isActive_idx ON StyleCorpus(isActive)",
  "CREATE TABLE IF NOT EXISTS ExperienceRule (id TEXT PRIMARY KEY NOT NULL, ruleName TEXT NOT NULL, ruleCategory TEXT NOT NULL, applyStage TEXT NOT NULL, genre TEXT, content TEXT NOT NULL, checkPrompt TEXT, weight INTEGER NOT NULL DEFAULT 3, isActive BOOLEAN NOT NULL DEFAULT true, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE INDEX IF NOT EXISTS ExperienceRule_ruleCategory_idx ON ExperienceRule(ruleCategory)",
  "CREATE INDEX IF NOT EXISTS ExperienceRule_applyStage_idx ON ExperienceRule(applyStage)",
  "CREATE INDEX IF NOT EXISTS ExperienceRule_genre_idx ON ExperienceRule(genre)",
  "CREATE INDEX IF NOT EXISTS ExperienceRule_isActive_idx ON ExperienceRule(isActive)",
  "CREATE TABLE IF NOT EXISTS ExperienceEvaluation (id TEXT PRIMARY KEY NOT NULL, projectId TEXT NOT NULL, chapterId TEXT NOT NULL, chapterNo INTEGER NOT NULL, overallScore INTEGER NOT NULL, coolPointScore INTEGER, conflictScore INTEGER, rhythmScore INTEGER, hookScore INTEGER, characterScore INTEGER, commercialScore INTEGER, problems TEXT, suggestions TEXT, matchedRules TEXT, usedTemplates TEXT, rawResponse TEXT, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (projectId) REFERENCES NovelProject(id) ON DELETE CASCADE ON UPDATE CASCADE, FOREIGN KEY (chapterId) REFERENCES NovelChapter(id) ON DELETE CASCADE ON UPDATE CASCADE)",
  "CREATE INDEX IF NOT EXISTS ExperienceEvaluation_projectId_chapterNo_idx ON ExperienceEvaluation(projectId, chapterNo)",
  "CREATE INDEX IF NOT EXISTS ExperienceEvaluation_overallScore_idx ON ExperienceEvaluation(overallScore)",
  "CREATE TABLE IF NOT EXISTS TensionCurvePoint (id TEXT PRIMARY KEY NOT NULL, projectId TEXT NOT NULL, chapterId TEXT, chapterNo INTEGER NOT NULL, conflictLevel INTEGER NOT NULL DEFAULT 0, coolPointLevel INTEGER NOT NULL DEFAULT 0, crisisLevel INTEGER NOT NULL DEFAULT 0, emotionLevel INTEGER NOT NULL DEFAULT 0, infoDensity INTEGER NOT NULL DEFAULT 0, hookLevel INTEGER NOT NULL DEFAULT 0, overallTension INTEGER NOT NULL DEFAULT 0, analysis TEXT, suggestions TEXT, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (projectId) REFERENCES NovelProject(id) ON DELETE CASCADE ON UPDATE CASCADE, FOREIGN KEY (chapterId) REFERENCES NovelChapter(id) ON DELETE SET NULL ON UPDATE CASCADE, UNIQUE(projectId, chapterNo))",
  "CREATE INDEX IF NOT EXISTS TensionCurvePoint_projectId_chapterNo_idx ON TensionCurvePoint(projectId, chapterNo)",
  "CREATE TABLE IF NOT EXISTS RetrievalLog (id TEXT PRIMARY KEY NOT NULL, projectId TEXT NOT NULL, stage TEXT NOT NULL, query TEXT NOT NULL, resultSummary TEXT, resultIds TEXT, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (projectId) REFERENCES NovelProject(id) ON DELETE CASCADE ON UPDATE CASCADE)",
  "CREATE INDEX IF NOT EXISTS RetrievalLog_projectId_stage_idx ON RetrievalLog(projectId, stage)",
  "CREATE TABLE IF NOT EXISTS TemplateUsageLog (id TEXT PRIMARY KEY NOT NULL, projectId TEXT NOT NULL, chapterNo INTEGER, templateId TEXT NOT NULL, stage TEXT NOT NULL, effectNote TEXT, createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (projectId) REFERENCES NovelProject(id) ON DELETE CASCADE ON UPDATE CASCADE)",
  "CREATE INDEX IF NOT EXISTS TemplateUsageLog_projectId_chapterNo_idx ON TemplateUsageLog(projectId, chapterNo)",
  "CREATE INDEX IF NOT EXISTS TemplateUsageLog_templateId_idx ON TemplateUsageLog(templateId)",
]

const transaction = db.transaction(() => {
  for (const sql of statements) db.exec(sql)
})

try {
  transaction()
  console.log('V2.5 migration applied successfully')
} catch (err) {
  console.error('Migration failed:', err.message)
  process.exit(1)
} finally {
  db.close()
}
