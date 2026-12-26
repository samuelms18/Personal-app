import { toAppError } from '@mylife/api'
import { email, newPassword, signIn, signUp } from '@mylife/schemas'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { z } from 'zod'
import { api, auth, pendingInvite, useAuth } from '../app/session'
import { AuthLayout } from '../app/shell'
import { useForm } from '../app/use-form'
import { Button, buttonClass, Card, Field, LoadError, Notice, Skeleton } from '../ui'
import { roleHelp, roleLabel } from './roles'

const link = 'inline-flex min-h-11 items-center font-semibold text-accent underline-offset-4 hover:underline'

async function check<T extends { error: unknown }>(request: Promise<T>): Promise<T> {
  const result = await request
  if (result.error) throw toAppError(result.error)
  return result
}

/** After signing in, someone holding an invitation goes back to it. */
function useAfterSignIn() {
  const navigate = useNavigate()
  return () => navigate({ to: pendingInvite.get() ? '/join' : '/', replace: true })
}

export function SignIn() {
  const done = useAfterSignIn()
  const f = useForm(signIn, async (data) => {
    await check(auth.signInWithPassword(data))
    await done()
  })
  return (
    <AuthLayout title="Sign in" intro="Your family's private space.">
      <form {...f.form} className="flex flex-col gap-5">
        {f.formError && <Notice tone="error">{f.formError}</Notice>}
        <Field label="Email" name="email" type="email" autoComplete="username" error={f.errors.email} />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          error={f.errors.password}
        />
        <Button type="submit" busy={f.busy}>
          Sign in
        </Button>
      </form>
      <div className="flex flex-wrap justify-between gap-x-6">
        <Link to="/sign-up" className={link}>
          Create an account
        </Link>
        <Link to="/forgot" className={link}>
          Forgot password?
        </Link>
      </div>
    </AuthLayout>
  )
}

export function SignUp() {
  const done = useAfterSignIn()
  const f = useForm(signUp, async ({ displayName, ...credentials }) => {
    await check(auth.signUp({ ...credentials, options: { data: { display_name: displayName } } }))
    await done()
  })
  return (
    <AuthLayout title="Create your account" intro="Everything you add is private until you share it.">
      <form {...f.form} className="flex flex-col gap-5">
        {f.formError && <Notice tone="error">{f.formError}</Notice>}
        <Field
          label="Your name"
          name="displayName"
          autoComplete="name"
          hint="Your family will see this."
          error={f.errors.displayName}
        />
        <Field label="Email" name="email" type="email" autoComplete="username" error={f.errors.email} />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          hint="At least 10 characters. Three or four random words work well."
          error={f.errors.password}
        />
        <Button type="submit" busy={f.busy}>
          Create account
        </Button>
      </form>
      <Link to="/sign-in" className={link}>
        I already have an account
      </Link>
    </AuthLayout>
  )
}

export function Forgot() {
  const [sent, setSent] = useState(false)
  const f = useForm(z.object({ email }), async (data) => {
    await check(auth.resetPasswordForEmail(data.email, { redirectTo: window.location.origin }))
    setSent(true)
  })
  return (
    <AuthLayout title="Reset your password">
      {sent ? (
        <Notice tone="success" title="Check your email">
          If that address has an account, a reset link is on its way. Open it in this same browser.
        </Notice>
      ) : (
        <form {...f.form} className="flex flex-col gap-5">
          {f.formError && <Notice tone="error">{f.formError}</Notice>}
          <Field label="Email" name="email" type="email" autoComplete="username" error={f.errors.email} />
          <Button type="submit" busy={f.busy}>
            Send reset link
          </Button>
        </form>
      )}
      <Link to="/sign-in" className={link}>
        Back to sign in
      </Link>
    </AuthLayout>
  )
}

export function NewPassword() {
  const { endRecovery } = useAuth()
  const f = useForm(z.object({ password: newPassword }), async (data) => {
    await check(auth.updateUser(data))
    endRecovery()
  })
  return (
    <AuthLayout title="Choose a new password">
      <form {...f.form} className="flex flex-col gap-5">
        {f.formError && <Notice tone="error">{f.formError}</Notice>}
        <Field
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          hint="At least 10 characters."
          error={f.errors.password}
        />
        <Button type="submit" busy={f.busy}>
          Save password
        </Button>
      </form>
    </AuthLayout>
  )
}

export function Join() {
  const { state } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [token] = useState(pendingInvite.get)

  const signedIn = state.status === 'signed_in'
  const invite = useQuery({
    queryKey: ['invite', token],
    queryFn: () => api.previewInvitation(token as string),
    enabled: signedIn && token !== null,
  })
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function finish() {
    pendingInvite.clear()
    await queryClient.resetQueries({ queryKey: ['membership'] })
    await navigate({ to: '/', replace: true })
  }
  async function join() {
    setBusy(true)
    setError(undefined)
    try {
      await api.acceptInvitation(token as string)
      await finish()
    } catch (e) {
      setError(toAppError(e).message)
      setBusy(false)
    }
  }

  if (!signedIn && token) {
    return (
      <AuthLayout
        title="You've been invited"
        intro="Create an account or sign in to see who invited you. You can decide after that."
      >
        <Link to="/sign-up" className={buttonClass('primary')}>
          Create an account
        </Link>
        <Link to="/sign-in" className={buttonClass('secondary')}>
          Sign in
        </Link>
      </AuthLayout>
    )
  }
  if (token && invite.isPending) {
    return (
      <AuthLayout title="Your invitation">
        <Skeleton rows={1} />
      </AuthLayout>
    )
  }
  if (token && invite.isError) {
    return (
      <AuthLayout title="Your invitation">
        <LoadError retry={() => invite.refetch()} />
      </AuthLayout>
    )
  }
  if (!token || !invite.data) {
    return (
      <AuthLayout title="This invitation can't be used">
        <Notice>It has expired, was cancelled or was already used. Ask your family for a new link.</Notice>
        <Button variant="secondary" onClick={finish}>
          Continue
        </Button>
      </AuthLayout>
    )
  }
  const { household, invitedBy, role } = invite.data
  return (
    <AuthLayout title={`Join ${household}`} intro={`${invitedBy} invited you.`}>
      {error && <Notice tone="error">{error}</Notice>}
      <Card className="p-4">
        <p className="text-headline">{roleLabel[role]}</p>
        <p className="text-callout text-text-secondary">{roleHelp[role]}</p>
      </Card>
      <p className="text-callout text-text-secondary">
        Records you add are private. Nobody here can see them unless you share them, not even the owner.
      </p>
      <Button onClick={join} busy={busy}>
        Join
      </Button>
      <Button variant="plain" onClick={finish}>
        Not now
      </Button>
    </AuthLayout>
  )
}
