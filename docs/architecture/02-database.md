# 2. Database schema and relationships

This is a design for review; no migration exists yet. The core patterns were built and run against PostgreSQL 16 in [`prototype/`](prototype/). Exact DDL for each module ships as a migration in its milestone.

## 2.1 Central idea: one record registry

The PRD wants every record to have an owner, visibility, sharing, tags, attachments, reminders and history. Repeating that in about 50 tables means about 50 chances to get a privacy rule wrong. Instead, every shareable thing has one row in `records`, and its module table shares the same ID.

```mermaid
erDiagram
  households ||--o{ household_members : has
  households ||--o{ people : knows
  households ||--o{ records : contains
  records ||--o{ record_shares : "shared with"
  records ||--o| accounts : is
  records ||--o| transactions : is
  records ||--o| tasks : is
  records ||--o| vehicles : is
  records ||--o| documents : is
  records ||--o{ record_tags : tagged
  records ||--o{ attachments : has
  records ||--o{ reminders : triggers
  records ||--o{ record_links : "relates to"
  records ||--o{ record_revisions : history
  records ||--o{ comments : discussed
```

- **Privacy is written once.** Module tables ask "can this user see the registry row?" and inherit the answer.
- **Attachments, tags, reminders and links use real foreign keys** instead of unchecked `type + id` pairs.
- **Sync and search have one feed** covering every module.
- **Cost:** one extra primary-key lookup per row. Measured below.

### `records`

| Column | Type | Rule |
|---|---|---|
| `id` | uuid | Generated on the device, so offline records keep their ID |
| `household_id` | uuid | Required, immutable |
| `record_type` | text | Must match the module table (composite foreign key) |
| `owner_user_id`, `created_by` | uuid | Required, immutable except when a member leaves |
| `visibility` | text | `private` (default), `selected`, `household` |
| `household_can_edit` | boolean | Default false: sharing gives viewing, not editing |
| `version` | integer | Increments on every edit; used to detect conflicts |
| `created_at`, `updated_at`, `deleted_at` | timestamptz | Server time, UTC |
| `change_xid` | xid8 | Sync cursor |

### Who can do what

| | Private | Selected | Household |
|---|---|---|---|
| Record owner | Full | Full | Full |
| Chosen member | – | View, or edit if granted | – |
| Other members, administrator, family owner | **Nothing** | Nothing | View, or edit if enabled |
| Read-only member | – | View if chosen | View |

Only the record owner changes sharing. Administrators manage people and settings, not other people's records.

## 2.2 Finance: a balanced ledger

Each transaction has two or more **lines** that add up to zero. A line points to an account or a category. Users never see debits and credits; they see "Expense", "Transfer" or "EMI payment".

```mermaid
erDiagram
  accounts ||--o{ transaction_lines : "moves money in"
  categories ||--o{ transaction_lines : "explains"
  transactions ||--|{ transaction_lines : "balances to zero"
  accounts ||--o| loan_details : "if loan"
  accounts ||--o| investment_details : "if investment"
  accounts ||--o{ valuations : "worth over time"
  loan_details ||--o{ loan_rate_periods : has
  loan_details ||--o{ loan_schedule : plans
  investment_details ||--o{ investment_lots : units
  accounts ||--o{ reconciliations : checked
  budgets ||--o{ budget_periods : has
  categories ||--o{ budget_periods : limits
```

| Event | Lines | Spending | Net worth |
|---|---|---|---|
| Groceries ₹500 | Bank −500, Groceries +500 | +500 | −500 |
| Transfer ₹30,000 | Bank −30,000, Joint +30,000 | 0 | 0 |
| Buy fund ₹10,000 | Bank −10,000, Fund +10,000 | 0 | 0 |
| EMI ₹25,000 | Bank −25,000, Loan +17,000, Interest +8,000 | +8,000 | −8,000 |
| Card purchase ₹900 | Card −900, Dining +900 | +900 | −900 |
| Card bill paid ₹900 | Bank −900, Card +900 | 0 | 0 |
| Opening balance | Bank +X, Opening balance −X | 0 | Starting point |

The PRD's "no double-counting" rules become properties of the structure, not things to remember.

- **Assets and liabilities are accounts.** Net worth is the sum of accounts, using the latest valuation where one exists and the ledger balance otherwise.
- **Valuation gains** are reported separately from savings.
- **Edits** create a revision. Reconciled transactions must be voided and re-entered, or explicitly unlocked.
- **Foreign currency:** each line stores its own amount and the amount in the household's base currency. Lines balance in base currency.

