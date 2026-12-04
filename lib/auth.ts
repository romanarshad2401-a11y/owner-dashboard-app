const SESSION_KEY = 'dh_pos_session'
const AUTH_KEY = 'dh_auth'
const LOCK_KEY = 'dh_lock'
const SESSION_TTL_MS = 24 * 60 * 60 * 1000
export const MAX_ATTEMPTS = 5
export const LOCK_MS = 30_000

export function isSessionValid(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const raw = window.localStorage.getItem(SESSION_KEY)
    if (!raw) return false
    const session = JSON.parse(raw) as { loggedIn?: boolean; timestamp?: number }
    if (!session.loggedIn || typeof session.timestamp !== 'number') return false
    return Date.now() - session.timestamp < SESSION_TTL_MS
  } catch {
    return false
  }
}

export function startSession() {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify({ loggedIn: true, timestamp: Date.now() }))
}

export function endSession() {
  window.localStorage.removeItem(SESSION_KEY)
}

function toHex(buffer: ArrayBuffer | Uint8Array) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

async function sha256(salt: string, password: string) {
  const data = new TextEncoder().encode(`${salt}:${password}`)
  return toHex(await crypto.subtle.digest('SHA-256', data))
}

export function hasPassword(): boolean {
  if (typeof window === 'undefined') return false
  return Boolean(window.localStorage.getItem(AUTH_KEY))
}

export async function setPassword(password: string) {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)))
  const hash = await sha256(salt, password)
  window.localStorage.setItem(AUTH_KEY, JSON.stringify({ salt, hash }))
}

export async function verifyPassword(password: string): Promise<boolean> {
  try {
    const raw = window.localStorage.getItem(AUTH_KEY)
    if (!raw) return false
    const { salt, hash } = JSON.parse(raw) as { salt: string; hash: string }
    return (await sha256(salt, password)) === hash
  } catch {
    return false
  }
}

export function clearPassword() {
  window.localStorage.removeItem(AUTH_KEY)
}

type LockState = { attempts: number; lockedUntil: number }

export function getLockState(): LockState {
  try {
    const raw = window.localStorage.getItem(LOCK_KEY)
    if (raw) return JSON.parse(raw) as LockState
  } catch {
    // ignore
  }
  return { attempts: 0, lockedUntil: 0 }
}

export function recordFailure(): LockState {
  const prev = getLockState()
  const attempts = prev.attempts + 1
  const next: LockState =
    attempts >= MAX_ATTEMPTS ? { attempts: 0, lockedUntil: Date.now() + LOCK_MS } : { attempts, lockedUntil: 0 }
  window.localStorage.setItem(LOCK_KEY, JSON.stringify(next))
  return next
}

export function resetFailures() {
  window.localStorage.removeItem(LOCK_KEY)
}
