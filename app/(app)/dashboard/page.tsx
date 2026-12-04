'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { AppHeader } from '@/components/app-header'
import { Amount } from '@/components/amount'
import { SaleRow } from '@/components/sale-row'
import { useLiveStatus } from '@/components/data-provider'
import { EmptyState, ErrorState, RowsSkeleton, Skeleton } from '@/components/states'
import { fetchDashboard, fetchWeekTrend, type TrendDay } from '@/lib/data'
import { formatRs, timeAgo } from '@/lib/format'
import { cn } from '@/lib/utils'

function SectionHeader({ title, href }: { title: string; href: string }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="section-label font-sans">{title}</h2>
      <Link href={href} className="flex min-h-11 items-center text-sm font-semibold text-accent">
        View all
      </Link>
    </div>
  )
}

function Metric({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1 px-3 first:pl-0 last:pr-0">
      <span className="text-xs text-muted">{label}</span>
      <span className="text-[22px] font-semibold leading-7 text-ink">{children}</span>
    </div>
  )
}

function WeekStrip({ days }: { days: TrendDay[] }) {
  const max = Math.max(...days.map((d) => d.total), 1)
  const summary = days.map((d) => `${d.label}: ${formatRs(d.total)}`).join(', ')
  return (
    <div role="img" aria-label={`Sales for the last 7 days. ${summary}`}>
      <svg viewBox="0 0 280 64" className="h-16 w-full" aria-hidden="true">
        {days.map((d, i) => {
          const h = Math.max(2, (d.total / max) * 64)
          const today = i === days.length - 1
          return (
            <rect
              key={i}
              x={i * 40 + 8}
              y={64 - h}
              width={24}
              height={h}
              rx={2}
              className={today ? 'fill-accent' : 'fill-line'}
            />
          )
        })}
      </svg>
      <div aria-hidden="true" className="mt-1 grid grid-cols-7 text-center text-xs text-muted">
        {days.map((d, i) => (
          <span key={i}>{d.label}</span>
        ))}
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const { data, error, isLoading, isValidating, mutate } = useSWR('dashboard', fetchDashboard)
  const trend = useSWR('week-trend', fetchWeekTrend)
  const live = useLiveStatus()

  const yesterday = trend.data?.[5]
  const comparison =
    data && yesterday && yesterday.count > 0
      ? (() => {
          const diff = data.salesTotal - yesterday.total
          if (diff === 0) return { text: 'Same as yesterday', tone: 'text-muted' }
          return diff > 0
            ? { text: `+${formatRs(diff)} vs yesterday`, tone: 'text-positive' }
            : { text: `-${formatRs(Math.abs(diff))} vs yesterday`, tone: 'text-danger' }
        })()
      : null

  return (
    <>
      <AppHeader title="Deal Heaven POS" />

      <main className="flex flex-col gap-7 px-4 pb-6 pt-5">
        {error && !data ? (
          <ErrorState error={error} onRetry={() => mutate()} />
        ) : (
          <>
            <section aria-label="Today's summary" className="flex flex-col gap-5">
              {isLoading || !data ? (
                <div className="flex flex-col gap-3">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-10 w-48" />
                  <Skeleton className="h-4 w-36" />
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <p className="section-label">Today&apos;s sales</p>
                  <p className="text-[40px] font-bold leading-none text-ink">{formatRs(data.salesTotal)}</p>
                  {comparison && <p className={cn('text-[13px]', comparison.tone)}>{comparison.text}</p>}
                </div>
              )}

              <div className="flex border-y border-line py-4">
                {isLoading || !data ? (
                  <Skeleton className="h-12 w-full" />
                ) : (
                  <>
                    <Metric label="Transactions">{data.transactions}</Metric>
                    <Metric label="Profit">
                      <Amount value={Math.round(data.profit)} />
                    </Metric>
                    <Metric label="Udhaar due">
                      <Amount value={data.udhaar} />
                    </Metric>
                  </>
                )}
              </div>
            </section>

            {trend.data && (
              <section aria-label="Last 7 days" className="flex flex-col gap-3">
                <h2 className="section-label">Last 7 days</h2>
                <WeekStrip days={trend.data} />
              </section>
            )}

            <section aria-label="Recent sales">
              <SectionHeader title="Recent sales" href="/transactions" />
              {isLoading || !data ? (
                <RowsSkeleton rows={3} />
              ) : data.recent.length === 0 ? (
                <EmptyState title="No sales today yet." />
              ) : (
                <div className="flex flex-col divide-y divide-line border-y border-line">
                  {data.recent.map((sale) => (
                    <SaleRow key={sale.id} sale={sale} />
                  ))}
                </div>
              )}
            </section>

            <section aria-label="Low stock">
              <SectionHeader title="Low stock" href="/stock" />
              {isLoading || !data ? (
                <RowsSkeleton rows={2} />
              ) : data.lowStock.length === 0 ? (
                <EmptyState title="Nothing running low." />
              ) : (
                <ul className="flex flex-col divide-y divide-line border-y border-line">
                  {data.lowStock.slice(0, 5).map((p) => (
                    <li key={p.id} className="flex min-h-12 items-center justify-between gap-3 py-2">
                      <span className="truncate text-[15px] text-ink">{p.name}</span>
                      <span
                        className={cn(
                          'shrink-0 text-[15px] font-semibold',
                          Number(p.stock_qty) <= 0 ? 'text-danger' : 'text-warning',
                        )}
                      >
                        {p.stock_qty} left
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {data && (
              <p className="flex items-center justify-center gap-2 text-xs text-muted">
                <span>
                  {live === 'live' ? 'Live' : live === 'connecting' ? 'Connecting' : 'Auto-refresh'}
                  {' · '}Last synced {timeAgo(data.fetchedAt)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    mutate()
                    trend.mutate()
                  }}
                  disabled={isValidating}
                  className="flex min-h-11 items-center px-2 font-semibold text-accent disabled:opacity-50"
                >
                  {isValidating ? 'Refreshing' : 'Refresh'}
                </button>
              </p>
            )}
          </>
        )}
      </main>
    </>
  )
}
