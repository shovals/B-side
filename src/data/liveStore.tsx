import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Artist, Choice, GameQuestion, Match, Message, Profile, Track } from '../lib/types';
import { computeMatch } from '../lib/matching';
import { buildQuestions } from '../lib/game';
import { CATALOG, MATCHUPS } from './catalog';
import { strings } from '../i18n/strings';
import { useSettings } from './settings';
import { sb } from './supabase';
import { StoreContext, type Candidate, type Me, type Store } from './store';

/** Live mode: real people through Supabase. Privacy rules live in supabase/migrations (RLS). */

type ProfileRow = {
  id: string;
  name: string;
  bio: string;
  color: string;
  top_artists: Artist[];
  last_played: Track | null;
  music_source: 'spotify' | 'manual';
};
type MatchRow = { id: string; user_a: string; user_b: string; created_at: string };
type MessageRow = { id: string; match_id: string; sender: string | null; kind: 'text' | 'game_done'; body: string; created_at: string };
type GameRow = { match_id: string; questions: GameQuestion[] };
type AnswerRow = { match_id: string; user_id: string; answers: Choice[] };

const toProfile = (r: ProfileRow): Profile => ({
  id: r.id,
  name: { he: r.name, en: r.name },
  bio: { he: r.bio, en: r.bio },
  color: r.color,
  music: { topArtists: r.top_artists ?? [], lastPlayed: r.last_played, source: r.music_source },
});

const meToRow = (id: string, me: Me) => ({
  id,
  name: me.name,
  bio: me.bio,
  color: me.color,
  top_artists: me.music.topArtists,
  last_played: me.music.lastPlayed,
  music_source: me.music.source === 'spotify' ? 'spotify' : 'manual',
});

/** Signs in (anonymously, on first run) and saves the profile. */
export async function createLiveProfile(me: Me): Promise<void> {
  const client = sb();
  let { data: { session } } = await client.auth.getSession();
  if (!session) {
    const { data, error } = await client.auth.signInAnonymously();
    if (error) throw error;
    session = data.session;
  }
  if (!session) throw new Error('No session');
  const { error } = await client.from('profiles').upsert(meToRow(session.user.id, me));
  if (error) throw error;
}

type State = {
  myId: string | null;
  me: Me | null;
  profiles: Record<string, Profile>;
  swiped: Record<string, true>;
  matches: Record<string, MatchRow>; // by match id
  messages: Record<string, MessageRow[]>; // by match id
  games: Record<string, GameQuestion[]>; // by match id
  answers: Record<string, Record<string, Choice[]>>; // match id → user id → answers
  progress: Record<string, Choice[]>; // my unfinished answers, by match id
  blocked: Record<string, string>; // people I blocked: id → name
  // Bookkeeping for merging loads (keys are 'p:<profile>', 'm:<match>', 'b:<blocked>'):
  addedAt: Record<string, number>; // when something was added outside a load
  goneAt: Record<string, number>; // when something was removed (block, unblock, unmatch)
};

const empty: State = {
  myId: null, me: null, profiles: {}, swiped: {}, matches: {}, messages: {}, games: {}, answers: {}, progress: {},
  blocked: {}, addedAt: {}, goneAt: {},
};

const addUnique = (list: MessageRow[] = [], row: MessageRow) =>
  list.some((m) => m.id === row.id) ? list : [...list, row].sort((a, b) => a.created_at.localeCompare(b.created_at));

/**
 * For things that can come and go (profiles, matches, blocks): the snapshot is the truth,
 * except for changes we made after the load started, which it can't know about yet.
 */
function mergeMap<T>(prev: State, prevMap: Record<string, T>, nextMap: Record<string, T>, prefix: string, startedAt: number) {
  const out: Record<string, T> = {};
  for (const [id, v] of Object.entries(nextMap)) {
    if (!((prev.goneAt[prefix + id] ?? 0) > startedAt)) out[id] = v;
  }
  for (const [id, v] of Object.entries(prevMap)) {
    if (!(id in out) && (prev.addedAt[prefix + id] ?? 0) > startedAt) out[id] = v;
  }
  return out;
}

/**
 * Folds a server snapshot into the current state instead of replacing it.
 * A snapshot can be older than what we already know: a load may start before a
 * like/match/block and finish after it. Swipes, messages and answers only ever
 * grow, so those are a union; profiles, matches and blocks use mergeMap.
 */
