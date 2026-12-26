-- Design prototype, NOT a migration. Proves the core schema patterns in 02-database.md.
-- Supabase stand-ins (provided by the platform in a real project):
create role authenticated nologin;
create schema auth;
create function auth.uid() returns uuid language sql stable
  as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table auth.users (id uuid primary key);

create schema private;
grant usage on schema auth, private, public to authenticated;

-- ---------- Tenancy ----------
create table households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  base_currency char(3) not null default 'INR'
);
create table household_members (
  household_id uuid not null references households on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in ('owner','admin','member','read_only')),
  status text not null default 'active' check (status in ('active','suspended')),
  primary key (household_id, user_id)
);
create unique index one_owner_per_household on household_members (household_id) where role = 'owner';
create index on household_members (user_id);

-- Security definer: reads membership without recursing through its own RLS.
create function private.my_households() returns setof uuid
  language sql stable security definer set search_path = '' as $$
  select household_id from public.household_members
  where user_id = auth.uid() and status = 'active' $$;
create function private.my_writable_households() returns setof uuid
  language sql stable security definer set search_path = '' as $$
  select household_id from public.household_members
  where user_id = auth.uid() and status = 'active' and role <> 'read_only' $$;

-- ---------- Record registry: the single place access is decided ----------
create table records (
  id uuid primary key,                       -- generated on the client (offline create)
  household_id uuid not null references households,
  record_type text not null,
  owner_user_id uuid not null references auth.users,
  created_by uuid not null default auth.uid() references auth.users,
  visibility text not null default 'private'
    check (visibility in ('private','selected','household')),
  household_can_edit boolean not null default false,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id(),
  unique (id, household_id, record_type)
);
create index on records (household_id, change_xid);
create index on records (owner_user_id);

create table record_shares (
  record_id uuid not null references records on delete cascade,
  household_id uuid not null,
  user_id uuid not null,
  can_edit boolean not null default false,
  primary key (record_id, user_id),
  -- leaving the household removes every share automatically
  foreign key (household_id, user_id) references household_members on delete cascade
);
create index on record_shares (user_id);

create function private.shared_with_me(p_id uuid, p_edit boolean) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.record_shares
    where record_id = p_id and user_id = auth.uid() and (can_edit or not p_edit)) $$;
create function private.can_edit(p_id uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.records r where r.id = p_id
    and r.household_id in (select private.my_writable_households())
    and (r.owner_user_id = auth.uid()
      or (r.visibility = 'household' and r.household_can_edit)
      or (r.visibility = 'selected' and private.shared_with_me(r.id, true)))) $$;

-- Tells a device to purge a record it can no longer see (or fetch one it now can).
create table access_events (
  id bigint generated always as identity primary key,
  user_id uuid not null, record_id uuid not null,
  change_xid xid8 not null default pg_current_xact_id()
);
create index on access_events (user_id, change_xid);

create function private.records_guard() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if (new.id, new.household_id, new.record_type, new.owner_user_id, new.created_by)
     is distinct from (old.id, old.household_id, old.record_type, old.owner_user_id, old.created_by) then
    raise exception 'immutable record field' using errcode = '42501';
  end if;
  if (new.visibility, new.household_can_edit) is distinct from (old.visibility, old.household_can_edit) then
    if old.owner_user_id is distinct from auth.uid() then
      raise exception 'only the record owner can change sharing' using errcode = '42501';
    end if;
    insert into public.access_events (user_id, record_id)
      select m.user_id, new.id from public.household_members m
      where m.household_id = new.household_id and m.user_id <> new.owner_user_id;
  end if;
  new.version := old.version + 1;
  new.updated_at := now();
  new.change_xid := pg_current_xact_id();
  return new;
end $$;
create trigger records_guard before update on records
  for each row execute function private.records_guard();

