const SESSION_KEY = 'dh_pos_session'
const AUTH_KEY = 'dh_auth'
const LOCK_KEY = 'dh_lock'
const SESSION_TTL_MS = 8 * 60 * 60 * 1000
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

export const MIN_PASSWORD_LENGTH = 8
const PBKDF2_ITERATIONS = 310_000

async function sha256(salt: string, password: string) {
  const data = new TextEncoder().encode(`${salt}:${password}`)
  return toHex(await crypto.subtle.digest('SHA-256', data))
}

async function pbkdf2(salt: string, password: string, iterations: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations },
    key,
    256,
  )
  return toHex(bits)
}

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export function hasPassword(): boolean {
  if (typeof window === 'undefined') return false
  return Boolean(window.localStorage.getItem(AUTH_KEY))
}

export async function setPassword(password: string) {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)))
  const hash = await pbkdf2(salt, password, PBKDF2_ITERATIONS)
  window.localStorage.setItem(AUTH_KEY, JSON.stringify({ salt, hash, iterations: PBKDF2_ITERATIONS }))
}

export async function verifyPassword(password: string): Promise<boolean> {
  try {
    const raw = window.localStorage.getItem(AUTH_KEY)
    if (!raw) return false
    const { salt, hash, iterations } = JSON.parse(raw) as { salt: string; hash: string; iterations?: number }
    if (!iterations) {
      // Legacy single-round SHA-256 record: verify, then upgrade to PBKDF2.
      const ok = constantTimeEqual(await sha256(salt, password), hash)
      if (ok) await setPassword(password)
      return ok
    }
    return constantTimeEqual(await pbkdf2(salt, password, iterations), hash)
  } catch {
    return false
  }
}

export function clearPassword() {
  window.localStorage.removeItem(AUTH_KEY)
}

type LockState = { attempts: number; lockedUntil: number; level: number }

export function getLockState(): LockState {
  try {
    const raw = window.localStorage.getItem(LOCK_KEY)
    if (raw) return { level: 0, ...(JSON.parse(raw) as Partial<LockState>) } as LockState
  } catch {
    // ignore
  }
  return { attempts: 0, lockedUntil: 0, level: 0 }
}

// Each lockout doubles the wait (30s, 1m, 2m ... capped at 15m) until a successful login.
export function recordFailure(): LockState {
  const prev = getLockState()
  const attempts = prev.attempts + 1
  const next: LockState =
    attempts >= MAX_ATTEMPTS
      ? { attempts: 0, level: prev.level + 1, lockedUntil: Date.now() + Math.min(LOCK_MS * 2 ** prev.level, 15 * 60_000) }
      : { attempts, level: prev.level, lockedUntil: 0 }
  window.localStorage.setItem(LOCK_KEY, JSON.stringify(next))
  return next
}

export function resetFailures() {
  window.localStorage.removeItem(LOCK_KEY)
}
