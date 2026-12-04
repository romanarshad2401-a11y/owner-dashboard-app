import Link from 'next/link'
import { ChevronLeft, Settings } from 'lucide-react'

interface AppHeaderProps {
  title: string
  backHref?: string
  actions?: React.ReactNode
  hideSettings?: boolean
}

export function AppHeader({ title, backHref, actions, hideSettings }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg pt-[env(safe-area-inset-top)] print:hidden">
      <div className="flex h-14 items-center gap-1 px-4">
        {backHref && (
          <Link href={backHref} aria-label="Back" className="-ml-3 flex size-11 items-center justify-center text-ink">
            <ChevronLeft className="size-6" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        )}
        <h1 className="flex-1 truncate text-[22px] font-bold leading-7 text-ink">{title}</h1>
        <div className="-mr-3 flex items-center">
          {actions}
          {!hideSettings && (
            <Link href="/settings" aria-label="Settings" className="flex size-11 items-center justify-center text-ink-2">
              <Settings className="size-5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}

export function HeaderButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-11 items-center justify-center text-ink-2 active:text-ink"
    >
      {children}
    </button>
  )
}
