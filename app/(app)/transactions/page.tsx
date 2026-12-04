'use client'

import { Fragment, useState } from 'react'
import useSWR from 'swr'
import useSWRInfinite from 'swr/infinite'
import { AppHeader } from '@/components/app-header'
import { SaleRow } from '@/components/sale-row'
import { Segmented } from '@/components/segmented'
import { EmptyState, ErrorState, RowsSkeleton, Skeleton } from '@/components/states'
import { fetchSalesPage, fetchSalesSummary, PAGE_SIZE } from '@/lib/data'
import { dateHeading, formatRs, type DateRange } from '@/lib/format'

const TABS: Array<{ id: DateRange; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
]

export default function TransactionsPage() {
  const [range, setRange] = useState<DateRange>('today')

  const summary = useSWR(['sales-summary', range], ([, r]) => fetchSalesSummary(r))
  const { data, error, size, setSize, isLoading, isValidating, mutate } = useSWRInfinite(
    (index, previous: unknown[] | null) =>
      previous && previous.length < PAGE_SIZE ? null : (['sales', range, index] as const),
    ([, r, page]) => fetchSalesPage(r, page),
  )

  const sales = data ? data.flat() : []
  const lastPage = data?.[data.length - 1]
  const hasMore = !!lastPage && lastPage.length === PAGE_SIZE
  const loadingMore = isValidating && size > 1 && data?.length !== size

  function retry() {
    mutate()
    summary.mutate()
  }

  return (
    <>
      <AppHeader title="Sales" />

      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-10 flex flex-col gap-3 border-b border-line bg-bg px-4 py-3">
        <Segmented label="Date range" options={TABS} value={range} onChange={setRange} />
        <p className="text-[13px] text-ink-2">
          {summary.data ? (
            <>
              {summary.data.count} {summary.data.count === 1 ? 'sale' : 'sales'} ·{' '}
              <span className="font-semibold text-ink">{formatRs(summary.data.total)}</span>
            </>
          ) : (
            <Skeleton className="h-4 w-40" />
          )}
        </p>
      </div>

      <main className="px-4 pb-6">
        {error && !data ? (
          <div className="pt-4">
            <ErrorState error={error ?? summary.error} onRetry={retry} />
          </div>
        ) : isLoading ? (
          <RowsSkeleton rows={6} />
        ) : sales.length === 0 ? (
          <EmptyState title="No sales in this period." />
        ) : (
          <>
            <div className="flex flex-col">
              {sales.map((sale, i) => {
                const heading = dateHeading(sale.created_at)
                const showHeading = i === 0 || heading !== dateHeading(sales[i - 1].created_at)
                return (
                  <Fragment key={sale.id}>
                    {showHeading && <h2 className="section-label pb-1 pt-5">{heading}</h2>}
                    <div className="border-b border-line">
                      <SaleRow sale={sale} />
                    </div>
                  </Fragment>
                )
              })}
            </div>
            {hasMore && (
              <button
                type="button"
                onClick={() => setSize(size + 1)}
                disabled={loadingMore}
                className="mt-2 flex min-h-11 w-full items-center justify-center text-[15px] font-semibold text-accent disabled:opacity-50"
              >
                {loadingMore ? 'Loading' : 'Load more'}
              </button>
            )}
          </>
        )}
      </main>
    </>
  )
}
