import { createContext, useContext } from 'react';
import type { Match, MusicProfile, Profile, ReportReason } from '../lib/types';
import type { MatchResult } from '../lib/matching';

/**
 * What every screen talks to. Two implementations:
 *   demoStore.tsx  fictional users, everything on this device
 *   liveStore.tsx  real users through Supabase
 */

export type Me = { name: string; bio: string; color: string; music: MusicProfile };

export type Candidate = Profile & { match: MatchResult };

export type Store = {
  kind: 'demo' | 'live';
  loaded: boolean;
  /** Set when the live backend can't be reached or refused something. */
  error: string | null;
  me: Me | null;
  /** People not swiped on yet, best music match first. */
  candidates: Candidate[];
  /** Keyed by the other person's profile id. */
  matches: Record<string, Match>;
  profile: (id: string) => Candidate | undefined;
  /** Resolves to true when the like created a match. */
  swipe: (id: string, dir: 'like' | 'pass') => Promise<boolean>;
  /** Demo: bring back people you passed on. Live: look for new people. */
  resetDeck: () => void;
  sendMessage: (profileId: string, text: string) => void;
  startGame: (profileId: string) => void;
  answerGame: (profileId: string, choice: 0 | 1) => void;
  /** People I blocked (shown in Profile, so they can be unblocked). */
  blocked: { id: string; name: string }[];
  /** Hides each of us from the other and removes any match and chat between us. */
  block: (profileId: string) => Promise<void>;
  /** Files a report (with the recent chat as evidence, server-side) and blocks. */
  report: (profileId: string, reason: ReportReason, details: string) => Promise<void>;
  unblock: (profileId: string) => Promise<void>;
  /** Deletes the profile and its data, then returns to the welcome screen. */
  logout: () => Promise<void>;
};

export const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const v = useContext(StoreContext);
  if (!v) throw new Error('useStore outside a store provider');
  return v;
}

export const AVATAR_COLORS = ['#E4572E', '#29335C', '#F3A712', '#4E8098', '#A23B72', '#5C946E', '#1B998B', '#6A4C93', '#2E86AB', '#D1495B'];
