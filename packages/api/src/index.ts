import type { Household, MemberRole, Role } from '@mylife/schemas'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './database.types.ts'
import { AppError, toAppError } from './errors.ts'

export { AppError, NetworkError, toAppError } from './errors.ts'
export type Client = SupabaseClient<Database>

export function createApiClient(url: string, publishableKey: string): Client {
  return createClient<Database>(url, publishableKey, { auth: { flowType: 'pkce' } })
}

async function run<T>(request: PromiseLike<{ data: T; error: unknown }>): Promise<NonNullable<T>> {
  let result: { data: T; error: unknown }
  try {
    result = await request
  } catch (e) {
    throw toAppError(e)
  }
  if (result.error) throw toAppError(result.error)
  return result.data as NonNullable<T>
}

export type Membership = {
  householdId: string
  role: Role
  household: Household
}
export type Member = { userId: string; name: string; role: Role; joinedAt: string }
export type Invitation = { id: string; label: string; role: MemberRole; expiresAt: string }

/** Every call the app makes to the household service. Screens never talk to Supabase directly. */
export function householdApi(db: Client) {
  return {
    async myMembership(userId: string): Promise<Membership | null> {
      const rows = await run(
        db
          .from('household_members')
          .select(
            'household_id, role, households(name, base_currency, time_zone, financial_year_start_month)',
          )
          .eq('user_id', userId)
          .eq('status', 'active')
          .order('joined_at')
          .limit(1),
      )
      const row = rows[0]
      if (!row?.households) return null
      const h = row.households
      return {
        householdId: row.household_id,
        role: row.role as Role,
        household: {
          name: h.name,
          currency: h.base_currency,
          timeZone: h.time_zone,
          yearStart: h.financial_year_start_month,
        },
      }
    },
    async members(householdId: string): Promise<Member[]> {
      const rows = await run(
        db
          .from('household_members')
          .select('user_id, role, joined_at')
          .eq('household_id', householdId)
          .eq('status', 'active')
          .order('joined_at'),
      )
      const profiles = await run(
        db
          .from('profiles')
          .select('user_id, display_name')
          .in(
            'user_id',
            rows.map((r) => r.user_id),
          ),
      )
      const names = new Map(profiles.map((p) => [p.user_id, p.display_name]))
      return rows.map((r) => ({
        userId: r.user_id,
        name: names.get(r.user_id) ?? 'Member',
        role: r.role as Role,
        joinedAt: r.joined_at,
      }))
    },
    async openInvitations(householdId: string): Promise<Invitation[]> {
      const rows = await run(
        db
          .from('invitations')
          .select('id, label, role, expires_at')
          .eq('household_id', householdId)
          .is('accepted_at', null)
          .is('revoked_at', null)
          .gt('expires_at', new Date().toISOString())
          .order('created_at'),
      )
      return rows.map((r) => ({
        id: r.id,
        label: r.label,
        role: r.role as MemberRole,
        expiresAt: r.expires_at,
      }))
    },
    async displayName(userId: string): Promise<string> {
      const rows = await run(db.from('profiles').select('display_name').eq('user_id', userId))
      return rows[0]?.display_name ?? ''
    },
    async setDisplayName(userId: string, name: string): Promise<void> {
      await run(db.from('profiles').update({ display_name: name }).eq('user_id', userId))
    },
    async updateHousehold(id: string, h: Household): Promise<void> {
      const rows = await run(
        db
          .from('households')
          .update({
            name: h.name,
            base_currency: h.currency,
            time_zone: h.timeZone,
            financial_year_start_month: h.yearStart,
          })
          .eq('id', id)
          .select('id'),
      )
      // The database hides rows a person may not edit instead of raising an error.
      if (rows.length === 0) throw new AppError('forbidden')
    },
    create: (h: Household) =>
      run(
        db.rpc('create_household', {
          p_name: h.name,
          p_currency: h.currency,
          p_time_zone: h.timeZone,
          p_year_start: h.yearStart,
        }),
      ),
    invite: (householdId: string, label: string, role: MemberRole) =>
      run(db.rpc('create_invitation', { p_household: householdId, p_label: label, p_role: role })),
    revokeInvitation: (id: string) => run(db.rpc('revoke_invitation', { p_invitation: id })),
    async previewInvitation(token: string) {
      const [row] = await run(db.rpc('preview_invitation', { p_token: token }))
      return row
        ? { household: row.household_name, invitedBy: row.invited_by, role: row.role as MemberRole }
        : null
    },
    acceptInvitation: (token: string) => run(db.rpc('accept_invitation', { p_token: token })),
    changeRole: (householdId: string, userId: string, role: MemberRole) =>
      run(db.rpc('change_member_role', { p_household: householdId, p_user: userId, p_role: role })),
    remove: (householdId: string, userId: string) =>
      run(db.rpc('remove_member', { p_household: householdId, p_user: userId })),
    leave: (householdId: string) => run(db.rpc('leave_household', { p_household: householdId })),
    transferOwnership: (householdId: string, userId: string) =>
      run(db.rpc('transfer_ownership', { p_household: householdId, p_user: userId })),
  }
}
export type HouseholdApi = ReturnType<typeof householdApi>
