import { toAppError } from '@mylife/api'
import { household as householdSchema, newPassword, profile } from '@mylife/schemas'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { z } from 'zod'
import { api, auth, useMembership, useUser } from '../app/session'
import { PageTitle } from '../app/shell'
import { useForm } from '../app/use-form'
import { Button, Card, Dialog, Field, LoadError, Notice, Row, Section, Skeleton, useToast } from '../ui'
import { EnrolAuthenticator } from './mfa'
import { HouseholdFields } from './setup'

const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
type Open = 'name' | 'password' | 'enrol' | 'leave' | 'household' | { removeFactor: string } | null

export function SettingsScreen() {
  const user = useUser()
  const { household, role } = useMembership()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [open, setOpen] = useState<Open>(null)
  const close = () => setOpen(null)
  const name = useQuery({ queryKey: ['name', user.id], queryFn: () => api.displayName(user.id) })
  const factors = useQuery({
    queryKey: ['factors', user.id],
    queryFn: async () => {
      const { data, error } = await auth.mfa.listFactors()
      if (error) throw toAppError(error)
      return data
    },
  })
  const reloadFactors = () => queryClient.invalidateQueries({ queryKey: ['factors'] })
  const others = useMutation({
    mutationFn: async () => {
      const { error } = await auth.signOut({ scope: 'others' })
      if (error) throw toAppError(error)
    },
    onSuccess: () => toast('Signed out everywhere else. This can take up to an hour to reach every device.'),
    onError: (e) => toast(toAppError(e).message),
  })
  const enrolled = factors.data?.totp ?? []

  return (
    <div className="flex flex-col gap-8">
      <PageTitle>Settings</PageTitle>
      <Section title="You">
        <Card>
          <Row title={name.data ?? '…'} detail={user.email}>
            <Button variant="plain" onClick={() => setOpen('name')} disabled={!name.isSuccess}>
              Edit name
            </Button>
          </Row>
        </Card>
      </Section>

      <Section title="Security">
        {factors.isPending && <Skeleton rows={1} />}
        {factors.isError && <LoadError retry={() => factors.refetch()} />}
        {factors.isSuccess && (
          <Card>
            <Row
              title="Two-step sign-in"
              detail={
                enrolled.length === 0
                  ? 'Off. A password is the only thing protecting this account.'
                  : enrolled.length === 1
                    ? 'On. Add a second device in case you lose this one. There are no recovery codes.'
                    : `On, with ${enrolled.length} authenticators.`
              }
            >
              <Button variant={enrolled.length ? 'plain' : 'secondary'} onClick={() => setOpen('enrol')}>
                {enrolled.length ? 'Add another' : 'Turn on'}
              </Button>
            </Row>
            {enrolled.map((f, i) => (
              <Row
                key={f.id}
                title={`Authenticator ${i + 1}`}
                detail={`Added ${date.format(new Date(f.created_at))}`}
              >
                <Button
                  variant="plain"
                  aria-label={`Remove authenticator ${i + 1}`}
                  onClick={() => setOpen({ removeFactor: f.id })}
                >
                  Remove
                </Button>
              </Row>
            ))}
            <Row title="Password">
              <Button variant="plain" onClick={() => setOpen('password')}>
                Change password
              </Button>
            </Row>
            <Row title="Other devices" detail="Use this if you lose a phone or signed in somewhere shared.">
              <Button variant="plain" busy={others.isPending} onClick={() => others.mutate()}>
                Sign out others
              </Button>
            </Row>
          </Card>
        )}
      </Section>

      <Section title="Household">
        <Card>
          <Row
            title={household.name}
            detail={`${household.currency} · ${household.timeZone.replaceAll('_', ' ')}`}
          >
            {(role === 'owner' || role === 'admin') && (
              <Button variant="plain" onClick={() => setOpen('household')}>
                Edit household
              </Button>
            )}
            {role !== 'owner' && (
              <Button variant="plain" onClick={() => setOpen('leave')}>
                Leave…
              </Button>
            )}
          </Row>
        </Card>
      </Section>

      <Button variant="secondary" className="self-start" onClick={() => auth.signOut({ scope: 'local' })}>
        Sign out
      </Button>

      {open === 'name' && <NameDialog current={name.data ?? ''} onClose={close} />}
      {open === 'password' && <PasswordDialog onClose={close} />}
      {open === 'household' && <HouseholdDialog onClose={close} />}
      {open === 'leave' && <LeaveDialog onClose={close} />}
      {open === 'enrol' && (
        <EnrolAuthenticator
          onClose={close}
          onDone={() => {
            close()
            reloadFactors()
            toast('Two-step sign-in is on.')
          }}
        />
      )}
      {typeof open === 'object' && open && (
        <RemoveFactorDialog
          id={open.removeFactor}
          last={enrolled.length === 1}
          onClose={close}
          onDone={() => {
            close()
            reloadFactors()
          }}
        />
      )}
    </div>
  )
}

