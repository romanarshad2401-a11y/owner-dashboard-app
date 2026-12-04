'use client'

import { useState } from 'react'
import { Camera } from 'lucide-react'
import { mutate as globalMutate } from 'swr'
import dynamic from 'next/dynamic'
import { Field, inputClass, primaryButton, secondaryButton } from '@/components/form'
import { addProduct, addStock } from '@/lib/data'
import { formatRs } from '@/lib/format'
import { messageFromError } from '@/lib/errors'
import type { Product } from '@/lib/types'
import { cn } from '@/lib/utils'

const BarcodeScanner = dynamic(() => import('@/components/barcode-scanner').then((m) => m.BarcodeScanner), {
  ssr: false,
  loading: () => <p className="text-sm text-muted">Starting camera...</p>,
})

function toNumber(value: string) {
  const n = Number(value)
  return Number.isFinite(n) ? n : NaN
}

export function ScanTab({ products }: { products: Product[] }) {
  const [scanning, setScanning] = useState(false)
  const [code, setCode] = useState<string | null>(null)
  const [manual, setManual] = useState('')

  const found = code ? products.find((p) => (p.barcode ?? '').trim() === code) : undefined

  function handleCode(value: string) {
    setScanning(false)
    setCode(value.trim())
  }

  function reset() {
    setCode(null)
    setManual('')
    setScanning(true)
  }

  return (
    <div className="flex flex-col gap-5">
      {scanning ? (
        <BarcodeScanner onDetect={handleCode} onClose={() => setScanning(false)} />
      ) : (
        <button type="button" onClick={reset} className={cn(primaryButton, 'h-14 text-base')}>
          <Camera className="size-5" aria-hidden="true" />
          {code ? 'Scan another' : 'Scan barcode'}
        </button>
      )}

      {!scanning && !code && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (manual.trim()) handleCode(manual)
          }}
        >
          <Field id="manual-barcode" label="Or type a barcode">
            <input
              id="manual-barcode"
              inputMode="numeric"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              className={inputClass}
              placeholder="e.g. 8901234567890"
            />
          </Field>
          <button type="submit" disabled={!manual.trim()} className={secondaryButton}>
            Look up
          </button>
        </form>
      )}

      {code && found && <FoundProduct key={`${found.id}-${found.stock_qty}`} product={found} code={code} />}
      {code && !found && <NewProductForm key={code} code={code} />}
    </div>
  )
}

function FoundProduct({ product, code }: { product: Product; code: string }) {
  const qty = Number(product.stock_qty)
  const out = qty <= 0
  const low = !out && qty <= Number(product.low_stock_threshold)
  const [add, setAdd] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const n = toNumber(add)
    if (!(n > 0)) {
      setError('Enter a quantity greater than 0.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await addStock(product.id, qty + n)
      await globalMutate('products')
      setAdd('')
    } catch (err) {
      setError(messageFromError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="Scan result" className="flex flex-col gap-4 rounded-control border border-line p-4" aria-live="polite">
      <div>
        <p className={cn('text-sm font-semibold', out ? 'text-danger' : low ? 'text-warning' : 'text-ink')}>
          {out ? 'Out of stock' : low ? 'Low stock' : 'In stock'}
        </p>
        <h2 className="mt-1 text-lg font-semibold text-ink">{product.name}</h2>
        <p className="text-xs text-muted">{[code, product.category].filter(Boolean).join(' · ')}</p>
      </div>
      <dl className="flex gap-8">
        <div>
          <dt className="text-xs text-muted">On hand</dt>
          <dd className="text-2xl font-semibold text-ink">{qty}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Price</dt>
          <dd className="text-2xl font-semibold text-ink">{formatRs(product.sale_price)}</dd>
        </div>
      </dl>
      <form onSubmit={submit} className="flex flex-col gap-2" noValidate>
        <Field id="add-qty" label="Add stock" error={error ?? undefined}>
          <input
            id="add-qty"
            inputMode="decimal"
            value={add}
            onChange={(e) => setAdd(e.target.value)}
            aria-invalid={!!error}
            className={inputClass}
            placeholder="Quantity received"
          />
        </Field>
        <button type="submit" disabled={busy} className={secondaryButton}>
          {busy ? 'Saving...' : 'Add to stock'}
        </button>
      </form>
    </section>
  )
}

function NewProductForm({ code }: { code: string }) {
  const [values, setValues] = useState({
    name: '',
    category: '',
    cost: '',
    price: '',
    qty: '',
    threshold: '5',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<Product | null>(null)

  const set = (key: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const cost = toNumber(values.cost || '0')
    const price = toNumber(values.price)
    const qty = toNumber(values.qty || '0')
    const threshold = toNumber(values.threshold || '0')
    if (!values.name.trim()) return setError('Enter a product name.')
    if (!(price >= 0) || values.price === '') return setError('Enter a sale price.')
    if (!(cost >= 0) || !(qty >= 0) || !(threshold >= 0)) return setError('Numbers cannot be negative.')

    setBusy(true)
    setError(null)
    try {
      const product = await addProduct({
        name: values.name.trim(),
        barcode: code,
        category: values.category.trim() || null,
        cost_price: cost,
        sale_price: price,
        stock_qty: qty,
        low_stock_threshold: threshold,
      })
      await globalMutate('products')
      setSaved(product)
    } catch (err) {
      setError(messageFromError(err))
    } finally {
      setBusy(false)
    }
  }

  if (saved) {
    return (
      <p role="status" className="rounded-control border border-line p-4 text-[15px] text-ink">
        Added {saved.name} with {saved.stock_qty} in stock.
      </p>
    )
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
      <div>
        <p className="text-sm font-semibold text-warning">Not in stock list</p>
        <p className="text-sm text-muted">Barcode {code} is not saved yet. Add it as a new product.</p>
      </div>
      <Field id="p-name" label="Product name">
        <input id="p-name" value={values.name} onChange={set('name')} className={inputClass} autoComplete="off" />
      </Field>
      <Field id="p-category" label="Category (optional)">
        <input id="p-category" value={values.category} onChange={set('category')} className={inputClass} />
      </Field>
      <div className="flex gap-3">
        <Field id="p-cost" label="Cost price" className="flex-1">
          <input id="p-cost" inputMode="decimal" value={values.cost} onChange={set('cost')} className={inputClass} />
        </Field>
        <Field id="p-price" label="Sale price" className="flex-1">
          <input id="p-price" inputMode="decimal" value={values.price} onChange={set('price')} className={inputClass} />
        </Field>
      </div>
      <div className="flex gap-3">
        <Field id="p-qty" label="Stock on hand" className="flex-1">
          <input id="p-qty" inputMode="decimal" value={values.qty} onChange={set('qty')} className={inputClass} />
        </Field>
        <Field id="p-threshold" label="Low stock alert" className="flex-1">
          <input
            id="p-threshold"
            inputMode="decimal"
            value={values.threshold}
            onChange={set('threshold')}
            className={inputClass}
          />
        </Field>
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={primaryButton}>
        {busy ? 'Saving...' : 'Add product'}
      </button>
    </form>
  )
}
