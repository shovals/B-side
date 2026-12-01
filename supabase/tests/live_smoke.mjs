// End-to-end smoke test against a real Supabase project, with three throwaway users.
// Needs .env (URL + publishable key) and anonymous sign-ins enabled.
// Usage: node supabase/tests/live_smoke.mjs
// Cleans up its profiles (and with them likes/matches/messages) at the end.
// The anonymous auth users themselves stay in Authentication → Users; delete them there if you like.
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = Object.fromEntries(
  readFileSync(new URL('../../.env', import.meta.url), 'utf8')
    .split('\n')
    .filter((l) => l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
);
const URL_ = env.EXPO_PUBLIC_SUPABASE_URL;
const KEY = env.EXPO_PUBLIC_SUPABASE_KEY;
if (!URL_ || !KEY) throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL / _KEY in .env');

let failures = 0;
const ok = (cond, label) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${label}`);
  if (!cond) failures++;
};
const must = ({ data, error }, label) => {
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function user(name, artists) {
  const c = createClient(URL_, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data } = must(await c.auth.signInAnonymously(), `sign in ${name}`);
  const id = data.user.id;
  must(
    await c.from('profiles').insert({
      id,
      name: `test-${name}`,
      bio: 'smoke test',
      top_artists: artists.map((a) => ({ id: a.toLowerCase(), name: a, genres: ['rock'] })),
      last_played: { name: 'Song', artist: artists[0] },
    }),
    `profile ${name}`,
  );
  return { c, id, name };
}

const A = await user('A', ['Radiohead', 'Blur']);
const B = await user('B', ['Blur', 'Oasis']);
const C = await user('C', ['Metallica']);
ok(true, 'three anonymous users signed in and created profiles');

try {
  const seen = must(await A.c.from('profiles').select('id').in('id', [B.id, C.id]), 'browse');
  ok(seen.length === 2, 'A can browse other profiles');

  const fake = await A.c.from('profiles').update({ name: 'hacked' }).eq('id', B.id).select();
  ok(!fake.error && fake.data.length === 0, "A cannot edit B's profile");

  // B listens for a new match and new messages in realtime.
  const live = { match: false, message: null };
  const ch = B.c
    .channel('smoke')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'matches' }, () => (live.match = true))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (p) => (live.message = p.new.body))
    .subscribe();
  await sleep(2500);

  must(await A.c.from('likes').insert({ liker: A.id, likee: B.id, kind: 'like' }), 'A likes B');
  must(await C.c.from('likes').insert({ liker: C.id, likee: A.id, kind: 'like' }), 'C likes A');
  ok((must(await B.c.from('likes').select('*'), 'B likes')).length === 0, 'B cannot see that A liked them');
  ok((must(await A.c.from('likes').select('*'), 'A likes')).length === 1, "A cannot see C's like on them");
  ok((must(await A.c.from('matches').select('*'), 'matches')).length === 0, 'one-sided like is not a match');

  must(await B.c.from('likes').insert({ liker: B.id, likee: A.id, kind: 'like' }), 'B likes A');
  const [a, b] = [A.id, B.id].sort();
  const match = must(await A.c.from('matches').select('*').eq('user_a', a).eq('user_b', b).maybeSingle(), 'find match');
  ok(!!match, 'mutual like creates a match');
  ok((must(await C.c.from('matches').select('*'), 'C matches')).length === 0, 'outsider cannot see the match');

  must(await A.c.from('messages').insert({ match_id: match.id, sender: A.id, body: 'hi from A' }), 'A sends');
  const fakeSys = await A.c.from('messages').insert({ match_id: match.id, sender: A.id, kind: 'game_done', body: 'x' });
  ok(!!fakeSys.error, 'cannot fake a system message');
  const intrude = await C.c.from('messages').insert({ match_id: match.id, sender: C.id, body: 'intruder' });
  ok(!!intrude.error, 'outsider cannot post into the chat');
  ok((must(await C.c.from('messages').select('*'), 'C reads')).length === 0, 'outsider cannot read the chat');

  const questions = [{ a: 'Oasis', b: 'Blur' }, { a: 'Nirvana', b: 'Pearl Jam' }, { a: 'Bach', b: 'Mozart' }];
  must(await A.c.from('games').upsert({ match_id: match.id, questions }, { onConflict: 'match_id', ignoreDuplicates: true }), 'start game');
  must(await B.c.from('games').upsert({ match_id: match.id, questions: [] }, { onConflict: 'match_id', ignoreDuplicates: true }), 'B start game again');
  const game = must(await B.c.from('games').select('*').eq('match_id', match.id).single(), 'read game');
  ok(game.questions.length === 3, "second start keeps the first person's questions");

  must(await A.c.from('game_answers').insert({ match_id: match.id, user_id: A.id, answers: [0, 1, 1] }), 'A answers');
  ok((must(await B.c.from('game_answers').select('*'), 'peek')).length === 0, "B cannot peek at A's answers");
  must(await B.c.from('game_answers').insert({ match_id: match.id, user_id: B.id, answers: [0, 0, 1] }), 'B answers');
  ok((must(await B.c.from('game_answers').select('*'), 'reveal')).length === 2, 'answers revealed after both finish');
  const sys = must(await B.c.from('messages').select('*').eq('kind', 'game_done'), 'system msg');
  ok(sys.length === 1 && JSON.parse(sys[0].body).agree === 2, 'game result posted to chat (agreed 2 of 3)');

  await sleep(2500);
  ok(live.match, 'B got the new match in realtime');
  ok(live.message === 'hi from A' || live.message?.includes('agree'), 'B got chat messages in realtime');
  await B.c.removeChannel(ch);
} finally {
  for (const u of [A, B, C]) {
    await u.c.from('profiles').delete().eq('id', u.id);
    await u.c.auth.signOut();
  }
  const left = must(await C.c.from('profiles').select('id').in('id', [A.id, B.id, C.id]), 'cleanup check');
  console.log(left.length === 0 ? 'cleaned up test profiles' : `WARNING: ${left.length} test profiles left`);
}

console.log(failures ? `\n${failures} FAILED` : '\nALL LIVE CHECKS PASSED');
process.exit(failures ? 1 : 0);
