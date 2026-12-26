# 3. User journeys and navigation

## 3.1 Navigation

```mermaid
flowchart LR
  APP((MyLife OS)) --> H[Home] & I[Insights] & Q([Quick Add]) & P[Planner] & M[More]
  H --> AI[Assistant] & S[Search] & N[Notifications]
  I --> I1[Money] & I2[Net worth] & I3[Garage, trips, habits] & I4[Export]
  P --> P1[Agenda] & P2[Calendar] & P3[Tasks] & P4[Goals] & P5[Habits]
  M --> F[Finance] & W[Investments] & SU[Subscriptions] & G[Garage] & HO[Home & household] & T[Travel] & V[Vault] & NB[Notes] & HE[Health]
  M --> FA[Family] & SE[Settings]
```

| | iPhone | iPad and laptop | Large desktop |
|---|---|---|---|
| Main navigation | Tab bar with five positions | Sidebar, collapsible to icons | Sidebar with modules listed directly |
| Quick Add | Centre position opens a sheet; it is an action, not a screen | Button, plus `N` | Same |
| Detail | Pushed screen | List and detail side by side | List, detail and context panel |
| Search | Icon on every main screen | `Cmd/Ctrl K` | Same |
| Assistant | Icon on every main screen | Side panel | Side panel, can stay open |

**More** puts modules the person uses most first and hides those switched off for them. Any module can be pinned to Home. On the web, every record has its own URL; opening one without permission shows the same "not found" page as a wrong link.

**View switcher.** Home, Insights and Planner have one control: **Me** or **Family**. *Me* is everything I own, private included. *Family* is only what is shared with the household. This makes it obvious what is on screen when someone is looking over your shoulder.

## 3.2 Journeys

### J1. First-time setup (family owner)
1. Sign up with email or Apple, then verify.
2. Name the household; confirm currency (INR), time zone and financial year.
3. Choose what to start with: Money, Tasks, Vehicles, Documents. This only orders Home.
4. Add one real thing for the first choice, such as an account with its opening balance.
5. Land on Home with three setup suggestions, each dismissible.

*Edge cases:* verification email late → resend after 60 seconds; app closed midway → resumes at the same step; invited person → skips to J2. MFA is offered after the first financial account exists, when its value is clear.

### J2. Invite and join
1. Owner opens Family → Invite, enters an email, picks a role and which modules they may use.
2. The preview states: "Priya will see 12 shared records. Nothing private is included."
3. Priya opens the link, signs in and sees who invited her and what the role allows.
4. She accepts and lands on Home with an explanation of Private and Family.

*Edge cases:* expired or used link → ask for a new one; different signed-in email → explain, offer to switch account; offline → invitation waits.

### J3. Quick Add
1. Tap Quick Add. The last-used type is selected, amount field focused.
2. Enter `450`, pick a category, save. Account, date and visibility are prefilled and visible.
3. Confirmation with Undo. Offline, the item shows "Waiting to sync".

Target: a repeat expense in under 10 seconds. The visibility chip always shows **Private** or **Family**, so nobody shares by accident.

*Edge cases:* unsaved input on close → kept as a draft; likely duplicate (same amount, payee and day) → warn, allow; account removed meanwhile → ask for another.

### J4. Daily check
Home answers three questions in order: **What needs me today?** (overdue, today's tasks and events, bills due) → **Am I on track?** (month's spending against budget) → **What's coming?** (next 14 days: renewals, services, expiries, trips). Each line opens its record. Tasks can be ticked off and reminders snoozed in place.

### J5. Pay an EMI
1. A reminder arrives three days before. On the lock screen: "A payment is due soon".
2. The user pays in their bank app. MyLife OS never moves money.
3. They tap **Mark as paid**. Amount, principal and interest are prefilled from the schedule.
4. They check and confirm. One transaction updates bank, loan and interest expense.

*Edge cases:* amount differs → ask whether it is a charge, a part-prepayment or a correction; rate change → new rate period and recalculated schedule; already marked by a spouse → show theirs.

### J6. Find a document
1. Search "insurance", or open Vault → Expiring.
2. Results show title, vehicle and expiry date.
3. Face ID if Vault lock is on, then preview.
4. Share with a chosen member, for viewing only, optionally until a date.

*Edge cases:* offline and not saved → "Available when you're online"; Locked file on a new device → unlock with the vault passphrase; removed access → not found.

### J7. Resolve a conflict
1. A banner says "1 change needs your decision".
2. Both versions are shown with differences highlighted, who changed each and when.
3. The user picks one, or edits a combined version. The other stays in history.

### J8. Ask the assistant to record something
1. "Record ₹500 fuel for my car."
2. The user has two cars, so it asks which.
3. A preview card shows every field, including the ones it filled in and the visibility.
4. Confirm, edit or cancel. Nothing is saved before Confirm.

### J9. Leave the household or delete an account
1. Settings → Your data → Export, then Leave or Delete.
2. A clear list of what stays with the family and what is removed.
3. Sign in again to confirm; 30 days to change your mind.

*Edge case:* the family owner must first transfer ownership or delete the household.
