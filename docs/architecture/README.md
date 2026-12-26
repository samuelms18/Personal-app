# MyLife OS: architecture and plan for review

**Status:** approved 26 December 2026. Milestone 0 is built for the web; see [progress](06-roadmap.md#64-progress).

## Summary

- One TypeScript codebase, on Supabase's free plan in Mumbai.
- **Nothing costs money.** The first iPhone version is the web app, installed on the Home Screen. A native Expo app can follow without rework.
- Privacy is enforced in the database through one shared record registry, so no module can forget the rule.
- Money lives in one balanced ledger, which makes double-counting structurally impossible.
- Eleven milestones. Your family can start using it after the third (M2).

## Decisions

| # | Decision | Outcome |
|---|---|---|
| 1 | Client stack | **Decided:** Expo for iOS + React for web. Web first, because of decision 3 |
| 2 | Data when someone leaves | **Decided:** household records stay; private ones are exported, then deleted after 30 days |
| 3 | Budget | **Decided:** zero. See [free-plan limits](07-risks-and-gaps.md#72-running-at-no-cost) |
| 4 | Repository visibility | **Open.** Recommend private |
| 5 | Offline on web | Open until M1. Now matters more, since the web app is also the iPhone app |
| 6 | Rental management | Open until M5 |
| 7 | AI assistant | Open until M9. AI providers charge per use, so it is optional |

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

These were read through search summaries rather than in full. Apple free-account limits: [Choosing a membership](https://developer.apple.com/support/compare-memberships/).