**Sharing rule for the ledger.** Anyone who can see an account must see all its transactions, or its balance will look wrong. The database therefore refuses a private transaction on a household account. A transfer between a private and a joint account shows the joint side only, with the other side labelled "Private account". Sharing an existing account shares its history, and the app says how many transactions that is before confirming.

## 2.3 Table catalogue

**R** = has a registry row (own visibility). **C** = child (inherits from its parent). **S** = system or per-user. All R tables have `id`, `household_id` and the generated `record_type`. Money is `numeric(19,4)` with a `char(3)` ISO 4217 currency.

### Platform (Milestones 0–1)

| Table | | Key fields |
|---|---|---|
| `profiles` | S | user_id, display_name, avatar_path, locale, time_zone, theme |
| `households` | S | name, base_currency, time_zone, financial_year_start (default April) |
| `household_members` | S | household_id, user_id, role, status, joined_at |
| `invitations` | S | email, role, token_hash, expires_at, accepted_at, revoked_at |
| `module_access` | S | household_id, user_id, module, level (`none`, `view`, `edit`) |
| `people` | S | display_name, relationship, birthday, linked_user_id: children, parents and others without a login |
| `records`, `record_shares`, `record_revisions`, `access_events` | S | See 2.1 |
| `tags`, `record_tags`, `record_links` | S | Links carry a relation, e.g. `paid_by`, `document_of`, `converted_from` |
| `attachments` | C | record_id, storage_path, mime_type, byte_size, sha256, scan_status |
| `comments` | C | record_id, author_id, body |
| `reminders` | C | record_id, user_id, local_time, time_zone, rrule, lead_time, priority, odometer_at |
| `reminder_occurrences`, `notification_deliveries` | S | Unique keys prevent duplicates; status, attempts, snoozed_until |
| `notification_preferences`, `push_devices`, `dashboard_layouts`, `saved_views` | S | Per user |
| `automation_rules` | R | trigger, conditions, action, enabled, last_run_at |
| `activity_log`, `security_log` | S | Append-only; no record contents in the security log |
| `sync_operations` | S | op_id, user_id, result; kept 90 days |

### Finance, investments, subscriptions (Milestones 2–3)

| Table | | Key fields |
|---|---|---|
| `accounts` | R | name, class, kind, currency, institution, number_last4, archived_at |
| `categories` | S | name, kind (income, expense, equity), parent_id, icon |
| `transactions` | R | occurred_on, payee, payment_method, status (pending, cleared, reconciled, void), notes |
| `transaction_lines` | C | account_id **or** category_id, amount, currency, base_amount, memo |
| `reconciliations` | C | account_id, statement_date, statement_balance, completed_at |
| `recurring_templates` | R | rrule, template lines, mode (`remind` or `create_draft`) |
| `budgets`, `budget_periods` | R, C | category_id, period_start, limit_amount, rollover |
| `loan_details` | C | account_id, principal, start_date, tenure_months, emi_amount, method |
| `loan_rate_periods`, `loan_schedule` | C | Rate changes over time; per EMI: due_on, principal, interest, paid_transaction_id |
| `savings_goals` | R | target_amount, target_date, linked_account_id |
| `investment_details` | C | account_id, type, folio_last4, units_tracked, matures_on, rate, contribution_rrule |
| `investment_lots` | C | trade_date, side, units `numeric(24,8)`, price, fees, transaction_id |
| `valuations` | C | account_id, as_of, value, source |
| `monthly_balances` | S | Rollup per account or category per month |
| `subscriptions` | R | provider, plan, amount, billing_rrule, next_renewal, trial_ends_on, status, payment_account_id, expense_mode |
| `subscription_prices`, `subscription_renewals` | C | Price history; unique per subscription and date, optional transaction_id |

### Everyday modules (Milestones 4–6)

| Table | | Key fields |
|---|---|---|
| `tasks` | R | title, status, priority, due_date, due_time, rrule, assignee_id, parent_task_id |
| `task_completions` | C | occurrence_date, completed_by, completed_at |
| `goals`, `goal_milestones` | R, C | target_date, progress_method, current_value, target_value |
| `habits`, `habit_logs` | R, C | schedule, target, paused_at; one log per habit and date |
| `events` | R | starts_at, ends_at, all_day, time_zone, rrule, location, source, external_id |
| `vehicles` | R | nickname, make, model, variant, registration_no, fuel_type, purchased_on, asset_account_id, loan_account_id |
| `odometer_readings` | C | reading, read_on, source; single source for fuel and service |
| `fuel_logs` | C | quantity, unit_price, is_full_tank, missed_previous, transaction_id |
| `service_records`, `service_items` | C | workshop, part or labour, cost, next_due_on, next_due_odometer, transaction_id |
| `properties`, `rooms`, `inventory_items` | R, C, R | address, occupancy; purchased_on, warranty_until, serial_no |
| `utility_connections`, `utility_bills` | R, C | provider, consumer_no; period, due_on, units, amount, transaction_id |
| `maintenance_jobs` | R | subject_record_id, contractor_id, cost, status, transaction_id |
| `trips`, `trip_participants` | R, C | destination, dates, purpose; person_id |
| `trip_items` | C | day, time, kind, title, place, booking_reference (visible to editors only) |
| `trip_checklist_items` | C | text, done, assignee |
| `expense_shares`, `settlements` | C | transaction_id, person_id, share_amount; from, to, amount |

