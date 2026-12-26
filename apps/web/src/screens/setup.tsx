import { type FieldErrors, type Household, household } from '@mylife/schemas'
import { useQueryClient } from '@tanstack/react-query'
import { api, auth } from '../app/session'
import { AuthLayout } from '../app/shell'
import { useForm } from '../app/use-form'
import { Button, Field, Notice, Select } from '../ui'

const currencies = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD']
const currencyName = new Intl.DisplayNames('en', { type: 'currency' })
const monthName = new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' })
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
// Some browsers still report the old name, which the list may not contain.
const currentZone = zone === 'Asia/Calcutta' ? 'Asia/Kolkata' : zone
const zones = [...new Set([currentZone, 'Asia/Kolkata', ...Intl.supportedValuesOf('timeZone')])].filter(
  (z) => z !== 'Asia/Calcutta',
)

export function HouseholdFields({ errors, value }: { errors: FieldErrors; value?: Household }) {
  return (
    <>
      <Field
        label="Household name"
        name="name"
        placeholder="Our family"
        defaultValue={value?.name}
        error={errors.name}
      />
      <Select
        label="Currency"
        name="currency"
        defaultValue={value?.currency ?? 'INR'}
        error={errors.currency}
      >
        {currencies.map((c) => (
          <option key={c} value={c}>
            {currencyName.of(c)} ({c})
          </option>
        ))}
      </Select>
      <Select
        label="Time zone"
        name="timeZone"
        defaultValue={value?.timeZone ?? currentZone}
        error={errors.timeZone}
      >
        {zones.map((z) => (
          <option key={z} value={z}>
            {z.replaceAll('_', ' ')}
          </option>
        ))}
      </Select>
      <Select
        label="Financial year starts in"
        name="yearStart"
        defaultValue={value?.yearStart ?? 4}
        error={errors.yearStart}
      >
        {Array.from({ length: 12 }, (_, i) => monthName.format(new Date(Date.UTC(2026, i, 1)))).map(
          (m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ),
        )}
      </Select>
    </>
  )
}

export function SetupScreen() {
  const queryClient = useQueryClient()
  const f = useForm(household, async (data) => {
    await api.create(data)
    await queryClient.resetQueries({ queryKey: ['membership'] })
  })
  return (
    <AuthLayout
      title="Set up your household"
      intro="This is the space your family will share. You can change these later."
    >
      <form {...f.form} className="flex flex-col gap-5">
        {f.formError && <Notice tone="error">{f.formError}</Notice>}
        <HouseholdFields errors={f.errors} />
        <Button type="submit" busy={f.busy}>
          Create household
        </Button>
      </form>
      <Notice title="Joining someone else's household?">Open the invitation link they sent you.</Notice>
      <Button variant="plain" onClick={() => auth.signOut({ scope: 'local' })}>
        Sign out
      </Button>
    </AuthLayout>
  )
}
