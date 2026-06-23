"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/cn"

interface MetricProps {
  label: string
  value: string | number
  hint?: string
  className?: string
}

export function Metric({ label, value, hint, className }: MetricProps) {
  return (
    <div className={cn("rounded-lg border border-border bg-secondary/30 p-3", className)}>
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-bold tracking-tight">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  )
}

interface ProgressCardProps {
  title: string
  current: number
  total: number
  label?: string
  className?: string
  indicatorClassName?: string
}

export function ProgressCard({ title, current, total, label, className, indicatorClassName }: ProgressCardProps) {
  const percent = total > 0 ? Math.round((current / total) * 100) : 0
  return (
    <Card className={className}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{label || `${current} / ${total}`}</span>
          <span className="font-semibold">{percent}%</span>
        </div>
        <Progress value={percent} className="mt-2" indicatorClassName={indicatorClassName} />
      </CardContent>
    </Card>
  )
}
