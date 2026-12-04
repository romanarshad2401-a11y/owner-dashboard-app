import Link from 'next/link'
import { errorKind } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { primaryButton } from '@/components/form'

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('rounded-[4px] bg-surface-2', className)} />
}

export function RowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="flex flex-col divide-y divide-line" role="status" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between py-3">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-20" />
          </div>
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  )
}

const ERROR_COPY = {
  setup: {
    title: 'Database not set up yet',
    hint: 'Open Supabase > SQL Editor and run scripts/001_create_tables.sql, then scripts/003_fast_sync.sql.',
  },
  config: {
    title: 'Shop connection problem',
    hint: 'The shop is not connected or the Supabase URL/key is invalid. Check your connection settings.',
  },
  network: {
    title: 'No connection',
    hint: 'Check your internet connection and try again.',
  },
  unknown: {
    title: 'Could not load data',
    hint: 'Please try again in a moment.',
  },
} as const

export function ErrorState({ onRetry, error }: { onRetry: () => void; error?: unknown }) {
  const copy = ERROR_COPY[errorKind(error)]
  return (
    <div role="alert" className="flex flex-col gap-3 border-y border-line py-6">
      <p className="text-[15px] font-semibold text-danger">{copy.title}</p>
      <p className="text-sm leading-relaxed text-ink-2 text-pretty">{copy.hint}</p>
      <div className="flex items-center gap-4">
        <button type="button" onClick={onRetry} className={primaryButton}>
          Retry
        </button>
        <Link href="/settings" className="text-[15px] font-semibold text-accent">
          Check connection
        </Link>
      </div>
    </div>
  )
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <p className="py-6 text-sm text-muted">
      {title}
      {hint ? ` ${hint}` : ''}
    </p>
  )
}
