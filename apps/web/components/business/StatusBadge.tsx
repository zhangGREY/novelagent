"use client"

import { Badge } from "@/components/ui/badge"
import { STATUS_LABELS } from "@novel-agent/shared"
import type { ProjectStatus } from "@novel-agent/shared"
import {
  AlertCircle, CheckCircle2, Clock, Loader2, Zap, PenTool, BookOpen,
  Sparkles, Shield, ArrowRight, RotateCcw, XCircle, Play
} from "lucide-react"

const STATUS_VARIANT_MAP: Partial<Record<ProjectStatus, "success" | "warning" | "danger" | "info" | "purple" | "cyan" | "secondary" | "default">> = {
  INIT: "secondary",
  CONCEPT_GENERATING: "purple",
  CONCEPT_GENERATED: "info",
  CONCEPT_SELECTED: "info",
  SETTING_GENERATING: "purple",
  SETTING_GENERATED: "info",
  CHARACTER_GENERATING: "purple",
  CHARACTER_GENERATED: "info",
  OUTLINE_GENERATING: "purple",
  OUTLINE_GENERATED: "info",
  CHAPTER_GENERATING: "purple",
  CHAPTER_GENERATED: "info",
  CHAPTER_REVIEWING: "cyan",
  CHAPTER_REVIEWED: "info",
  CHAPTER_POLISHING: "cyan",
  CHAPTER_POLISHED: "success",
  CHAPTER_POST_PROCESSING: "cyan",
  CHAPTER_POST_PROCESSING_FAILED: "danger",
  CHAPTER_POST_PROCESSED: "success",
  BATCH_GENERATING: "purple",
  READY_FOR_NEXT_CHAPTER: "success",
  FAILED: "danger",
}

const STATUS_ICON_MAP: Partial<Record<ProjectStatus, React.ElementType>> = {
  INIT: Play,
  CONCEPT_GENERATING: Loader2,
  CONCEPT_GENERATED: Sparkles,
  CONCEPT_SELECTED: CheckCircle2,
  SETTING_GENERATING: Loader2,
  SETTING_GENERATED: BookOpen,
  CHARACTER_GENERATING: Loader2,
  CHARACTER_GENERATED: PenTool,
  OUTLINE_GENERATING: Loader2,
  OUTLINE_GENERATED: BookOpen,
  CHAPTER_GENERATING: Loader2,
  CHAPTER_GENERATED: PenTool,
  CHAPTER_REVIEWING: Shield,
  CHAPTER_REVIEWED: CheckCircle2,
  CHAPTER_POLISHING: Sparkles,
  CHAPTER_POLISHED: CheckCircle2,
  CHAPTER_POST_PROCESSING: Loader2,
  CHAPTER_POST_PROCESSING_FAILED: XCircle,
  CHAPTER_POST_PROCESSED: CheckCircle2,
  BATCH_GENERATING: Loader2,
  READY_FOR_NEXT_CHAPTER: ArrowRight,
  FAILED: AlertCircle,
}

interface StatusBadgeProps {
  status: ProjectStatus | string
  className?: string
  showIcon?: boolean
}

export function StatusBadge({ status, className, showIcon = true }: StatusBadgeProps) {
  const validStatus = status as ProjectStatus
  const label = (STATUS_LABELS as Record<string, string>)[status] || status
  const variant = STATUS_VARIANT_MAP[validStatus] || "secondary"
  const Icon = STATUS_ICON_MAP[validStatus]

  const isAnimating = validStatus.endsWith("_GENERATING") ||
    validStatus.endsWith("_REVIEWING") ||
    validStatus.endsWith("_POLISHING") ||
    validStatus.endsWith("_PROCESSING") ||
    validStatus === "BATCH_GENERATING"

  return (
    <Badge variant={variant} className={className}>
      {showIcon && Icon && (
        <Icon className={`mr-1 h-3 w-3 ${isAnimating ? "animate-spin" : ""}`} />
      )}
      {label}
    </Badge>
  )
}
