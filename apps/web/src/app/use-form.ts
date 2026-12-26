import { toAppError } from '@mylife/api'
import { type FieldErrors, parseForm } from '@mylife/schemas'
import { type FormEvent, useRef, useState } from 'react'
import type { z } from 'zod'

/** Validates, submits once at a time, and moves focus to the first problem. */
export function useForm<S extends z.ZodType>(schema: S, submit: (data: z.output<S>) => Promise<unknown>) {
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current) return
    const form = event.currentTarget
    const result = parseForm(schema, new FormData(form))
    setFormError(undefined)
    if (!result.ok) {
      setErrors(result.errors)
      form.querySelector<HTMLElement>(`[name="${Object.keys(result.errors)[0]}"]`)?.focus()
      return
    }
    setErrors({})
    inFlight.current = true
    setBusy(true)
    try {
      await submit(result.data)
    } catch (e) {
      setFormError(toAppError(e).message)
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }
  return { errors, formError, busy, form: { onSubmit, noValidate: true } }
}
