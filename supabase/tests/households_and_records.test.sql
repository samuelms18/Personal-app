begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

-- 1 owner, 2 admin, 3 member, 4 read-only, 5 outsider with their own household, 6 newcomer
insert into auth.users (id, email, raw_user_meta_data)
  select ('00000000-0000-0000-0000-00000000000' || i)::uuid, 'u' || i || '@example.test', jsonb_build_object('display_name', 'User ' || i)
  from generate_series(1, 6) i;
create function u(i int) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-00000000000' || i)::uuid $$;
create function rec(i int) returns uuid language sql immutable as $$ select ('10000000-0000-0000-0000-00000000000' || i)::uuid $$;
create function login(i int, aal text default 'aal1') returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', u(i), 'role', 'authenticated', 'aal', aal)::text, true) $$;
create temp table v (k text primary key, val text);
grant all on v to authenticated;
create function val(p text) returns text language sql as $$ select val from v where k = p $$;
grant execute on function u(int), rec(int), login(int, text), val(text) to authenticated, anon;

-- ---------- Structure: applies to every future table too
select is_empty($$ select relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public', 'private') and c.relkind in ('r', 'p') and not c.relrowsecurity $$, 'every table has RLS');
select is_empty($$ select table_name || ':' || privilege_type from information_schema.role_table_grants
  where table_schema in ('public', 'private') and grantee in ('anon', 'PUBLIC') $$, 'signed-out visitors have no table access');
select is_empty($$ select p.proname::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private') and p.prosecdef and not coalesce(array_to_string(p.proconfig, ',') like '%search_path=%', false) $$,
  'every privileged function pins its search path');
select is_empty($$ select p.proname::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private') and p.prosecdef and has_function_privilege('anon', p.oid, 'execute') $$,
  'signed-out visitors cannot run privileged functions');

-- ---------- Households
set local role authenticated;
select login(1);
insert into v values ('h', create_household('Family'));
select is((select role from household_members where user_id = u(1)), 'owner', 'creator becomes owner');
select login(5);
select throws_ok($$ select create_household('Stranger') $$, 'household_limit', 'a stranger cannot start a household here');
reset role;
update private.settings set max_households = 2;
set local role authenticated;
insert into v values ('h5', create_household('Other'));
select throws_ok($$ update households set time_zone = 'Mars/Base' $$, '22023', 'invalid_time_zone');
select is_empty($$ select 1 from households where id = val('h')::uuid $$, 'outsider cannot see the household');
select is_empty($$ select 1 from profiles where user_id = u(1) $$, 'outsider cannot see its members');

-- ---------- Invitations
select login(1);
insert into v select 'inv' || i, create_invitation(val('h')::uuid, 'User ' || i, r)
  from (values (2, 'admin'), (3, 'member'), (4, 'read_only')) x(i, r);
select ok(length(val('inv2')) >= 43, 'token has 256 bits');
select throws_ok($$ select token_hash from invitations $$, '42501', null, 'token hashes are not readable');
select throws_ok($$ select create_invitation(val('h')::uuid, 'x', 'owner') $$, '23514', null, 'nobody can be invited as owner');
select login(2);
select is((select household_name || '/' || role from preview_invitation(val('inv2'))), 'Family/admin', 'invitee sees what they are joining');
select is_empty($$ select * from preview_invitation('wrong') $$, 'wrong token reveals nothing');
select lives_ok($$ select accept_invitation(val('inv2')) $$, 'invitee joins');
select login(6);
select throws_ok($$ select accept_invitation(val('inv2')) $$, 'invitation_invalid', 'a used link does not work again');
select login(3); select accept_invitation(val('inv3'));
select login(4); select accept_invitation(val('inv4'));
select login(2);
insert into v values ('inv6', create_invitation(val('h')::uuid, 'User 6', 'member'));
select throws_ok($$ select create_invitation(val('h')::uuid, 'x', 'admin') $$, '42501', 'forbidden', 'an admin cannot create admins');
select revoke_invitation((select id from invitations where label = 'User 6'));
select login(6);
select throws_ok($$ select accept_invitation(val('inv6')) $$, 'invitation_invalid', 'a revoked link does not work');
select login(2);
insert into v values ('inv6b', create_invitation(val('h')::uuid, 'User 6b', 'member'));
reset role; update invitations set expires_at = now() where label = 'User 6b'; set local role authenticated;
select login(6);
select throws_ok($$ select accept_invitation(val('inv6b')) $$, 'invitation_invalid', 'an expired link does not work');
select login(3);
select is_empty($$ update households set name = 'Hijacked' returning id $$, 'a member cannot change household settings');
select throws_ok($$ select create_invitation(val('h')::uuid, 'x', 'member') $$, '42501', 'forbidden', 'a member cannot invite');
select is_empty($$ select id from invitations $$, 'a member cannot list invitations');
select is_empty($$ select 1 from security_log $$, 'a member cannot read the security log');
select throws_ok($$ insert into household_members (household_id, user_id, role) values (val('h5')::uuid, u(3), 'owner') $$, '42501', null, 'membership cannot be written directly');
select throws_ok($$ update household_members set role = 'owner' where user_id = u(3) $$, '42501', null, 'roles cannot be written directly');

-- ---------- Records: role x visibility
insert into records (id, household_id, record_type, owner_user_id, visibility) values
  (rec(1), val('h')::uuid, 'note', u(3), 'private'),
  (rec(2), val('h')::uuid, 'note', u(3), 'private'),
  (rec(3), val('h')::uuid, 'note', u(3), 'household');
select set_record_sharing(rec(2), 'selected', false, jsonb_build_array(jsonb_build_object('user_id', u(4))));
select is((select count(*)::int from records), 3, 'owner of the records sees all three');
select login(1); select results_eq('select id from records order by id', array[rec(3)], 'family owner sees only the household record');
select login(2); select results_eq('select id from records order by id', array[rec(3)], 'admin sees only the household record');
select login(4); select results_eq('select id from records order by id', array[rec(2), rec(3)], 'read-only member sees chosen and household records');
select login(5); select is_empty('select id from records', 'outsider sees none');
select login(2); select is_empty('select 1 from record_shares', 'others cannot see who a record is shared with');

select is_empty($$ update records set deleted_at = now() returning id $$, 'household records are view-only by default');
select login(3); select set_record_sharing(rec(3), 'household', true);
select login(2); select isnt_empty($$ update records set deleted_at = null where id = rec(3) returning id $$, 'the owner can allow editing');
select login(4); select is_empty($$ update records set deleted_at = now() returning id $$, 'a read-only member never edits');
select throws_ok($$ insert into records (id, household_id, record_type, owner_user_id) values (rec(9), val('h')::uuid, 'note', u(4)) $$, '42501', null, 'a read-only member cannot create');
select login(2);
select throws_ok($$ update records set visibility = 'private' where id = rec(3) $$, '42501', null, 'visibility cannot be written directly');
select throws_ok($$ update records set owner_user_id = u(2) where id = rec(3) $$, '42501', null, 'ownership cannot be written directly');
select throws_ok($$ select set_record_sharing(rec(3), 'private') $$, 'not_found', 'an editor cannot change sharing');
select throws_ok($$ select set_record_sharing(rec(1), 'household') $$, 'not_found', 'a hidden record looks missing');
select throws_ok($$ insert into records (id, household_id, record_type, owner_user_id) values (rec(9), val('h')::uuid, 'note', u(3)) $$, '42501', null, 'cannot create in someone else''s name');
select throws_ok($$ insert into records (id, household_id, record_type, owner_user_id) values (rec(9), val('h5')::uuid, 'note', u(2)) $$, '42501', null, 'cannot create in another household');
select login(3);
select throws_ok($$ select set_record_sharing(rec(1), 'selected', false, jsonb_build_array(jsonb_build_object('user_id', u(5)))) $$, 'not_a_member', 'cannot share outside the household');
select cmp_ok((select version from records where id = rec(3)), '>', 1, 'edits raise the version');
select set_record_sharing(rec(2), 'private');
select login(4);
select is_empty($$ select 1 from records where id = rec(2) $$, 'un-sharing takes effect at once');
select isnt_empty($$ select 1 from access_events where record_id = rec(2) $$, 'and the device is told');

-- ---------- MFA is enforced by the database
reset role;
insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at)
  values (gen_random_uuid(), u(3), 'totp', 'verified', now(), now());
