import { type Client, createApiClient, type HouseholdApi, householdApi, type Membership } from '@mylife/api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'

const url = import.meta.env.VITE_API_URL
const key = import.meta.env.VITE_API_KEY
if (!url || !key) throw new Error('Set VITE_API_URL and VITE_API_KEY. See apps/web/.env.example.')

const db: Client = createApiClient(url, key)
export const auth = db.auth
export const api: HouseholdApi = householdApi(db)

type User = { id: string; email: string }
type AuthState =
  | { status: 'loading' }
  | { status: 'signed_out' }
  | { status: 'needs_mfa'; user: User }
  | { status: 'signed_in'; user: User; recovering: boolean }

const AuthContext = createContext<{
  state: AuthState
  refresh: () => Promise<void>
  endRecovery: () => void
}>({
  state: { status: 'loading' },
  refresh: async () => {},
  endRecovery: () => {},
})
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<AuthState>({ status: 'loading' })
  const [recovering, setRecovering] = useState(false)

  const refresh = useCallback(async () => {
    const { data } = await auth.getSession()
    const session = data.session
    if (!session) return setState({ status: 'signed_out' })
    const user = { id: session.user.id, email: session.user.email ?? '' }
    // Convenience only: the database refuses a password-only session on its own when MFA is on.
    const { data: level } = await auth.mfa.getAuthenticatorAssuranceLevel()
    if (level?.nextLevel === 'aal2' && level.currentLevel !== 'aal2') {
      return setState({ status: 'needs_mfa', user })
    }
    setState({ status: 'signed_in', user, recovering: false })
  }, [])

  useEffect(() => {
    const { data } = auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      if (event === 'SIGNED_OUT') {
        // Shared-device privacy: nothing from the last person may remain in memory.
        queryClient.clear()
        setRecovering(false)
      }
      // Auth calls inside this callback would deadlock on the client's lock.
      setTimeout(refresh, 0)
    })
    return () => data.subscription.unsubscribe()
  }, [refresh, queryClient])

  const value = useMemo(
    () => ({
      state: state.status === 'signed_in' ? { ...state, recovering } : state,
      refresh,
      endRecovery: () => setRecovering(false),
    }),
    [state, recovering, refresh],
  )
  return <AuthContext value={value}>{children}</AuthContext>
}

/** The signed-in person. Only used on screens the gate protects. */
export function useUser(): User {
  const { state } = useAuth()
  if (state.status !== 'signed_in') throw new Error('useUser outside a signed-in screen')
  return state.user
}

export function useMembershipQuery() {
  const { state } = useAuth()
  const userId = state.status === 'signed_in' ? state.user.id : null
  return useQuery({
    queryKey: ['membership', userId],
    queryFn: () => api.myMembership(userId as string),
    enabled: userId !== null,
  })
}
export function useMembership(): Membership {
  const { data } = useMembershipQuery()
  if (!data) throw new Error('useMembership outside a household screen')
  return data
}

// An invitation secret waits here while its recipient creates an account. Cleared with the tab.
const INVITE = 'mylife.invite'
export const pendingInvite = {
  get: () => sessionStorage.getItem(INVITE),
  set: (token: string) => sessionStorage.setItem(INVITE, token),
  clear: () => sessionStorage.removeItem(INVITE),
}

// The secret arrives after the # so it never reaches a server log. Take it out of the address bar
// here, while modules load, because the router would otherwise write it back.
if (window.location.pathname === '/join' && window.location.hash.length > 1) {
  pendingInvite.set(window.location.hash.slice(1))
  window.history.replaceState(null, '', '/join')
}
