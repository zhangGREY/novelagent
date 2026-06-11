import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "小说主创 Agent",
  description: "AI 主导的小说自动创作系统",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-slate-950 text-slate-100">{children}</body>
    </html>
  )
}