function mergeSnapshot(prev: State, next: State, startedAt: number): State {
  if (prev.myId !== next.myId) return next; // different user: start over
  const messages = { ...prev.messages };
  for (const [id, rows] of Object.entries(next.messages)) for (const r of rows) messages[id] = addUnique(messages[id], r);
  const answers = { ...prev.answers };
  for (const [id, byUser] of Object.entries(next.answers)) answers[id] = { ...answers[id], ...byUser };
  return {
    myId: next.myId,
    me: next.me,
    profiles: mergeMap(prev, prev.profiles, next.profiles, 'p:', startedAt),
    swiped: { ...next.swiped, ...prev.swiped },
    matches: mergeMap(prev, prev.matches, next.matches, 'm:', startedAt),
    messages,
    games: { ...prev.games, ...next.games },
    answers,
    progress: prev.progress,
    blocked: mergeMap(prev, prev.blocked, next.blocked, 'b:', startedAt),
    addedAt: prev.addedAt,
    goneAt: prev.goneAt,
  };
}

export function LiveStoreProvider({ children }: { children: ReactNode }) {
  const { lang, setMode } = useSettings();
  const [s, setS] = useState<State>(empty);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fail = useCallback((e: unknown) => {
    const msg = e && typeof e === 'object' && 'message' in e ? String(e.message) : String(e);
    console.warn('[live]', msg);
    setError(msg);
  }, []);

  const load = useCallback(async () => {
    const client = sb();
    const startedAt = Date.now();
    try {
      const { data: { session } } = await client.auth.getSession();
      if (!session) {
        setS(empty);
        return;
      }
      const myId = session.user.id;
      const [profiles, likes, matches, messages, games, answers, blocks] = await Promise.all([
        client.from('profiles').select('*').limit(500),
        client.from('likes').select('likee'),
        client.from('matches').select('*'),
        client.from('messages').select('*').order('created_at'),
        client.from('games').select('*'),
        client.from('game_answers').select('*'),
        client.from('blocks').select('blocked, blocked_name'),
      ]);
      const err = [profiles, likes, matches, messages, games, answers, blocks].find((r) => r.error)?.error;
      if (err) throw err;

      const rows = (profiles.data ?? []) as ProfileRow[];
      const mine = rows.find((r) => r.id === myId);
      const next: State = { ...empty, myId };
      if (mine) {
        const p = toProfile(mine);
        next.me = { name: mine.name, bio: mine.bio, color: mine.color, music: p.music };
      }
      for (const r of rows) if (r.id !== myId) next.profiles[r.id] = toProfile(r);
      for (const l of likes.data ?? []) next.swiped[l.likee] = true;
      for (const m of (matches.data ?? []) as MatchRow[]) next.matches[m.id] = m;
      for (const m of (messages.data ?? []) as MessageRow[]) next.messages[m.match_id] = addUnique(next.messages[m.match_id], m);
      for (const g of (games.data ?? []) as GameRow[]) next.games[g.match_id] = g.questions;
      for (const a of (answers.data ?? []) as AnswerRow[]) next.answers[a.match_id] = { ...next.answers[a.match_id], [a.user_id]: a.answers };
      for (const b of blocks.data ?? []) next.blocked[b.blocked] = b.blocked_name;
      setS((prev) => mergeSnapshot(prev, next, startedAt));
      setError(null);
    } catch (e) {
      fail(e);
    } finally {
      setLoaded(true);
    }
  }, [fail]);

  // Load when Supabase reports the stored session, and again only if the signed-in user changes
  // (SIGNED_IN also fires when an existing session is restored, e.g. on tab focus).
  // Supabase asks not to await its own calls inside this callback, hence the setTimeout.
  useEffect(() => {
    let userId: string | null | undefined;
    const { data } = sb().auth.onAuthStateChange((_event, session) => {
      const next = session?.user.id ?? null;
      if (next === userId) return;
      userId = next;
      setTimeout(() => void load(), 0);
    });
    return () => data.subscription.unsubscribe();
  }, [load]);

  const fetchProfile = useCallback(async (id: string) => {
    const { data } = await sb().from('profiles').select('*').eq('id', id).maybeSingle();
    if (data) {
      setS((x) => ({
        ...x,
        profiles: { ...x.profiles, [id]: toProfile(data as ProfileRow) },
        addedAt: { ...x.addedAt, [`p:${id}`]: Date.now() },
      }));
    }
  }, []);

  const addMatch = useCallback(
    (m: MatchRow, myId: string) => {
      setS((x) => ({ ...x, matches: { ...x.matches, [m.id]: m }, addedAt: { ...x.addedAt, [`m:${m.id}`]: Date.now() } }));
      const other = m.user_a === myId ? m.user_b : m.user_a;
      void fetchProfile(other);
    },
    [fetchProfile],
  );

  /** Removes a person and any match with them from local state (after a block, either way). */
  const forget = useCallback((profileId: string, blockedName?: string) => {
    const now = Date.now();
    setS((x) => {
      const goneAt = { ...x.goneAt, [`p:${profileId}`]: now };
      const matches: Record<string, MatchRow> = {};
      for (const [mid, m] of Object.entries(x.matches)) {
        if (m.user_a === profileId || m.user_b === profileId) goneAt[`m:${mid}`] = now;
        else matches[mid] = m;
      }
      const { [profileId]: _, ...profiles } = x.profiles;
      const blocked = blockedName === undefined ? x.blocked : { ...x.blocked, [profileId]: blockedName };
      const addedAt = blockedName === undefined ? x.addedAt : { ...x.addedAt, [`b:${profileId}`]: now };
      return { ...x, profiles, matches, blocked, goneAt, addedAt };
    });
  }, []);

  const refreshAnswers = useCallback(async (matchId: string) => {
    const { data, error: e } = await sb().from('game_answers').select('*').eq('match_id', matchId);
    if (e) return;
    const byUser: Record<string, Choice[]> = {};
    for (const a of (data ?? []) as AnswerRow[]) byUser[a.user_id] = a.answers;
    setS((x) => ({ ...x, answers: { ...x.answers, [matchId]: byUser } }));
  }, []);

  // Live updates: new messages, new matches (the other person liked back later), finished games.
  useEffect(() => {
    const myId = s.myId;
    if (!myId) return;
    const client = sb();
    const ch = client
      .channel(`bside-${myId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (p) => {
        const m = p.new as MessageRow;
        setS((x) => ({ ...x, messages: { ...x.messages, [m.match_id]: addUnique(x.messages[m.match_id], m) } }));
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'matches' }, (p) => addMatch(p.new as MatchRow, myId))
      // Deletes carry only the id. Removing an id we don't have is a no-op.
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'matches' }, (p) => {
        const id = (p.old as { id?: string }).id;
        if (!id) return;
        setS((x) => {
          if (!x.matches[id]) return x;
          const { [id]: _, ...matches } = x.matches;
          return { ...x, matches, goneAt: { ...x.goneAt, [`m:${id}`]: Date.now() } };
        });
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'game_answers' }, (p) => {
        void refreshAnswers((p.new as AnswerRow).match_id);
      })
      // Anything that happened between the first load and this subscription would otherwise be
      // missed, so load once more when the channel is live (and after reconnects). Safe: loads merge.
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void load();
      });
    return () => {
      void client.removeChannel(ch);
    };
  }, [s.myId, addMatch, refreshAnswers, load]);

  const otherOf = useCallback((m: MatchRow) => (m.user_a === s.myId ? m.user_b : m.user_a), [s.myId]);
  const matchFor = useCallback(
    (profileId: string) => Object.values(s.matches).find((m) => otherOf(m) === profileId),
    [s.matches, otherOf],
  );

  const scored = useMemo<Record<string, Candidate>>(() => {
    const out: Record<string, Candidate> = {};
    if (!s.me) return out;
    for (const p of Object.values(s.profiles)) out[p.id] = { ...p, match: computeMatch(s.me.music, p.music) };
    return out;
  }, [s.me, s.profiles]);

  const matches = useMemo<Record<string, Match>>(() => {
    const out: Record<string, Match> = {};
    const t = strings[lang];
    for (const m of Object.values(s.matches)) {
      const other = otherOf(m);
      const messages: Message[] = (s.messages[m.id] ?? []).map((r) => {
        if (r.kind === 'game_done') {
          const { agree, total } = JSON.parse(r.body) as { agree: number; total: number };
          return { id: r.id, from: 'system', text: t.gameSystemMsg(agree, total), at: Date.parse(r.created_at) };
        }
        return { id: r.id, from: r.sender === s.myId ? 'me' : 'them', text: r.body, at: Date.parse(r.created_at) };
      });
      const questions = s.games[m.id];
      const ans = s.answers[m.id] ?? {};
      const mine = ans[s.myId!] ?? s.progress[m.id] ?? [];
      out[other] = {
        id: m.id,
        profileId: other,
        createdAt: Date.parse(m.created_at),
        messages,
        game: questions
          ? { questions, mine, theirs: ans[other] ?? null, done: mine.length === questions.length }
          : null,
      };
    }
    return out;
  }, [s.matches, s.messages, s.games, s.answers, s.progress, s.myId, lang, otherOf]);

  const store: Store = {
    kind: 'live',
    loaded,
    error,
    me: s.me,
    matches,
    candidates: Object.values(scored)
      .filter((c) => !s.swiped[c.id] && c.music.topArtists.length > 0)
      .sort((a, b) => b.match.percent - a.match.percent),
    profile: (id) => scored[id],

    swipe: async (id, dir) => {
      const myId = s.myId;
      if (!myId) return false;
      setS((x) => ({ ...x, swiped: { ...x.swiped, [id]: true } }));
      const client = sb();
      const { error: e } = await client.from('likes').insert({ liker: myId, likee: id, kind: dir });
      if (e?.code === '42501') {
        // Refused by the block rule: they blocked me since my deck loaded. Quietly drop them.
        forget(id);
        return false;
      }
      if (e && e.code !== '23505') {
        fail(e);
        setS((x) => {
          const { [id]: _, ...rest } = x.swiped;
          return { ...x, swiped: rest };
        });
        return false;
      }
      if (dir !== 'like') return false;
      const [a, b] = [myId, id].sort();
      const { data } = await client.from('matches').select('*').eq('user_a', a).eq('user_b', b).maybeSingle();
      if (!data) return false;
      addMatch(data as MatchRow, myId);
      return true;
    },

    resetDeck: () => void load(),

    blocked: Object.entries(s.blocked).map(([id, name]) => ({ id, name })),

    block: async (profileId) => {
      if (!s.myId) return;
      const name = s.profiles[profileId]?.name.he ?? '';
      const { error: e } = await sb().from('blocks').insert({ blocker: s.myId, blocked: profileId, blocked_name: name });
      if (e && e.code !== '23505') return fail(e);
      forget(profileId, name);
    },

    report: async (profileId, reason, details) => {
      if (!s.myId) return;
      const name = s.profiles[profileId]?.name.he ?? '';
      // The server attaches the evidence and blocks (see 0003_safety.sql).
      const { error: e } = await sb()
        .from('reports')
        .insert({ reporter: s.myId, reported: profileId, reason, details: details.trim() });
      if (e) {
        fail(e);
        throw e;
      }
      forget(profileId, name);
    },

    unblock: async (profileId) => {
      if (!s.myId) return;
      const { error: e } = await sb().from('blocks').delete().eq('blocker', s.myId).eq('blocked', profileId);
      if (e) return fail(e);
      setS((x) => {
        const { [profileId]: _, ...blocked } = x.blocked;
        return { ...x, blocked, goneAt: { ...x.goneAt, [`b:${profileId}`]: Date.now() } };
      });
      void load(); // brings their profile back
    },

    sendMessage: (profileId, text) => {
      const m = matchFor(profileId);
      if (!m || !s.myId) return;
      void sb()
        .from('messages')
        .insert({ match_id: m.id, sender: s.myId, body: text })
        .select()
        .single()
        .then(({ data, error: e }) => {
          if (e) return fail(e);
          const row = data as MessageRow;
          setS((x) => ({ ...x, messages: { ...x.messages, [m.id]: addUnique(x.messages[m.id], row) } }));
        });
    },

    startGame: (profileId) => {
      const m = matchFor(profileId);
      const them = scored[profileId];
      if (!m || !s.me || !s.myId || !them || s.games[m.id]) return;
      const client = sb();
      // Both phones must build the same questions, so order the two people by id, not by "me".
      const [first, second] = s.myId < profileId ? [s.me.music, them.music] : [them.music, s.me.music];
      const questions = buildQuestions(first, second, MATCHUPS, CATALOG, m.id);
      void (async () => {
        // If the other person already started the game, keep their row.
        const { error: e } = await client
          .from('games')
          .upsert({ match_id: m.id, questions }, { onConflict: 'match_id', ignoreDuplicates: true });
        if (e) return fail(e);
        const { data, error: e2 } = await client.from('games').select('*').eq('match_id', m.id).single();
        if (e2) return fail(e2);
        setS((x) => ({ ...x, games: { ...x.games, [m.id]: (data as GameRow).questions } }));
        await refreshAnswers(m.id);
      })();
    },

    answerGame: (profileId, choice) => {
      const m = matchFor(profileId);
      const questions = m && s.games[m.id];
      if (!m || !questions || !s.myId || s.answers[m.id]?.[s.myId]) return;
      const answers = [...(s.progress[m.id] ?? []), choice];
      setS((x) => ({ ...x, progress: { ...x.progress, [m.id]: answers } }));
      if (answers.length < questions.length) return;
      void sb()
        .from('game_answers')
        .insert({ match_id: m.id, user_id: s.myId, answers })
        .then(({ error: e }) => (e ? fail(e) : refreshAnswers(m.id)));
    },

    logout: async () => {
      const client = sb();
      if (s.myId) await client.from('profiles').delete().eq('id', s.myId);
      await client.auth.signOut();
      setS(empty);
      setMode(null);
    },
  };

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}
