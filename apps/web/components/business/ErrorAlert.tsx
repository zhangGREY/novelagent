"use client"

import { cn } from "@/lib/cn"
import { AlertCircle, RefreshCw, X } from "lucide-react"
import { Button } from "@/components/ui/button"

interface ErrorAlertProps {
  message: string
  onRetry?: () => void
  onDismiss?: () => void
  className?: string
}

export function ErrorAlert({ message, onRetry, onDismiss, className }: ErrorAlertProps) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4",
        className
      )}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
      <p className="flex-1 text-sm text-destructive-foreground">{message}</p>
      <div className="flex items-center gap-1">
        {onRetry && (
          <Button variant="ghost" size="sm" onClick={onRetry} className="h-7 text-destructive hover:text-destructive">
            <RefreshCw className="mr-1 h-3 w-3" />
            重试
          </Button>
        )}
        {onDismiss && (
          <Button variant="ghost" size="icon" onClick={onDismiss} className="h-7 w-7 text-muted-foreground">
            <X className="h-3 w-3" />
          </Button>
        )}
      </div>
    </div>
  )
}
