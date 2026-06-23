const Database = require('better-sqlite3')
const db = new Database('C:/Users/zhangxuhui/.cc-switch/cc-switch.db')

const newConfig = JSON.stringify({
  env: {
    ANTHROPIC_BASE_URL: "http://10.187.126.181:3000",
    ANTHROPIC_AUTH_TOKEN: "GBlnCzf18OGDagoFBvTZSMaEDmc73mIL55RnKV5Veblm15WH"
  }
})

db.prepare("UPDATE providers SET settings_config = ? WHERE id = '568937b0-bfdc-46c7-a614-0200a5865c10'").run(newConfig)

const verify = db.prepare("SELECT settings_config FROM providers WHERE id = '568937b0-bfdc-46c7-a614-0200a5865c10'").get()
console.log('Restored:', verify.settings_config)
