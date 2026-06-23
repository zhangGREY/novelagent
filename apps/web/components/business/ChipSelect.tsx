"use client"

import { cn } from "@/lib/cn"
import { Check } from "lucide-react"

interface ChipSelectProps {
  options: string[]
  value: string
  onChange: (value: string) => void
  multiple?: boolean
  values?: string[]
  onMultiChange?: (values: string[]) => void
  className?: string
  size?: "sm" | "default"
}

export function ChipSelect({
  options,
  value,
  onChange,
  multiple = false,
  values = [],
  onMultiChange,
  className,
  size = "default",
}: ChipSelectProps) {
  const isSelected = (option: string) => {
    if (multiple) return values.includes(option)
    return value === option
  }

  const handleClick = (option: string) => {
    if (multiple && onMultiChange) {
      if (values.includes(option)) {
        onMultiChange(values.filter(v => v !== option))
      } else {
        onMultiChange([...values, option])
      }
    } else {
      onChange(option)
    }
  }

  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {options.map((option) => {
        const selected = isSelected(option)
        return (
          <button
            key={option}
            type="button"
            onClick={() => handleClick(option)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border font-medium transition-all duration-200",
              "hover:scale-[1.02] active:scale-[0.98]",
              size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-sm",
              selected
                ? "border-primary/50 bg-primary/15 text-primary shadow-sm shadow-primary/10"
                : "border-border bg-secondary/50 text-muted-foreground hover:border-primary/30 hover:text-foreground"
            )}
          >
            {selected && <Check className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} />}
            {option}
          </button>
        )
      })}
    </div>
  )
}
