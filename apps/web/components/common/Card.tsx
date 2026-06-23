import type { ReactNode } from 'react'
import Link from 'next/link'

export function Card(props: {
  title: string
  desc?: string
  subtitle?: string
  children: ReactNode
  className?: string
  href?: string
  action?: ReactNode
}) {
  const desc = props.desc || props.subtitle
  const body = (
    <section className={'rounded-lg border border-slate-800 bg-slate-950/70 p-5 ' + (props.href ? 'transition hover:border-indigo-400/70 hover:bg-slate-900/70' : '') + ' ' + (props.className || '')}>
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-100">{props.title}</h2>
          {desc && <p className="mt-1 text-sm leading-6 text-slate-400">{desc}</p>}
        </div>
        {props.action}
      </div>
      {props.children}
    </section>
  )
  return props.href ? <Link href={props.href} className="block">{body}</Link> : body
}

export function Metric(props: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-md border border-slate-800 bg-slate-900/70 p-3">
      <div className="text-xs text-slate-500">{props.label}</div>
      <div className="mt-1 text-xl font-semibold text-slate-100">{props.value}</div>
      {props.hint && <div className="mt-1 text-xs leading-5 text-slate-500">{props.hint}</div>}
    </div>
  )
}

export function Empty(props: { text: string; action?: ReactNode }) {
  return (
    <div className="rounded-md border border-slate-800 bg-slate-900/60 p-4 text-sm text-slate-400">
      {props.text}
      {props.action && <div className="mt-3">{props.action}</div>}
    </div>
  )
}

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="rounded-lg border border-slate-800 bg-slate-950/70 p-5">
          <div className="animate-pulse space-y-3">
            <div className="h-4 w-1/3 rounded bg-slate-700" />
            <div className="h-3 w-2/3 rounded bg-slate-700" />
            <div className="h-3 w-1/2 rounded bg-slate-700" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function ConfirmModal(props: {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
}) {
  if (!props.open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" role="dialog" aria-modal="true">
      <div className="mx-4 max-w-md rounded-lg border border-slate-700 bg-slate-900 p-6 shadow-xl">
        <h3 className="text-lg font-semibold text-slate-100">{props.title}</h3>
        <p className="mt-2 text-sm text-slate-400">{props.message}</p>
        <div className="mt-5 flex gap-3 justify-end">
          <button type="button" onClick={props.onCancel} className="rounded-md border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800">{props.cancelLabel || '取消'}</button>
          <button type="button" onClick={props.onConfirm} className="rounded-md bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400">{props.confirmLabel || '确认'}</button>
        </div>
      </div>
    </div>
  )
}

export function ErrorBar({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-md border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
      {message}
      {onRetry && <button type="button" onClick={onRetry} className="ml-3 underline hover:text-red-100">重试</button>}
    </div>
  )
}