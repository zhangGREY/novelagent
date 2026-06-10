/**
 * sniff-proxy.mjs - Claude Desktop API 请求/响应抓包代理
 *
 * 流量路径：Claude Desktop → sniff-proxy (15721) → CC Switch (19998) → 上游 API
 *
 * 原理：
 *   CC Switch 默认在 15721 监听，Claude Desktop 连接 15721
 *   本代理占用 15721，把 CC Switch 赶到 19998
 *   Claude Desktop 无需任何配置变更
 *
 * 操作步骤：
 *   1. 关闭 Claude Desktop
 *   2. 运行 node setup-sniff.js（修改 CC Switch 端口到 19998）
 *   3. 重启 CC Switch（让它在新端口 19998 监听）
 *   4. 运行 node sniff-proxy.mjs（占用 15721，转发到 19998）
 *   5. 启动 Claude Desktop
 *   6. 查看控制台或 sniff-log.txt
 *
 * 恢复：
 *   1. Ctrl+C 停止 sniff-proxy
 *   2. 运行 node restore-sniff.js（恢复 CC Switch 端口到 15721）
 *   3. 重启 CC Switch
 */

import http from 'node:http'
import fs from 'node:fs'
import { URL } from 'node:url'

// ============ 配置 ============
const PROXY_PORT = 15721           // sniff-proxy 监听端口（占用 CC Switch 原端口）
const UPSTREAM_URL = 'http://127.0.0.1:19998'  // CC Switch 新端口
const LOG_FILE = 'sniff-log.txt'

// 解析上游地址
const upstream = new URL(UPSTREAM_URL)

// 清空日志文件
fs.writeFileSync(LOG_FILE, `=== Sniff Proxy Log - ${new Date().toISOString()} ===\n\n`)

function log(msg) {
  const timestamp = new Date().toISOString().slice(11, 23)
  const line = `[${timestamp}] ${msg}`
  console.log(line)
  fs.appendFileSync(LOG_FILE, line + '\n')
}

function logSeparator(title) {
  const sep = '='.repeat(60)
  const block = `\n${sep}\n  ${title}\n${sep}\n`
  console.log(block)
  fs.appendFileSync(LOG_FILE, block + '\n')
}

function formatJson(str) {
  try {
    return JSON.stringify(JSON.parse(str), null, 2)
  } catch {
    return str
  }
}

function truncate(str, maxLen = 5000) {
  if (str.length <= maxLen) return str
  return str.slice(0, maxLen) + `\n... [truncated, total ${str.length} chars]`
}

