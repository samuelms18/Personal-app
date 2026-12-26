# MyLife OS

A private place for one family's money, tasks, vehicles, documents and plans.

**Now:** Milestone 0: accounts, two-step sign-in, household, invitations and roles. **Next:** Milestone 1, the core of the app. See the [plan](docs/architecture/README.md) and [how to put it online](docs/setup.md).

## Develop

Needs Node 22, pnpm and Docker.

```bash
pnpm install
pnpm db:start                                # local Supabase; prints the URL and publishable key
cp apps/web/.env.example apps/web/.env.local # paste the publishable key
pnpm dev                                     # http://127.0.0.1:5173
```

| Command                                      | Does                                                      |
| -------------------------------------------- | --------------------------------------------------------- |
| `pnpm lint` · `pnpm typecheck` · `pnpm test` | Fast checks                                               |
| `pnpm db:test`                               | Permission tests against the database                     |
| `pnpm db:reset && pnpm e2e`                  | Full journeys in a browser. **Erases the local database** |
| `pnpm db:types`                              | Regenerate types after a migration                        |
| `pnpm tokens`                                | Regenerate the theme after changing design tokens         |

## Conventions

- **Access rules live in the database.** Hiding something in the app is never the protection. New tables need RLS, grants and permission tests.
- Never edit a migration that has been applied; add another.
- Screens use `@mylife/api`, not Supabase directly.
- Colours, sizes and spacing come from `packages/tokens`.
- No real personal data in tests, issues or commits.