-- ---------- Ledger ----------
create table accounts (
  id uuid primary key, household_id uuid not null,
  record_type text generated always as ('account') stored,
  name text not null,
  class text not null check (class in ('asset','liability')),
  kind text not null check (kind in ('bank','cash','credit_card','loan','investment','property','vehicle','gold','other')),
  currency char(3) not null default 'INR',
  foreign key (id, household_id, record_type) references records (id, household_id, record_type),
  unique (id, household_id)
);
create table categories (
  id uuid primary key default gen_random_uuid(), household_id uuid not null references households,
  name text not null, kind text not null check (kind in ('income','expense','equity')),
  unique (id, household_id)
);
create table transactions (
  id uuid primary key, household_id uuid not null,
  record_type text generated always as ('transaction') stored,
  occurred_on date not null, payee text, notes text,
  foreign key (id, household_id, record_type) references records (id, household_id, record_type),
  unique (id, household_id)
);
create index on transactions (household_id, occurred_on desc, id);
create table transaction_lines (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null, household_id uuid not null,
  account_id uuid, category_id uuid,
  amount numeric(19,4) not null check (amount <> 0),
  currency char(3) not null default 'INR',
  base_amount numeric(19,4) not null,          -- in household base currency
  check (num_nonnulls(account_id, category_id) = 1),
  check (sign(amount) = sign(base_amount)),
  foreign key (transaction_id, household_id) references transactions (id, household_id) on delete cascade,
  foreign key (account_id, household_id) references accounts (id, household_id),
  foreign key (category_id, household_id) references categories (id, household_id)
);
create index on transaction_lines (transaction_id);
create index on transaction_lines (account_id);
create index on transaction_lines (category_id);
create table valuations (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts, as_of date not null,
  value numeric(19,4) not null check (value >= 0), source text not null default 'manual',
  unique (account_id, as_of, source)
);

-- Checked at commit: lines balance, and nobody who sees an account is missing its transactions.
create function private.check_transaction() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare t uuid := coalesce(new.transaction_id, old.transaction_id); s numeric; n int; v text;
begin
  select visibility into v from public.records where id = t;
  select coalesce(sum(base_amount),0), count(*) into s, n from public.transaction_lines where transaction_id = t;
  if s <> 0 or n < 2 then
    raise exception 'transaction % does not balance (sum %, lines %)', t, s, n using errcode = '23514';
  end if;
  if v <> 'household' and exists (
    select 1 from public.transaction_lines l join public.records a on a.id = l.account_id
    where l.transaction_id = t and a.visibility = 'household') then
    raise exception 'a transaction on a household account must be visible to the household' using errcode = '23514';
  end if;
  return null;
end $$;
create constraint trigger transaction_check after insert or update or delete on transaction_lines
  deferrable initially deferred for each row execute function private.check_transaction();

-- ---------- RLS ----------
alter table households enable row level security;
alter table household_members enable row level security;
alter table records enable row level security;
alter table record_shares enable row level security;
alter table access_events enable row level security;
alter table accounts enable row level security;
alter table categories enable row level security;
alter table transactions enable row level security;
alter table transaction_lines enable row level security;
alter table valuations enable row level security;

create policy sel on households for select to authenticated using (id in (select private.my_households()));
create policy sel on household_members for select to authenticated using (household_id in (select private.my_households()));
create policy sel on access_events for select to authenticated using (user_id = (select auth.uid()));

create policy sel on records for select to authenticated using (
  household_id in (select private.my_households())
  and (owner_user_id = (select auth.uid()) or visibility = 'household'
    or (visibility = 'selected' and private.shared_with_me(id, false))));
create policy ins on records for insert to authenticated with check (
  household_id in (select private.my_writable_households())
  and owner_user_id = (select auth.uid()) and created_by = (select auth.uid()));
create policy upd on records for update to authenticated using (private.can_edit(id)) with check (true);

create policy sel on record_shares for select to authenticated using (
  user_id = (select auth.uid())
  or exists (select 1 from records r where r.id = record_id and r.owner_user_id = (select auth.uid())));
create policy ins on record_shares for insert to authenticated with check (
  exists (select 1 from records r where r.id = record_id and r.household_id = record_shares.household_id
    and r.owner_user_id = (select auth.uid())));

