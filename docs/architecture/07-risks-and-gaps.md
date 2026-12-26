# 7. Risks and missing requirements

## 7.1 Risks

| # | Risk | Likelihood | Impact | Response |
|---|---|---|---|---|
| 1 | **Scope.** Ten modules on two platforms is several products | High | High | Release after M2; approve each milestone; stop at any point with something useful |
| 2 | Private data shown to the wrong family member | Medium | Severe | One policy in one place; permission tests required in CI |
| 3 | Sync loses or duplicates data | Medium | Severe | Built from M1, simulated-device tests, conflicts always visible |
| 4 | Backend domain blocked again in India | Medium | High | Free forwarding address (7.2); offline support; tested re-routing |
| 5 | Wrong financial figures | Medium | High | Balanced ledger, randomised tests, hand-checked examples, reconciliation |
| 6 | Public repository exposes a secret or design detail | Medium | High | Make it private; secret scanning |
| 7 | Locked files lost with a forgotten passphrase | Medium | High | Recovery key that must be confirmed; Standard is the default |
| 8 | Browser clears offline data | High | Medium | Limited offline web in the first release; unsynced count always visible |
| 9 | Passkeys: Supabase support is still experimental | High | Low | Password and TOTP first; passkeys when stable |
| 10 | AI cost, errors or hostile text in documents | Medium | Medium | Read and propose only; limits; database does the maths |
| 11 | App Store review (health data, account deletion, sign-in options) | Medium | Medium | Checked at M1 and M8, not at submission |
| 12 | Reliance on one maintainer and one vendor | Medium | Medium | Plain Postgres, migrations in the repository, independent encrypted backups |
| 13 | Free plan has no backups; a mistake or closure loses everything | Medium | Severe | Own encrypted backups, restore-tested before M2 data |
| 14 | iPhone removes the web app's stored data | Medium | Medium | Server holds the truth; unsynced count always visible; persistent storage requested |

## 7.2 Running at no cost

| Need | Free choice | Limit, and how we handle it |
|---|---|---|
| Database, sign-in, files | Supabase Free | 500 MB database, 1 GB files, 5 GB transfer a month. Ample for records; photos are compressed and files capped at 5 MB |
| Idle projects pause after 7 days | – | Opening the app weekly avoids it. The backup job below also keeps it active. A paused project can be resumed by hand |
| **No backups on the free plan** | Scheduled job on GitHub, encrypted before upload | **Must exist and be restore-tested before real data goes in (M2)** |
| Web hosting | Cloudflare Pages, free `pages.dev` address | No custom domain needed |
| Supabase domain blocked in India again | Cloudflare Worker forwarding to Supabase, on a free `workers.dev` address | Added in M1. Clients read the address from configuration |
| iPhone app | Web app added to the Home Screen | No App Store. See below |
| Invitations | A link sent by WhatsApp or similar | No email service needed |
| Password-reset email | Supabase's built-in sender only reaches the project owner's team | Connect a free Gmail sender, or the owner resets it from the Supabase dashboard |
| Notifications | Web push from the installed web app | Needs a device test in M1 |
| AI assistant | None that suits private family data | Optional. Decide at M9 |

**Why not a native iPhone app now?** With a free Apple account, an installed app stops working after 7 days and must be reinstalled from a computer, on at most three devices. Push notifications need the paid programme. That is not workable for a family. Apple Health and iPhone widgets need the native app, so they wait too.

Free limits can change at any time. Because everything is plain Postgres with an independent backup, moving elsewhere stays possible.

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
| Attachment limits | 5 MB a file and 1 GB in total on the free plan; PDF, JPEG, PNG, HEIC |
| Deleted items | 30 days in Trash |
| Android | Not planned. Stack option A leaves it open |
| Home and Lock Screen widgets, Siri | Not in the PRD. Candidates after M4 |
| Languages | English first; text kept in translation files |
| Support and account recovery | Written process needed before real use |
| Success measures | Suggested: repeat expense under 10 seconds; no unresolved sync errors; two or more members active weekly |

## 7.4 Privacy law

India's DPDP Act excludes personal data an individual processes for personal or domestic purposes. Family-only use therefore probably falls outside it, but that is an interpretation, not advice. The position changes if you open the app to other families, or store tenants' data for a rental business, where consent duties and special rules for children's data may apply. Get legal advice before either step.
