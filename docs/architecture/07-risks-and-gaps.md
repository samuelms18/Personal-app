# 7. Risks and missing requirements

## 7.1 Risks

| # | Risk | Likelihood | Impact | Response |
|---|---|---|---|---|
| 1 | **Scope.** Ten modules on two platforms is several products | High | High | Release after M2; approve each milestone; stop at any point with something useful |
| 2 | Private data shown to the wrong family member | Medium | Severe | One policy in one place; permission tests required in CI |
| 3 | Sync loses or duplicates data | Medium | Severe | Built from M1, simulated-device tests, conflicts always visible |
| 4 | Backend domain blocked again in India | Medium | High | Own domain from day one; offline support; tested re-routing |
| 5 | Wrong financial figures | Medium | High | Balanced ledger, randomised tests, hand-checked examples, reconciliation |
| 6 | Public repository exposes a secret or design detail | Medium | High | Make it private; secret scanning |
| 7 | Locked files lost with a forgotten passphrase | Medium | High | Recovery key that must be confirmed; Standard is the default |
| 8 | Browser clears offline data | High | Medium | Limited offline web in the first release; unsynced count always visible |
| 9 | Passkeys: Supabase support is still experimental | High | Low | Password and TOTP first; passkeys when stable |
| 10 | AI cost, errors or hostile text in documents | Medium | Medium | Read and propose only; limits; database does the maths |
| 11 | App Store review (health data, account deletion, sign-in options) | Medium | Medium | Checked at M1 and M8, not at submission |
| 12 | Reliance on one maintainer and one vendor | Medium | Medium | Plain Postgres, migrations in the repository, independent encrypted backups |

## 7.2 Running costs

| Item | Cost | Needed |
|---|---|---|
| Supabase Free | $0 | Development. Idle projects pause after a week and there are no backups, so it is unsuitable for real family data |
| Supabase Pro | From $25 a month | From the first real data (end of M2). Daily backups kept 7 days |
| Point-in-time recovery | From $100 a month | Not recommended at family scale; use daily backups plus our own export |
| Apple Developer Program | $99 a year | Push notifications and TestFlight, so by M2 |
| Domain, email, custom-domain add-on, AI usage | Varies | Confirm prices when we reach them |

## 7.3 Missing or unclear in the PRD

Each has a proposed default. Unless you object, the default stands.

| Gap | Proposed default |
|---|---|
| Children and parents without logins | `people` profiles, managed by adults. No child accounts in the first release |
| Someone leaves the family space | Household records stay; private ones are exported, then deleted after 30 days |
| Owner dies or loses access | Owner may name a successor, who can request ownership after a waiting period and notices. Never reveals private records |
| Can the family owner see private records? | No, and nobody can override it in the app |
| Can shared records be edited? | View only by default; the record owner can allow editing |
| "Read-only can view explicitly shared records" | Includes both household-shared and individually shared records |
| More than one household per person | Supported in the data; a switcher appears only if needed |
| Joint account with a surprise purchase | Transactions on shared accounts are always visible; use a private account |
| Financial year | April to March, configurable |
| Foreign currency | Rate entered by hand; no live rates in the first release |
| Bank data | Manual and CSV only. No reading of SMS or email |
| Attachment limits | 25 MB a file, 5 GB a household; PDF, JPEG, PNG, HEIC |
| Deleted items | 30 days in Trash |
| Android | Not planned. Stack option A leaves it open |
| Home and Lock Screen widgets, Siri | Not in the PRD. Candidates after M4 |
| Languages | English first; text kept in translation files |
| Support and account recovery | Written process needed before real use |
| Success measures | Suggested: repeat expense under 10 seconds; no unresolved sync errors; two or more members active weekly |

## 7.4 Privacy law

India's DPDP Act excludes personal data an individual processes for personal or domestic purposes. Family-only use therefore probably falls outside it, but that is an interpretation, not advice. The position changes if you open the app to other families, or store tenants' data for a rental business, where consent duties and special rules for children's data may apply. Get legal advice before either step.
