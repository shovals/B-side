-- B-Side: blocking, reporting, and automatic suspension.
-- Run once in the Supabase SQL Editor, after 0001 and 0002.
--
-- Blocking is mutual in effect: once either person blocks the other, neither
-- sees the other's profile, they can't like each other, and any match between
-- them (with its chat) is removed.
-- Reporting always blocks too, and keeps a copy of the recent chat as evidence,
-- so a report survives the match being deleted.
-- When 3 different people report someone, the profile is suspended (hidden from
-- everyone but its owner) until an admin reviews it.

-- ───────────────────────── suspension flag ─────────────────────────
alter table public.profiles add column suspended boolean not null default false;

-- Users must not be able to lift their own suspension: limit which columns they may write.
revoke insert, update on public.profiles from authenticated;
grant insert (id, name, bio, color, top_artists, last_played, music_source) on public.profiles to authenticated;
-- id is included because the app saves profiles with an upsert (RLS still pins it to auth.uid()).
grant update (id, name, bio, color, top_artists, last_played, music_source, updated_at) on public.profiles to authenticated;

-- ───────────────────────── blocks ─────────────────────────
create table public.blocks (
  blocker      uuid not null references public.profiles (id) on delete cascade,
  blocked      uuid not null references public.profiles (id) on delete cascade,
  blocked_name text not null default '',   -- so "Blocked users" can show a name after the profile is hidden
  created_at   timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);

alter table public.blocks enable row level security;
grant select, insert, delete on public.blocks to authenticated;

create policy "see my blocks"     on public.blocks for select to authenticated using (blocker = auth.uid());
create policy "block as myself"   on public.blocks for insert to authenticated with check (blocker = auth.uid());
create policy "unblock my blocks" on public.blocks for delete to authenticated using (blocker = auth.uid());

-- True if either person has blocked the other. Security definer: the other side's block is not visible to us.
create or replace function public.blocked_between(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a)
  );
$$;
revoke execute on function public.blocked_between(uuid, uuid) from anon, public;
grant execute on function public.blocked_between(uuid, uuid) to authenticated;

-- A block removes the match between the two (and its chat and game, by cascade).
create or replace function public.handle_block()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from matches
  where user_a = least(new.blocker, new.blocked) and user_b = greatest(new.blocker, new.blocked);
  return new;
end;
$$;

create trigger on_block after insert on public.blocks
  for each row execute function public.handle_block();

-- Hide blocked and suspended profiles (you always see your own).
drop policy "profiles are visible to signed-in users" on public.profiles;
create policy "profiles are visible unless blocked or suspended"
  on public.profiles for select to authenticated
  using (id = auth.uid() or (not suspended and not public.blocked_between(auth.uid(), id)));

-- No likes across a block.
drop policy "swipe as myself" on public.likes;
create policy "swipe as myself"
  on public.likes for insert to authenticated
  with check (liker = auth.uid() and not public.blocked_between(liker, likee));

-- Belt and braces: never create a match across a block, even if a like slipped in earlier.
create or replace function public.handle_like()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'like'
     and not blocked_between(new.liker, new.likee)
     and exists (select 1 from likes where liker = new.likee and likee = new.liker and kind = 'like')
  then
    insert into matches (user_a, user_b)
    values (least(new.liker, new.likee), greatest(new.liker, new.likee))
    on conflict do nothing;
  end if;
  return new;
end;
$$;

-- ───────────────────────── reports ─────────────────────────
create table public.reports (
  id         uuid primary key default gen_random_uuid(),
  reporter   uuid references public.profiles (id) on delete set null,
  reported   uuid not null references public.profiles (id) on delete cascade,
  reason     text not null check (reason in ('fake', 'inappropriate', 'harassment', 'underage', 'spam', 'other')),
  details    text not null default '' check (char_length(details) <= 1000),
  evidence   jsonb not null default '[]'::jsonb,   -- recent chat between the two, filled in by the server
  status     text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  created_at timestamptz not null default now(),
  check (reporter <> reported)
);

create index reports_reported_idx on public.reports (reported, status);
alter table public.reports enable row level security;
-- Users can file reports and see their own; only admins (dashboard / service role) see the rest.
grant select, insert (reporter, reported, reason, details) on public.reports to authenticated;

create policy "file a report as myself"
  on public.reports for insert to authenticated with check (reporter = auth.uid());
create policy "see reports I filed"
  on public.reports for select to authenticated using (reporter = auth.uid());

-- Before the report is stored: attach the last 50 messages between the two as evidence.
-- Done server-side so the reporter can neither invent nor omit messages.
create or replace function public.capture_report_evidence()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.evidence := coalesce((
    select jsonb_agg(jsonb_build_object('sender', m.sender, 'body', m.body, 'at', m.created_at) order by m.created_at)
    from (
      select msg.* from messages msg
      join matches mt on mt.id = msg.match_id
      where mt.user_a = least(new.reporter, new.reported) and mt.user_b = greatest(new.reporter, new.reported)
        and msg.kind = 'text'
      order by msg.created_at desc
      limit 50
    ) m
  ), '[]'::jsonb);
  new.status := 'open';
  return new;
end;
$$;

create trigger before_report before insert on public.reports
  for each row execute function public.capture_report_evidence();

-- After the report: block, and suspend at 3 distinct reporters with open reports.
create or replace function public.handle_report()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into blocks (blocker, blocked, blocked_name)
  values (new.reporter, new.reported, coalesce((select name from profiles where id = new.reported), ''))
  on conflict do nothing;

  if (select count(distinct reporter) from reports where reported = new.reported and status = 'open') >= 3 then
    update profiles set suspended = true where id = new.reported;
  end if;
  return new;
end;
$$;

create trigger after_report after insert on public.reports
  for each row execute function public.handle_report();

-- ───────────────────────── admin view ─────────────────────────
-- For reviewing in the dashboard (Table Editor → reports_overview). Not exposed to app users.
create view public.reports_overview as
  select r.created_at, r.status, r.reason, r.details,
         reporter.name as reporter_name, reported.name as reported_name,
         reported.suspended as reported_is_suspended,
         (select count(distinct reporter) from reports r2 where r2.reported = r.reported) as total_reporters,
         r.evidence, r.id as report_id, r.reported as reported_id
  from reports r
  left join profiles reporter on reporter.id = r.reporter
  join profiles reported on reported.id = r.reported;
revoke all on public.reports_overview from anon, authenticated;
