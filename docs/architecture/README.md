# MyLife OS: architecture and plan for review

**Status:** awaiting approval. No application code exists. **Date:** 26 December 2026.

## Summary

- The repository was empty, so this is a new build.
- One TypeScript codebase for iOS (Expo) and web (React), on Supabase in Mumbai behind our own domain.
- Privacy is enforced in the database through one shared record registry, so no module can forget the rule.
- Money lives in one balanced ledger, which makes double-counting structurally impossible.
- Eleven milestones. Your family can start using it after the third (M2).

## Decisions needed

| # | Decision | Recommendation | Needed before |
|---|---|---|---|
| 1 | Client stack | Expo for iOS + React for web, instead of Flutter + React ([why](01-system-architecture.md#12-client-stack-the-main-decision)) | M0 |
| 2 | Repository visibility | Make it private | M0 |
| 3 | Hosting and budget | Supabase Mumbai; paid plan and Apple membership by M2 ([costs](07-risks-and-gaps.md#72-running-costs)) | M0 |
| 4 | Offline on web | Reading and Quick Add only at first; full offline on iOS | M1 |
| 5 | What happens to a leaving member's data | Household records stay; private ones exported, then deleted | M1 |
| 6 | Rental management | Optional last milestone | M5 |
| 7 | AI provider and data retention | Choose when we reach it | M9 |

Household sharing applies to every module, with Health and Vault never offered for sharing by default.

## Documents

| | |
|---|---|
| [1. System architecture](01-system-architecture.md) | Audit, stack, modules, API, sync, AI, security |
| [2. Database](02-database.md) | Relationships, tables, access rules, test results |
| [3. Journeys and navigation](03-journeys-and-navigation.md) | Navigation and nine user journeys |
| [4. Screens](04-screens.md) | Every screen with purpose, action and states |
| [5. Design system](05-design-system.md) | Tokens, layout, components, platform differences |
| [6. Roadmap](06-roadmap.md) | Milestones, acceptance criteria, testing |
| [7. Risks and gaps](07-risks-and-gaps.md) | Risks, costs, missing requirements |
| [Prototype](prototype/) | Runnable proof of the database design; not a migration |

## Sources checked

Supabase [regions](https://supabase.com/docs/guides/platform/regions), [pricing](https://supabase.com/pricing), [MFA](https://supabase.com/docs/guides/auth/auth-mfa) and [passkeys](https://supabase.com/docs/guides/auth/passkeys) · [Expo SDK 58](https://expo.dev/changelog/sdk-58) · [Expo SQLite](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/) · [Apple capabilities](https://developer.apple.com/help/account/reference/supported-capabilities-ios/) · India block: [TechCrunch](https://www.techcrunch.com/2026/02/27/india-disrupts-access-to-popular-developer-platform-supabase-with-blocking-order/), [restoration report](https://paidfreedroid.com/2026/03/supabase-ban-lifted-india-meity-restores-access.html) · [DPDP Act](https://www.indiacode.nic.in/bitstream/123456789/22037/2/a2023-22.pdf)

These were read through search summaries rather than in full. Re-check prices before paying for anything. The Apple fee and the Supabase custom-domain add-on are from general knowledge.
