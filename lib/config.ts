export type DhConfig = { url: string; key: string; shopName?: string }

const CONFIG_KEY = 'dh_config'

export function normalizeUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '').replace(/\/+$/, '')
}

export function getConfig(): DhConfig | null {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(CONFIG_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DhConfig>
        if (parsed.url && parsed.key) {
          return { url: parsed.url, key: parsed.key, shopName: parsed.shopName }
        }
      }
    } catch {
      // fall through to env fallback
    }
  }
  const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const envKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (envUrl && envKey) return { url: normalizeUrl(envUrl), key: envKey.trim() }
  return null
}

export function saveConfig(config: DhConfig) {
  window.localStorage.setItem(
    CONFIG_KEY,
    JSON.stringify({ url: normalizeUrl(config.url), key: config.key.trim(), shopName: config.shopName?.trim() || undefined }),
  )
}

export function clearConfig() {
  window.localStorage.removeItem(CONFIG_KEY)
}

export function hasStoredConfig(): boolean {
  if (typeof window === 'undefined') return false
  return Boolean(window.localStorage.getItem(CONFIG_KEY))
}

function jwtRole(token: string): string | null {
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
    const payload = JSON.parse(atob(padded)) as { role?: string }
    return payload.role ?? null
  } catch {
    return null
  }
}

export function validateConfig(url: string, key: string): { ok: true } | { ok: false; error: string } {
  const cleanUrl = normalizeUrl(url)
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/i.test(cleanUrl)) {
    return { ok: false, error: 'Enter a valid project URL like https://yourref.supabase.co' }
  }
  const cleanKey = key.trim()
  if (!cleanKey) return { ok: false, error: 'Enter the anon/public key.' }
  const secret = 'This is a secret key. Never use it in an app. Use the anon/public key.'
  if (cleanKey.startsWith('sb_secret_')) return { ok: false, error: secret }
  if (cleanKey.startsWith('sb_publishable_')) return { ok: true }
  const role = jwtRole(cleanKey)
  if (role === 'service_role') return { ok: false, error: secret }
  if (role === 'anon') return { ok: true }
  return { ok: false, error: 'This does not look like an anon/public key.' }
}
