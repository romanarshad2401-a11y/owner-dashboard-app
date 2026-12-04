import { cn } from '@/lib/utils'

export const inputClass =
  'h-11 w-full rounded-control border border-line bg-surface px-3 text-[15px] text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 aria-[invalid=true]:border-danger'

export const primaryButton =
  'inline-flex h-11 items-center justify-center gap-2 rounded-control bg-accent px-4 text-[15px] font-semibold text-accent-fg active:opacity-80 disabled:opacity-50'

export const secondaryButton =
  'inline-flex h-11 items-center justify-center gap-2 rounded-control border border-line bg-surface px-4 text-[15px] font-semibold text-ink active:bg-surface-2 disabled:opacity-50'

export function Field({
  id,
  label,
  error,
  hint,
  className,
  children,
}: {
  id: string
  label: string
  error?: string
  hint?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label htmlFor={id} className="text-[13px] font-medium text-ink-2">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
