const LOG_LEVELS = { debug: 0, info: 1, warn: 2, error: 3 } as const

function getLogLevel(): number {
  const level = process.env.LOG_LEVEL || 'debug'
  return LOG_LEVELS[level as keyof typeof LOG_LEVELS] ?? 0
}

function formatMessage(level: string, message: string, meta?: Record<string, unknown>): string {
  const timestamp = new Date().toISOString()
  const metaStr = meta ? ` ${JSON.stringify(meta)}` : ''
  return `[${timestamp}] [${level}] ${message}${metaStr}`
}

export const logger = {
  debug(message: string, meta?: Record<string, unknown>) {
    if (getLogLevel() <= LOG_LEVELS.debug) console.debug(formatMessage('debug', message, meta))
  },
  info(message: string, meta?: Record<string, unknown>) {
    if (getLogLevel() <= LOG_LEVELS.info) console.info(formatMessage('info', message, meta))
  },
  warn(message: string, meta?: Record<string, unknown>) {
    if (getLogLevel() <= LOG_LEVELS.warn) console.warn(formatMessage('warn', message, meta))
  },
  error(message: string, meta?: Record<string, unknown>) {
    console.error(formatMessage('error', message, meta))
  },
}