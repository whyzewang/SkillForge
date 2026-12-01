import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes
} from 'react'
import { cn } from '../../lib/format'

const FIELD_BASE =
  'w-full rounded-xl border border-line bg-surface-hover px-3 py-2.5 text-sm text-fg placeholder:text-fg-subtle outline-none transition focus:border-accent-line focus:ring-2 focus:ring-accent-soft disabled:cursor-not-allowed disabled:opacity-50'

export function Field({
  label,
  hint,
  error,
  children,
  className
}: {
  label: string
  hint?: string
  error?: string
  children: ReactNode
  className?: string
}): React.JSX.Element {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-fg-secondary">{label}</span>
        {hint ? <span className="text-[11px] text-fg-muted">{hint}</span> : null}
      </span>
      {children}
      {error ? <span className="mt-1 block text-[11px] text-danger">{error}</span> : null}
    </label>
  )
}

export function TextInput({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>): React.JSX.Element {
  return <input className={cn(FIELD_BASE, className)} {...props} />
}

export function TextArea({
  className,
  rows = 3,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>): React.JSX.Element {
  return <textarea rows={rows} className={cn(FIELD_BASE, 'resize-none', className)} {...props} />
}

export function Select({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>): React.JSX.Element {
  return (
    <select className={cn(FIELD_BASE, 'appearance-none pr-8', className)} {...props}>
      {children}
    </select>
  )
}

export function Checkbox({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>): React.JSX.Element {
  return (
    <input
      type="checkbox"
      className={cn(
        'h-4 w-4 rounded border-line-strong bg-surface-hover accent-accent',
        className
      )}
      {...props}
    />
  )
}
