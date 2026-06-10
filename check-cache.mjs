import Database from 'better-sqlite3'

const db = new Database('C:/Users/zhangxuhui/.cc-switch/cc-switch.db')

// 1. Recent claude-desktop requests
console.log('=== Last 15 claude-desktop requests ===')
const recent = db.prepare(`
  SELECT created_at, request_model, model, input_tokens, output_tokens,
         cache_read_tokens, cache_creation_tokens, is_streaming, status_code, latency_ms
  FROM proxy_request_logs
  WHERE app_type = 'claude-desktop'
  ORDER BY created_at DESC
  LIMIT 15
`).all()

for (const x of recent) {
  const t = new Date(x.created_at * 1000).toISOString().slice(11, 19)
  console.log(
    t,
    (x.request_model || 'N/A').padEnd(20),
    '->', (x.model || 'N/A').padEnd(20),
    'in:', String(x.input_tokens ?? 0).padEnd(8),
    'out:', String(x.output_tokens ?? 0).padEnd(8),
    'cr:', String(x.cache_read_tokens ?? 0).padEnd(8),
    'cc:', String(x.cache_creation_tokens ?? 0).padEnd(8),
    'stream:', x.is_streaming,
    'status:', x.status_code,
    'lat:', x.latency_ms ? x.latency_ms + 'ms' : 'N/A'
  )
}

// 2. Aggregate: claude-desktop, last hour
console.log('\n=== Claude Desktop last hour aggregate ===')
const hourStats = db.prepare(`
  SELECT
    model,
    COUNT(*) as total,
    SUM(CASE WHEN cache_read_tokens > 0 THEN 1 ELSE 0 END) as cache_hits,
    AVG(input_tokens) as avg_in,
    AVG(output_tokens) as avg_out,
    AVG(cache_read_tokens) as avg_cr,
    SUM(cache_read_tokens) as total_cr,
    SUM(cache_creation_tokens) as total_cc
  FROM proxy_request_logs
  WHERE app_type = 'claude-desktop'
    AND created_at >= strftime('%s', 'now', '-1 hour')
  GROUP BY model
  ORDER BY total DESC
`).all()

if (hourStats.length === 0) {
  console.log('  (no data in last hour)')
} else {
  for (const r of hourStats) {
    const rate = r.total > 0 ? (r.cache_hits / r.total * 100).toFixed(1) : '0.0'
    console.log(
      (r.model || 'N/A').padEnd(25),
      'total:', String(r.total).padEnd(6),
      'hits:', String(r.cache_hits).padEnd(6),
      'rate:', (rate + '%').padEnd(8),
      'avg_in:', Math.round(r.avg_in || 0),
      'avg_out:', Math.round(r.avg_out || 0),
      'avg_cr:', Math.round(r.avg_cr || 0),
      'total_cr:', r.total_cr || 0,
      'total_cc:', r.total_cc || 0
    )
  }
}

// 3. Check proxy_config
console.log('\n=== Proxy Config ===')
const proxyConfig = db.prepare('SELECT app_type, listen_port, proxy_enabled, enabled FROM proxy_config').all()
for (const p of proxyConfig) {
  console.log(p.app_type, 'port:', p.listen_port, 'proxy_enabled:', p.proxy_enabled, 'enabled:', p.enabled)
}

// 4. Check if there are failed requests
console.log('\n=== Recent failed requests (status != 200) ===')
const failed = db.prepare(`
  SELECT created_at, request_model, model, status_code, error_message, is_streaming
  FROM proxy_request_logs
  WHERE app_type = 'claude-desktop' AND status_code != 200
  ORDER BY created_at DESC
  LIMIT 10
`).all()

if (failed.length === 0) {
  console.log('  (no failed requests)')
} else {
  for (const f of failed) {
    const t = new Date(f.created_at * 1000).toISOString().slice(11, 19)
    console.log(
      t,
      (f.request_model || 'N/A').padEnd(20),
      '->', (f.model || 'N/A').padEnd(20),
      'status:', f.status_code,
      'stream:', f.is_streaming,
      'error:', (f.error_message || '').slice(0, 100)
    )
  }
}

db.close()
