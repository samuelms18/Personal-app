import type { Role } from '@mylife/schemas'

export const roleLabel: Record<Role, string> = {
  owner: 'Owner',
  admin: 'Administrator',
  member: 'Member',
  read_only: 'Read-only',
}
export const roleHelp: Record<Role, string> = {
  owner: 'Manages everyone, including administrators. Cannot see private records.',
  admin: 'Can invite and manage members. Cannot see private records.',
  member: 'Can add their own records and see what the family shares.',
  read_only: 'Can see what is shared with them, but not add or change anything.',
}
