# 1. System architecture

## 1.1 Repository audit

| Item | Finding |
|---|---|
| Code, dependencies, conventions | None. The repository was created on 26 Dec 2026 and has no commits or branches. |
| Consequence | Nothing to preserve or migrate. The stack is a free choice, so the PRD's suggestion is evaluated on its merits below. |
| Visibility | **Public.** Everything pushed, including migrations and security rules, can be read by anyone. Recommend making it private before Milestone 0. |
| Missing foundations | No README, licence, `.gitignore`, CI, tests or branch protection. All are in Milestone 0. |

## 1.2 Client stack: the main decision

The PRD suggests Flutter for iOS and React for web, and asks for that to be validated. The hard part of this product is not drawing screens. It is ledger maths, recurrence rules, permissions, the offline queue and conflict handling, and that logic must behave **identically** on both clients.

| | A. Expo (React Native) + React web | B. Flutter iOS + React web (PRD) | C. Flutter for both |
|---|---|---|---|
| Languages | TypeScript throughout, including server functions | Dart and TypeScript | Dart, plus TypeScript on the server |
| Domain and sync logic | Written and tested once | Written twice, kept in step by hand | Written once |
| iOS feel | Real native tabs, sheets and navigation | Flutter-drawn imitation of iOS controls | Same as B |
| Web quality | Normal DOM: accessibility, text selection, find-in-page | Same as A | Canvas-rendered; weaker for a text- and form-heavy app |
| Main cost | Some native modules (HealthKit, widgets) need Swift | Every rule and every bug fix done twice | Web experience |

**Recommendation: A.** It satisfies the PRD's own principle of "shared domain definitions and API contracts across clients", which B can only approximate. Screens are still designed separately for each platform; only logic and design tokens are shared. If you prefer Flutter, everything else in this plan still holds, but the shared packages must be written a second time in Dart, with shared JSON test cases to catch drift.