### Vault, notes, health, AI, rental (Milestones 7–10)

| Table | | Key fields |
|---|---|---|
| `folders`, `documents` | S, R | title, type, issuer, issued_on, expires_on, protection (`standard` or `locked`) |
| `document_versions` | C | version_no, storage_path, sha256, extracted_text |
| `document_keys` | C | document_id, user_id, wrapped_key: Locked files only |
| `notes`, `bookmarks` | R | title, body_markdown; url, title, summary |
| `search_entries` | S | record_id, title, tsvector, later an embedding; same RLS |
| `health_metrics` | R | person_id, kind, value, unit, measured_at, source, external_id |
| `workouts`, `sleep_logs`, `food_entries` | R | start and end; nutrition fields optional |
| `integration_connections` | S | provider, scopes, status; tokens held in the secret store, not here |
| `ai_module_consents`, `ai_conversations`, `ai_messages`, `ai_proposals` | S | Consent per user and module; proposal status and expiry |
| `rental_units`, `tenancies`, `rent_schedule`, `rent_payments`, `rental_requests` | R / C | Only if the rental extension is approved |

### Where this differs from the PRD's list

| PRD entity | Here | Why |
|---|---|---|
| `transaction_splits` | `transaction_lines` | Same purpose; also covers transfers and EMIs |
| `assets`, `liabilities` | `accounts` | One source for net worth |
| `loan_payments`, `trip_expenses`, `distributions` | Ledger transactions, linked | Prevents double counting |
| `holdings` | A view over lots and valuations | Derived, so never out of date |
| `vehicle_documents`, `agreements` | `documents` + `record_links` | One vault, one expiry system |
| `water_logs` | `health_metrics` | Same shape as other measurements |
| `subtasks` | `tasks.parent_task_id` | Subtasks get due dates and assignees free |
| `roles`, `permissions` | Role on membership + `module_access` | Four fixed roles do not need a configurable engine |
| – | `people` | Children, tenants and trip companions without accounts |

## 2.4 Integrity, retention and indexes

- Composite foreign keys include `household_id`, so a record can never reference another household's data.
- Mileage uses full-tank to full-tank readings only. Gaps are flagged, not estimated.
- Delete moves to Trash for 30 days, then purges with its files. Transactions are voided, not deleted.
- When a member leaves: household records stay and pass to the family owner; private records are exported for them, then deleted after 30 days. **Needs your approval.**
- Indexes: registry by household and change cursor; transactions by household and date; lines by transaction, account and category; reminders by next due time; trigram and full-text on search.

## 2.5 Prototype results

`prototype/run.sh` starts a throwaway database and runs 26 checks. All pass: 7 ledger, 11 privacy, 3 sharing and revocation, 5 sync. Timings for 100,000 transactions in one household, on a development container:

| Query | Time | Meaning |
|---|---|---|
| Newest 50 transactions | 35–40 ms | Fine |
| One month by category | 13 ms | Fine |
| All time by category | 445–2,127 ms across two runs | **Too slow and unpredictable.** Hence `monthly_balances` |

Rollups must not leak: `monthly_balances` is stored per account, and reports only combine accounts the viewer can see. Category rollups are kept per owner and visibility for the same reason.

Known gaps, to close in the real migrations:

- The account/transaction visibility check runs when lines change. It must also run when sharing changes, and handle `selected` accounts.
- Adding or removing a single share must also emit an access event; today only a visibility change does.
- `module_access`, comments, attachments and storage policies are designed but not prototyped.
- Tests run on plain PostgreSQL with a stand-in for Supabase Auth, not on Supabase itself.

## 2.6 Vault protection levels

| | Standard | Locked |
|---|---|---|
| Encryption | At rest, by the platform | Also on the device before upload |
| Search in contents, preview links, AI | Yes, with consent | No |
| Readable by the server administrator | Technically yes | No |
| Lost password | Normal recovery | **Unrecoverable without the recovery key** |
