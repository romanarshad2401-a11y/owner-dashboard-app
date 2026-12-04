'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Field, inputClass, primaryButton } from '@/components/form'
import { getLockState, isSessionValid, recordFailure, resetFailures, startSession, verifyPassword } from '@/lib/auth'

export default function LoginPage() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [error, setError] = useState(false)
  const [lockedUntil, setLockedUntil] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(0)

  useEffect(() => {
    if (isSessionValid()) router.replace('/dashboard')
    setLockedUntil(getLockState().lockedUntil)
  }, [router])

  useEffect(() => {
    if (!lockedUntil) return
    const tick = () => {
      const left = Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000))
      setSecondsLeft(left)
      if (left === 0) setLockedUntil(0)
    }
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  }, [lockedUntil])

  const locked = secondsLeft > 0

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (locked) return
    if (await verifyPassword(password)) {
      resetFailures()
      startSession()
      router.replace('/dashboard')
      return
    }
    const state = recordFailure()
    if (state.lockedUntil) setLockedUntil(state.lockedUntil)
    setError(true)
  }

  const message = locked ? `Too many attempts. Try again in ${secondsLeft}s.` : error ? 'Wrong password. Try again.' : undefined

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg px-6 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
      <div className="flex w-full max-w-[360px] flex-col gap-8">
        <div className="flex flex-col gap-1">
          <h1 className="text-[28px] font-bold leading-9 text-ink">Deal Heaven POS</h1>
          <p className="text-[15px] text-ink-2">Owner dashboard</p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <Field id="password" label="Password" error={message}>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              autoFocus
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                setError(false)
              }}
              aria-invalid={!!message}
              aria-describedby={message ? 'password-error' : undefined}
              className={inputClass}
            />
          </Field>
          <button type="submit" disabled={locked} className={primaryButton}>
            Log in
          </button>
        </form>
      </div>
    </main>
  )
}
