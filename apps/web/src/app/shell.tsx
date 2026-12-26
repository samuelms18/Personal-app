import { Link, useLocation } from '@tanstack/react-router'
import { type ReactNode, useEffect, useRef, useSyncExternalStore } from 'react'
import { useMembership } from './session'

const icons = {
  home: 'M4 11.5 12 5l8 6.5M6.5 10v9h11v-9',
  family:
    'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-5.5 8c.3-3 2.5-5 5.5-5s5.2 2 5.5 5M16 11.500a2.5 2.5 0 1 0-1-4.800M17 14.200c2 .5 3.3 2.3 3.5 4.8',
  settings:
    'M4 7h9m5 0h2M4 17h2m5 0h9M15.5 9.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM8.5 19.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
}
// Destinations appear here as they are built. No dead tabs.
const nav = [
  { to: '/', label: 'Home', icon: icons.home },
  { to: '/family', label: 'Family', icon: icons.family },
  { to: '/settings', label: 'Settings', icon: icons.settings },
] as const

function subscribe(cb: () => void) {
  window.addEventListener('online', cb)
  window.addEventListener('offline', cb)
  return () => {
    window.removeEventListener('online', cb)
    window.removeEventListener('offline', cb)
  }
}
const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine)

export function Shell({ children }: { children: ReactNode }) {
  const { household } = useMembership()
  const online = useOnline()
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <a
        href="#main"
        className="sr-only z-30 rounded-control bg-surface px-4 py-3 text-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <nav
        aria-label="Main"
        className={
          'fixed inset-x-0 bottom-0 z-10 border-border border-t bg-surface pb-[env(safe-area-inset-bottom)] ' +
          'md:sticky md:top-0 md:h-dvh md:border-t-0 md:border-r md:px-3 md:py-6'
        }
      >
        <p className="mb-6 hidden truncate px-3 text-headline md:block">{household.name}</p>
        <ul className="flex md:flex-col md:gap-1">
          {nav.map(({ to, label, icon }) => (
            <li key={to} className="flex-1">
              <Link
                to={to}
                activeOptions={{ exact: true }}
                className={
                  'flex min-h-14 flex-col items-center justify-center gap-1 text-caption font-semibold text-text-secondary ' +
                  'hover:text-text aria-[current=page]:text-accent md:min-h-11 md:flex-row md:justify-start md:gap-3 ' +
                  'md:rounded-control md:px-3 md:text-headline md:hover:bg-sunken md:aria-[current=page]:bg-accent-soft'
                }
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-6 fill-none stroke-current"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d={icon} />
                </svg>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <main
        id="main"
        className="mx-auto w-full max-w-3xl px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-28 md:px-8 md:py-10"
      >
        {!online && (
          <p role="status" className="mb-6 rounded-control bg-sunken px-4 py-3 text-callout">
            <strong>You're offline.</strong> Reconnect to see the latest or make changes.
          </p>
        )}
        {children}
      </main>
    </div>
  )
}

/** Page heading. Takes focus on navigation so screen readers announce the new page. */
export function PageTitle({ children }: { children: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  const { pathname } = useLocation()
  // biome-ignore lint/correctness/useExhaustiveDependencies: refocus when the path changes
  useEffect(() => {
    document.title = `${children} · MyLife OS`
    ref.current?.focus({ preventScroll: true })
  }, [pathname, children])
  return (
    <h1 ref={ref} tabIndex={-1} className="text-title-1">
      {children}
    </h1>
  )
}

export function AuthLayout({
  title,
  intro,
  children,
}: {
  title: string
  intro?: ReactNode
  children: ReactNode
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pt-[max(3rem,12dvh)] pb-12">
      <img src="/icon.svg" alt="" className="mb-8 size-12 rounded-card" />
      <PageTitle>{title}</PageTitle>
      {intro && <p className="mt-2 text-text-secondary">{intro}</p>}
      <div className="mt-8 flex flex-col gap-5">{children}</div>
    </main>
  )
}
