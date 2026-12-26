-- Households, membership, invitations and the record registry.
-- Design: docs/architecture/02-database.md
--
-- Rules for every migration in this project:
--   * Tables get RLS and explicit grants; nothing is granted to `anon`.
--   * Access is decided in `private.my_households()` and the `records` policies only.
--   * Anything touching roles, ownership or sharing goes through a checked function.

create schema private;
grant usage on schema private to authenticated;

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges revoke execute on functions from public;

-- ---------------------------------------------------------------- Tables

create table private.settings (
  id boolean primary key default true check (id),
  -- This is a private family installation: strangers who find the URL cannot start a household.
  max_households integer not null default 1 check (max_households > 0)
);
insert into private.settings default values;

create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 60),
  base_currency char(3) not null default 'INR' check (base_currency ~ '^[A-Z]{3}$'),
  time_zone text not null default 'Asia/Kolkata',
  financial_year_start_month smallint not null default 4 check (financial_year_start_month between 1 and 12),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households on delete cascade,
  user_id uuid not null references auth.users on delete restrict,
  role text not null check (role in ('owner', 'admin', 'member', 'read_only')),
  status text not null default 'active' check (status in ('active', 'removed')),
  joined_at timestamptz not null default now(),
  -- Starts the 30-day window after which a former member's private records are purged.
  removed_at timestamptz,
  primary key (household_id, user_id),
  check ((status = 'removed') = (removed_at is not null)),
  check (not (role = 'owner' and status = 'removed'))
);
create unique index one_owner_per_household on public.household_members (household_id) where role = 'owner';
create index on public.household_members (user_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  label text not null check (length(trim(label)) between 1 and 60),
  role text not null check (role in ('admin', 'member', 'read_only')),
  token_hash bytea not null unique,
  created_by uuid not null references auth.users,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  accepted_by uuid references auth.users,
  revoked_at timestamptz
);
create index on public.invitations (household_id);

create table public.records (
  id uuid primary key,
  household_id uuid not null references public.households on delete cascade,
  record_type text not null check (record_type ~ '^[a-z_]{2,40}$'),
  owner_user_id uuid not null references auth.users,
  created_by uuid not null default auth.uid() references auth.users,
  visibility text not null default 'private' check (visibility in ('private', 'selected', 'household')),
  household_can_edit boolean not null default false,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  change_xid xid8 not null default pg_current_xact_id(),
  check (visibility = 'household' or not household_can_edit),
  unique (id, household_id, record_type)
);
create index on public.records (household_id, change_xid);
create index on public.records (owner_user_id);

create table public.record_shares (
  record_id uuid not null references public.records on delete cascade,
  household_id uuid not null,
  user_id uuid not null,
  can_edit boolean not null default false,
  primary key (record_id, user_id),
  foreign key (household_id, user_id) references public.household_members on delete cascade
);
create index on public.record_shares (user_id);

-- Tells a member's devices to re-check a record: fetch it, or purge it if it is no longer visible.
create table public.access_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  record_id uuid not null,
  created_at timestamptz not null default now(),
  change_xid xid8 not null default pg_current_xact_id()
);
create index on public.access_events (user_id, change_xid);

create table public.security_log (
  id bigint generated always as identity primary key,
  household_id uuid not null references public.households on delete cascade,
  actor_id uuid references auth.users on delete set null,
  subject_id uuid references auth.users on delete set null,
  event text not null,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.security_log (household_id, id desc);

-- ---------------------------------------------------------------- Access rules

-- The one place that answers "which households may this request touch?".
-- Someone who has turned on MFA must have completed it: a password-only token gets nothing.
create function private.my_households(p_roles text[] default array['owner', 'admin', 'member', 'read_only'])
returns setof uuid language sql stable security definer set search_path = '' as $$
  select m.household_id
  from public.household_members m
  where m.user_id = (select auth.uid())
    and m.status = 'active'
    and m.role = any (p_roles)
    and ((select auth.jwt() ->> 'aal') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f
                     where f.user_id = (select auth.uid()) and f.status = 'verified'))
$$;

create function private.shared_with_me(p_record uuid, p_edit boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.record_shares s
    where s.record_id = p_record and s.user_id = (select auth.uid()) and (s.can_edit or not p_edit))
