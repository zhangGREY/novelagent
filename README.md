# NovelAgent V2 — AI 主导小说创作系统

## 项目简介

NovelAgent 是一个 AI 驱动的小说自动创作系统。用户输入题材、风格、篇幅和灵感，AI 自动完成：

- 创意方案生成（3 选 1）
- 世界观设定
- 人物卡生成
- 大纲生成（可编辑）
- 章节正文生成
- 章节自检（8 维度评分）
- 章节润色优化
- 原文/优化版对比

## V1.0 功能

| 功能 | 说明 |
|------|------|
| 项目管理 | 创建/列表/详情 |
| 创意方案 | AI 生成 3 个方案，用户选择 |
| 世界观 | 自动生成世界观、力量体系、地理、势力 |
| 人物卡 | 生成主角、反派、配角等角色 |
| 大纲 | 生成前 10 章大纲，支持编辑 |
| 正文 | 逐章生成正文 |
| 自检 | 8 维度评分 + 问题列表 + 优化建议 |
| 润色 | AI 润色优化，生成优化版 |
| 对比 | 原文/优化版左右对比视图 |
| AI 日志 | 查看每步 AI 调用的 prompt、响应、耗时 |
| 状态校验 | 非法操作返回 INVALID_PROJECT_STATE |

## 技术栈

- **前端**: Next.js 14 + Tailwind CSS + React 18
- **后端**: Fastify + Prisma + SQLite
- **LLM**: 支持 Mock 模式和 OpenAI 兼容接口
- **包管理**: pnpm monorepo

## 环境变量

在项目根目录 `.env` 文件中配置：

```env
DATABASE_URL="file:<绝对路径>/prisma/dev.db"
LLM_PROVIDER="mock"          # mock 或 openai
LLM_MODEL="mock-model"       # 模型名称
OPENAI_API_KEY=""            # OpenAI 兼容接口的 API Key
OPENAI_BASE_URL=""           # OpenAI 兼容接口的 Base URL
APP_ENV="development"
LOG_LEVEL="debug"
```

## 快速启动

### 1. 安装依赖

```bash
pnpm install
```

### 2. 初始化数据库

数据库 SQL 已在 `prisma/init.sql` 中，使用 Node.js 执行：

```bash
node -e "const init=require('fs').readFileSync('prisma/init.sql','utf8');const Database=require('sql.js');(async()=>{const db=new Database();db.exec(init);const buf=Buffer.from(db.export());require('fs').writeFileSync('prisma/dev.db',buf);console.log('DB created')})()"
```

或直接使用 Prisma：

```bash
cd apps/api && npx prisma db push
```

### 3. Mock 模式启动

```bash
# 终端 1：启动 API
pnpm dev:api

# 终端 2：启动前端
pnpm dev:web
```

- API 地址：http://localhost:3001
- 前端地址：http://localhost:3000

### 4. OpenAI 模式启动

修改 `.env`：

```env
LLM_PROVIDER="openai"
LLM_MODEL="your-model-name"
OPENAI_API_KEY="your-api-key"
OPENAI_BASE_URL="https://api.openai.com/v1"
```

然后同上启动两个服务。

## 演示流程

1. 访问 http://localhost:3000
2. 选择题材、风格、篇幅，输入灵感（可选）
3. 点击"让 AI 构思小说"创建项目
4. 点击"生成创意方案"，AI 生成 3 个方案
5. 选择一个方案
6. 依次生成世界观、人物卡、大纲
7. 可编辑大纲（点击编辑按钮）
8. 生成第一章正文
9. 执行自检，查看 8 维度评分
10. 执行润色，查看优化版
11. 切换对比视图，左右对比原文和优化版
12. 接受优化版，项目进入"准备下一章"

## 项目结构

```
apps/api/src/          — 后端源码
  routes/              — API 路由
  services/            — 业务逻辑（Generator、Orchestrator、StateGuard）
  repositories/        — 数据库操作
  prompts/             — AI 提示词模板
  utils/               — 工具函数
apps/web/app/          — 前端页面
  projects/            — 项目列表、详情、创意、大纲、章节
packages/shared/       — 共享类型定义
prisma/                — 数据库 Schema 和数据
```

## API 端点

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | /api/projects | 创建项目 |
| GET | /api/projects | 项目列表 |
| GET | /api/projects/:id | 项目详情 |
| PATCH | /api/projects/:id | 更新项目 |
| POST | /api/projects/:id/concepts/generate | 生成创意 |
| GET | /api/projects/:id/concepts | 获取创意列表 |
| POST | /api/projects/:id/concepts/:conceptId/select | 选择创意 |
| POST | /api/projects/:id/settings/generate | 生成世界观 |
| POST | /api/projects/:id/characters/generate | 生成人物 |
| POST | /api/projects/:id/outlines/generate | 生成大纲 |
| GET | /api/projects/:id/outlines | 获取大纲 |
| PATCH | /api/projects/:id/outlines/:outlineId | 编辑大纲 |
| POST | /api/projects/:id/chapters/generate | 生成章节 |
| GET | /api/projects/:id/chapters/:chapterNo | 获取章节 |
| POST | /api/projects/:id/chapters/:chapterNo/review | 章节自检 |
| POST | /api/projects/:id/chapters/:chapterNo/polish | 章节润色 |
| POST | /api/projects/:id/chapters/:chapterNo/accept | 接受优化版 |
| GET | /api/projects/:id/logs | AI 日志 |
| GET | /api/health | 健康检查 |

## V2.0 长篇状态与记忆引擎

V2.0 在 V1.5 连续章节生成的基础上，补齐长篇创作所需的时间态、事件日志、状态快照、版本管理和上下文构建能力。

| 模块 | 说明 |
|------|------|
| TemporalState | 聚合当前章节、故事摘要、活跃冲突、活跃伏笔、角色状态和世界状态 |
| EventLog | 将章节事件升级为可检索的长期事件日志，支持类型、重要性和角色筛选 |
| StateSnapshot | 每 5 章自动生成状态快照，也支持手动创建和查看详情 |
| ChapterVersion | 保存章节生成、润色、接受和恢复版本，支持历史版本恢复 |
| LiveStateCache | 为 ContextBuilder 提供快速读取的即时状态缓存 |
| MemoryPipeline | 章节接受后串联摘要、事件、人物状态、伏笔、时间态、缓存和快照 |
| ContextBuilder 2.0 | 章节生成前注入时间态、快照、事件、摘要、人物状态和伏笔，并保留 V1.5 fallback |
| 项目详情页 | 查看时间态、事件时间线、伏笔池、快照和 AI 日志 |
| 章节页 | 查看版本历史、恢复历史版本，并展示记忆流水线结果 |

### V2.0 API

```
GET  /api/projects/:id/temporal-state
POST /api/projects/:id/temporal-state/rebuild
GET  /api/projects/:id/event-logs
GET  /api/projects/:id/event-logs/:eventId
GET  /api/projects/:id/snapshots
POST /api/projects/:id/snapshots
GET  /api/projects/:id/snapshots/:snapshotId
GET  /api/projects/:id/chapters/:chapterNo/versions
POST /api/projects/:id/chapters/:chapterNo/versions/:versionId/restore
GET  /api/projects/:id/live-state-cache
POST /api/projects/:id/live-state-cache/refresh
```

### V2.0 迁移

旧项目可执行迁移脚本补齐 V2.0 数据：

```bash
npx tsx apps/api/scripts/migrate-v15-to-v20.ts
```

脚本会为已有项目初始化 TemporalState、同步 EventLog、生成 ChapterVersion、按 5 章间隔生成 StateSnapshot，并创建 LiveStateCache。
