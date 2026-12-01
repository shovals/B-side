export type Lang = 'he' | 'en';

export const REPORT_REASONS = ['fake', 'inappropriate', 'harassment', 'underage', 'spam', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** Text that has a Hebrew and an English version. */
export type Localized = { he: string; en: string };

export type Artist = {
  id: string;
  name: string;
  /** Fine-grained genres, as Spotify reports them (e.g. "indie rock", "israeli pop"). */
  genres: string[];
};

export type Track = {
  name: string;
  artist: string;
  /** ISO timestamp of when it was played. */
  playedAt?: string;
};

export type MusicProfile = {
  /** Most-listened artists, best first. Rank matters for matching. */
  topArtists: Artist[];
  lastPlayed: Track | null;
  source: 'spotify' | 'manual' | 'demo';
};

export type Profile = {
  id: string;
  name: Localized;
  age?: number;
  bio: Localized;
  /** Avatar background color (we don't use photos in the prototype). */
  color: string;
  music: MusicProfile;
};

export type Message = {
  id: string;
  from: 'me' | 'them' | 'system';
  text: string;
  at: number;
};

export type GameQuestion = { a: string; b: string };

export type Choice = 0 | 1;

export type GameState = {
  questions: GameQuestion[];
  /** Index of the chosen option per question: 0 = a, 1 = b. */
  mine: Choice[];
  /** The other person's answers; null until both of you have finished. */
  theirs: Choice[] | null;
  /** True once I've answered every question. */
  done: boolean;
};

export type Match = {
  id: string;
  /** The other person. */
  profileId: string;
  createdAt: number;
  messages: Message[];
  game: GameState | null;
};
