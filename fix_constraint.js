const Database = require('better-sqlite3')
const db = new Database('C:/Users/zhangxuhui/.cc-switch/cc-switch.db')

// 备份旧表 -> 重建表（约束增加 claude-desktop）-> 复制数据 -> 删除旧表
db.exec(`
  PRAGMA foreign_keys = OFF;
  BEGIN TRANSACTION;

  CREATE TABLE proxy_config_new (
    app_type TEXT PRIMARY KEY CHECK (app_type IN ('claude','codex','gemini','claude-desktop')) NOT NULL,
    proxy_enabled INTEGER DEFAULT 1,
    listen_address TEXT DEFAULT '127.0.0.1',
    listen_port INTEGER DEFAULT 15721,
    enable_logging INTEGER DEFAULT 1,
    enabled INTEGER DEFAULT 0,
    auto_failover_enabled INTEGER DEFAULT 0,
    max_retries INTEGER DEFAULT 6,
    streaming_first_byte_timeout INTEGER DEFAULT 90,
    streaming_idle_timeout INTEGER DEFAULT 180,
    non_streaming_timeout INTEGER DEFAULT 600,
    circuit_failure_threshold INTEGER DEFAULT 8,
    circuit_success_threshold INTEGER DEFAULT 3,
    circuit_timeout_seconds INTEGER DEFAULT 90,
    circuit_error_rate_threshold REAL DEFAULT 0.7,
    circuit_min_requests INTEGER DEFAULT 15,
    default_cost_multiplier TEXT DEFAULT '1',
    pricing_model_source TEXT DEFAULT 'response',
    created_at TEXT,
    updated_at TEXT,
    live_takeover_active INTEGER DEFAULT 0
  );

  INSERT INTO proxy_config_new SELECT * FROM proxy_config;
  DROP TABLE proxy_config;
  ALTER TABLE proxy_config_new RENAME TO proxy_config;

  COMMIT;
  PRAGMA foreign_keys = ON;
`)

console.log('约束已更新，claude-desktop 现在可以插入')
db.close()