**Zero-budget update.** Option A was approved, with no money to spend. The web app is built first and installed on iPhones from Safari; the Expo app follows only if an Apple membership becomes worthwhile. Where this document mentions paid services or the iOS app, [free-plan limits](07-risks-and-gaps.md#72-running-at-no-cost) takes precedence.

## 1.3 System overview

```mermaid
flowchart TB
  subgraph Clients
    IOS["iOS app<br/>Expo / React Native"]
    WEB["Web app<br/>React + Vite"]
    SH["Shared TypeScript packages<br/>domain · sync · api · tokens"]
    IOS --- SH
    WEB --- SH
  end
  LDB[("On-device database<br/>iOS: SQLite + SQLCipher<br/>Web: IndexedDB")]
  SH --- LDB
  subgraph Backend["Supabase, Mumbai, behind our own domain"]
    AUTH[Auth]
    API["Postgres API + RPC functions"]
    PG[("PostgreSQL<br/>RLS on every table")]
    ST[("Private storage")]
    EF["Edge Functions"]
    CRON["Scheduler"]
  end
  SH -->|HTTPS + user token| AUTH
  SH --> API --> PG
  SH -->|short-lived signed URLs| ST
  SH --> EF
  EF -->|"as the user; admin key only in background jobs"| API
  CRON --> EF
  EF --> APNS[APNs / web push / email]
  EF --> LLM[AI provider]
```

| Layer | Choice | Reason |
|---|---|---|
| Monorepo | pnpm workspaces + Turborepo | One pull request can change schema, logic and both clients together |
| iOS | Expo (SDK 58 is current), Expo Router, `expo-sqlite` with SQLCipher | Native tabs, encrypted local database, cloud builds without owning a Mac |
| Web | React, Vite, TanStack Router and Query, Tailwind | The app sits behind a login, so server rendering adds cost without benefit |
| Backend | Supabase: Postgres, Auth, Storage, Edge Functions | Row Level Security is the core of the privacy model; region is available in Mumbai |
| Validation | Zod schemas shared by clients and Edge Functions; database constraints as the final authority | Same error for the same mistake everywhere |
| Money | `numeric(19,4)` in Postgres, decimal strings over the wire, a decimal library on clients | Postgres numerics sent as JSON numbers lose precision in JavaScript, so APIs return them as text |

**Use our own domain from the first build.** India ordered ISPs to block Supabase's domains from about 24 February to 3–4 March 2026. Apps calling `*.supabase.co` stopped working on affected networks. Clients will only ever know `api.<your-domain>`, so traffic can be re-routed without an App Store release. Offline support is the second line of defence. Supabase's custom domain is a paid add-on; a small reverse proxy is the alternative.

## 1.4 Repository structure

```text
apps/
  ios/                 Expo app: screens, native modules
  web/                 React app: screens
packages/
  domain/              Pure logic: ledger, EMI, XIRR, mileage, recurrence, permissions
  schemas/             Zod input schemas + generated database types
  sync/                Outbox, pull cursor, conflict rules; storage adapters per platform
  api/                 Typed client for RPC functions and storage
  tokens/              Design tokens → Tailwind theme + React Native theme
  config/              Shared lint, TypeScript and test settings
supabase/
  migrations/          Versioned SQL, one or more per milestone
  functions/           Edge Functions
  tests/               Database permission and integrity tests
docs/
```

Rules, enforced by lint: `domain` imports nothing from the app; screens never call Supabase directly; a module never imports another module's internals.

## 1.5 Module boundaries

```mermaid
flowchart LR
  subgraph Platform
    ID[Identity + households]
    REG[Record registry + sharing]
    REM[Reminders + notifications]
    ATT[Attachments]
    TAG[Tags + search]
    SYNC[Sync]
  end
  FIN[Finance ledger] --> Platform
  WEALTH[Investments] --> FIN
  SUBS[Subscriptions] --> FIN
  GAR[Garage] --> FIN
  HOME[Home] --> FIN
  TRAVEL[Travel] --> FIN
  RENT[Rental extension] --> HOME
  PLAN[Planner] --> Platform
  HEALTH[Health] --> Platform
  VAULT[Vault + notes] --> Platform
  DASH[Dashboard + Insights] --> FIN & PLAN & GAR & SUBS & TRAVEL
  AI[AI assistant] -->|public module functions only| DASH
```

Two rules keep ten modules feeling like one product:

1. **Money lives only in the ledger.** Fuel, services, renewals, utility bills and trip costs point to a ledger transaction. No module stores its own spending total, so nothing can be counted twice.
2. **Dates that need attention live only in Reminders.** Modules register due dates; Planner, dashboard and notifications read from that one place.

## 1.6 API and services

Reads go through the auto-generated Postgres API and views, always filtered by RLS. Writes that touch more than one row, and every financial write, go through a database function so they succeed or fail as a unit.

| Function | Purpose | Notes |
|---|---|---|
| `create_household`, `invite_member`, `accept_invitation`, `change_role`, `remove_member`, `transfer_ownership` | Household lifecycle | Invitations are single-use, expire in 7 days and are stored hashed |
| `set_record_sharing` | Change visibility and shares | Record owner only; returns a preview count when sharing an account |
| `create_/update_/void_transaction` | Ledger writes | Must balance; void keeps history |
| `reconcile_account` | Lock a period against a statement balance | Later edits need an explicit unlock |
| `apply_operations` | Offline queue upload | Each operation is idempotent and reports its own result |
| `pull_changes` | Incremental download | Cursor described in 1.7 |
| Edge: `create-upload`, `create-download` | Signed file URLs | Checks type, size and permission; links live 60 seconds |
| Edge: `dispatch-notifications` | Send due reminders | Runs every minute from the scheduler |
| Edge: `assistant` | AI conversation | 1.9 |
| Edge: `export`, `delete-account` | Data portability | Require recent re-authentication |

Every write returns one of `applied`, `conflict`, `validation_error`, `forbidden`, `not_found` or `rate_limited`, with a stable code, a field name where relevant and a request ID. Messages never contain record contents. A forbidden record and a missing record look identical to the caller.

## 1.7 Offline and synchronisation

- The UI reads the on-device database first, then refreshes.
- Every create or edit is saved locally and queued as an operation with a unique ID and the version it was based on.
- Upload is idempotent: a retried operation returns its original result.
- Download uses a cursor on the database transaction ID and stops below the oldest transaction still in progress. Timestamp or sequence cursors can silently skip a slow commit. **Tested in the prototype.**
- When access is revoked, the server sends an access event and the device purges the record. A device that stays offline keeps its copy until it reconnects; this is unavoidable and will be stated in the sharing screen.
- Restoring or moving the database resets transaction IDs, so cursors also carry an epoch number. A new epoch forces a full resync.

| Data | When both sides changed |
|---|---|
| Transactions, accounts, loans, investments, rent | Always ask. Show both versions. Never merge. |
| Documents | Keep both as separate versions |
| Notes | Keep both; offer side-by-side merge |
| Tasks, trips, vehicles, subscriptions | Merge when different fields changed; ask when the same field changed |
| Habit ticks, water, checklist items | Merge as a union; one entry per habit per day |
| Preferences, dashboard layout | Latest wins |

**Platform difference to agree on:** iOS gets full offline create and edit. The first web release gets cached reading plus offline Quick Add, because browsers can evict stored data and may be shared computers. The web app has a "this is a shared computer" option that stores nothing. Signing out wipes local data, after a warning if anything is unsynced.

## 1.8 Notifications

```mermaid
flowchart LR
  M[Module sets due date] --> R[Reminder rule] --> O["Occurrence<br/>unique per rule + time"]
  O --> D["Delivery<br/>unique per occurrence + user + channel"]
  D --> Q{Quiet hours?} -->|no| S[Send] --> L[Record result, retry with backoff]
  Q -->|yes| W[Hold until quiet hours end]
```

- Rules store local time and time zone, so "9 am" stays 9 am while travelling or across daylight saving.
- Uniqueness is a database constraint, not application logic. That is what makes "scheduled once" true.
- iOS also schedules near-term reminders locally so they fire without a connection. Preventing a push and a local copy from both appearing needs a short device test in Milestone 2.
- Lock-screen text is generic by default ("A bill is due tomorrow"). Amounts and names are opt-in.

## 1.9 AI assistant

```mermaid
sequenceDiagram
  participant U as User
  participant F as assistant function
  participant D as Database (as the user)
  participant P as AI provider
  U->>F: "Record ₹500 of fuel for my car"
  F->>D: Which modules has this user allowed?
  F->>P: Message + tools for allowed modules only
  P->>F: propose_fuel_entry(…)
  F->>D: Save proposal (nothing changed yet)
  F->>U: Preview card
  U->>D: Confirm → the normal write function
```

- Tools run with the **user's own token**, so the database enforces permissions even if the model misbehaves.
- The model can only read and propose. It has no tool that commits, deletes or pays.
- Text inside documents and notes is treated as untrusted. Because of the rule above, a malicious document cannot cause a change without the user confirming it.
- Totals come from database queries, not model arithmetic. Each answer shows its date range and links to its source records.
- Health and Vault are off by default and enabled per module. Locked Vault files are never available to AI.
- The provider sits behind one internal interface. Limits per user and per household cap cost.

## 1.10 Security

| Threat | Control |
|---|---|
| Family member reads another's private record | RLS from one registry policy; automated permission tests on every table in CI |
| Private data leaks through totals, search or AI | All of them run as the user, so hidden records never enter the calculation |
| Lost or stolen phone | Encrypted local database with key in the Keychain; optional Face ID lock; remote session revocation |
| Stolen password | TOTP MFA; passkeys when Supabase support leaves its experimental stage |
| Leaked storage link | Private buckets, 60-second links, access re-checked for each link |
| Leaked admin key | Never in clients; only the few functions that need it; CI secret scanning |
| Privilege escalation via roles | Role changes only through checked functions; exactly one owner enforced by the database |
| Data loss | Daily backups plus an independent encrypted export; restore drill before launch |

Supabase MFA does not provide recovery codes, so users enrol a second authenticator and we define an account-recovery process.

**Be honest with the family about limits.** Household roles, including the Family Owner, cannot see private records in the app. Whoever administers the Supabase project technically can read anything that is not client-side encrypted. Only Locked Vault items ([2.6](02-database.md#26-vault-protection-levels)) are protected from that person.

Environments: `local` (Supabase CLI), `staging` (demo data only) and `production`. Real data never leaves production. Error reports carry IDs and codes, never record contents.
