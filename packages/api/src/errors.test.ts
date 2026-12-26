import { expect, it } from 'vitest'
import { NetworkError, toAppError } from './errors.ts'

it.each([
  [{ code: 'P0001', message: 'invitation_invalid' }, 'invitation_invalid'],
  [{ code: '42501', message: 'permission denied for table records' }, 'forbidden'],
  [{ code: 'invalid_credentials', message: 'Invalid login credentials' }, 'invalid_credentials'],
  [{ code: '23505', message: 'duplicate key value (email)=(a@b.co)' }, 'unknown'],
  [null, 'unknown'],
])('maps %j', (input, code) => {
  const e = toAppError(input)
  expect(e.code).toBe(code)
  expect(e.message).not.toMatch(/duplicate|permission denied|@/)
})

it('recognises a lost connection', () => {
  expect(toAppError(new TypeError('Failed to fetch'))).toBeInstanceOf(NetworkError)
})
