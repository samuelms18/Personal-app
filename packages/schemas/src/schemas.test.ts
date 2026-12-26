import { expect, it } from 'vitest'
import { parseForm, signUp, totpCode } from './index.ts'

const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}

it('cleans valid input', () => {
  const r = parseForm(
    signUp,
    form({ displayName: ' Asha ', email: ' Asha@Example.com ', password: 'long enough pw' }),
  )
  expect(r).toEqual({
    ok: true,
    data: { displayName: 'Asha', email: 'asha@example.com', password: 'long enough pw' },
  })
})

it('reports one message per field', () => {
  const r = parseForm(signUp, form({ displayName: ' ', email: 'nope', password: 'short' }))
  expect(r).toEqual({
    ok: false,
    errors: {
      displayName: 'Enter your name.',
      email: 'Enter a valid email address.',
      password: 'Use at least 10 characters.',
    },
  })
})

it('counts bytes, because the server truncates passwords at 72', () => {
  expect(parseForm(signUp, form({ displayName: 'A', email: 'a@b.co', password: 'अ'.repeat(25) })).ok).toBe(
    false,
  )
})

it('accepts codes typed with a space', () => {
  expect(totpCode.parse('123 456')).toBe('123456')
  expect(totpCode.safeParse('12345').success).toBe(false)
})
