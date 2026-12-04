'use client'

import useSWR from 'swr'
import { AppHeader } from '@/components/app-header'
import { ScanTab } from '@/components/scan-tab'
import { ErrorState, RowsSkeleton } from '@/components/states'
import { fetchProducts } from '@/lib/data'

export default function ScanPage() {
  const { data, error, isLoading, mutate } = useSWR('products', fetchProducts)

  return (
    <>
      <AppHeader title="Scan" />
      <main className="flex flex-col gap-5 px-4 pb-6 pt-5">
        {error && !data ? (
          <ErrorState error={error} onRetry={() => mutate()} />
        ) : isLoading || !data ? (
          <RowsSkeleton rows={4} />
        ) : (
          <ScanTab products={data} />
        )}
      </main>
    </>
  )
}
