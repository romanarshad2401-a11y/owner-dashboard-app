'use client'

import { useParams } from 'next/navigation'
import useSWR from 'swr'
import { Share2 } from 'lucide-react'
import { AppHeader, HeaderButton } from '@/components/app-header'
import { primaryButton } from '@/components/form'
import { EmptyState, ErrorState, Skeleton } from '@/components/states'
import { fetchReceipt } from '@/lib/data'
import { formatDateTime, formatRs, invoiceLabel, itemName, itemPrice, paymentLabel } from '@/lib/format'

type ReceiptData = NonNullable<Awaited<ReturnType<typeof fetchReceipt>>>

function buildReceiptText({ sale, shop }: ReceiptData): string {
  const lines = [
    `*${shop?.name ?? 'Deal Heaven'}*`,
    `Invoice: ${invoiceLabel(sale)}`,
    formatDateTime(sale.created_at),
    '',
    ...sale.sale_items.map((item) => `${itemName(item)} x${item.quantity} ${formatRs(item.line_total)}`),
    '─────────────',
    `Total: ${formatRs(sale.total)}`,
    `Payment: ${paymentLabel(sale.payment_method)}`,
    '',
    'Thank you!',
  ]
  return lines.join('\n')
}

function Divider() {
  return <hr className="my-3 border-t border-dashed border-paper-line" />
}

function TotalRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={strong ? 'flex justify-between text-base font-medium' : 'flex justify-between'}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}

export default function ReceiptPage() {
  const { id } = useParams<{ id: string }>()
  const { data, error, isLoading, mutate } = useSWR(['receipt', id], ([, rid]) => fetchReceipt(rid))

  function shareWhatsApp() {
    if (!data) return
    window.open(`https://wa.me/?text=${encodeURIComponent(buildReceiptText(data))}`, '_blank', 'noopener,noreferrer')
  }

  async function shareNative() {
    if (!data) return
    const text = buildReceiptText(data)
    if (navigator.share) {
      try {
        await navigator.share({ title: invoiceLabel(data.sale), text })
        return
      } catch {
        return
      }
    }
    shareWhatsApp()
  }

  const sale = data?.sale
  const shop = data?.shop
  const discount = Number(sale?.discount ?? 0)
  const tax = Number(sale?.tax ?? 0)
  const subtotal = Number(sale?.subtotal ?? (sale ? sale.total + discount - tax : 0))
  const isUdhaar = (sale?.payment_method ?? '').toLowerCase() === 'udhaar'

  return (
    <>
      <AppHeader
        title="Receipt"
        backHref="/transactions"
        actions={
          data && (
            <HeaderButton label="Share" onClick={shareNative}>
              <Share2 className="size-5" strokeWidth={1.75} aria-hidden="true" />
            </HeaderButton>
          )
        }
      />

      <main className="flex flex-col gap-6 px-4 py-6">
        {error && !data ? (
          <ErrorState error={error} onRetry={() => mutate()} />
        ) : isLoading ? (
          <Skeleton className="mx-auto h-96 w-full max-w-[340px]" />
        ) : !data || !sale ? (
          <EmptyState title="Receipt not found." />
        ) : (
          <>
            <div className="mx-auto w-full max-w-[340px]">
              <article
                id="receipt"
                className="rounded-t-control bg-paper px-5 pb-3 pt-6 font-mono text-[13px] leading-relaxed text-paper-ink"
              >
                <header className="text-center">
                  <h2 className="font-mono text-base font-medium">{shop?.name ?? 'Deal Heaven'}</h2>
                  {shop?.address && <p className="text-xs text-paper-muted">{shop.address}</p>}
                  {shop?.phone && <p className="text-xs text-paper-muted">{shop.phone}</p>}
                </header>

                <Divider />

                <div className="flex justify-between gap-2">
                  <span className="font-medium">{invoiceLabel(sale)}</span>
                  <span className="text-paper-muted">{formatDateTime(sale.created_at)}</span>
                </div>

                <Divider />

                <table className="w-full">
                  <thead>
                    <tr className="text-left text-xs uppercase text-paper-muted">
                      <th className="pb-2 font-normal">Item</th>
                      <th className="pb-2 text-center font-normal">Qty</th>
                      <th className="pb-2 text-right font-normal">Price</th>
                      <th className="pb-2 text-right font-normal">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sale.sale_items.map((item) => (
                      <tr key={item.id} className="align-top">
                        <td className="py-1 pr-2">{itemName(item)}</td>
                        <td className="py-1 text-center">{item.quantity}</td>
                        <td className="py-1 text-right">{itemPrice(item).toLocaleString('en-PK')}</td>
                        <td className="py-1 text-right">{Number(item.line_total).toLocaleString('en-PK')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <Divider />

                <div className="flex flex-col gap-1">
                  <TotalRow label="Subtotal" value={formatRs(subtotal)} />
                  {discount > 0 && <TotalRow label="Discount" value={`- ${formatRs(discount)}`} />}
                  {tax > 0 && <TotalRow label="Tax" value={formatRs(tax)} />}
                  <div className="mt-1 border-t border-paper-line pt-2">
                    <TotalRow label="TOTAL" value={formatRs(sale.total)} strong />
                  </div>
                </div>

                <Divider />

                <div className="flex flex-col gap-1">
                  <div className="flex justify-between">
                    <span>Payment</span>
                    <span className="font-medium">{paymentLabel(sale.payment_method)}</span>
                  </div>
                  {isUdhaar && (
                    <>
                      <div className="flex justify-between">
                        <span>Customer</span>
                        <span className="font-medium">{sale.customers?.name ?? 'Unknown'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Paid</span>
                        <span>{formatRs(sale.paid_amount)}</span>
                      </div>
                      <div className="flex justify-between font-medium text-paper-danger">
                        <span>Due</span>
                        <span>{formatRs(sale.due_amount)}</span>
                      </div>
                    </>
                  )}
                </div>

                <p className="mt-5 text-center text-xs text-paper-muted">Thank you for your business</p>
              </article>
              <div aria-hidden="true" className="receipt-edge" />
            </div>

            <div className="mx-auto flex w-full max-w-[340px] flex-col gap-2 print:hidden">
              <button type="button" onClick={shareWhatsApp} className={primaryButton}>
                Share via WhatsApp
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex min-h-11 items-center justify-center text-[15px] font-semibold text-accent"
              >
                Print or save as PDF
              </button>
            </div>
          </>
        )}
      </main>
    </>
  )
}
