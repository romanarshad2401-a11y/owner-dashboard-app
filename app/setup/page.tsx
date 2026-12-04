'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import { Field, inputClass, primaryButton } from '@/components/form'
import { clearConfig, getConfig, normalizeUrl, saveConfig, validateConfig } from '@/lib/config'
import { MIN_PASSWORD_LENGTH, hasPassword, setPassword as storePassword, startSession } from '@/lib/auth'
import { resetClient } from '@/lib/supabase'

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
      if (password.length < MIN_PASSWORD_LENGTH)
        return setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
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
    <main className="flex min-h-dvh justify-center bg-bg px-6 py-10 pt-[calc(2.5rem+env(safe-area-inset-top))]">
      <form onSubmit={handleSubmit} className="flex w-full max-w-[360px] flex-col gap-4" noValidate>
        <div className="mb-2 flex flex-col gap-1">
          <h1 className="text-[28px] font-bold leading-9 text-ink">
            {existing ? 'Change connection' : 'Connect your shop'}
          </h1>
          <p className="text-[15px] text-ink-2">Enter your Supabase project details.</p>
        </div>

        <Field id="url" label="Supabase URL">
          <input
            id="url"
            className={inputClass}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://yourref.supabase.co"
            autoCapitalize="none"
            autoCorrect="off"
            inputMode="url"
          />
        </Field>
        <Field id="key" label="Anon / public key">
          <input
            id="key"
            className={inputClass}
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder={existing ? 'Leave empty to keep current key' : 'eyJ... or sb_publishable_...'}
            autoCapitalize="none"
            autoCorrect="off"
          />
        </Field>
        <Field id="shop" label="Shop name (optional)">
          <input id="shop" className={inputClass} value={shopName} onChange={(e) => setShopName(e.target.value)} />
        </Field>

        {needsPassword && (
          <>
            <Field id="new-password" label="Create a password" hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}>
              <input
                id="new-password"
                className={inputClass}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
              />
            </Field>
            <Field id="confirm-password" label="Confirm password">
              <input
                id="confirm-password"
                className={inputClass}
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
              />
            </Field>
          </>
        )}

        {error && (
          <p role="alert" className="text-[13px] text-danger">
            {error}
          </p>
        )}

        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? 'Testing connection' : 'Test and save'}
        </button>
        {existing && (
          <button type="button" onClick={handleReset} className="flex min-h-11 items-center justify-center text-sm text-muted">
            Clear saved connection
          </button>
        )}
      </form>
    </main>
  )
}
