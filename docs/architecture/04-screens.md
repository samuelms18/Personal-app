# 4. Screen inventory

**Form:** S = full screen, H = sheet on iPhone and dialog on web, W = web panel. **M** = milestone in the [roadmap](06-roadmap.md). Create and edit share one form unless stated. Wireframes for each milestone are reviewed before it is built.

Every screen handles: loading (skeleton of the real layout), empty, error with retry, offline, no permission, and unsynced items. The table notes only what is specific.

**Total: 122 screens and sheets, plus 6 for the optional rental extension.**

## Access and setup

| ID | Screen | Form | Purpose | Main action | Specific states | M |
|---|---|---|---|---|---|---|
| A1 | Launch | S | Restore session, unlock with Face ID | Unlock | Failed Face ID falls back to passcode | 0 |
| A2 | Welcome | S | Explain the product, choose sign in or up | Get started | – | 0 |
| A3 | Sign up | S | Create an account | Create account | Email in use shows the same message as success | 0 |
| A4 | Sign in | S | Password, Apple or passkey when stable | Sign in | Too many attempts | 0 |
| A5 | Verify email | S | Confirm address | Open email app | Link expired | 0 |
| A6 | Reset password | S | Request and set new password | Send link | – | 0 |
| A7 | MFA challenge | S | Enter code | Verify | Lost authenticator | 0 |
| A8 | MFA setup | S | Enrol two authenticators | Turn on | Only one enrolled | 0 |
| A9 | Household setup | S | Name, currency, time zone, financial year | Continue | Resume if interrupted | 0 |
| A10 | Choose focus | S | Order Home by interest | Continue | Skippable | 1 |
| A11 | Accept invitation | S | Show inviter, role, access | Join | Expired, used, wrong account | 0 |

## Shared and global

| ID | Screen | Form | Purpose | Main action | Specific states | M |
|---|---|---|---|---|---|---|
| G1 | Quick Add | H | Create any record fast | Save | Draft kept, duplicate warning | 1 |
| G2 | Search | S | Find any permitted record | Open result | No results: suggest filters | 1 |
| G3 | Notifications | S | Everything due or changed | Open, snooze, dismiss | All caught up | 1 |
| G4 | Sharing | H | Set Private, Selected or Family | Apply | Account sharing shows history count | 1 |
| G5 | Attachment viewer | S | Preview image or PDF | Share or download | Unsupported type | 2 |
| G6 | Scan or upload | H | Camera, photos or files | Attach | Too large, upload paused | 2 |
| G7 | Record history | H | Who changed what | Restore version | – | 2 |
| G8 | Record links and comments | H | Connect and discuss records | Add | – | 4 |
| G9 | Sync status | S | Unsynced and failed changes | Retry | Everything synced | 1 |
| G10 | Resolve conflict | S | Compare two versions | Keep chosen version | – | 2 |
| G11 | Trash | S | Restore within 30 days | Restore | Empty | 1 |
| G12 | Not found | S | Missing or not permitted | Go Home | Same text for both causes | 0 |

## Home and Insights

| ID | Screen | Form | Purpose | Main action | Specific states | M |
|---|---|---|---|---|---|---|
| H1 | Home | S | Today, on track, coming up | Act on an item | First-run suggestions | 1 |
| H2 | Customise Home | H | Reorder, hide, configure widgets | Done | – | 1 |
| H3 | Insights overview | S | Key trends by area | Open report | Needs one month of data | 3 |
| H4 | Report detail | S | Chart, breakdown, records behind it | Change range | No data in range | 3 |
| H5 | Export centre | S | Create and download exports | Create export | Preparing, expired | 3 |

## Finance

| ID | Screen | Form | Purpose | Main action | Specific states | M |
|---|---|---|---|---|---|---|
| F1 | Finance overview | S | Month, accounts, budgets, bills | Add transaction | Add first account | 2 |
| F2 | Accounts | S | Balances by type | Add account | – | 2 |
| F3 | Account detail | S | Balance and transactions | Add transaction | – | 2 |
| F4 | Account form | H | Type, currency, opening balance | Save | – | 2 |
| F5 | Reconcile | S | Match against statement | Finish | Difference remaining | 2 |
| F6 | Transactions | S | Filter, sort, save view | Add | No matches | 2 |
| F7 | Transaction detail | S | Lines, receipt, history | Edit | Void, reconciled | 2 |
| F8 | Transaction form | H | Expense, income, transfer, split | Save | Split does not add up | 2 |
| F9 | Import CSV | S | Map columns, review, import | Import | Duplicates and bad rows | 3 |
| F10 | Categories | S | Organise, merge, archive | Add category | – | 2 |
| F11 | Budgets | S | Progress this period | Create budget | – | 3 |
| F12 | Budget detail | S | Limit, history, transactions | Edit limit | Over budget | 3 |
| F13 | Recurring | S | Expected income and bills | Add | – | 3 |
| F14 | Loans | S | Outstanding and next EMI | Add loan | – | 3 |
| F15 | Loan detail | S | Progress, rate, prepayments | Mark EMI paid | Overdue | 3 |
| F16 | Loan schedule | S | Every instalment | Export | – | 3 |
| F17 | Savings goals | S | Progress to target | Add goal | – | 3 |
| F18 | Goal detail | S | Contributions and pace | Add contribution | Behind pace | 3 |
| F19 | Net worth | S | Assets minus liabilities over time | Update a value | Stale valuations | 3 |

