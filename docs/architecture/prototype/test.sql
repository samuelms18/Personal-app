\set ON_ERROR_STOP on
\set QUIET on
-- u1 = family owner, u2 = member, u3 = read-only member, u9 = outsider in another household
insert into auth.users select ('00000000-0000-0000-0000-00000000000'||i)::uuid from unnest(array[1,2,3,9]) i;
insert into households (id,name) values ('a0000000-0000-0000-0000-000000000001','Family'),('a0000000-0000-0000-0000-000000000009','Other');
insert into household_members values
 ('a0000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','owner'),
 ('a0000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','member'),
 ('a0000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000003','read_only'),
 ('a0000000-0000-0000-0000-000000000009','00000000-0000-0000-0000-000000000009','owner');
insert into categories (id,household_id,name,kind) values
 ('c0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001','Salary','income'),
 ('c0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000001','Groceries','expense'),
 ('c0000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000001','Loan interest','expense'),
 ('c0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000001','Opening balance','equity');

create function login(i int) returns void language sql as $$
  select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000'||i,false) $$;
create function ok(name text, cond boolean) returns void language plpgsql as $$
begin if cond is not true then raise exception 'FAIL: %', name; end if; raise notice 'PASS: %', name; end $$;
create function fails(name text, stmt text) returns void language plpgsql as $$
begin
  begin execute stmt; set constraints all immediate;
  exception when insufficient_privilege or check_violation or foreign_key_violation then
    raise notice 'PASS: % [%]', name, sqlerrm; return; end;
  raise exception 'FAIL (allowed): %', name;
end $$;
create function acct(p uuid, n text, c text, k text, vis text) returns void language sql as $$
  insert into records (id,household_id,record_type,owner_user_id,visibility) values (p,'a0000000-0000-0000-0000-000000000001','account',auth.uid(),vis);
  insert into accounts (id,household_id,name,class,kind) values (p,'a0000000-0000-0000-0000-000000000001',n,c,k) $$;
create function tx(op text, id text, vis text, lines jsonb) returns jsonb language sql as $$
  select create_transaction(op::uuid, jsonb_build_object('id',id,'household_id','a0000000-0000-0000-0000-000000000001','visibility',vis,'occurred_on','2026-12-01','payee','x','lines',lines)) $$;
create function net_worth() returns numeric language sql stable as $$
  select coalesce(sum(coalesce(
    (select v.value from valuations v where v.account_id=a.id order by as_of desc limit 1) * case a.class when 'liability' then -1 else 1 end,
    (select sum(base_amount) from transaction_lines l where l.account_id=a.id))),0) from accounts a $$;
create function spent() returns numeric language sql stable as $$
  select coalesce(sum(base_amount),0) from transaction_lines l join categories c on c.id=l.category_id where c.kind='expense' $$;

set role authenticated;
select login(1) \g /dev/null
select acct('b0000000-0000-0000-0000-000000000001','My salary a/c','asset','bank','private'),
       acct('b0000000-0000-0000-0000-000000000002','Joint a/c','asset','bank','household'),
       acct('b0000000-0000-0000-0000-000000000003','Home loan','liability','loan','private'),
       acct('b0000000-0000-0000-0000-000000000004','Index fund','asset','investment','private') \g /dev/null

\echo '== Ledger'
select tx('e0000000-0000-0000-0000-000000000001','d0000000-0000-0000-0000-000000000001','private','[{"account_id":"b0000000-0000-0000-0000-000000000001","amount":"200000"},{"category_id":"c0000000-0000-0000-0000-000000000004","amount":"-200000"}]') \g /dev/null
select tx('e0000000-0000-0000-0000-000000000002','d0000000-0000-0000-0000-000000000002','private','[{"account_id":"b0000000-0000-0000-0000-000000000003","amount":"-150000"},{"category_id":"c0000000-0000-0000-0000-000000000004","amount":"150000"}]') \g /dev/null
select ok('opening net worth = 200000 - 150000', net_worth()=50000);
select tx('e0000000-0000-0000-0000-000000000003','d0000000-0000-0000-0000-000000000003','household','[{"account_id":"b0000000-0000-0000-0000-000000000001","amount":"-30000"},{"account_id":"b0000000-0000-0000-0000-000000000002","amount":"30000"}]') \g /dev/null
select ok('transfer changes neither spending nor net worth', spent()=0 and net_worth()=50000);
select tx('e0000000-0000-0000-0000-000000000004','d0000000-0000-0000-0000-000000000004','private','[{"account_id":"b0000000-0000-0000-0000-000000000001","amount":"-10000"},{"account_id":"b0000000-0000-0000-0000-000000000004","amount":"10000"}]') \g /dev/null
select ok('investment purchase is not an expense', spent()=0 and net_worth()=50000);
select tx('e0000000-0000-0000-0000-000000000005','d0000000-0000-0000-0000-000000000005','private','[{"account_id":"b0000000-0000-0000-0000-000000000001","amount":"-25000"},{"account_id":"b0000000-0000-0000-0000-000000000003","amount":"17000"},{"category_id":"c0000000-0000-0000-0000-000000000003","amount":"8000"}]') \g /dev/null
select ok('EMI: only the interest is expense', spent()=8000 and net_worth()=42000);
insert into valuations (account_id,as_of,value) values ('b0000000-0000-0000-0000-000000000004','2026-12-20',11500);
select ok('valuation replaces cost, not added to it', net_worth()=43500);
select fails('unbalanced transaction rejected', $$select tx('e0000000-0000-0000-0000-0000000000f1','d0000000-0000-0000-0000-0000000000f1','private','[{"account_id":"b0000000-0000-0000-0000-000000000001","amount":"-10"},{"category_id":"c0000000-0000-0000-0000-000000000002","amount":"9"}]')$$);
select fails('private transaction on household account rejected', $$select tx('e0000000-0000-0000-0000-0000000000f2','d0000000-0000-0000-0000-0000000000f2','private','[{"account_id":"b0000000-0000-0000-0000-000000000002","amount":"-10"},{"category_id":"c0000000-0000-0000-0000-000000000002","amount":"10"}]')$$);

