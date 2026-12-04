import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { getConfig } from './config'

let cached: { url: string; key: string; client: SupabaseClient } | null = null

export function resetClient() {
  if (cached) {
    void cached.client.removeAllChannels()
    cached = null
  }
}

function getClient(): SupabaseClient {
  const config = getConfig()
  if (!config) throw new Error('NOT_CONFIGURED')
  if (cached && cached.url === config.url && cached.key === config.key) return cached.client
  if (cached) void cached.client.removeAllChannels()
  const client = createClient(config.url, config.key, {
    // The dashboard uses its own password gate, so skip Supabase auth session work.
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    realtime: { params: { eventsPerSecond: 10 } },
  })
  cached = { url: config.url, key: config.key, client }
  return client
}

export function isSupabaseConfigured(): boolean {
  return getConfig() !== null
}

export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const client = getClient()
    const value = Reflect.get(client, prop, client)
    return typeof value === 'function' ? value.bind(client) : value
  },
})