-- Module tables never restate the rule: the subquery is itself filtered by records' RLS.
create policy sel on accounts for select to authenticated using (exists (select 1 from records r where r.id = accounts.id));
create policy ins on accounts for insert to authenticated with check (private.can_edit(id));
create policy upd on accounts for update to authenticated using (private.can_edit(id));
create policy sel on transactions for select to authenticated using (exists (select 1 from records r where r.id = transactions.id));
create policy ins on transactions for insert to authenticated with check (private.can_edit(id));
create policy upd on transactions for update to authenticated using (private.can_edit(id));
create policy sel on valuations for select to authenticated using (exists (select 1 from records r where r.id = account_id));
create policy ins on valuations for insert to authenticated with check (private.can_edit(account_id));
create policy sel on categories for select to authenticated using (household_id in (select private.my_households()));
-- A line on an account you cannot see is hidden, so a shared transfer never reveals a private account.
create policy sel on transaction_lines for select to authenticated using (
  exists (select 1 from records r where r.id = transaction_id)
  and (account_id is null or exists (select 1 from records r where r.id = account_id)));
create policy ins on transaction_lines for insert to authenticated with check (
  private.can_edit(transaction_id) and (account_id is null or private.can_edit(account_id)));

-- ---------- Idempotent write + optimistic concurrency ----------
create table sync_operations (
  op_id uuid primary key, user_id uuid not null default auth.uid(),
  result jsonb, created_at timestamptz not null default now()
);
alter table sync_operations enable row level security;
create policy own on sync_operations for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function create_transaction(p_op uuid, p jsonb) returns jsonb language plpgsql as $$
declare res jsonb;
begin
  insert into sync_operations (op_id) values (p_op) on conflict do nothing;
  if not found then
    select result into res from sync_operations where op_id = p_op;
    return res || '{"replayed": true}';
  end if;
  insert into records (id, household_id, record_type, owner_user_id, visibility)
    values ((p->>'id')::uuid, (p->>'household_id')::uuid, 'transaction', auth.uid(), coalesce(p->>'visibility','private'));
  insert into transactions (id, household_id, occurred_on, payee)
    values ((p->>'id')::uuid, (p->>'household_id')::uuid, (p->>'occurred_on')::date, p->>'payee');
  insert into transaction_lines (transaction_id, household_id, account_id, category_id, amount, base_amount)
    select (p->>'id')::uuid, (p->>'household_id')::uuid, (l->>'account_id')::uuid, (l->>'category_id')::uuid,
           (l->>'amount')::numeric, (l->>'amount')::numeric
    from jsonb_array_elements(p->'lines') l;
  res := jsonb_build_object('status','applied','version',1);
  update sync_operations set result = res where op_id = p_op;
  return res;
end $$;

create function update_transaction(p_op uuid, p_id uuid, p_expected int, p_payee text) returns jsonb language plpgsql as $$
declare res jsonb; v int;
begin
  insert into sync_operations (op_id) values (p_op) on conflict do nothing;
  if not found then
    select result into res from sync_operations where op_id = p_op;
    return res || '{"replayed": true}';
  end if;
  update records set updated_at = now() where id = p_id and version = p_expected returning version into v;
  if v is null then
    res := jsonb_build_object('status','conflict','server_version',(select version from records where id = p_id));
  else
    update transactions set payee = p_payee where id = p_id;
    res := jsonb_build_object('status','applied','version',v);
  end if;
  update sync_operations set result = res where op_id = p_op;
  return res;
end $$;

-- Pull only below the oldest in-flight transaction, so a slow commit is never skipped.
create function pull_changes(p_since xid8) returns table (id uuid, record_type text, version int, next_cursor xid8)
  language sql stable as $$
  select r.id, r.record_type, r.version, pg_snapshot_xmin(pg_current_snapshot())
  from records r where r.change_xid >= p_since and r.change_xid < pg_snapshot_xmin(pg_current_snapshot()) $$;

grant select, insert, update on all tables in schema public to authenticated;
revoke insert, update on households, household_members, access_events, categories from authenticated;
