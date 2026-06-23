'use client'

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4">
          <h2 className="text-xl font-semibold text-slate-100">出了点问题</h2>
          <p className="max-w-md text-center text-sm text-slate-400">{error.message || '页面发生了未预期的错误'}</p>
          <button type="button" onClick={reset} className="rounded-md bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400">重试</button>
        </div>
      </body>
    </html>
  )
}
