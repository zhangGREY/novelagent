const Database = require('better-sqlite3');
const db = new Database('C:/Users/zhangxuhui/.cc-switch/cc-switch.db');
const row = db.prepare("SELECT settings_config FROM providers WHERE id = '568937b0-bfdc-46c7-a614-0200a5865c10'").get();
const newConfig = row.settings_config.replace('http://127.0.0.1:19999', 'http://10.187.126.181:3000');
db.prepare("UPDATE providers SET settings_config = ? WHERE id = '568937b0-bfdc-46c7-a614-0200a5865c10'").run(newConfig);
const verify = db.prepare("SELECT settings_config FROM providers WHERE id = '568937b0-bfdc-46c7-a614-0200a5865c10'").get();
console.log('恢复后:', verify.settings_config);
