import { type Member, toAppError } from '@mylife/api'
import { invitation, type MemberRole, memberRoles } from '@mylife/schemas'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api, useMembership, useUser } from '../app/session'
import { PageTitle } from '../app/shell'
import { useForm } from '../app/use-form'
import {
  Avatar,
  Badge,
  Button,
  Card,
  Dialog,
  Field,
  LoadError,
  Notice,
  Row,
  Section,
  Select,
  Skeleton,
  useToast,
} from '../ui'
import { roleHelp, roleLabel } from './roles'

const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' })

export function FamilyScreen() {
  const me = useUser()
  const { householdId, role } = useMembership()
  const manages = role === 'owner' || role === 'admin'
  const members = useQuery({ queryKey: ['members', householdId], queryFn: () => api.members(householdId) })
  const [open, setOpen] = useState<{ kind: 'invite' } | { kind: 'member'; member: Member } | null>(null)
  const canManage = (m: Member) =>
    m.userId !== me.id && m.role !== 'owner' && (role === 'owner' || (role === 'admin' && m.role !== 'admin'))

  return (
    <div className="flex flex-col gap-8">
      <PageTitle>Family</PageTitle>
      <Section
        title="Members"
        action={manages && <Button onClick={() => setOpen({ kind: 'invite' })}>Invite</Button>}
      >
        {members.isPending && <Skeleton rows={2} />}
        {members.isError && <LoadError retry={() => members.refetch()} />}
        {members.data && (
          <Card>
            {members.data.map((m) => (
              <Row
                key={m.userId}
                leading={<Avatar name={m.name} />}
                title={m.userId === me.id ? `${m.name} (you)` : m.name}
                detail={`Joined ${date.format(new Date(m.joinedAt))}`}
              >
                <Badge>{roleLabel[m.role]}</Badge>
                {canManage(m) && (
                  <Button
                    variant="plain"
                    aria-label={`Manage ${m.name}`}
                    onClick={() => setOpen({ kind: 'member', member: m })}
                  >
                    Manage
                  </Button>
                )}
              </Row>
            ))}
          </Card>
        )}
      </Section>
      {manages && <Invitations householdId={householdId} />}
      <p className="text-callout text-text-secondary">
        Being in the family doesn't open anyone's private records. Not even to the owner.
      </p>
      {open?.kind === 'invite' && <InviteDialog onClose={() => setOpen(null)} />}
      {open?.kind === 'member' && <MemberDialog member={open.member} onClose={() => setOpen(null)} />}
    </div>
  )
}

function Invitations({ householdId }: { householdId: string }) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const queryKey = ['invitations', householdId]
  const invitations = useQuery({ queryKey, queryFn: () => api.openInvitations(householdId) })
  const cancel = useMutation({
    mutationFn: (id: string) => api.revokeInvitation(id),
    onSuccess: () => toast('Invitation cancelled. The link no longer works.'),
    onError: (e) => toast(toAppError(e).message),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  })
  if (invitations.isError) return <LoadError retry={() => invitations.refetch()} />
  if (!invitations.data?.length) return null
  return (
    <Section title="Waiting to join">
      <Card>
        {invitations.data.map((i) => (
          <Row
            key={i.id}
            leading={<Avatar name={i.label} />}
            title={i.label}
            detail={`${roleLabel[i.role]} · link works until ${date.format(new Date(i.expiresAt))}`}
          >
            <Button
              variant="plain"
              aria-label={`Cancel invitation for ${i.label}`}
              busy={cancel.isPending && cancel.variables === i.id}
              onClick={() => cancel.mutate(i.id)}
            >
              Cancel
            </Button>
          </Row>
        ))}
      </Card>
    </Section>
  )
}

function RoleSelect({ value, onChange }: { value: MemberRole; onChange: (r: MemberRole) => void }) {
  const { role } = useMembership()
  return (
    <Select
      label="Role"
      name="role"
      value={value}
      onChange={(e) => onChange(e.target.value as MemberRole)}
      hint={roleHelp[value]}
    >
      {memberRoles
        .filter((r) => r !== 'admin' || role === 'owner')
        .map((r) => (
          <option key={r} value={r}>
            {roleLabel[r]}
          </option>
        ))}
    </Select>
  )
}

