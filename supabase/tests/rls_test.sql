-- Run against a scratch database after shim.sql and the migration (see supabase/tests/run.sh).
\set ON_ERROR_STOP on
\set QUIET on

create function pg_temp.act_as(u text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', u, false);
  execute 'set role authenticated';
end $$;

create function pg_temp.must_fail(label text, stmt text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    raise notice 'ok   % (refused: %)', label, sqlerrm;
    return;
  end;
  raise exception 'FAIL % — statement was allowed', label;
end $$;

create function pg_temp.must_eq(label text, got bigint, want bigint) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FAIL % — got %, want %', label, got, want; end if;
  raise notice 'ok   %', label;
end $$;

insert into auth.users values
  ('aaaaaaaa-0000-0000-0000-000000000000'),
  ('bbbbbbbb-0000-0000-0000-000000000000'),
  ('cccccccc-0000-0000-0000-000000000000');

-- Profiles
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-000000000000');
insert into profiles (id, name) values ('aaaaaaaa-0000-0000-0000-000000000000', 'A');
select pg_temp.must_fail('cannot create a profile for someone else',
  $$insert into profiles (id, name) values ('bbbbbbbb-0000-0000-0000-000000000000', 'fake B')$$);
reset role;
select pg_temp.act_as('bbbbbbbb-0000-0000-0000-000000000000');
insert into profiles (id, name) values ('bbbbbbbb-0000-0000-0000-000000000000', 'B');
reset role;
select pg_temp.act_as('cccccccc-0000-0000-0000-000000000000');
insert into profiles (id, name) values ('cccccccc-0000-0000-0000-000000000000', 'C');
select pg_temp.must_eq('everyone can browse profiles', (select count(*) from profiles), 3);
update profiles set name = 'hacked' where id = 'aaaaaaaa-0000-0000-0000-000000000000';
reset role;
select pg_temp.must_eq('cannot edit someone else''s profile', (select count(*) from profiles where name = 'hacked'), 0);

-- Likes and matching
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-000000000000');
insert into likes values ('aaaaaaaa-0000-0000-0000-000000000000', 'bbbbbbbb-0000-0000-0000-000000000000', 'like');
insert into likes values ('aaaaaaaa-0000-0000-0000-000000000000', 'cccccccc-0000-0000-0000-000000000000', 'pass');
select pg_temp.must_eq('no match after a one-sided like', (select count(*) from matches), 0);
select pg_temp.must_fail('cannot swipe as someone else',
  $$insert into likes values ('bbbbbbbb-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'like')$$);
select pg_temp.must_fail('cannot create a match directly',
  $$insert into matches (user_a, user_b) values ('aaaaaaaa-0000-0000-0000-000000000000', 'cccccccc-0000-0000-0000-000000000000')$$);
reset role;

select pg_temp.act_as('bbbbbbbb-0000-0000-0000-000000000000');
select pg_temp.must_eq('B cannot see that A liked them', (select count(*) from likes), 0);
insert into likes values ('bbbbbbbb-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'like');
select pg_temp.must_eq('mutual like creates a match B can see', (select count(*) from matches), 1);
reset role;

select pg_temp.act_as('cccccccc-0000-0000-0000-000000000000');
select pg_temp.must_eq('C cannot see the A–B match', (select count(*) from matches), 0);
select pg_temp.must_eq('C cannot see A''s pass on them', (select count(*) from likes), 0);
insert into likes values ('cccccccc-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'like');
select pg_temp.must_eq('like answered by a pass is not a match', (select count(*) from matches), 0);
reset role;

-- Messages
select id as mid from matches \gset
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-000000000000');
insert into messages (match_id, sender, body) values (:'mid', 'aaaaaaaa-0000-0000-0000-000000000000', 'hi');
select pg_temp.must_fail('cannot send as the other person',
  format($$insert into messages (match_id, sender, body) values (%L, 'bbbbbbbb-0000-0000-0000-000000000000', 'x')$$, :'mid'));
select pg_temp.must_fail('cannot fake a system message',
  format($$insert into messages (match_id, sender, kind, body) values (%L, 'aaaaaaaa-0000-0000-0000-000000000000', 'game_done', 'x')$$, :'mid'));
reset role;
select pg_temp.act_as('cccccccc-0000-0000-0000-000000000000');
select pg_temp.must_eq('outsider cannot read messages', (select count(*) from messages), 0);
select pg_temp.must_fail('outsider cannot post into the match',
  format($$insert into messages (match_id, sender, body) values (%L, 'cccccccc-0000-0000-0000-000000000000', 'x')$$, :'mid'));
reset role;

-- This or That
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-000000000000');
insert into games (match_id, questions) values (:'mid', '[{"a":"Oasis","b":"Blur"},{"a":"Nirvana","b":"Pearl Jam"},{"a":"Bach","b":"Mozart"}]');
select pg_temp.must_fail('answers must match the number of questions',
  format($$insert into game_answers (match_id, user_id, answers) values (%L, 'aaaaaaaa-0000-0000-0000-000000000000', '[0]')$$, :'mid'));
insert into game_answers (match_id, user_id, answers) values (:'mid', 'aaaaaaaa-0000-0000-0000-000000000000', '[0,1,1]');
reset role;
select pg_temp.act_as('bbbbbbbb-0000-0000-0000-000000000000');
select pg_temp.must_eq('B cannot peek at A''s answers before finishing', (select count(*) from game_answers), 0);
insert into game_answers (match_id, user_id, answers) values (:'mid', 'bbbbbbbb-0000-0000-0000-000000000000', '[0,0,1]');
select pg_temp.must_eq('after both finish, B sees both answers', (select count(*) from game_answers), 2);
select pg_temp.must_eq('result posted to chat: agreed on 2',
  (select (body::jsonb ->> 'agree')::int from messages where kind = 'game_done'), 2);
reset role;
select pg_temp.act_as('cccccccc-0000-0000-0000-000000000000');
select pg_temp.must_eq('outsider sees no answers', (select count(*) from game_answers), 0);
select pg_temp.must_eq('outsider sees no game', (select count(*) from games), 0);
reset role;

-- Deleting a profile
select pg_temp.act_as('cccccccc-0000-0000-0000-000000000000');
delete from profiles where id = 'aaaaaaaa-0000-0000-0000-000000000000';
reset role;
select pg_temp.must_eq('cannot delete someone else''s profile', (select count(*) from profiles), 3);
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-000000000000');
delete from profiles where id = 'aaaaaaaa-0000-0000-0000-000000000000';
reset role;
select pg_temp.must_eq('deleting my profile removes my matches', (select count(*) from matches), 0);
select pg_temp.must_eq('…and the chat with them', (select count(*) from messages), 0);
select pg_temp.must_eq('…and my likes', (select count(*) from likes where liker = 'aaaaaaaa-0000-0000-0000-000000000000'), 0);

\echo ALL RLS TESTS PASSED
