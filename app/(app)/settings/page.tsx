'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import { AppHeader } from '@/components/app-header'
import { clearConfig, getConfig } from '@/lib/config'
import { clearPassword, endSession, setPassword, verifyPassword } from '@/lib/auth'
import { resetClient } from '@/lib/supabase'

const inputClass = 'h-11 w-full rounded-xl border border-line bg-surface px-4 text-base text-ink outline-none focus:border-brand'
const buttonClass = 'h-11 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-ink active:opacity-80 disabled:opacity-50'

export default function SettingsPage() {
  const router = useRouter()
  const config = typeof window === 'undefined' ? null : getConfig()
  const [status, setStatus] = useState('')
  const [testing, setTesting] = useState(false)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [pwMessage, setPwMessage] = useState('')

  async function testConnection() {
    if (!config) return
    setTesting(true)
    setStatus('')
    try {
      const client = createClient(config.url, config.key, { auth: { persistSession: false } })
      const { error } = await client.from('shops').select('*').limit(1)
      setStatus(error ? `Failed: ${error.message}` : 'Connection OK')
    } catch (e) {
      setStatus(`Failed: ${e instanceof Error ? e.message : 'unknown error'}`)
    }
    setTesting(false)
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault()
    if (next.length < 6) return setPwMessage('New password must be at least 6 characters.')
    if (!(await verifyPassword(current))) return setPwMessage('Current password is wrong.')
    await setPassword(next)
    setCurrent('')
    setNext('')
    setPwMessage('Password updated.')
  }

  function disconnect() {
    if (!window.confirm('Disconnect this shop? You will need to set it up again.')) return
    clearConfig()
    clearPassword()
    endSession()
    resetClient()
    router.replace('/setup')
  }

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <AppHeader title="Settings" backHref="/dashboard" />
      <main className="mx-auto flex w-full max-w-md flex-col gap-6 p-4">
        <section className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
          <h2 className="font-semibold text-ink">Shop connection</h2>
          <p className="text-sm text-muted">{config?.shopName || 'Unnamed shop'}</p>
          <p className="break-all text-sm text-muted">{config?.url ?? 'Not connected'}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={testConnection} disabled={testing || !config} className={buttonClass}>
              {testing ? 'Testing...' : 'Test connection'}
            </button>
            <Link href="/setup" className={`${buttonClass} flex items-center`}>
              Change connection
            </Link>
          </div>
          {status && <p role="status" className="text-sm text-ink">{status}</p>}
        </section>

        <form onSubmit={changePassword} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
          <h2 className="font-semibold text-ink">Change password</h2>
          <input className={inputClass} type="password" placeholder="Current password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
          <input className={inputClass} type="password" placeholder="New password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
          <button type="submit" className={buttonClass}>Update password</button>
          {pwMessage && <p role="status" className="text-sm text-ink">{pwMessage}</p>}
        </form>

        <button type="button" onClick={disconnect} className={`${buttonClass} text-danger`}>
          Disconnect shop
        </button>
      </main>
    </div>
  )
}
