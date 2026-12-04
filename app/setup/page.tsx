'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import { Loader2, Store } from 'lucide-react'
import { clearConfig, getConfig, normalizeUrl, saveConfig, validateConfig } from '@/lib/config'
import { hasPassword, setPassword as storePassword, startSession } from '@/lib/auth'
import { resetClient } from '@/lib/supabase'

const inputClass =
  'h-12 w-full rounded-xl border border-line bg-surface px-4 text-base text-ink outline-none focus:border-brand'

export default function SetupPage() {
  const router = useRouter()
  const [url, setUrl] = useState('')
  const [key, setKey] = useState('')
  const [shopName, setShopName] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [needsPassword, setNeedsPassword] = useState(true)
  const [existing, setExisting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const config = getConfig()
    if (config) {
      setUrl(config.url)
      setShopName(config.shopName ?? '')
      setExisting(true)
    }
    setNeedsPassword(!hasPassword())
  }, [])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    const current = getConfig()
    const cleanUrl = normalizeUrl(url)
    const effectiveKey = key.trim() || (current && normalizeUrl(current.url) === cleanUrl ? current.key : '')
    const valid = validateConfig(cleanUrl, effectiveKey)
    if (!valid.ok) return setError(valid.error)
    if (needsPassword) {
      if (password.length < 6) return setError('Password must be at least 6 characters.')
      if (password !== confirm) return setError('Passwords do not match.')
    }

    setBusy(true)
    try {
      const client = createClient(cleanUrl, effectiveKey, { auth: { persistSession: false } })
      const { error: queryError } = await client.from('shops').select('*').limit(1)
      if (queryError) throw new Error(queryError.message)
    } catch (e) {
      setBusy(false)
      return setError(`Could not connect: ${e instanceof Error ? e.message : 'unknown error'}`)
    }

    saveConfig({ url: cleanUrl, key: effectiveKey, shopName })
    resetClient()
    if (needsPassword) {
      await storePassword(password)
      startSession()
    }
    router.replace('/dashboard')
  }

  function handleReset() {
    clearConfig()
    resetClient()
    setUrl('')
    setKey('')
    setShopName('')
    setExisting(false)
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg px-6 py-10">
      <form onSubmit={handleSubmit} className="flex w-full max-w-sm flex-col gap-4">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-brand text-white">
            <Store className="size-7" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-semibold text-ink">{existing ? 'Change shop connection' : 'Connect your shop'}</h1>
          <p className="text-sm text-muted">Enter your Supabase project details.</p>
        </div>

        <label className="flex flex-col gap-1 text-sm font-medium text-ink">
          Supabase URL
          <input className={inputClass} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://yourref.supabase.co" autoCapitalize="none" autoCorrect="off" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-ink">
          Anon / public key
          <input
            className={inputClass}
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder={existing ? 'Leave empty to keep current key' : 'eyJ... or sb_publishable_...'}
            autoCapitalize="none"
            autoCorrect="off"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-ink">
          Shop name (optional)
          <input className={inputClass} value={shopName} onChange={(e) => setShopName(e.target.value)} />
        </label>

        {needsPassword && (
          <>
            <label className="flex flex-col gap-1 text-sm font-medium text-ink">
              Create a password
              <input className={inputClass} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-ink">
              Confirm password
              <input className={inputClass} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
            </label>
          </>
        )}

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand text-base font-semibold text-white active:opacity-80 disabled:opacity-50"
        >
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          Test &amp; Save
        </button>
        {existing && (
          <button type="button" onClick={handleReset} className="text-sm text-muted active:opacity-80">
            Clear saved connection
          </button>
        )}
      </form>
    </main>
  )
}
