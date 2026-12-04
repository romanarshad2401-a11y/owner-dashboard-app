import { cn } from '@/lib/utils'

export function Amount({ value, className }: { value: number | string; className?: string }) {
  return (
    <span className={cn('whitespace-nowrap', className)}>
      <span className="mr-1 text-xs font-medium text-muted">Rs.</span>
      {Number(value ?? 0).toLocaleString('en-PK')}
    </span>
  )
}
