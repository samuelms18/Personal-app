import { toAppError } from '@mylife/api'
import { totpCode } from '@mylife/schemas'
import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { auth, useAuth } from '../app/session'
import { AuthLayout } from '../app/shell'
import { useForm } from '../app/use-form'
import { Button, Dialog, Field, Notice, Skeleton } from '../ui'

const schema = z.object({ code: totpCode })
const codeInput = { name: 'code', inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 7 } as const

export function MfaChallenge() {
  const { refresh } = useAuth()
  const f = useForm(schema, async ({ code }) => {
    const { data, error } = await auth.mfa.listFactors()
    if (error) throw toAppError(error)
    // Any enrolled authenticator is accepted, so a spare phone works without choosing it first.
    let last: unknown
    for (const factor of data.totp) {
      const { error } = await auth.mfa.challengeAndVerify({ factorId: factor.id, code })
      if (!error) return refresh()
      last = error
    }
    throw toAppError(last)
  })
  return (
    <AuthLayout title="Enter your code" intro="Open your authenticator app for the 6-digit code.">
      <form {...f.form} className="flex flex-col gap-5">
        {f.formError && <Notice tone="error">{f.formError}</Notice>}
        <Field label="6-digit code" {...codeInput} error={f.errors.code} />
        <Button type="submit" busy={f.busy}>
          Verify
        </Button>
      </form>
      <Button variant="plain" onClick={() => auth.signOut({ scope: 'local' })}>
        Use a different account
      </Button>
    </AuthLayout>
  )
}

export function EnrolAuthenticator({ onDone, onClose }: { onDone: () => void; onClose: () => void }) {
  const [factor, setFactor] = useState<{ id: string; qr: string; secret: string }>()
  const [error, setError] = useState<string>()
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    ;(async () => {
      // Clear abandoned attempts; they would otherwise use up the allowance.
      const { data: existing } = await auth.mfa.listFactors()
      for (const f of existing?.all ?? []) {
        if (f.status === 'unverified') await auth.mfa.unenroll({ factorId: f.id })
      }
      const { data, error } = await auth.mfa.enroll({
        factorType: 'totp',
        issuer: 'MyLife OS',
        friendlyName: `Authenticator ${new Date().toISOString()}`,
      })
      if (error) setError(toAppError(error).message)
      else setFactor({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret })
    })()
  }, [])
  const f = useForm(schema, async ({ code }) => {
    if (!factor) return
    const { error } = await auth.mfa.challengeAndVerify({ factorId: factor.id, code })
    if (error) throw toAppError(error)
    onDone()
  })
  return (
    <Dialog title="Add an authenticator" onClose={onClose}>
      {error && <Notice tone="error">{error}</Notice>}
      {!factor && !error && <Skeleton rows={1} />}
      {factor && (
        <form {...f.form} className="flex flex-col gap-5">
          <p className="text-callout text-text-secondary">
            Scan this with an authenticator app such as Apple Passwords or Google Authenticator.
          </p>
          <img
            src={factor.qr}
            alt="QR code for your authenticator app"
            className="mx-auto size-48 rounded-control bg-[#fff] p-2"
          />
          <details className="text-callout">
            <summary className="min-h-11 cursor-pointer content-center font-semibold text-accent">
              Can't scan? Enter a key instead
            </summary>
            <code data-testid="totp-secret" className="break-all">
              {factor.secret}
            </code>
          </details>
          {f.formError && <Notice tone="error">{f.formError}</Notice>}
          <Field label="6-digit code" {...codeInput} error={f.errors.code} />
          <Button type="submit" busy={f.busy}>
            Turn on
          </Button>
        </form>
      )}
    </Dialog>
  )
}
