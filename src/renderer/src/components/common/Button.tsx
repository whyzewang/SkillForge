import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/format'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
}

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-accent text-accent-ink sf-shadow-accent hover:bg-accent-hover active:bg-accent',
  secondary:
    'border border-line bg-surface-hover text-fg hover:bg-surface-hover active:bg-surface-hover',
  ghost: 'text-fg-secondary hover:bg-surface-hover hover:text-fg',
  danger: 'bg-danger text-danger-ink hover:bg-danger active:bg-danger'
}

const SIZES: Record<Size, string> = {
  sm: 'h-8 rounded-lg px-3 text-xs',
  md: 'h-10 rounded-xl px-4 text-sm'
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'secondary', size = 'md', type = 'button', ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45',
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    />
  )
})
