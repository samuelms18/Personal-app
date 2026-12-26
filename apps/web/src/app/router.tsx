import {
  createRootRoute,
  createRoute,
  createRouter,
  Navigate,
  Outlet,
  useLocation,
} from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Forgot, Join, NewPassword, SignIn, SignUp } from '../screens/access'
import { FamilyScreen } from '../screens/family'
import { HomeScreen } from '../screens/home'
import { MfaChallenge } from '../screens/mfa'
import { SettingsScreen } from '../screens/settings'
import { SetupScreen } from '../screens/setup'
import { Splash } from '../screens/splash'
import { LoadError } from '../ui'
import { useAuth, useMembershipQuery } from './session'
import { AuthLayout, Shell } from './shell'

/** Decides which screen a person may be on. One function, so no route can forget the check. */
function Gate({ children }: { children: ReactNode }) {
  const { state } = useAuth()
  const { pathname } = useLocation()
  const membership = useMembershipQuery()
  const open = ['/sign-in', '/sign-up', '/forgot'].includes(pathname)

  if (state.status === 'loading') return <Splash />
  if (state.status === 'needs_mfa') return <MfaChallenge />
  if (state.status === 'signed_out') {
    return open || pathname === '/join' ? children : <Navigate to="/sign-in" replace />
  }
  if (state.recovering) return <NewPassword />
  if (pathname === '/join') return children
  if (membership.isPending) return <Splash />
  if (membership.isError) {
    return (
      <AuthLayout title="MyLife OS">
        <LoadError retry={() => membership.refetch()} />
      </AuthLayout>
    )
  }
  if (!membership.data) return pathname === '/setup' ? children : <Navigate to="/setup" replace />
  if (open || pathname === '/setup') return <Navigate to="/" replace />
  return <Shell>{children}</Shell>
}

const root = createRootRoute({
  component: () => (
    <Gate>
      <Outlet />
    </Gate>
  ),
  notFoundComponent: () => (
    <div className="flex flex-col gap-2">
      <h1 className="text-title-1">We can't show this</h1>
      <p className="text-text-secondary">It may have been removed, or it isn't shared with you.</p>
    </div>
  ),
})
const at = <P extends string>(path: P, component: () => ReactNode) =>
  createRoute({ getParentRoute: () => root, path, component })

export const router = createRouter({
  routeTree: root.addChildren([
    at('/', HomeScreen),
    at('/family', FamilyScreen),
    at('/settings', SettingsScreen),
    at('/setup', SetupScreen),
    at('/sign-in', SignIn),
    at('/sign-up', SignUp),
    at('/forgot', Forgot),
    at('/join', Join),
  ]),
  scrollRestoration: true,
})
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
