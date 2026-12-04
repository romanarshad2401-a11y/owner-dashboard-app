'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import { AppHeader } from '@/components/app-header'
import { Field, inputClass, primaryButton, secondaryButton } from '@/components/form'
import { Segmented } from '@/components/segmented'
import { clearConfig, getConfig } from '@/lib/config'
import { MIN_PASSWORD_LENGTH, clearPassword, endSession, setPassword, verifyPassword } from '@/lib/auth'
import { resetClient } from '@/lib/supabase'
import { getStoredTheme, setTheme, type ThemeMode } from '@/lib/theme'

const THEME_OPTIONS: Array<{ id: ThemeMode; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
]

export default function SettingsPage() {
  const router = useRouter()
  const config = typeof window === 'undefined' ? null : getConfig()
  const [mode, setMode] = useState<ThemeMode>('system')
  const [status, setStatus] = useState('')
  const [testing, setTesting] = useState(false)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [pwMessage, setPwMessage] = useState('')
  const [confirmingChange, setConfirmingChange] = useState(false)
  const [confirmPassword, setConfirmPassword] = useState('')
  const [confirmError, setConfirmError] = useState('')

  function closeConfirm() {
    setConfirmingChange(false)
    setConfirmPassword('')
    setConfirmError('')
  }

  async function confirmChange(event: React.FormEvent) {
    event.preventDefault()
    if (!(await verifyPassword(confirmPassword))) return setConfirmError('Wrong password.')
    router.push('/setup')
  }

  useEffect(() => {
    setMode(getStoredTheme())
  }, [])

  function chooseTheme(value: ThemeMode) {
    setMode(value)
    setTheme(value)
  }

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
    if (next.length < MIN_PASSWORD_LENGTH)
      return setPwMessage(`New password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
    if (!(await verifyPassword(current))) return setPwMessage('Current password is wrong.')
    await setPassword(next)
    setCurrent('')
    setNext('')
    setPwMessage('Password updated.')
  }

  function logout() {
    endSession()
    router.replace('/login')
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
    <>
      <AppHeader title="Settings" backHref="/dashboard" hideSettings />
      <main className="flex flex-col gap-8 px-4 pb-8 pt-5">
        <section className="flex flex-col gap-3" aria-labelledby="appearance">
          <h2 id="appearance" className="section-label">
            Appearance
          </h2>
          <Segmented label="Theme" options={THEME_OPTIONS} value={mode} onChange={chooseTheme} />
        </section>

        <section className="flex flex-col gap-3 border-t border-line pt-6" aria-labelledby="connection">
          <h2 id="connection" className="section-label">
            Shop connection
          </h2>
          <div>
            <p className="text-[15px] font-medium text-ink">{config?.shopName || 'Unnamed shop'}</p>
            <p className="break-all text-[13px] text-muted">{config?.url ?? 'Not connected'}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={testConnection} disabled={testing || !config} className={secondaryButton}>
              {testing ? 'Testing' : 'Test connection'}
            </button>
            <button type="button" onClick={() => setConfirmingChange(true)} className={secondaryButton}>
              Change
            </button>
          </div>
          {confirmingChange && (
            <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-4 sm:items-center">
              <form
                onSubmit={confirmChange}
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="confirm-title"
                aria-describedby="confirm-desc"
                className="flex w-full max-w-sm flex-col gap-4 rounded-control border-2 border-ink bg-surface p-5"
              >
                <div className="flex flex-col gap-1">
                  <h2 id="confirm-title" className="text-[17px] font-bold text-ink">
                    Change Supabase database?
                  </h2>
                  <p id="confirm-desc" className="text-[14px] text-ink-2">
                    This changes where all shop data is read from. Enter your password to continue.
                  </p>
                </div>
                <Field id="confirm-password" label="Password" error={confirmError}>
                  <input
                    id="confirm-password"
                    type="password"
                    autoFocus
                    autoComplete="current-password"
                    className={inputClass}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value)
                      setConfirmError('')
                    }}
                    aria-invalid={!!confirmError}
                  />
                </Field>
                <div className="flex gap-2">
                  <button type="button" onClick={closeConfirm} className={`${secondaryButton} flex-1`}>
                    Cancel
                  </button>
                  <button type="submit" className={`${primaryButton} flex-1`}>
                    Continue
                  </button>
                </div>
              </form>
            </div>
          )}
          {status && (
            <p role="status" className="text-[13px] text-ink-2">
              {status}
            </p>
          )}
        </section>

        <form onSubmit={changePassword} className="flex flex-col gap-3 border-t border-line pt-6">
          <h2 className="section-label">Change password</h2>
          <Field id="current-password" label="Current password">
            <input
              id="current-password"
              className={inputClass}
              type="password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              autoComplete="current-password"
            />
          </Field>
          <Field id="next-password" label="New password" hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}>
            <input
              id="next-password"
              className={inputClass}
              type="password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              autoComplete="new-password"
            />
          </Field>
          <button type="submit" className={primaryButton}>
            Update password
          </button>
          {pwMessage && (
            <p role="status" className="text-[13px] text-ink-2">
              {pwMessage}
            </p>
          )}
        </form>

        <section className="flex flex-col gap-2 border-t border-line pt-6">
          <button type="button" onClick={logout} className={secondaryButton}>
            Log out
          </button>
          <button type="button" onClick={disconnect} className="flex min-h-11 items-center justify-center text-[15px] font-semibold text-danger">
            Disconnect shop
          </button>
        </section>
      </main>
    </>
  )
}