$$;

create function private.owns_record(p_record uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.records r
    where r.id = p_record and r.owner_user_id = (select auth.uid())
      and r.household_id in (select private.my_households()))
$$;

create function private.can_edit_record(p_record uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.records r
    where r.id = p_record
      and r.household_id in (select private.my_households(array['owner', 'admin', 'member']))
      and (r.owner_user_id = (select auth.uid())
        or (r.visibility = 'household' and r.household_can_edit)
        or (r.visibility = 'selected' and private.shared_with_me(r.id, true))))
$$;

create function private.is_co_member(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.household_members m
    where m.user_id = p_user and m.household_id in (select private.my_households()))
$$;

alter table private.settings enable row level security;
alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.invitations enable row level security;
alter table public.records enable row level security;
alter table public.record_shares enable row level security;
alter table public.access_events enable row level security;
alter table public.security_log enable row level security;

create policy read on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) or private.is_co_member(user_id));
create policy edit on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy read on public.households for select to authenticated
  using (id in (select private.my_households()));
create policy edit on public.households for update to authenticated
  using (id in (select private.my_households(array['owner', 'admin'])))
  with check (id in (select private.my_households(array['owner', 'admin'])));

create policy read on public.household_members for select to authenticated
  using (household_id in (select private.my_households()));

create policy read on public.invitations for select to authenticated
  using (household_id in (select private.my_households(array['owner', 'admin'])));

create policy read on public.records for select to authenticated using (
  household_id in (select private.my_households())
  and (owner_user_id = (select auth.uid())
    or visibility = 'household'
    or (visibility = 'selected' and private.shared_with_me(id, false))));
create policy add on public.records for insert to authenticated with check (
  household_id in (select private.my_households(array['owner', 'admin', 'member']))
  and owner_user_id = (select auth.uid())
  and created_by = (select auth.uid()));
create policy edit on public.records for update to authenticated
  using (private.can_edit_record(id)) with check (private.can_edit_record(id));

create policy read on public.record_shares for select to authenticated using (
  private.owns_record(record_id)
  or (user_id = (select auth.uid()) and household_id in (select private.my_households())));

create policy read on public.access_events for select to authenticated
  using (user_id = (select auth.uid()));
create policy read on public.security_log for select to authenticated
  using (household_id in (select private.my_households(array['owner', 'admin'])));

grant select on public.profiles, public.households, public.household_members, public.records,
  public.record_shares, public.access_events, public.security_log to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant update (name, base_currency, time_zone, financial_year_start_month) on public.households to authenticated;
-- Never expose token_hash, even to administrators.
grant select (id, household_id, label, role, created_by, created_at, expires_at, accepted_at, revoked_at)
  on public.invitations to authenticated;
-- Owner, visibility and version are not writable directly; only checked functions change them.
grant insert (id, household_id, record_type, owner_user_id, visibility, household_can_edit) on public.records to authenticated;
grant update (deleted_at) on public.records to authenticated;

-- ---------------------------------------------------------------- Triggers

create function private.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger touch before update on public.profiles for each row execute function private.touch();
create trigger touch before update on public.households for each row execute function private.touch();

create function private.check_time_zone() returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone) then
    raise exception 'invalid_time_zone' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger check_time_zone before insert or update of time_zone on public.households
  for each row execute function private.check_time_zone();

create function private.bump_record() returns trigger language plpgsql set search_path = '' as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  new.change_xid := pg_current_xact_id();
  return new;
end $$;
create trigger bump before update on public.records for each row execute function private.bump_record();

create function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id, display_name) values (new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'New member'), 60));
  return new;
end $$;
create trigger create_profile after insert on auth.users for each row execute function private.create_profile();

-- ---------------------------------------------------------------- Functions
-- Error messages are stable codes that clients translate; they never contain record contents.

create function private.log(p_household uuid, p_event text, p_subject uuid default null, p_detail jsonb default '{}')
returns void language sql security definer set search_path = '' as $$
  insert into public.security_log (household_id, actor_id, subject_id, event, detail)
  values (p_household, auth.uid(), p_subject, p_event, p_detail)
$$;

