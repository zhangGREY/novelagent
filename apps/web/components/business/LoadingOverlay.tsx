"use client"

import { cn } from "@/lib/cn"
import { Loader2 } from "lucide-react"

interface LoadingOverlayProps {
  message?: string
  className?: string
  size?: "sm" | "default" | "lg"
}

export function LoadingOverlay({
  message = "处理中...",
  className,
  size = "default",
}: LoadingOverlayProps) {
  const iconSize = size === "sm" ? "h-4 w-4" : size === "lg" ? "h-8 w-8" : "h-5 w-5"
  const textSize = size === "sm" ? "text-xs" : size === "lg" ? "text-base" : "text-sm"

  return (
    <div className={cn("flex items-center justify-center gap-2", className)}>
      <Loader2 className={cn("animate-spin text-primary", iconSize)} />
      <span className={cn("text-muted-foreground", textSize)}>{message}</span>
    </div>
  )
}

interface PageLoadingProps {
  rows?: number
}

export function PageLoading({ rows = 3 }: PageLoadingProps) {
  return (
    <div className="space-y-6 p-6">
      <div className="h-8 w-48 animate-pulse rounded bg-muted" />
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: rows * 3 }).map((_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-lg bg-muted/50" />
        ))}
      </div>
    </div>
  )
}
