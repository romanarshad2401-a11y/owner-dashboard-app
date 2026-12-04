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
                <ul className="flex flex-col divide-y divide-line border-y border-line">
                  {lowStock.map((p) => (
                    <li key={p.id} className="flex min-h-14 items-center justify-between gap-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-medium text-ink">{p.name}</p>
                        <p className="text-xs text-muted">Alert at {p.low_stock_threshold}</p>
                      </div>
                      <span
                        className={cn(
                          'shrink-0 text-[15px] font-semibold',
                          Number(p.stock_qty) <= 0 ? 'text-danger' : 'text-warning',
                        )}
                      >
                        {Number(p.stock_qty) <= 0 ? 'Out of stock' : `${p.stock_qty} left`}
                      </span>
                    </li>
                  ))}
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
                <ul className="flex flex-col divide-y divide-line border-y border-line">
                  {filtered.map((p) => {
                    const qty = Number(p.stock_qty)
                    const tone =
                      qty <= 0 ? 'text-danger' : qty <= Number(p.low_stock_threshold) ? 'text-warning' : 'text-ink'
                    return (
                      <li key={p.id} className="flex min-h-14 items-center justify-between gap-3 py-2">
                        <div className="min-w-0">
                          <p className="truncate text-[15px] font-medium text-ink">{p.name}</p>
                          <p className="truncate text-xs text-muted">
                            {[p.barcode, p.category].filter(Boolean).join(' · ') || 'No details'}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className={cn('text-[15px] font-semibold', tone)}>{qty}</p>
                          <p className="text-xs text-muted">{formatRs(p.sale_price)}</p>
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
