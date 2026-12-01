-- B-Side: initial schema.
-- Run once in the Supabase dashboard: SQL Editor → New query → paste → Run.
--
-- Privacy rules enforced here (Row Level Security), not in the app:
--   * You only ever see your own likes/passes. Nobody can tell who liked them
--     until it becomes a match.
--   * Matches, messages and games are visible only to the two people in them.
--   * In "This or That", you can't see the other person's answers until you've
--     both finished.

-- ───────────────────────── profiles ─────────────────────────
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 40),
  bio          text not null default '' check (char_length(bio) <= 120),
  color        text not null default '#FF5E7E',
  top_artists  jsonb not null default '[]'::jsonb,   -- [{id, name, genres[]}], best first
  last_played  jsonb,                                -- {name, artist, playedAt?}
  music_source text not null default 'manual' check (music_source in ('spotify', 'manual')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles are visible to signed-in users"
  on public.profiles for select to authenticated using (true);
create policy "insert own profile"
  on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "update own profile"
  on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- Deleting your profile also deletes your likes, matches, messages and game answers (cascade).
create policy "delete own profile"
  on public.profiles for delete to authenticated using (id = auth.uid());

-- ───────────────────────── likes ─────────────────────────
create table public.likes (
  liker      uuid not null references public.profiles (id) on delete cascade,
  likee      uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('like', 'pass')),
  created_at timestamptz not null default now(),
  primary key (liker, likee),
  check (liker <> likee)
);

alter table public.likes enable row level security;

create policy "see only my own swipes"
  on public.likes for select to authenticated using (liker = auth.uid());
create policy "swipe as myself"
  on public.likes for insert to authenticated with check (liker = auth.uid());

-- ───────────────────────── matches ─────────────────────────
create table public.matches (
  id         uuid primary key default gen_random_uuid(),
  user_a     uuid not null references public.profiles (id) on delete cascade,
  user_b     uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_a, user_b),
  check (user_a < user_b)   -- one row per pair, regardless of who liked first
);

alter table public.matches enable row level security;

create policy "see my matches"
  on public.matches for select to authenticated using (auth.uid() in (user_a, user_b));
-- No insert policy: matches are created only by the trigger below.

create or replace function public.is_match_member(m uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from matches where id = m and auth.uid() in (user_a, user_b));
$$;

-- A like that is answered by a like becomes a match.
create or replace function public.handle_like()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'like' and exists (
    select 1 from likes where liker = new.likee and likee = new.liker and kind = 'like'
  ) then
    insert into matches (user_a, user_b)
    values (least(new.liker, new.likee), greatest(new.liker, new.likee))
    on conflict do nothing;
  end if;
  return new;
end;
$$;

create trigger on_like after insert on public.likes
  for each row execute function public.handle_like();

-- ───────────────────────── messages ─────────────────────────
create table public.messages (
  id         uuid primary key default gen_random_uuid(),
  match_id   uuid not null references public.matches (id) on delete cascade,
  sender     uuid references public.profiles (id) on delete cascade,  -- null for system messages
  kind       text not null default 'text' check (kind in ('text', 'game_done')),
  body       text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index messages_match_idx on public.messages (match_id, created_at);
alter table public.messages enable row level security;

create policy "read messages in my matches"
  on public.messages for select to authenticated using (public.is_match_member(match_id));
create policy "send text messages in my matches"
  on public.messages for insert to authenticated
  with check (sender = auth.uid() and kind = 'text' and public.is_match_member(match_id));

-- ───────────────────────── This or That ─────────────────────────
create table public.games (
  match_id   uuid primary key references public.matches (id) on delete cascade,
  questions  jsonb not null,   -- [{a, b}]
  created_at timestamptz not null default now()
);

alter table public.games enable row level security;

create policy "see games in my matches"
  on public.games for select to authenticated using (public.is_match_member(match_id));
create policy "start a game in my match"
  on public.games for insert to authenticated with check (public.is_match_member(match_id));

create table public.game_answers (
  match_id     uuid not null references public.games (match_id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  answers      jsonb not null,   -- [0|1, ...], one per question
  completed_at timestamptz not null default now(),
  primary key (match_id, user_id)
);

alter table public.game_answers enable row level security;

create or replace function public.game_finished(m uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select (select count(*) from game_answers where match_id = m) >= 2;
$$;

create policy "see my answers, and theirs once we both finished"
  on public.game_answers for select to authenticated
  using (user_id = auth.uid() or (public.is_match_member(match_id) and public.game_finished(match_id)));
create policy "submit my answers"
  on public.game_answers for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.is_match_member(match_id)
    and jsonb_array_length(answers) = (select jsonb_array_length(questions) from games g where g.match_id = game_answers.match_id)
  );

-- When the second person finishes, post the result into the chat.
create or replace function public.handle_game_answer()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  a jsonb;
  b jsonb;
  agree int := 0;
  total int;
begin
  if (select count(*) from game_answers where match_id = new.match_id) < 2 then
    return new;
  end if;
  select answers into a from game_answers where match_id = new.match_id order by user_id limit 1;
  select answers into b from game_answers where match_id = new.match_id order by user_id desc limit 1;
  total := jsonb_array_length(a);
  for i in 0 .. total - 1 loop
    if a -> i = b -> i then agree := agree + 1; end if;
  end loop;
  insert into messages (match_id, sender, kind, body)
  values (new.match_id, null, 'game_done', jsonb_build_object('agree', agree, 'total', total)::text);
  return new;
end;
$$;

create trigger on_game_answer after insert on public.game_answers
  for each row execute function public.handle_game_answer();

-- ───────────────────────── realtime ─────────────────────────
-- Realtime respects the RLS policies above.
alter publication supabase_realtime add table public.messages, public.matches, public.game_answers;