function NameDialog({ current, onClose }: { current: string; onClose: () => void }) {
  const user = useUser()
  const queryClient = useQueryClient()
  const f = useForm(profile, async ({ displayName }) => {
    await api.setDisplayName(user.id, displayName)
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['name'] }),
      queryClient.invalidateQueries({ queryKey: ['members'] }),
    ])
    onClose()
  })
  return (
    <Dialog title="Your name" onClose={onClose}>
      <form {...f.form} className="flex flex-col gap-5">
        {f.formError && <Notice tone="error">{f.formError}</Notice>}
        <Field label="Name" name="displayName" defaultValue={current} error={f.errors.displayName} />
        <Button type="submit" busy={f.busy}>
          Save
        </Button>
      </form>
    </Dialog>
  )
}

function HouseholdDialog({ onClose }: { onClose: () => void }) {
  const { household, householdId } = useMembership()
  const queryClient = useQueryClient()
  const f = useForm(householdSchema, async (data) => {
    await api.updateHousehold(householdId, data)
    await queryClient.invalidateQueries({ queryKey: ['membership'] })
    onClose()
  })
  return (
    <Dialog title="Household" onClose={onClose}>
      <form {...f.form} className="flex flex-col gap-5">
        {f.formError && <Notice tone="error">{f.formError}</Notice>}
        <HouseholdFields errors={f.errors} value={household} />
        <Button type="submit" busy={f.busy}>
          Save
        </Button>
      </form>
    </Dialog>
  )
}

function PasswordDialog({ onClose }: { onClose: () => void }) {
  const toast = useToast()
  const f = useForm(z.object({ password: newPassword }), async (data) => {
    const { error } = await auth.updateUser(data)
    if (error) throw toAppError(error)
    toast('Password changed.')
    onClose()
  })
  return (
    <Dialog title="Change password" onClose={onClose}>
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
    </Dialog>
  )
}

function RemoveFactorDialog({
  id,
  last,
  onClose,
  onDone,
}: {
  id: string
  last: boolean
  onClose: () => void
  onDone: () => void
}) {
  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await auth.mfa.unenroll({ factorId: id })
      if (error) throw toAppError(error)
      await auth.refreshSession()
    },
    onSuccess: onDone,
  })
  return (
    <Dialog title="Remove this authenticator?" onClose={onClose}>
      <div className="flex flex-col gap-5">
        {remove.isError && <Notice tone="error">{toAppError(remove.error).message}</Notice>}
        <p>
          {last
            ? 'This turns two-step sign-in off. Only your password will protect this account.'
            : 'Its codes will stop working. Your other authenticator still works.'}
        </p>
        <Button variant="destructive" busy={remove.isPending} onClick={() => remove.mutate()}>
          Remove
        </Button>
      </div>
    </Dialog>
  )
}

function LeaveDialog({ onClose }: { onClose: () => void }) {
  const { household, householdId } = useMembership()
  const queryClient = useQueryClient()
  const leave = useMutation({
    mutationFn: () => api.leave(householdId),
    onSuccess: () => queryClient.resetQueries({ queryKey: ['membership'] }),
  })
  return (
    <Dialog title={`Leave ${household.name}?`} onClose={onClose}>
      <div className="flex flex-col gap-5">
        {leave.isError && <Notice tone="error">{toAppError(leave.error).message}</Notice>}
        <ul className="list-disc space-y-2 pl-5">
          <li>You lose access straight away and need a new invitation to return.</li>
          <li>Records you shared with the whole household stay, and become the owner's.</li>
          <li>Your private records are hidden from everyone and deleted after 30 days.</li>
        </ul>
        <Button variant="destructive" busy={leave.isPending} onClick={() => leave.mutate()}>
          Leave household
        </Button>
      </div>
    </Dialog>
  )
}