## Investments

| ID | Screen | Form | Purpose | Main action | Specific states | M |
|---|---|---|---|---|---|---|
| W1 | Portfolio | S | Invested, value, allocation | Add investment | – | 3 |
| W2 | Holding detail | S | Units, gain, transactions | Update value | Value older than 90 days | 3 |
| W3 | Holding form | H | Fields change by type | Save | – | 3 |
| W4 | Investment transaction | H | Buy, sell, contribution, payout | Save | Selling more than held | 3 |
| W5 | Valuation history | S | Values, dates and sources | Add value | – | 3 |
| W6 | Portfolio analysis | S | Return, XIRR with assumptions | Change range | Not enough data for XIRR | 3 |

## Subscriptions

| ID | Screen | Form | Purpose | Main action | Specific states | M |
|---|---|---|---|---|---|---|
| U1 | Subscriptions | S | Active, monthly and yearly cost | Add | – | 3 |
| U2 | Subscription detail | S | Plan, price history, renewals | Mark renewed | Trial ending | 3 |
| U3 | Subscription form | H | Plan, renewal, expense setting | Save | – | 3 |
| U4 | Renewal calendar | S | Renewals by month | Open | – | 3 |

## Planner

| ID | Screen | Form | Purpose | Main action | Specific states | M |
|---|---|---|---|---|---|---|
| P1 | Agenda | S | Tasks, events and due dates in order | Add | Free day | 4 |
| P2 | Calendar | S | Day, week and month | Add event | Imported events look different | 4 |
| P3 | Tasks | S | Lists, filters, assignee | Add task | – | 4 |
| P4 | Task detail | S | Subtasks, reminder, links | Complete | Edit one or all repeats | 4 |
| P5 | Event detail | S | Time, place, people | Edit | Read-only if imported | 4 |
| P6 | Goals | S | Life goals and progress | Add goal | – | 4 |
| P7 | Goal detail | S | Milestones, linked tasks | Update progress | – | 4 |
| P8 | Habits | S | Today's habits | Tick | Paused | 4 |
| P9 | Habit detail | S | Calendar, streak, schedule | Log | – | 4 |

## Garage

| ID | Screen | Form | Purpose | Main action | Specific states | M |
|---|---|---|---|---|---|---|
| V1 | Vehicles | S | Vehicles and what is due | Add vehicle | – | 5 |
| V2 | Vehicle detail | S | Odometer, due items, costs | Add fuel | – | 5 |
| V3 | Vehicle form | H | Profile, purchase, loan link | Save | – | 5 |
| V4 | Fuel log | S | Fill-ups and mileage | Add fuel | Gap in full-tank readings | 5 |
| V5 | Fuel entry | H | Odometer, litres, price | Save | Odometer lower than last | 5 |
| V6 | Service history | S | Services, parts, next due | Add service | – | 5 |
| V7 | Service entry | H | Work, parts, invoice | Save | – | 5 |
| V8 | Vehicle documents | S | Papers and expiry | Add document | Expired | 5 |
| V9 | Vehicle costs | S | Fuel, service, total cost | Change range | – | 5 |

## Home and household

| ID | Screen | Form | Purpose | Main action | Specific states | M |
|---|---|---|---|---|---|---|
| R1 | Properties | S | Homes and what is due | Add property | – | 5 |
| R2 | Property detail | S | Rooms, bills, jobs, papers | Add | – | 5 |
| R3 | Inventory | S | Items by room, warranty | Add item | – | 5 |
| R4 | Item detail | S | Warranty, manual, service | Edit | Warranty ended | 5 |
| R5 | Utility bills | S | Bills by connection, trend | Add bill | Overdue | 5 |
| R6 | Maintenance | S | Jobs, costs, status | Add job | – | 5 |
| R7 | People and contacts | S | Family, contractors, others | Add person | – | 5 |

## Travel

| ID | Screen | Form | Purpose | Main action | Specific states | M |
|---|---|---|---|---|---|---|
| T1 | Trips | S | Upcoming and past | Plan trip | – | 6 |
| T2 | Trip detail | S | Overview and countdown | Add to trip | – | 6 |
| T3 | Itinerary | S | Day by day, map links | Add item | – | 6 |
| T4 | Itinerary item | H | Transport, stay, activity | Save | Reference hidden from viewers | 6 |
| T5 | Checklists | S | To do and packing | Add | – | 6 |
| T6 | Trip budget | S | Planned and spent | Add expense | – | 6 |
| T7 | Split and settle | S | Who owes whom | Record settlement | All settled | 6 |
| T8 | Trip journal and summary | S | Photos, places, total cost | Add photo | – | 6 |

