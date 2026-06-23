/**
 * fix-claude-route.js - 修复 CC Switch Claude 路由启用报错
 *
 * 根因：proxy_config 表缺少 app_type='claude-desktop' 行
 * CC Switch 启用路由时查找 claude app_type 的 provider，
 * 但当前 provider 的 app_type 是 'claude-desktop'，导致找不到
 *
 * 修复：
 * 1. 插入 claude-desktop 行到 proxy_config（核心修复）
 * 2. 修复 apiFormat 为 anthropic
 * 3. 添加 glm5 模型定价
 *
 * ⚠️ 必须在 CC Switch 关闭状态下运行！
 */

const Database = require('better-sqlite3')

const DB_PATH = 'C:/Users/zhangxuhui/.cc-switch/cc-switch.db'
const PROVIDER_ID = '568937b0-bfdc-46c7-a614-0200a5865c10'

const db = new Database(DB_PATH)

console.log('=== CC Switch Claude 路由修复 ===\n')

// 检查 CC Switch 是否在运行（尝试获取排他锁）
try {
  db.pragma('locking_mode = EXCLUSIVE')
  db.pragma('journal_mode = WAL')
} catch (e) {
  console.error('⚠️  CC Switch 可能仍在运行，请先关闭 CC Switch 后再执行此脚本')
  db.close()
  process.exit(1)
}

// ===== 修复1：插入 claude-desktop 到 proxy_config =====
console.log('--- 修复1：proxy_config 添加 claude-desktop 行 ---')

const existingDesktop = db.prepare(
  "SELECT app_type FROM proxy_config WHERE app_type = 'claude-desktop'"
).get()

if (existingDesktop) {
  console.log('  ✅ claude-desktop 行已存在，跳过')
} else {
  // 先查看 claude 行的结构作为模板
  const claudeRow = db.prepare(
    "SELECT * FROM proxy_config WHERE app_type = 'claude'"
  ).get()

  if (!claudeRow) {
    console.error('  ❌ 未找到 app_type=claude 的模板行，无法插入')
  } else {
    db.prepare(`
      INSERT INTO proxy_config (
        app_type, proxy_enabled, listen_address, listen_port,
        enable_logging, enabled, auto_failover_enabled,
        max_retries, streaming_first_byte_timeout, streaming_idle_timeout,
        non_streaming_timeout, circuit_failure_threshold, circuit_success_threshold,
        circuit_timeout_seconds, circuit_error_rate_threshold, circuit_min_requests,
        default_cost_multiplier, pricing_model_source, created_at, updated_at, live_takeover_active
      ) VALUES (
        'claude-desktop', ?, ?, ?,
        ?, 1, ?,
        ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?,
        ?, ?, strftime('%s','now'), strftime('%s','now'), 0
      )
    `).run(
      claudeRow.proxy_enabled,
      claudeRow.listen_address,
      claudeRow.listen_port,
      claudeRow.enable_logging,
      claudeRow.auto_failover_enabled,
      claudeRow.max_retries,
      claudeRow.streaming_first_byte_timeout,
      claudeRow.streaming_idle_timeout,
      claudeRow.non_streaming_timeout,
      claudeRow.circuit_failure_threshold,
      claudeRow.circuit_success_threshold,
      claudeRow.circuit_timeout_seconds,
      claudeRow.circuit_error_rate_threshold,
      claudeRow.circuit_min_requests,
      claudeRow.default_cost_multiplier,
      claudeRow.pricing_model_source
    )
    console.log('  ✅ 已插入 claude-desktop 行（enabled=1）')
  }
}

// 验证
const verifyProxy = db.prepare('SELECT app_type, enabled, listen_port FROM proxy_config').all()
console.log('  当前 proxy_config:')
for (const p of verifyProxy) {
  console.log(`    ${p.app_type}: enabled=${p.enabled}, port=${p.listen_port}`)
}

// ===== 修复2：修复 apiFormat =====
console.log('\n--- 修复2：还原 apiFormat 为 anthropic ---')

const provider = db.prepare('SELECT meta FROM providers WHERE id = ?').get(PROVIDER_ID)
if (!provider) {
  console.error('  ❌ 未找到 provider')
} else {
  const meta = JSON.parse(provider.meta)
  console.log('  当前 apiFormat:', meta.apiFormat)

  if (meta.apiFormat === 'anthropic') {
    console.log('  ✅ 已经是 anthropic，无需修改')
  } else {
    meta.apiFormat = 'anthropic'
    db.prepare('UPDATE providers SET meta = ? WHERE id = ?').run(JSON.stringify(meta), PROVIDER_ID)

    const verify = db.prepare('SELECT meta FROM providers WHERE id = ?').get(PROVIDER_ID)
    const verifyMeta = JSON.parse(verify.meta)
    console.log('  修改后 apiFormat:', verifyMeta.apiFormat)

    if (verifyMeta.apiFormat === 'anthropic') {
      console.log('  ✅ apiFormat 已还原为 anthropic')
    } else {
      console.error('  ❌ 修改失败，请手动检查数据库')
    }
  }
}

// ===== 修复3：添加 glm5 模型定价 =====
console.log('\n--- 修复3：添加 glm5 模型定价 ---')

const existingPricing = db.prepare(
  "SELECT model_id FROM model_pricing WHERE model_id = 'glm5'"
).get()

if (existingPricing) {
  console.log('  ✅ glm5 定价已存在，跳过')
} else {
  db.prepare(`
    INSERT INTO model_pricing (model_id, display_name, input_cost_per_million, output_cost_per_million, cache_read_cost_per_million, cache_creation_cost_per_million)
    VALUES ('glm5', 'GLM-5', 0, 0, 0, 0)
  `).run()
  console.log('  ✅ 已添加 glm5 定价记录')
}

// 同样添加 deepseek-v4-flash
const existingDeepseek = db.prepare(
  "SELECT model_id FROM model_pricing WHERE model_id = 'deepseek-v4-flash'"
).get()

if (existingDeepseek) {
  console.log('  ✅ deepseek-v4-flash 定价已存在，跳过')
} else {
  db.prepare(`
    INSERT INTO model_pricing (model_id, display_name, input_cost_per_million, output_cost_per_million, cache_read_cost_per_million, cache_creation_cost_per_million)
    VALUES ('deepseek-v4-flash', 'Deepseek-V4-Flash', 0, 0, 0, 0)
  `).run()
  console.log('  ✅ 已添加 deepseek-v4-flash 定价记录')
}

db.close()

console.log('\n=== 修复完成 ===')
console.log('⚠️  请启动 CC Switch，然后在 UI 中点击启用 Claude 路由')
