/** Turns server error codes into plain sentences. Unknown errors never leak technical detail. */
const messages: Record<string, string> = {
  forbidden: "You don't have permission to do that.",
  not_found: "It may have been removed, or it isn't shared with you.",
  household_limit: 'This app already belongs to a family. Ask them for an invitation link.',
  invitation_invalid: 'This invitation has expired or was already used. Ask for a new link.',
  already_member: 'You are already a member of this household.',
  too_many_invitations: 'There are too many open invitations. Cancel some first.',
  owner_must_transfer: 'Make someone else the owner before you leave.',
  use_transfer_ownership: "The owner's role can only change by transferring ownership.",
  invalid_time_zone: 'Choose a valid time zone.',
  // Auth service
  invalid_credentials: 'That email and password do not match.',
  user_already_exists: 'Could not create this account. If you already have one, sign in instead.',
  weak_password: 'Choose a stronger password.',
  same_password: 'Choose a password you have not used here before.',
  mfa_verification_failed: 'That code did not work. Check the time on your phone and try again.',
  over_request_rate_limit: 'Too many attempts. Wait a few minutes and try again.',
  over_email_send_rate_limit: 'Too many emails sent. Wait a while and try again.',
}

export class AppError extends Error {
  readonly code: string
  constructor(code: string) {
    super(messages[code] ?? 'Something went wrong. Please try again.')
    this.name = 'AppError'
    this.code = code
  }
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error
  const e = (typeof error === 'object' && error !== null ? error : {}) as {
    code?: string
    message?: string
    name?: string
  }
  const text = e.message ?? ''
  if (e.name === 'AuthRetryableFetchError' || /failed to fetch|networkerror|load failed/i.test(text)) {
    return new NetworkError()
  }
  for (const key of [text, e.code]) if (key && key in messages) return new AppError(key)
  if (e.code === '42501') return new AppError('forbidden')
  return new AppError('unknown')
}

export class NetworkError extends AppError {
  constructor() {
    super('network')
    this.message = "You're offline or the server can't be reached. Check your connection and try again."
  }
}
