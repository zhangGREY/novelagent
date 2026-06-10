/**
 * restore-sniff.js - 恢复 CC Switch 原始配置
 *
 * 将 Claude 代理端口恢复为 15721，停止 sniff-proxy 后运行
 */

const Database = require('better-sqlite3')
const fs = require('fs')
const path = require('path')

const DB_PATH = 'C:/Users/zhangxuhui/.cc-switch/cc-switch.db'
const ORIGINAL_PORT = 15721
const BACKUP_FILE = path.join(__dirname, 'sniff-port-backup.json')

console.log('=== 恢复 CC Switch 配置 ===\n')

const db = new Database(DB_PATH)
db.prepare("UPDATE proxy_config SET listen_port = ? WHERE app_type = 'claude'").run(ORIGINAL_PORT)

const verify = db.prepare("SELECT listen_port FROM proxy_config WHERE app_type = 'claude'").get()
db.close()

console.log('✅ CC Switch Claude 代理端口恢复为: ' + verify.listen_port)

if (fs.existsSync(BACKUP_FILE)) {
  fs.unlinkSync(BACKUP_FILE)
  console.log('✅ 备份文件已删除')
}

console.log('\n⚠️  请重启 CC Switch 使配置生效')
