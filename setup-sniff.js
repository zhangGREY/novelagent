/**
 * setup-sniff.js - 一键配置 sniff-proxy
 *
 * 修改 CC Switch 的代理监听端口：15721 → 19998
 * 这样 sniff-proxy 可以占用 15721，Claude Desktop 无需任何改动
 *
 * 运行后必须重启 CC Switch 才能生效
 * 恢复：node restore-sniff.js
 */

const Database = require('better-sqlite3')
const fs = require('fs')
const path = require('path')

const DB_PATH = 'C:/Users/zhangxuhui/.cc-switch/cc-switch.db'
const ORIGINAL_PORT = 15721
const NEW_PORT = 19998
const BACKUP_FILE = path.join(__dirname, 'sniff-port-backup.json')

console.log('=== Sniff Proxy 配置 ===\n')

const db = new Database(DB_PATH)

// 检查当前状态
const claudeConfig = db.prepare("SELECT listen_port FROM proxy_config WHERE app_type = 'claude'").get()
if (!claudeConfig) {
  console.error('❌ 未找到 Claude proxy 配置')
  process.exit(1)
}

if (claudeConfig.listen_port === NEW_PORT) {
  console.log('✅ 已配置，CC Switch 端口已是 ' + NEW_PORT)
  console.log('   下一步：')
  console.log('   1. 确保 CC Switch 已重启（在新端口监听）')
  console.log('   2. 运行 node sniff-proxy.mjs')
  db.close()
  process.exit(0)
}

if (claudeConfig.listen_port !== ORIGINAL_PORT) {
  console.log('⚠️  当前端口是 ' + claudeConfig.listen_port + '，不是预期的 ' + ORIGINAL_PORT)
  console.log('   仍然继续配置...')
}

// 备份
fs.writeFileSync(BACKUP_FILE, JSON.stringify({
  originalPort: claudeConfig.listen_port,
  timestamp: new Date().toISOString()
}, null, 2))

// 修改端口
db.prepare("UPDATE proxy_config SET listen_port = ? WHERE app_type = 'claude'").run(NEW_PORT)

// 验证
const verify = db.prepare("SELECT listen_port FROM proxy_config WHERE app_type = 'claude'").get()
db.close()

if (verify.listen_port === NEW_PORT) {
  console.log('✅ CC Switch Claude 代理端口: ' + claudeConfig.listen_port + ' → ' + NEW_PORT)
  console.log('\n下一步：')
  console.log('  1. 重启 CC Switch（关闭再打开，让它在新端口 19998 监听）')
  console.log('  2. 运行 node sniff-proxy.mjs（占用 15721，转发到 19998）')
  console.log('  3. 启动 Claude Desktop')
  console.log('\n恢复：node restore-sniff.js')
} else {
  console.error('❌ 更新失败，请手动检查数据库')
}
