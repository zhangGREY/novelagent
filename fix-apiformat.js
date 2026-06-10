/**
 * fix-apiformat.js - 将 CC Switch provider 的 apiFormat 从 openai_chat 还原为 anthropic
 *
 * 问题：apiFormat=openai_chat 时，部分请求未走模型路由，直接以 claude-opus-4-8 发到上游
 * 修复：改回 apiFormat=anthropic，确保模型路由正常工作
 *
 * 运行后需重启 CC Switch
 */

const Database = require('better-sqlite3')

const DB_PATH = 'C:/Users/zhangxuhui/.cc-switch/cc-switch.db'
const PROVIDER_ID = '568937b0-bfdc-46c7-a614-0200a5865c10'

const db = new Database(DB_PATH)

const provider = db.prepare('SELECT meta FROM providers WHERE id = ?').get(PROVIDER_ID)
if (!provider) {
  console.error('❌ 未找到 provider')
  process.exit(1)
}

const meta = JSON.parse(provider.meta)
console.log('Before: apiFormat =', meta.apiFormat)

if (meta.apiFormat === 'anthropic') {
  console.log('✅ 已经是 anthropic，无需修改')
  db.close()
  process.exit(0)
}

meta.apiFormat = 'anthropic'
db.prepare('UPDATE providers SET meta = ? WHERE id = ?').run(JSON.stringify(meta), PROVIDER_ID)

const verify = db.prepare('SELECT meta FROM providers WHERE id = ?').get(PROVIDER_ID)
const verifyMeta = JSON.parse(verify.meta)
db.close()

if (verifyMeta.apiFormat === 'anthropic') {
  console.log('✅ apiFormat 已还原为 anthropic')
  console.log('\n⚠️  请重启 CC Switch 使配置生效')
} else {
  console.error('❌ 修改失败，请手动检查数据库')
}
