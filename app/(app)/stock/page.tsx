'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { AppHeader } from '@/components/app-header'
import { inputClass } from '@/components/form'
import { ScanTab } from '@/components/scan-tab'
import { Segmented } from '@/components/segmented'
import { EmptyState, ErrorState, RowsSkeleton } from '@/components/states'
import { fetchProducts } from '@/lib/data'
import { formatRs } from '@/lib/format'
import { cn } from '@/lib/utils'

export default function StockPage() {
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<'inventory' | 'scan'>('inventory')
  const { data, error, isLoading, mutate } = useSWR('products', fetchProducts)

  const lowStock = (data ?? [])
    .filter((p) => Number(p.stock_qty) <= Number(p.low_stock_threshold))
    .sort((a, b) => Number(a.stock_qty) - Number(b.stock_qty))

  const needle = query.trim().toLowerCase()
  const filtered = (data ?? []).filter(
    (p) =>
      !needle ||
      p.name.toLowerCase().includes(needle) ||
      (p.barcode ?? '').toLowerCase().includes(needle) ||
      (p.category ?? '').toLowerCase().includes(needle),
  )

  return (
    <>
      <AppHeader title="Stock" />

      <main className="flex flex-col gap-5 px-4 pb-6 pt-5">
        <Segmented
          label="Stock view"
          options={[
            { id: 'inventory', label: 'Inventory' },
            { id: 'scan', label: 'Scan' },
          ]}
          value={tab}
          onChange={setTab}
        />
        {error && !data ? (
          <ErrorState error={error} onRetry={() => mutate()} />
        ) : isLoading || !data ? (
          <RowsSkeleton rows={6} />
        ) : tab === 'scan' ? (
          <ScanTab products={data} />
        ) : (
          <div className="flex flex-col gap-7">
            <section aria-label="Running low">
              <h2 className="section-label mb-1">Running low ({lowStock.length})</h2>
              {lowStock.length === 0 ? (
                <EmptyState title="Nothing running low." />
              ) : (
                <ul className="mt-2 flex flex-col gap-2.5">
                  {lowStock.map((p) => {
                    const out = Number(p.stock_qty) <= 0
                    return (
                      <li
                        key={p.id}
                        className={cn(
                          'flex min-h-16 items-center justify-between gap-3 rounded-2xl border-2 border-l-8 bg-surface px-4 py-3 shadow-sm',
                          out ? 'border-danger' : 'border-warning',
                        )}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-base font-bold text-ink">{p.name}</p>
                          <p className="text-xs font-medium text-ink-2">Alert at {p.low_stock_threshold}</p>
                        </div>
                        <span
                          className={cn(
                            'shrink-0 rounded-full px-3 py-1 text-sm font-bold',
                            out ? 'bg-danger text-white' : 'bg-warning text-white dark:text-black',
                          )}
                        >
                          {out ? 'Out of stock' : `${p.stock_qty} left`}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>

            <section aria-label="All products" className="flex flex-col gap-3">
              <h2 className="section-label">All products ({data.length})</h2>
              <div className="flex flex-col gap-1">
                <label htmlFor="product-search" className="sr-only">
                  Search products
                </label>
                <input
                  id="product-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name, barcode or category"
                  className={inputClass}
                />
              </div>
              {filtered.length === 0 ? (
                <EmptyState title="No products match your search." />
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {filtered.map((p) => {
                    const qty = Number(p.stock_qty)
                    const low = qty > 0 && qty <= Number(p.low_stock_threshold)
                    const out = qty <= 0
                    const badge = out
                      ? 'border-danger bg-danger/15 text-danger'
                      : low
                        ? 'border-warning bg-warning/15 text-warning'
                        : 'border-positive bg-positive/15 text-positive'
                    return (
                      <li
                        key={p.id}
                        className="flex min-h-[72px] items-center justify-between gap-3 rounded-2xl border-2 border-line bg-surface px-4 py-3 shadow-sm"
                      >
                        <div className="flex min-w-0 flex-col gap-1.5">
                          <p className="truncate text-base font-bold text-ink">{p.name}</p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {p.category && (
                              <span className="rounded-md bg-surface-2 px-2 py-0.5 text-xs font-semibold text-ink-2">
                                {p.category}
                              </span>
                            )}
                            {p.barcode && (
                              <span className="rounded-md border border-line px-2 py-0.5 font-mono text-xs text-muted">
                                {p.barcode}
                              </span>
                            )}
                            {!p.category && !p.barcode && <span className="text-xs text-muted">No details</span>}
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          <span
                            className={cn(
                              'min-w-12 rounded-xl border-2 px-2.5 py-1 text-center text-base font-extrabold tabular-nums',
                              badge,
                            )}
                            aria-label={`${qty} in stock`}
                          >
                            {qty}
                          </span>
                          <span className="text-sm font-semibold text-ink-2">{formatRs(p.sale_price)}</span>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </div>
        )}
      </main>
    </>
  )
}
