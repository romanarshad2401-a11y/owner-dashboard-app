'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { AppHeader } from '@/components/app-header'
import { EmptyState, ErrorState, RowsSkeleton, Skeleton } from '@/components/states'
import { fetchCustomersDue } from '@/lib/data'
import { formatRs } from '@/lib/format'

export default function CustomersPage() {
  const { data, error, isLoading, mutate } = useSWR('customers-due', fetchCustomersDue)
  const total = (data ?? []).reduce((acc, c) => acc + Number(c.total_due ?? 0), 0)

  return (
    <>
      <AppHeader title="Udhaar" />

      <main className="flex flex-col gap-6 px-4 pb-6 pt-5">
        {error && !data ? (
          <ErrorState error={error} onRetry={() => mutate()} />
        ) : (
          <>
            {isLoading || !data ? (
              <div className="flex flex-col gap-3">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-10 w-48" />
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="section-label">Total due</p>
                <p className="text-[40px] font-bold leading-none text-danger">{formatRs(total)}</p>
                <p className="text-[13px] text-ink-2">
                  {data.length} {data.length === 1 ? 'customer' : 'customers'}
                </p>
              </div>
            )}

            {isLoading || !data ? (
              <RowsSkeleton rows={5} />
            ) : data.length === 0 ? (
              <EmptyState title="No udhaar pending." hint="All customers are settled." />
            ) : (
              <ul className="flex flex-col divide-y divide-line border-y border-line">
                {data.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/customers/${c.id}`}
                      className="flex min-h-14 items-center justify-between gap-3 py-2 active:bg-surface-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-medium text-ink">{c.name}</p>
                        <p className="text-xs text-muted">{c.phone || 'No phone'}</p>
                      </div>
                      <span className="shrink-0 text-[15px] font-semibold text-ink">{formatRs(c.total_due)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>
    </>
  )
}