set local role authenticated;
select login(3, 'aal1'); select is_empty('select id from records', 'with MFA on, a password alone reads nothing');
select throws_ok($$ select leave_household(val('h')::uuid) $$, '42501', 'forbidden', 'or changes anything');
select login(3, 'aal2'); select is((select count(*)::int from records), 3, 'after the code, access returns');

-- ---------- Roles, leaving, transfer
select login(2);
select throws_ok($$ select change_member_role(val('h')::uuid, u(2), 'member') $$, '42501', 'forbidden', 'an admin cannot manage admins');
select throws_ok($$ select remove_member(val('h')::uuid, u(1)) $$, 'use_transfer_ownership', 'nobody can remove the owner');
select throws_ok($$ select change_member_role(val('h')::uuid, u(3), 'admin') $$, '42501', 'forbidden', 'an admin cannot promote to admin');
select lives_ok($$ select change_member_role(val('h')::uuid, u(4), 'member') $$, 'an admin can manage members');
select login(1);
select throws_ok($$ select leave_household(val('h')::uuid) $$, 'owner_must_transfer', 'the owner cannot just leave');
select login(3, 'aal2'); select set_record_sharing(rec(2), 'selected', false, jsonb_build_array(jsonb_build_object('user_id', u(4))));
select login(2); select remove_member(val('h')::uuid, u(3));
select login(3, 'aal2'); select is_empty('select id from records', 'a removed member loses access');
select login(4); select results_eq('select id from records', array[rec(3)], 'their selectively shared record is withdrawn');
select login(1);
select is((select owner_user_id from records where id = rec(3)), u(1), 'their household record passes to the family owner');
select is_empty($$ select 1 from records where id = rec(1) $$, 'the family owner still cannot see their private record');
select transfer_ownership(val('h')::uuid, u(2));
select is((select string_agg(role, ',' order by user_id) from household_members where user_id in (u(1), u(2))), 'admin,owner', 'ownership moves, leaving exactly one owner');
select throws_ok($$ select transfer_ownership(val('h')::uuid, u(1)) $$, '42501', 'forbidden', 'the former owner cannot take it back');
select login(2);
select ok((select count(*) from security_log) >= 8, 'sensitive changes are logged');

set local role anon;
select throws_ok('select * from public.households', '42501', null, 'signed-out: no tables');
select throws_ok($$ select public.preview_invitation('x') $$, '42501', null, 'signed-out: no functions');

reset role;
select * from finish();
rollback;
