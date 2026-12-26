#!/usr/bin/env bash
# Runs the design prototype in a throwaway local Postgres 15+. Usage: ./run.sh  (as a non-root user)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; bin="${PG_BIN:-$(pg_config --bindir)}"
d="$(mktemp -d)"; trap '"$bin/pg_ctl" -D "$d/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$d"' EXIT
"$bin/initdb" -D "$d/db" -U postgres -A trust >/dev/null
"$bin/pg_ctl" -D "$d/db" -o "-k $d -c listen_addresses=''" -w -l "$d/log" start >/dev/null
q() { psql -X -q -At -v ON_ERROR_STOP=1 -h "$d" -U postgres "$@"; }
q -f "$here/core.sql"
q -f "$here/test.sql" 2>&1 | sed -E 's/^.*NOTICE:  //' | grep -v '^$'

echo '== Slow commit is not skipped by the sync cursor'
me="set role authenticated; set request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';"
ins="insert into records(id,household_id,record_type,owner_user_id) values"
hh="'a0000000-0000-0000-0000-000000000001','task','00000000-0000-0000-0000-000000000001'"
cur=$(q -c "select pg_snapshot_xmax(pg_current_snapshot())")
q -c "$me begin; $ins ('f0000000-0000-0000-0000-000000000001',$hh); select pg_sleep(2); commit;" >/dev/null & slow=$!
sleep 0.7
q -c "$me $ins ('f0000000-0000-0000-0000-000000000002',$hh);"
during=$(q -c "$me select count(*) from pull_changes('$cur')" | tail -1); wait $slow
after=$(q -c "$me select count(*) from pull_changes('$cur')" | tail -1)
[[ $during == 0 && $after == 2 ]] && echo "PASS: held back while in flight, then both delivered" || { echo "FAIL: during=$during after=$after"; exit 1; }

echo '== RLS cost: 100,000 transactions in one household'
q -c "insert into records(id,household_id,record_type,owner_user_id,created_by,visibility)
  select md5(i::text)::uuid,'a0000000-0000-0000-0000-000000000001','transaction',
    ('00000000-0000-0000-0000-00000000000'||(1+i%2))::uuid,'00000000-0000-0000-0000-000000000001',
    case when i%3=0 then 'household' else 'private' end from generate_series(1,100000) i;
  insert into transactions(id,household_id,occurred_on) select md5(i::text)::uuid,'a0000000-0000-0000-0000-000000000001',date '2016-01-01'+(i%4000) from generate_series(1,100000) i;
  insert into transaction_lines(transaction_id,household_id,category_id,amount,base_amount)
    select md5(i::text)::uuid,'a0000000-0000-0000-0000-000000000001',('c0000000-0000-0000-0000-00000000000'||c)::uuid,a,a
    from generate_series(1,100000) i, (values (1,-10),(2,10)) v(c,a); analyze;"
t() { q -c "$me explain analyze $1" | grep 'Execution Time' | sed "s/^/$2: /"; }
t "select * from transactions where household_id='a0000000-0000-0000-0000-000000000001' order by occurred_on desc, id limit 50" "newest 50 transactions"
t "select category_id,sum(base_amount) from transaction_lines l join transactions t on t.id=l.transaction_id where occurred_on >= '2026-11-01' group by 1" "one month by category"
t "select category_id,sum(base_amount) from transaction_lines group by 1" "all-time by category"
