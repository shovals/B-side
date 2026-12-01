import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { GameState, Match, Message } from '../lib/types';
import { computeMatch } from '../lib/matching';
import { buildQuestions, predictChoice, agreementCount } from '../lib/game';
import { CATALOG, MATCHUPS } from './catalog';
import { DEMO_REPLIES, DEMO_USERS } from './demoUsers';
import { strings } from '../i18n/strings';
import { useSettings } from './settings';
import { StoreContext, type Candidate, type Me, type Store } from './store';

/** Demo mode: fictional users who reply with canned messages. Nothing leaves the device. */

type State = {
  me: Me | null;
  blocked: Record<string, string>; // id → name
  swiped: Record<string, 'like' | 'pass'>;
  matches: Record<string, Match>;
};

const KEY = 'bside:demo';
const initial: State = { me: null, blocked: {}, swiped: {}, matches: {} };

export async function saveDemoMe(me: Me) {
  await AsyncStorage.setItem(KEY, JSON.stringify({ ...initial, me }));
}

const uid = () => Math.random().toString(36).slice(2, 10);

export function DemoStoreProvider({ children }: { children: ReactNode }) {
  const { lang, setMode } = useSettings();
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
    kind: 'demo',
    loaded,
    error: null,
    me: state.me,
    matches: state.matches,
    candidates: scored.filter((c) => !state.swiped[c.id] && !state.blocked[c.id]),
    profile: (id) => (state.blocked[id] ? undefined : scored.find((c) => c.id === id)),
    blocked: Object.entries(state.blocked).map(([id, name]) => ({ id, name })),
    block: async (id) => {
      const p = scored.find((c) => c.id === id);
      setState((s) => {
        const { [id]: _, ...matches } = s.matches;
        return { ...s, matches, blocked: { ...s.blocked, [id]: p ? p.name[lang] : '' } };
      });
    },
    // Demo mode has no moderator; a report just blocks.
    report: async (id) => store.block(id),
    unblock: async (id) =>
      setState((s) => {
        const { [id]: _, ...blocked } = s.blocked;
        return { ...s, blocked };
      }),
    swipe: async (id, dir) => {
      const isMatch = dir === 'like' && !!DEMO_USERS.find((u) => u.id === id)?.likesMe;
      setState((s) => ({
        ...s,
        swiped: { ...s.swiped, [id]: dir },
        matches: isMatch
          ? { ...s.matches, [id]: { id, profileId: id, createdAt: Date.now(), messages: [], game: null } }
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
      const replies = DEMO_REPLIES[lang];
      const t = setTimeout(
        () => pushMessage(id, 'them', replies[Math.floor(Math.random() * replies.length)]),
        1200 + Math.random() * 1500,
      );
      timers.current.push(t);
    },
    startGame: (id) => {
      if (state.matches[id]?.game || !state.me) return;
      const them = scored.find((c) => c.id === id);
      if (!them) return;
      const questions = buildQuestions(state.me.music, them.music, MATCHUPS, CATALOG, id);
      const game: GameState = {
        questions,
        mine: [],
        theirs: questions.map((q) => predictChoice(them.music, q, CATALOG, id)),
        done: false,
      };
      updateMatch(id, (m) => ({ ...m, game }));
    },
    answerGame: (id, choice) => {
      const m = state.matches[id];
      if (!m?.game || m.game.done) return;
      const mine = [...m.game.mine, choice];
      const done = mine.length === m.game.questions.length;
      updateMatch(id, (x) => ({ ...x, game: { ...x.game!, mine, done } }));
      if (done && m.game.theirs) {
        const n = agreementCount(mine, m.game.theirs);
        pushMessage(id, 'system', strings[lang].gameSystemMsg(n, mine.length));
      }
    },
    logout: async () => {
      await AsyncStorage.removeItem(KEY).catch(() => {});
      setMode(null);
    },
  };

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}
