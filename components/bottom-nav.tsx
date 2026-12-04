'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Receipt, Package, ScanLine, Users } from 'lucide-react'
import { cn } from '@/lib/utils'

const TABS = [
  { href: '/dashboard', label: 'Home', icon: Home },
  { href: '/transactions', label: 'Sales', icon: Receipt },
  { href: '/stock', label: 'Stock', icon: Package },
  { href: '/scan', label: 'Scan', icon: ScanLine },
  { href: '/customers', label: 'Udhaar', icon: Users },
]

export function BottomNav() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Primary"
      className="pointer-events-none fixed bottom-0 left-1/2 z-30 w-full max-w-[430px] -translate-x-1/2 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] print:hidden"
    >
      <ul className="pointer-events-auto flex items-center justify-between rounded-full border-2 border-line bg-surface p-1.5 shadow-lg">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`)
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-label={label}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-12 items-center justify-center gap-1.5 rounded-full font-heading text-xs font-semibold',
                  active ? 'bg-accent px-3 text-white' : 'text-muted',
                )}
              >
                <Icon className="size-5 shrink-0" strokeWidth={active ? 2.25 : 1.75} aria-hidden="true" />
                {active && <span>{label}</span>}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
