-- B-Side: explicit table privileges.
-- Newer Supabase projects don't grant the API roles access to new tables
-- automatically, so each table gets exactly what the app needs. RLS policies
-- (0001_init.sql) still decide which rows each user can touch.
-- Signed-out visitors (anon) get nothing.

revoke all on public.profiles, public.likes, public.matches, public.messages, public.games, public.game_answers from anon;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles     to authenticated;
grant select, insert                 on public.likes        to authenticated;
grant select                         on public.matches      to authenticated;
grant select, insert                 on public.messages     to authenticated;
grant select, insert                 on public.games        to authenticated;
grant select, insert                 on public.game_answers to authenticated;

grant execute on function public.is_match_member(uuid), public.game_finished(uuid) to authenticated;
revoke execute on function public.is_match_member(uuid), public.game_finished(uuid) from anon, public;
