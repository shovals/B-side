-- Blocking, reporting and suspension (0003_safety.sql). Run by supabase/tests/run.sh.
\set ON_ERROR_STOP on
\set QUIET on

create function pg_temp.act_as(u text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u, false); execute 'set role authenticated'; end $$;
create function pg_temp.must_fail(label text, stmt text) returns void language plpgsql as $$
begin
  begin execute stmt; exception when others then raise notice 'ok   % (refused: %)', label, sqlerrm; return; end;
  raise exception 'FAIL % — statement was allowed', label;
end $$;
create function pg_temp.must_eq(label text, got bigint, want bigint) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FAIL % — got %, want %', label, got, want; end if;
  raise notice 'ok   %', label;
end $$;

-- Five users: a … e, each with a profile.
insert into auth.users select ('0000000' || n || '-0000-0000-0000-000000000000')::uuid from generate_series(1, 5) n;
insert into profiles (id, name) select id, 'user' || substr(id::text, 8, 1) from auth.users;
\set A '00000001-0000-0000-0000-000000000000'
\set B '00000002-0000-0000-0000-000000000000'
\set C '00000003-0000-0000-0000-000000000000'
\set D '00000004-0000-0000-0000-000000000000'
\set E '00000005-0000-0000-0000-000000000000'

-- A and B match and chat.
insert into likes values (:'A', :'B', 'like'), (:'B', :'A', 'like');
insert into messages (match_id, sender, body) select id, :'A', 'hello B' from matches;
insert into messages (match_id, sender, body) select id, :'B', 'nasty message' from matches;
select pg_temp.must_eq('setup: A and B are matched', (select count(*) from matches), 1);

-- Users can't suspend/unsuspend themselves.
select pg_temp.act_as(:'B');
select pg_temp.must_fail('cannot touch own suspended flag', format($$update profiles set suspended = false where id = %L$$, :'B'));
update profiles set bio = 'still allowed' where id = :'B';
select pg_temp.must_eq('can still edit own bio', (select count(*) from profiles where bio = 'still allowed'), 1);
reset role;

-- A reports B.
select pg_temp.act_as(:'A');
select pg_temp.must_fail('cannot report as someone else',
  format($$insert into reports (reporter, reported, reason) values (%L, %L, 'spam')$$, :'C', :'B'));
select pg_temp.must_fail('cannot plant fake evidence',
  format($$insert into reports (reporter, reported, reason, evidence) values (%L, %L, 'spam', '[{"body":"fake"}]')$$, :'A', :'B'));
insert into reports (reporter, reported, reason, details) values (:'A', :'B', 'harassment', 'see chat');
select pg_temp.must_eq('reporting also blocks', (select count(*) from blocks where blocker = :'A' and blocked = :'B'), 1);
select pg_temp.must_eq('block stores their name for the blocked list', (select count(*) from blocks where blocked_name = 'user2'), 1);
select pg_temp.must_eq('the match is gone', (select count(*) from matches), 0);
select pg_temp.must_eq('A no longer sees B''s profile', (select count(*) from profiles where id = :'B'), 0);
select pg_temp.must_eq('A sees their own report', (select count(*) from reports), 1);
reset role;
-- A fresh pair, so the like is refused by the block rule and not by the existing like.
select pg_temp.act_as(:'E');
insert into blocks (blocker, blocked) values (:'E', :'C');
select pg_temp.must_fail('cannot like someone you blocked', format($$insert into likes values (%L, %L, 'like')$$, :'E', :'C'));
delete from blocks where blocker = :'E';
reset role;
select pg_temp.act_as(:'B');
select pg_temp.must_eq('B no longer sees A either', (select count(*) from profiles where id = :'A'), 0);
select pg_temp.must_eq('B cannot see A''s block', (select count(*) from blocks), 0);
select pg_temp.must_eq('B cannot see the report about them', (select count(*) from reports), 0);
select pg_temp.must_fail('B cannot like A after being blocked', format($$insert into likes values (%L, %L, 'like')$$, :'B', :'A'));
reset role;

select pg_temp.must_eq('evidence kept both messages', (select jsonb_array_length(evidence) from reports), 2);
select pg_temp.must_eq('evidence includes B''s message', (select count(*) from reports where evidence::text like '%nasty message%'), 1);
select pg_temp.must_eq('chat itself was deleted with the match', (select count(*) from messages), 0);

-- Two more reporters → B is suspended.
select pg_temp.act_as(:'C');
insert into reports (reporter, reported, reason) values (:'C', :'B', 'fake');
reset role;
select pg_temp.must_eq('2 reporters: not suspended yet', (select count(*) from profiles where id = :'B' and suspended), 0);
select pg_temp.act_as(:'D');
insert into reports (reporter, reported, reason) values (:'D', :'B', 'spam');
reset role;
select pg_temp.must_eq('3 reporters: suspended', (select count(*) from profiles where id = :'B' and suspended), 1);

select pg_temp.act_as(:'E');
select pg_temp.must_eq('a suspended profile is hidden from others', (select count(*) from profiles where id = :'B'), 0);
select pg_temp.must_eq('…while E still sees everyone else', (select count(*) from profiles), 4);
reset role;
select pg_temp.act_as(:'B');
select pg_temp.must_eq('B still sees their own profile', (select count(*) from profiles where id = :'B'), 1);
reset role;

-- Unblocking.
select pg_temp.act_as(:'C');
delete from blocks where blocker = :'C' and blocked = :'B';
reset role;
select pg_temp.must_eq('C can unblock', (select count(*) from blocks where blocker = :'C'), 0);
select pg_temp.act_as(:'E');
delete from blocks where blocker = :'A';
reset role;
select pg_temp.must_eq('someone else cannot remove A''s block', (select count(*) from blocks where blocker = :'A'), 1);

-- Admin view is not reachable from the app.
select pg_temp.act_as(:'A');
select pg_temp.must_fail('app users cannot read reports_overview', 'select * from reports_overview');
reset role;

\echo ALL SAFETY TESTS PASSED
