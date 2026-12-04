'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { getConfig } from '@/lib/config'
import { hasPassword, isSessionValid } from '@/lib/auth'

export function ConfigGuard() {
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    const onSetup = pathname === '/setup'
    // A password is created during setup, so a missing one also means first run.
    if ((getConfig() === null || !hasPassword()) && !onSetup) {
      router.replace('/setup')
      return
    }
    // Changing an existing connection requires being logged in.
    if (onSetup && getConfig() !== null && hasPassword() && !isSessionValid()) {
      router.replace('/login')
    }
  }, [pathname, router])

  return null
}
