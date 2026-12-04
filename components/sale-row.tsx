import Link from 'next/link'
import { formatRs, formatTime, invoiceLabel, paymentLabel } from '@/lib/format'
import type { Sale } from '@/lib/types'

export function SaleRow({
  sale,
}: {
  sale: Pick<Sale, 'id' | 'invoice_number' | 'total' | 'payment_method' | 'created_at'>
}) {
  return (
    <Link
      href={`/transactions/${sale.id}`}
      className="flex min-h-14 items-center justify-between gap-3 py-2 active:bg-surface-2"
    >
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-[15px] font-medium text-ink">{invoiceLabel(sale)}</span>
        <span className="text-xs text-muted">
          {formatTime(sale.created_at)} · {paymentLabel(sale.payment_method)}
        </span>
      </div>
      <span className="shrink-0 text-right text-[15px] font-semibold text-ink">{formatRs(sale.total)}</span>
    </Link>
  )
}