\echo '== Privacy'
select login(2) \g /dev/null
select ok('member sees only the household account', (select array_agg(name) from accounts)='{Joint a/c}');
select ok('member sees the transfer but not the private account behind it',
  (select count(*) from transaction_lines where transaction_id='d0000000-0000-0000-0000-000000000003')=1);
select ok('member net worth excludes private records', net_worth()=30000);
select fails('member cannot post to a private account', $$select tx('e0000000-0000-0000-0000-0000000000f3','d0000000-0000-0000-0000-0000000000f3','private','[{"account_id":"b0000000-0000-0000-0000-000000000001","amount":"-10"},{"category_id":"c0000000-0000-0000-0000-000000000002","amount":"10"}]')$$);
with u as (update records set household_can_edit=true where id='b0000000-0000-0000-0000-000000000002' returning 1)
  select ok('member cannot edit a view-only household record', (select count(*) from u)=0);
select fails('member cannot create a record owned by someone else', $$insert into records (id,household_id,record_type,owner_user_id) values (gen_random_uuid(),'a0000000-0000-0000-0000-000000000001','task','00000000-0000-0000-0000-000000000001')$$);
select fails('member cannot share someone else''s record to themselves', $$insert into record_shares values ('b0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002',true)$$);
select login(1) \g /dev/null
update records set household_can_edit=true where id='b0000000-0000-0000-0000-000000000002';
select login(2) \g /dev/null
select fails('editor cannot change sharing or take over a record', $$update records set visibility='private' where id='b0000000-0000-0000-0000-000000000002'$$);
select login(3) \g /dev/null
select ok('read-only member can view household records', (select count(*) from accounts)=1);
select fails('read-only member cannot create', $$select acct(gen_random_uuid(),'x','asset','cash','private')$$);
select login(9) \g /dev/null
select ok('outsider sees nothing', (select count(*) from records)=0 and (select count(*) from transaction_lines)=0 and (select count(*) from household_members)=1);

\echo '== Selected sharing and revocation'
select login(1) \g /dev/null
update records set visibility='selected' where id='b0000000-0000-0000-0000-000000000004';
insert into record_shares values ('b0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002',false);
select login(2) \g /dev/null
select ok('selected member sees it', exists(select 1 from accounts where name='Index fund'));
select login(3) \g /dev/null
select ok('unselected member does not', not exists(select 1 from accounts where name='Index fund'));
select login(1) \g /dev/null
update records set visibility='private' where id='b0000000-0000-0000-0000-000000000004';
select login(2) \g /dev/null
select ok('after revocation it is gone and the device is told to purge',
  not exists(select 1 from accounts where name='Index fund') and exists(select 1 from access_events where record_id='b0000000-0000-0000-0000-000000000004'));

\echo '== Sync'
select login(1) \g /dev/null
select ok('retried operation is applied once',
  tx('e0000000-0000-0000-0000-000000000005','d0000000-0000-0000-0000-000000000005','private','[]')->>'replayed'='true'
  and (select count(*) from transactions)=5);
select ok('edit at current version applies', update_transaction('e0000000-0000-0000-0000-000000000011','d0000000-0000-0000-0000-000000000005',1,'HDFC')->>'status'='applied');
select ok('stale edit is reported as a conflict', update_transaction('e0000000-0000-0000-0000-000000000012','d0000000-0000-0000-0000-000000000005',1,'SBI')->>'status'='conflict');
select ok('conflict did not overwrite', (select payee from transactions where id='d0000000-0000-0000-0000-000000000005')='HDFC');
