import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, parse, resolve } from 'node:path'

function findEnvFile(startDir: string) {
  let current = resolve(startDir)
  const root = parse(current).root

  while (true) {
    const candidate = join(current, '.env')
    if (existsSync(candidate)) return candidate
    if (current === root) return null
    current = dirname(current)
  }
}

function cleanValue(value: string) {
  const trimmed = value.trim()
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}

export function loadEnv() {
  const envFile = findEnvFile(process.cwd())
  if (!envFile) return

  const content = readFileSync(envFile, 'utf8')
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue

    const separatorIndex = trimmed.indexOf('=')
    if (separatorIndex <= 0) continue

    const key = trimmed.slice(0, separatorIndex).trim()
    const value = cleanValue(trimmed.slice(separatorIndex + 1))
    if (!process.env[key]) {
      process.env[key] = value
    }
  }
}

loadEnv()
