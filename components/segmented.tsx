import { cn } from '@/lib/utils'

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string
  options: Array<{ id: T; label: string }>
  value: T
  onChange: (id: T) => void
  className?: string
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('flex gap-1 rounded-control border border-line bg-surface-2 p-1', className)}
    >
      {options.map((option) => {
        const selected = option.id === value
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.id)}
            className={cn(
              'h-9 flex-1 rounded-[7px] text-sm',
              selected ? 'border border-line bg-surface font-semibold text-ink' : 'border border-transparent text-ink-2',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