const server = http.createServer((clientReq, clientRes) => {
  const startTime = Date.now()
  logSeparator(`REQUEST: ${clientReq.method} ${clientReq.url}`)

  const bodyChunks = []
  clientReq.on('data', chunk => bodyChunks.push(chunk))
  clientReq.on('end', () => {
    const bodyStr = Buffer.concat(bodyChunks).toString()

    // 记录请求 headers
    log(`Headers:`)
    const importantHeaders = [
      'content-type', 'authorization', 'x-api-key',
      'anthropic-version', 'anthropic-beta', 'host'
    ]
    for (const [key, value] of Object.entries(clientReq.headers)) {
      const displayValue = key.toLowerCase() === 'authorization'
        ? value.replace(/Bearer\s+\S+/, 'Bearer ****')
        : value
      const marker = importantHeaders.includes(key.toLowerCase()) ? ' ★' : ''
      log(`  ${key}: ${displayValue}${marker}`)
    }

    // 记录请求 body
    if (bodyStr) {
      log(`\nRequest Body:`)
      try {
        const obj = JSON.parse(bodyStr)
        log(`  model: ${obj.model ?? 'N/A'} ★`)
        log(`  max_tokens: ${obj.max_tokens ?? 'NOT SET'} ★★★`)
        log(`  stream: ${obj.stream ?? 'N/A'} ★★`)
        log(`  system: ${obj.system ? `"${String(obj.system).slice(0, 100)}..."` : 'N/A'}`)
        log(`  messages count: ${obj.messages?.length ?? 0}`)
        if (obj.messages?.length) {
          for (const [i, msg] of obj.messages.entries()) {
            const contentPreview = typeof msg.content === 'string'
              ? `"${msg.content.slice(0, 80)}..."`
              : `[${msg.content?.length ?? 0} content blocks]`
            log(`    [${i}] role=${msg.role}, content=${contentPreview}`)
          }
        }

        // ★ 强制注入 stream: true — 修复 CC Switch 1-token 问题
        // CC Switch 在 proxy 模式下会将 stream:true 转为非流式转发
        // 导致上游 API 只返回1个token
        // 解决方案：对所有非流式请求强制设置 stream: true
        if (obj.stream !== true) {
          const originalStream = obj.stream
          obj.stream = true
          const patchedBody = JSON.stringify(obj)
          log(`\n  ★ PATCHED: stream → true (原始: ${originalStream ?? 'N/A'})`)
          // 用 patched body 替换原始 body
          bodyStr = patchedBody
        }

        log(`\n  Full body (formatted):`)
        log(truncate(formatJson(bodyStr)))
      } catch {
        log(truncate(bodyStr))
      }
    }

    // 转发：重写 host header 为上游地址，更新 Content-Length（因为可能注入了 stream:true）
    const forwardHeaders = { ...clientReq.headers }
    forwardHeaders.host = upstream.host
    if (bodyStr && forwardHeaders['content-length']) {
      forwardHeaders['content-length'] = Buffer.byteLength(bodyStr).toString()
    }

    const proxyReq = http.request({
      hostname: upstream.hostname,
      port: upstream.port,
      path: clientReq.url,
      method: clientReq.method,
      headers: forwardHeaders,
    })

    proxyReq.on('error', (err) => {
      log(`★★★ PROXY REQUEST ERROR: ${err.message}`)
      clientRes.writeHead(502, { 'Content-Type': 'text/plain' })
      clientRes.end(`Proxy error: ${err.message}`)
    })

    proxyReq.on('response', (proxyRes) => {
      const responseTime = Date.now() - startTime
      logSeparator(`RESPONSE: ${proxyRes.statusCode} ${clientReq.method} ${clientReq.url} (${responseTime}ms)`)

      log(`Status: ${proxyRes.statusCode}`)
      log(`Headers:`)
      for (const [key, value] of Object.entries(proxyRes.headers)) {
        log(`  ${key}: ${value}`)
      }

      const isStreaming = proxyRes.headers['content-type']?.includes('text/event-stream')

      if (isStreaming) {
        log(`\n★★★ STREAMING RESPONSE ★★★`)
        clientRes.writeHead(proxyRes.statusCode, proxyRes.headers)

        let eventCount = 0
        let buffer = ''
        let totalContentDeltas = 0
        let stopReason = null
        let fullContentText = ''
        let firstTokenTime = null

        proxyRes.on('data', (chunk) => {
          clientRes.write(chunk)

          if (!firstTokenTime) {
            firstTokenTime = Date.now() - startTime
            log(`  ★ First token latency: ${firstTokenTime}ms`)
          }

          buffer += chunk.toString()
          const lines = buffer.split('\n')
          buffer = lines.pop()

          for (const line of lines) {
            if (line.startsWith('event:')) {
              eventCount++
              log(`  [Event #${eventCount}] ${line}`)
            } else if (line.startsWith('data:')) {
              const dataStr = line.slice(5).trim()
              try {
                const data = JSON.parse(dataStr)
                if (data.type === 'message_start') {
                  log(`    message_start: model=${data.message?.model}, usage=${JSON.stringify(data.message?.usage)}`)
                } else if (data.type === 'content_block_start') {
                  log(`    content_block_start: index=${data.index}, type=${data.content_block?.type}`)
                } else if (data.type === 'content_block_delta') {
                  totalContentDeltas++
                  const text = data.delta?.text ?? ''
                  const jsonStr = data.delta?.partial_json ?? ''
                  fullContentText += text
                  if (totalContentDeltas <= 5 || totalContentDeltas % 50 === 0) {
                    log(`    content_block_delta #${totalContentDeltas}: "${text.slice(0, 80)}${jsonStr ? '[json:' + jsonStr.slice(0, 50) + ']' : ''}"`)
                  }
                } else if (data.type === 'content_block_stop') {
                  log(`    content_block_stop: index=${data.index}`)
                } else if (data.type === 'message_delta') {
                  stopReason = data.delta?.stop_reason
                  log(`    message_delta: stop_reason=${stopReason} ★★★, usage=${JSON.stringify(data.usage)}`)
                } else if (data.type === 'message_stop') {
                  log(`    message_stop`)
                } else if (data.type === 'ping') {
                  // skip ping spam
                } else if (data.type === 'error') {
                  log(`    ★★★ ERROR EVENT: ${JSON.stringify(data.error)}`)
                } else {
                  log(`    unknown event type: ${data.type}`)
                }
              } catch {
                log(`    raw data: ${truncate(dataStr, 200)}`)
              }
            }
          }
        })

        proxyRes.on('end', () => {
          if (buffer.trim()) {
            log(`  [Remaining buffer]: ${truncate(buffer, 200)}`)
          }
          const totalTime = Date.now() - startTime
          log(`\n★★★ STREAM SUMMARY ★★★`)
          log(`  Total SSE events: ${eventCount}`)
          log(`  Total content_block_delta: ${totalContentDeltas}`)
          log(`  Full text length: ${fullContentText.length} chars`)
          log(`  First token latency: ${firstTokenTime ?? 'N/A'}ms`)
          log(`  Total time: ${totalTime}ms`)
          log(`  Stop reason: ${stopReason ?? 'N/A'}`)
          if (totalContentDeltas <= 1) {
            log(`  ⚠️⚠️⚠️ 只有 ${totalContentDeltas} 个 content_block_delta！1-token问题！`)
          }
          if (stopReason && stopReason !== 'end_turn') {
            log(`  ⚠️⚠️⚠️ stop_reason="${stopReason}" 不是 end_turn！提前终止！`)
          }
          log(`  Content preview: "${fullContentText.slice(0, 200)}"`)
          logSeparator(`END RESPONSE`)
          clientRes.end()
        })

      } else {
        // 非流式响应
        const resChunks = []
        proxyRes.on('data', chunk => resChunks.push(chunk))
        proxyRes.on('end', () => {
          const resBody = Buffer.concat(resChunks).toString()
          log(`\nResponse Body (non-streaming):`)
          log(truncate(formatJson(resBody)))

          try {
            const parsed = JSON.parse(resBody)
            const anthropicContent = parsed.content?.[0]?.text ?? ''
            const openaiContent = parsed.choices?.[0]?.message?.content ?? ''
            const content = anthropicContent || openaiContent
            const stopReasonVal = parsed.stop_reason ?? parsed.choices?.[0]?.finish_reason ?? 'N/A'
            log(`\n  Content length: ${content.length} chars`)
            log(`  Stop reason: ${stopReasonVal}`)
            if (content.length <= 5) {
              log(`  ⚠️⚠️⚠️ 响应极短："${content}" — 1-token问题！`)
            }
            if (parsed.error) {
              log(`  ⚠️⚠️⚠️ API 错误：${JSON.stringify(parsed.error)}`)
            }
          } catch {
            // ignore
          }

          logSeparator(`END RESPONSE`)
          clientRes.writeHead(proxyRes.statusCode, proxyRes.headers)
          clientRes.end(resBody)
        })
      }
    })

    if (bodyStr) {
      proxyReq.write(bodyStr)
    }
    proxyReq.end()
  })
})

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n❌ 端口 ${PROXY_PORT} 已被占用！`)
    console.error(`   请先关闭 CC Switch 或运行: node restore-sniff.js 恢复配置\n`)
  } else {
    console.error(`Server error: ${err.message}`)
  }
})

server.listen(PROXY_PORT, () => {
  log(`★★★ Sniff Proxy 启动 ★★★`)
  log(`  监听端口: ${PROXY_PORT}`)
  log(`  转发到:   ${UPSTREAM_URL}`)
  log(`  日志文件: ${LOG_FILE}`)
  log(`  流量路径: Claude Desktop → sniff-proxy (${PROXY_PORT}) → CC Switch (19998) → 上游`)
  log(`  等待请求...`)
})
