# 6. Roadmap and testing

## 6.1 Changes to the PRD's order

| Change | Why |
|---|---|
| Offline queue, versions and conflict handling move from Phase 7 to Milestones 1–2 | They shape every table and write. Adding them later means rewriting each module. Phase 7 keeps the hardening. |
| Reminders and basic push move from Phase 5 to Milestones 1–2 | EMIs and renewals are not useful without them |
| Attachments arrive in Milestone 2, before the Vault | Receipts need them |
| Finance is split into two milestones | It is the largest and riskiest phase |
| Export and account deletion are in Milestone 1, not at the end | Real family data should never be locked in |
| Rental is last and optional | It is close to a separate product |

## 6.2 Milestones

```mermaid
flowchart LR
  M0[M0 Foundation] --> M1[M1 Core shell + sync] --> M2[M2 Ledger] --> M3[M3 Planning money]
  M1 --> M4[M4 Planner]
  M2 --> M5[M5 Garage + Home]
  M2 --> M6[M6 Travel]
  M1 --> M7[M7 Vault + notes]
  M4 --> M8[M8 Health + integrations]
  M3 & M4 & M5 & M7 --> M9[M9 AI + automation]
  M9 --> L[Launch hardening]
  M5 --> M10[M10 Rental, optional]
```

Size is relative effort, not a time estimate. Each milestone ends with a working app, a summary and your approval.

| | Scope | Size | Done when |
|---|---|---|---|
| **M0 Foundation** | Monorepo, CI, environments, custom domain, sign-in, MFA, households, roles, invitations, registry and RLS, design tokens and core components | L | A household can be created and a member invited on both platforms. Permission tests cover every table and run in CI. *(PRD criterion 1)* |
| **M1 Core shell** | Navigation, Home shell, Quick Add with simple reminders, tags, search, notification centre, preferences, themes, local database and sync, sharing, trash, export and deletion | L | A private reminder is invisible to others; a shared one appears for the right people. Created offline, it syncs once and fires once. *(2, 3, 7, 8, 12)* |
| **M2 Ledger** | Accounts, transactions, transfers, splits, categories, reconcile, attachments, history, conflicts, push | L | The family can run real accounts. Transfers never change spending. Conflicts are shown, not overwritten. *(4, 5, 9)* |
| **M3 Planning money** | Budgets, recurring, loans and EMI, savings goals, net worth, investments, subscriptions, CSV import, reports, monthly rollups | XL, split in two reviews | Net worth matches a hand-checked worksheet, including an investment and a loan. *(6)* |
| **M4 Planner** | Tasks, events, goals, habits, calendar with due dates from every module | L | Repeating tasks behave correctly across time zones and edits |
| **M5 Garage and Home** | Vehicles, fuel, service, properties, inventory, bills, maintenance | L | Fuel costs appear once in finance; mileage flags incomplete data |
| **M6 Travel** | Trips, itinerary, checklists, budget, split and settle, journal | M | Balances always add up to zero; references hidden from viewers |
| **M7 Vault and notes** | Folders, versions, Locked files, expiry, notes, bookmarks, content search | L | Files stay private unless shared; revoking works; an outside review of the Locked encryption is complete *(11)* |
| **M8 Health and integrations** | Manual health, Apple Health, calendar connection | M | Works fully with every permission denied |
| **M9 AI and automation** | Assistant, consent, previews, briefing, semantic search, rules | L | Permission and injection tests pass; nothing is saved without confirmation *(10)* |
| **Launch hardening** | Security review, load and accessibility tests, restore drill, web release | M | All 12 PRD criteria pass on staging with a restore from backup proven |
| **M10 Rental** | Units, tenancies, rent, deposits | L | Approved separately |

**First useful release:** end of M2, for your family through TestFlight and the web. It covers accounts, spending, reminders and sharing. Use it for real before building M3, because that will teach us more than any further planning.

## 6.3 Milestone 0 in detail

1. Repository: private, protected `main`, monorepo, lint, types, tests, CI, secret scanning.
2. Supabase local setup, staging project, custom domain.
3. Migration 1: households, members, invitations, registry, shares, access events and policies, with tests carried over from the prototype.
4. Tokens and the first ten components on both platforms.
5. Sign-in, MFA, household setup, invitation and family screens.
6. End-to-end test: two people, two households, no leakage.

Each step is its own pull request.

## 6.4 Progress

**Milestone 0, web: complete.** Repository, automated checks, database foundation, sign-in, two-step sign-in, household setup, invitations, roles, removal and ownership transfer.

| Planned for M0 | Status |
|---|---|
| iOS app | Postponed: zero budget. Shared packages contain no web-only code |
| Custom domain | Replaced by a free forwarding address in M1 |
| Online project | Needs your free accounts; steps in [setup](../setup.md) |
| Per-module access for members | Moved to M1, when there are modules to restrict |

**Added to M1:** export for a departing member and the 30-day deletion job. Removing someone already hides their private records from everyone, but nothing deletes them yet. **Added to M2:** encrypted backups and a tested restore.

## 6.5 Testing

| Level | Tool | Covers |
|---|---|---|
| Unit | Vitest | EMI, XIRR, mileage, repeats, splits. Randomised tests: ledger always balances, splits lose no paisa |
| Database | pgTAP | Every table × every role × every visibility. CI fails if a table has no RLS or no test |
| Integration | Vitest against local Supabase | Functions, storage links, expired sessions |
| Sync | Simulated devices | Dropped connections, retries, reordering, two offline editors, revoked access |
| Web UI | Playwright + axe | Main journeys, keyboard use, both themes |
| iOS UI | Maestro | Main journeys, large text, airplane mode |
| Security | Manual + scripted | Direct API calls as the wrong user, link reuse, AI injection set |
| Recovery | Scheduled drill | Restore into an empty project, compare totals |

Coverage targets matter most where mistakes hurt: 100% of branches in ledger and permission code; no blanket target elsewhere.
