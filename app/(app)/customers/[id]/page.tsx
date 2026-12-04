'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import useSWR from 'swr'
import { AppHeader } from '@/components/app-header'
import { EmptyState, ErrorState, RowsSkeleton, Skeleton } from '@/components/states'
import { fetchCustomerDetail } from '@/lib/data'
import { formatDateTime, formatRs, whatsappNumber } from '@/lib/format'
import type { LedgerEntry } from '@/lib/types'
import { cn } from '@/lib/utils'

function LedgerRow({ entry }: { entry: LedgerEntry }) {
  const credit = entry.kind === 'credit'
  const content = (
    <>
      <div className="min-w-0">
        <p className="truncate text-[15px] font-medium text-ink">{credit ? entry.label : 'Payment received'}</p>
        <p className="text-xs text-muted">
          {credit ? 'Credit sale' : entry.label !== 'Payment received' ? entry.label : 'Payment'} ·{' '}
          {formatDateTime(entry.date)}
        </p>
      </div>
      <span className={cn('shrink-0 text-[15px] font-semibold', credit ? 'text-ink' : 'text-positive')}>
        {credit ? '+' : '-'} {formatRs(entry.amount)}
      </span>
    </>
  )
  const className = 'flex min-h-14 items-center justify-between gap-3 py-2'

  return credit && entry.saleId !== undefined ? (
    <Link href={`/transactions/${entry.saleId}`} className={cn(className, 'active:bg-surface-2')}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  )
}

const actionClass =
  'flex h-11 flex-1 items-center justify-center rounded-control text-[15px] font-semibold active:opacity-80'

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data, error, isLoading, mutate } = useSWR(['customer', id], ([, cid]) => fetchCustomerDetail(cid))

  const customer = data?.customer
  const whatsappHref = customer?.phone
    ? `https://wa.me/${whatsappNumber(customer.phone)}?text=${encodeURIComponent(
        `Assalam o Alaikum ${customer.name}, aapka Deal Heaven par ${formatRs(customer.total_due)} baqi hai. Shukria.`,
      )}`
    : undefined

  return (
    <>
      <AppHeader title="Customer" backHref="/customers" />

      <main className="flex flex-col gap-6 px-4 pb-6 pt-5">
        {error && !data ? (
          <ErrorState error={error} onRetry={() => mutate()} />
        ) : isLoading ? (
          <>
            <Skeleton className="h-28 w-full" />
            <RowsSkeleton rows={4} />
          </>
        ) : !data || !customer ? (
          <EmptyState title="Customer not found." />
        ) : (
          <>
            <section className="flex flex-col gap-2">
              <h2 className="text-lg font-semibold text-ink">{customer.name}</h2>
              <p className="text-[13px] text-ink-2">{customer.phone || 'No phone'}</p>
              <p className="section-label mt-4">Total due</p>
              <p className="text-[40px] font-bold leading-none text-danger">{formatRs(customer.total_due)}</p>
            </section>

            <div className="flex gap-3">
              <a
                href={customer.phone ? `tel:${customer.phone}` : undefined}
                aria-disabled={!customer.phone}
                className={cn(actionClass, 'bg-accent text-accent-fg', !customer.phone && 'pointer-events-none opacity-40')}
              >
                Call
              </a>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-disabled={!whatsappHref}
                className={cn(
                  actionClass,
                  'border border-line bg-surface text-ink',
                  !whatsappHref && 'pointer-events-none opacity-40',
                )}
              >
                WhatsApp
              </a>
            </div>

            <section aria-label="Ledger">
              <h2 className="section-label mb-1">Ledger</h2>
              {data.ledger.length === 0 ? (
                <EmptyState title="No ledger history yet." />
              ) : (
                <div className="flex flex-col divide-y divide-line border-y border-line">
                  {data.ledger.map((entry) => (
                    <LedgerRow key={entry.key} entry={entry} />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </>
  )
}
