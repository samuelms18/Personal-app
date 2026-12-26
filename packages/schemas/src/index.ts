import { z } from 'zod'

/** Input rules shared by every client. The database enforces the same limits independently. */

const name = (label: string) =>
  z.string().trim().min(1, `Enter ${label}.`).max(60, 'Use 60 characters or fewer.')

export const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.'))
export const newPassword = z
  .string()
  .min(10, 'Use at least 10 characters.')
  .refine((p) => new TextEncoder().encode(p).length <= 72, 'Use a shorter password.')

export const signUp = z.object({ displayName: name('your name'), email, password: newPassword })
export const signIn = z.object({ email, password: z.string().min(1, 'Enter your password.') })
export const totpCode = z
  .string()
  .transform((s) => s.replace(/\s/g, ''))
  .pipe(z.string().regex(/^\d{6}$/, 'Enter the 6-digit code.'))

export const memberRoles = ['admin', 'member', 'read_only'] as const
export type MemberRole = (typeof memberRoles)[number]
export type Role = MemberRole | 'owner'

export const household = z.object({
  name: name('a name'),
  currency: z.string().regex(/^[A-Z]{3}$/, 'Choose a currency.'),
  timeZone: z.string().min(1, 'Choose a time zone.'),
  yearStart: z.coerce.number().int().min(1).max(12),
})
export type Household = z.output<typeof household>
export const invitation = z.object({ label: name('their name'), role: z.enum(memberRoles) })
export const profile = z.object({ displayName: name('your name') })

export type FieldErrors = Record<string, string>

/** Parses a form and returns either clean data or one message per field. */
export function parseForm<S extends z.ZodType>(
  schema: S,
  form: FormData,
): { ok: true; data: z.output<S> } | { ok: false; errors: FieldErrors } {
  const result = schema.safeParse(Object.fromEntries(form))
  if (result.success) return { ok: true, data: result.data }
  const errors: FieldErrors = {}
  for (const issue of result.error.issues) errors[String(issue.path[0])] ??= issue.message
  return { ok: false, errors }
}
