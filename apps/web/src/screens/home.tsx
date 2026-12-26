import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { api, auth, useMembership, useUser } from '../app/session'
import { PageTitle } from '../app/shell'
import { buttonClass, Card, Row, Section } from '../ui'

export function HomeScreen() {
  const user = useUser()
  const { household, householdId, role } = useMembership()
  const members = useQuery({ queryKey: ['members', householdId], queryFn: () => api.members(householdId) })
  const factors = useQuery({
    queryKey: ['factors', user.id],
    queryFn: async () => (await auth.mfa.listFactors()).data,
  })

  const canInvite = role === 'owner' || role === 'admin'
  const steps = [
    canInvite &&
      members.data?.length === 1 && {
        title: 'Invite your family',
        detail: 'Send a link. They only see what is shared.',
        to: '/family' as const,
        action: 'Invite',
      },
    factors.data?.totp.length === 0 && {
      title: 'Protect your account',
      detail: 'Ask for a code from your phone when you sign in.',
      to: '/settings' as const,
      action: 'Set up',
    },
  ].filter((s) => s !== false && s !== undefined)

  return (
    <div className="flex flex-col gap-8">
      <div>
        <PageTitle>Home</PageTitle>
        <p className="mt-1 text-text-secondary">{household.name}</p>
      </div>
      {steps.length > 0 && (
        <Section title="Finish setting up">
          <Card>
            {steps.map((s) => (
              <Row key={s.title} title={s.title} detail={s.detail}>
                <Link to={s.to} className={buttonClass('secondary')}>
                  {s.action}
                </Link>
              </Row>
            ))}
          </Card>
        </Section>
      )}
      <Section title="Today">
        <Card className="p-6">
          <p className="text-headline">Nothing needs you yet</p>
          <p className="mt-1 text-text-secondary">
            Reminders, bills and tasks will appear here as those parts of the app are added.
          </p>
        </Card>
      </Section>
    </div>
  )
}