function InviteDialog({ onClose }: { onClose: () => void }) {
  const { householdId, household } = useMembership()
  const queryClient = useQueryClient()
  const [role, setRole] = useState<MemberRole>('member')
  const [created, setCreated] = useState<{ label: string; link: string }>()
  const [copied, setCopied] = useState(false)
  const f = useForm(invitation, async (data) => {
    const token = await api.invite(householdId, data.label, data.role)
    setCreated({ label: data.label, link: `${window.location.origin}/join#${token}` })
    await queryClient.invalidateQueries({ queryKey: ['invitations', householdId] })
  })

  if (created) {
    const share = { title: 'MyLife OS', text: `Join ${household.name} on MyLife OS`, url: created.link }
    return (
      <Dialog title={`Send this to ${created.label}`} onClose={onClose}>
        <div className="flex flex-col gap-5">
          <Field
            label="Invitation link"
            readOnly
            value={created.link}
            onFocus={(e) => e.target.select()}
            hint="Works once, for 7 days. Anyone with this link can join, so send it privately. It won't be shown again."
          />
          <Button
            onClick={async () => {
              await navigator.clipboard.writeText(created.link)
              setCopied(true)
            }}
          >
            {copied ? 'Copied' : 'Copy link'}
          </Button>
          {'share' in navigator && (
            <Button variant="secondary" onClick={() => navigator.share(share).catch(() => {})}>
              Share…
            </Button>
          )}
        </div>
      </Dialog>
    )
  }
  return (
    <Dialog title="Invite someone" onClose={onClose}>
      <form {...f.form} className="flex flex-col gap-5">
        {f.formError && <Notice tone="error">{f.formError}</Notice>}
        <Field label="Their name" name="label" autoComplete="off" error={f.errors.label} />
        <RoleSelect value={role} onChange={setRole} />
        <Button type="submit" busy={f.busy}>
          Create link
        </Button>
      </form>
    </Dialog>
  )
}

function MemberDialog({ member, onClose }: { member: Member; onClose: () => void }) {
  const { householdId, role: myRole } = useMembership()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [role, setRole] = useState(member.role as MemberRole)
  const [confirm, setConfirm] = useState<'remove' | 'transfer' | null>(null)
  const act = useMutation({
    mutationFn: async (a: { run: () => Promise<unknown>; done: string }) => {
      await a.run()
      return a.done
    },
    onSuccess: async (done) => {
      toast(done)
      onClose()
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['members'] }),
        queryClient.invalidateQueries({ queryKey: ['membership'] }),
      ])
    },
  })
  const error = act.isError && <Notice tone="error">{toAppError(act.error).message}</Notice>

  if (confirm) {
    const remove = confirm === 'remove'
    return (
      <Dialog title={remove ? `Remove ${member.name}?` : `Make ${member.name} the owner?`} onClose={onClose}>
        <div className="flex flex-col gap-5">
          {error}
          {remove ? (
            <ul className="list-disc space-y-2 pl-5">
              <li>They lose access straight away.</li>
              <li>Records they shared with the whole household stay, and become the owner's.</li>
              <li>Their private records are not shown to anyone, and are deleted after 30 days.</li>
            </ul>
          ) : (
            <p>
              They will manage everyone, including you. You become an administrator, and only they can give
              ownership back.
            </p>
          )}
          <Button
            variant={remove ? 'destructive' : 'primary'}
            busy={act.isPending}
            onClick={() =>
              act.mutate(
                remove
                  ? { run: () => api.remove(householdId, member.userId), done: `${member.name} was removed.` }
                  : {
                      run: () => api.transferOwnership(householdId, member.userId),
                      done: `${member.name} is now the owner.`,
                    },
              )
            }
          >
            {remove ? `Remove ${member.name}` : 'Transfer ownership'}
          </Button>
          <Button variant="plain" onClick={() => setConfirm(null)}>
            Go back
          </Button>
        </div>
      </Dialog>
    )
  }
  return (
    <Dialog title={member.name} onClose={onClose}>
      <div className="flex flex-col gap-5">
        {error}
        <RoleSelect value={role} onChange={setRole} />
        <Button
          busy={act.isPending}
          disabled={role === member.role}
          onClick={() =>
            act.mutate({
              run: () => api.changeRole(householdId, member.userId, role),
              done: `${member.name} is now: ${roleLabel[role]}.`,
            })
          }
        >
          Save role
        </Button>
        <hr className="border-border" />
        {myRole === 'owner' && (
          <Button variant="secondary" onClick={() => setConfirm('transfer')}>
            Make owner…
          </Button>
        )}
        <Button variant="destructive" onClick={() => setConfirm('remove')}>
          Remove from household…
        </Button>
      </div>
    </Dialog>
  )
}