## Vault and notes

| ID | Screen | Form | Purpose | Main action | Specific states | M |
|---|---|---|---|---|---|---|
| D1 | Vault home | S | Folders, recent, expiring | Add document | Locked | 7 |
| D2 | Document list | S | Filter by type, tag, person | Add document | – | 7 |
| D3 | Document detail | S | Preview, versions, sharing | Share | Not available offline | 7 |
| D4 | Upload details | H | Type, dates, protection level | Save | Recovery key warning | 7 |
| D5 | Expiring documents | S | By date | Set reminder | – | 7 |
| D6 | Vault lock setup | S | Passphrase and recovery key | Turn on | Must confirm key is saved | 7 |
| D7 | Notes | S | Notes and tags | New note | – | 7 |
| D8 | Note editor | S | Markdown, links, attachments | Turn into task | Edited elsewhere | 7 |
| D9 | Bookmarks | S | Saved links | Add link | – | 7 |

## Health

| ID | Screen | Form | Purpose | Main action | Specific states | M |
|---|---|---|---|---|---|---|
| E1 | Health overview | S | Chosen metrics and trends | Add entry | Nothing is shared | 8 |
| E2 | Metric history | S | Trend, source, entries | Add entry | – | 8 |
| E3 | Health entry | H | Weight, water, sleep, food | Save | – | 8 |
| E4 | Workouts and sleep | S | Log and trends | Add | – | 8 |
| E5 | Apple Health connection | S | Choose each data type (iOS) | Connect | Denied: how to change it | 8 |

## Assistant and automation

| ID | Screen | Form | Purpose | Main action | Specific states | M |
|---|---|---|---|---|---|---|
| I1 | Assistant | S | Ask or prepare an action | Send | Unavailable, limit reached | 9 |
| I2 | Action preview | H | Every field before saving | Confirm | Expired, record changed | 9 |
| I3 | Conversation history | S | Reopen or delete | Delete | – | 9 |
| I4 | AI permissions | S | Allow by module | Save | All off | 9 |
| I5 | Automations | S | See, pause and edit rules | Add rule | Last run failed | 9 |
| I6 | Automation editor | S | When, if, then, with test run | Turn on | – | 9 |

## Family and settings

| ID | Screen | Form | Purpose | Main action | Specific states | M |
|---|---|---|---|---|---|---|
| S1 | More | S | Modules, family, settings | Open module | – | 1 |
| S2 | Family | S | Members and pending invitations | Invite | Only you so far | 0 |
| S3 | Member detail | S | Role and module access | Save | Remove, transfer ownership | 0 |
| S4 | Invite | H | Email, role, modules | Send invitation | – | 0 |
| S5 | Profile | S | Name, photo, language, time zone | Save | – | 1 |
| S6 | Appearance and privacy | S | Theme, hide amounts, app lock | – | – | 1 |
| S7 | Notification settings | S | Modules, channels, quiet hours | – | Notifications blocked on device | 1 |
| S8 | Security | S | Password, MFA, devices | Sign out device | – | 0 |
| S9 | Household settings | S | Currency, year, enabled modules | Save | – | 1 |
| S10 | Integrations | S | Connected services and scopes | Connect | Needs reconnecting | 8 |
| S11 | Your data | S | Export, leave, delete account | Export | 30-day grace period | 1 |
| S12 | Activity | S | Household changes you may see | Filter | – | 1 |

## Rental extension (optional)

| ID | Screen | Form | Purpose | Main action | Specific states | M |
|---|---|---|---|---|---|---|
| X1 | Rental overview | S | Occupancy, rent due | Add unit | – | 10 |
| X2 | Unit detail | S | Tenancy, meter, requests | Add tenancy | Vacant | 10 |
| X3 | Tenancy detail | S | Rent, deposit, papers | Record rent | Overdue | 10 |
| X4 | Rent collection | S | Month by unit | Record rent | – | 10 |
| X5 | Move-in and move-out | S | Inspection, deposit settlement | Complete | – | 10 |
| X6 | Rental requests | S | Repairs by unit | Add request | – | 10 |

## Standard wording

| Situation | Title | Text | Button |
|---|---|---|---|
| Offline | You're offline | Changes are saved on this device and will sync later. | – |
| Could not load | Couldn't load this | Check your connection and try again. | Try again |
| Not found or not permitted | We can't show this | It may have been removed, or it isn't shared with you. | Go Home |
| Session ended | Please sign in again | Unsynced changes are safe on this device. | Sign in |
| Conflict | This was changed elsewhere | Choose which version to keep. | Compare |
| No accounts | Start with one account | Add a bank account or cash. You enter the balance; we never connect to your bank. | Add account |
| No tasks | Nothing to do yet | Add a task or let a reminder create one. | Add task |
| No search results | No matches | Check the spelling or remove a filter. | Clear filters |
| No documents | Keep important papers here | Private to you unless you share them. | Add document |
| Assistant down | The assistant is unavailable | Everything else still works. | Try again |
