import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { GameState, Lang, Match, Message, MusicProfile, Profile } from '../lib/types';
import { computeMatch, type MatchResult } from '../lib/matching';
import { buildQuestions, predictChoice, agreementCount } from '../lib/game';
import { CATALOG, MATCHUPS } from './catalog';
import { DEMO_REPLIES, DEMO_USERS } from './demoUsers';
import { strings } from '../i18n/strings';

/**
 * Local, single-device store for the prototype. Every action here is the seam
 * where a real backend (e.g. Supabase) plugs in later: likes, matches and
 * messages become rows, and the demo auto-replies go away.
 */

type Me = { name: string; bio: string; music: MusicProfile };

type State = {
  lang: Lang;
  me: Me | null;
  swiped: Record<string, 'like' | 'pass'>;
  matches: Record<string, Match>;
};

const KEY = 'mixtape:v1';
const initial: State = { lang: 'he', me: null, swiped: {}, matches: {} };

export type Candidate = Profile & { match: MatchResult };

type Store = State & {
  loaded: boolean;
  setLang: (l: Lang) => void;
  setMe: (me: Me) => void;
  logout: () => void;
  /** Unswiped users, best music match first. */
  candidates: Candidate[];
  profile: (id: string) => Candidate | undefined;
  /** Returns true when the like created a match. */
  swipe: (id: string, dir: 'like' | 'pass') => boolean;
  resetDeck: () => void;
  sendMessage: (id: string, text: string) => void;
  startGame: (id: string) => GameState;
  answerGame: (id: string, choice: 0 | 1) => void;
};

const Ctx = createContext<Store | null>(null);

const uid = () => Math.random().toString(36).slice(2, 10);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(initial);
  const [loaded, setLoaded] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const pendingTimers = timers.current;
    AsyncStorage.getItem(KEY)
      .then((raw) => raw && setState({ ...initial, ...JSON.parse(raw) }))
      .catch(() => {})
      .finally(() => setLoaded(true));
    return () => pendingTimers.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, [state, loaded]);

  const scored = useMemo<Candidate[]>(() => {
    if (!state.me) return [];
    const myMusic = state.me.music;
    return DEMO_USERS.map(({ likesMe: _, ...p }) => ({ ...p, match: computeMatch(myMusic, p.music) })).sort(
      (a, b) => b.match.percent - a.match.percent,
    );
  }, [state.me]);

  const updateMatch = useCallback((id: string, fn: (m: Match) => Match) => {
    setState((s) => (s.matches[id] ? { ...s, matches: { ...s.matches, [id]: fn(s.matches[id]) } } : s));
  }, []);

  const pushMessage = useCallback(
    (id: string, from: Message['from'], text: string) =>
      updateMatch(id, (m) => ({ ...m, messages: [...m.messages, { id: uid(), from, text, at: Date.now() }] })),
    [updateMatch],
  );

  const store: Store = {
    ...state,
    loaded,
    setLang: (lang) => setState((s) => ({ ...s, lang })),
    setMe: (me) => setState((s) => ({ ...s, me })),
    logout: () => setState((s) => ({ ...initial, lang: s.lang })),
    candidates: scored.filter((c) => !state.swiped[c.id]),
    profile: (id) => scored.find((c) => c.id === id),
    swipe: (id, dir) => {
      const isMatch = dir === 'like' && !!DEMO_USERS.find((u) => u.id === id)?.likesMe;
      setState((s) => ({
        ...s,
        swiped: { ...s.swiped, [id]: dir },
        matches: isMatch
          ? { ...s.matches, [id]: { profileId: id, createdAt: Date.now(), messages: [], game: null } }
          : s.matches,
      }));
      return isMatch;
    },
    // Keeps matches; only brings back people you passed on or liked without a match.
    resetDeck: () =>
      setState((s) => ({
        ...s,
        swiped: Object.fromEntries(Object.entries(s.swiped).filter(([id]) => s.matches[id])),
      })),
    sendMessage: (id, text) => {
      pushMessage(id, 'me', text);
      const replies = DEMO_REPLIES[state.lang];
      const t = setTimeout(
        () => pushMessage(id, 'them', replies[Math.floor(Math.random() * replies.length)]),
        1200 + Math.random() * 1500,
      );
      timers.current.push(t);
    },
    startGame: (id) => {
      const existing = state.matches[id]?.game;
      if (existing) return existing;
      const them = scored.find((c) => c.id === id)!;
      const questions = buildQuestions(state.me!.music, them.music, MATCHUPS, CATALOG, id);
      const game: GameState = {
        questions,
        mine: [],
        theirs: questions.map((q) => predictChoice(them.music, q, CATALOG, id)),
        done: false,
      };
      updateMatch(id, (m) => ({ ...m, game }));
      return game;
    },
    answerGame: (id, choice) => {
      const m = state.matches[id];
      if (!m?.game || m.game.done) return;
      const mine = [...m.game.mine, choice];
      const done = mine.length === m.game.questions.length;
      updateMatch(id, (x) => ({ ...x, game: { ...x.game!, mine, done } }));
      if (done) {
        const n = agreementCount(mine, m.game.theirs);
        pushMessage(id, 'system', strings[state.lang].gameSystemMsg(n, mine.length));
      }
    },
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore outside StoreProvider');
  return v;
}