create function private.require_role(p_household uuid, p_roles text[]) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_household is null or p_household not in (select private.my_households(p_roles)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

create function public.create_household(
  p_name text, p_currency text default 'INR', p_time_zone text default 'Asia/Kolkata', p_year_start integer default 4)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  -- The lock makes the count safe when two people press the button together.
  perform 1 from private.settings for update;
  if (select count(*) from public.households) >= (select max_households from private.settings) then
    raise exception 'household_limit' using errcode = 'P0001';
  end if;
  insert into public.households (name, base_currency, time_zone, financial_year_start_month)
    values (trim(p_name), p_currency, p_time_zone, p_year_start) returning id into v_id;
  insert into public.household_members (household_id, user_id, role) values (v_id, auth.uid(), 'owner');
  perform private.log(v_id, 'household_created');
  return v_id;
end $$;

-- Returns the secret once. Only its hash is stored.
create function public.create_invitation(p_household uuid, p_label text, p_role text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_token text := translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
begin
  perform private.require_role(p_household,
    case when p_role = 'admin' then array['owner'] else array['owner', 'admin'] end);
  if (select count(*) from public.invitations where household_id = p_household
      and accepted_at is null and revoked_at is null and expires_at > now()) >= 20 then
    raise exception 'too_many_invitations' using errcode = 'P0001';
  end if;
  insert into public.invitations (household_id, label, role, token_hash, created_by)
    values (p_household, trim(p_label), p_role, extensions.digest(v_token, 'sha256'), auth.uid());
  perform private.log(p_household, 'invitation_created', null, jsonb_build_object('role', p_role));
  return v_token;
end $$;

create function public.preview_invitation(p_token text)
returns table (household_name text, invited_by text, role text, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select h.name, p.display_name, i.role, i.expires_at
  from public.invitations i
  join public.households h on h.id = i.household_id
  join public.profiles p on p.user_id = i.created_by
  where i.token_hash = extensions.digest(p_token, 'sha256')
    and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
$$;

create function public.accept_invitation(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare i public.invitations;
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into i from public.invitations
    where token_hash = extensions.digest(p_token, 'sha256') for update;
  if i.id is null or i.accepted_at is not null or i.revoked_at is not null or i.expires_at <= now() then
    raise exception 'invitation_invalid' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.household_members
             where household_id = i.household_id and user_id = auth.uid() and status = 'active') then
    raise exception 'already_member' using errcode = 'P0001';
  end if;
  insert into public.household_members (household_id, user_id, role) values (i.household_id, auth.uid(), i.role)
    on conflict (household_id, user_id)
    do update set role = excluded.role, status = 'active', removed_at = null, joined_at = now();
  update public.invitations set accepted_at = now(), accepted_by = auth.uid() where id = i.id;
  perform private.log(i.household_id, 'member_joined', auth.uid(), jsonb_build_object('role', i.role));
  return i.household_id;
end $$;

create function public.revoke_invitation(p_invitation uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_household uuid;
begin
  select household_id into v_household from public.invitations where id = p_invitation;
  perform private.require_role(v_household, array['owner', 'admin']);
  update public.invitations set revoked_at = now()
    where id = p_invitation and accepted_at is null and revoked_at is null;
  if found then perform private.log(v_household, 'invitation_revoked'); end if;
end $$;

-- Administrators manage members and read-only members. Only the owner manages administrators.
create function private.require_can_manage(p_household uuid, p_user uuid, p_new_role text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_role text;
begin
  perform private.require_role(p_household, array['owner', 'admin']);
  select role into v_role from public.household_members
    where household_id = p_household and user_id = p_user and status = 'active' for update;
  if v_role is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if v_role = 'owner' or p_new_role = 'owner' then raise exception 'use_transfer_ownership' using errcode = 'P0001'; end if;
  if v_role = 'admin' or p_new_role = 'admin' then perform private.require_role(p_household, array['owner']); end if;
end $$;

create function public.change_member_role(p_household uuid, p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_can_manage(p_household, p_user, p_role);
  update public.household_members set role = p_role where household_id = p_household and user_id = p_user;
  perform private.log(p_household, 'role_changed', p_user, jsonb_build_object('role', p_role));
end $$;

-- Household records stay with the family and pass to its owner. Everything not shared with the
-- whole household stays owned by the person leaving, visible to nobody, until it is purged.
create function private.end_membership(p_household uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.access_events (user_id, record_id)
    select s.user_id, s.record_id from public.record_shares s
    join public.records r on r.id = s.record_id
    where r.household_id = p_household and r.owner_user_id = p_user and s.user_id <> p_user;
  delete from public.record_shares s using public.records r
    where r.id = s.record_id and r.household_id = p_household and (r.owner_user_id = p_user or s.user_id = p_user);
  update public.records set visibility = 'private'
    where household_id = p_household and owner_user_id = p_user and visibility = 'selected';
  update public.records
    set owner_user_id = (select user_id from public.household_members
                         where household_id = p_household and role = 'owner')
    where household_id = p_household and owner_user_id = p_user and visibility = 'household';
  update public.household_members set status = 'removed', removed_at = now()
    where household_id = p_household and user_id = p_user;
end $$;

create function public.remove_member(p_household uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_user = auth.uid() then raise exception 'use_leave_household' using errcode = 'P0001'; end if;
  perform private.require_can_manage(p_household, p_user);
  perform private.end_membership(p_household, p_user);
  perform private.log(p_household, 'member_removed', p_user);
end $$;

create function public.leave_household(p_household uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_household, array['owner', 'admin', 'member', 'read_only']);
  if p_household in (select private.my_households(array['owner'])) then
    raise exception 'owner_must_transfer' using errcode = 'P0001';
  end if;
  perform private.end_membership(p_household, auth.uid());
  perform private.log(p_household, 'member_left', auth.uid());
end $$;

create function public.transfer_ownership(p_household uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_household, array['owner']);
  if p_user = auth.uid() then return; end if;
  perform 1 from public.household_members
    where household_id = p_household and user_id = p_user and status = 'active' for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  update public.household_members set role = 'admin' where household_id = p_household and user_id = auth.uid();
  update public.household_members set role = 'owner' where household_id = p_household and user_id = p_user;
  perform private.log(p_household, 'ownership_transferred', p_user);
end $$;

-- p_shares: [{"user_id": "...", "can_edit": false}], used only when p_visibility = 'selected'.
create function public.set_record_sharing(
  p_record uuid, p_visibility text, p_household_can_edit boolean default false, p_shares jsonb default '[]')
returns void language plpgsql security definer set search_path = '' as $$
declare v_household uuid;
begin
  select household_id into v_household from public.records
    where id = p_record and owner_user_id = auth.uid()
      and household_id in (select private.my_households(array['owner', 'admin', 'member'])) for update;
  -- Same answer whether the record is missing or belongs to someone else.
  if v_household is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_visibility = 'selected' and exists (
    select 1 from jsonb_array_elements(p_shares) s
    where not exists (select 1 from public.household_members m
      where m.household_id = v_household and m.user_id = (s ->> 'user_id')::uuid and m.status = 'active')) then
    raise exception 'not_a_member' using errcode = 'P0001';
  end if;

  delete from public.record_shares where record_id = p_record;
  if p_visibility = 'selected' then
    insert into public.record_shares (record_id, household_id, user_id, can_edit)
      select p_record, v_household, (s ->> 'user_id')::uuid, coalesce((s ->> 'can_edit')::boolean, false)
      from jsonb_array_elements(p_shares) s where (s ->> 'user_id')::uuid <> auth.uid();
  end if;
  update public.records set visibility = p_visibility,
    household_can_edit = p_visibility = 'household' and p_household_can_edit where id = p_record;
  insert into public.access_events (user_id, record_id)
    select user_id, p_record from public.household_members
    where household_id = v_household and status = 'active' and user_id <> auth.uid();
end $$;

revoke execute on all functions in schema public, private from public, anon;
grant execute on function
  private.my_households(text[]), private.shared_with_me(uuid, boolean), private.owns_record(uuid),
  private.can_edit_record(uuid), private.is_co_member(uuid),
  public.create_household(text, text, text, integer), public.create_invitation(uuid, text, text),
  public.preview_invitation(text), public.accept_invitation(text), public.revoke_invitation(uuid),
  public.change_member_role(uuid, uuid, text), public.remove_member(uuid, uuid),
  public.leave_household(uuid), public.transfer_ownership(uuid, uuid),
  public.set_record_sharing(uuid, text, boolean, jsonb)
  to authenticated;
