import type { Artist, MusicProfile } from './types.ts';
import { familiesOf } from './genres.ts';

/** How much shared artists count vs. shared genres. Tune here. */
export const ARTIST_WEIGHT = 0.6;
export const GENRE_WEIGHT = 0.4;

export type MatchResult = {
  /** 0–100, what the user sees. */
  percent: number;
  /** Raw 0–1 components, useful for debugging/tuning. */
  artistScore: number;
  genreScore: number;
  sharedArtists: string[];
  sharedGenres: string[];
};

type Vec = Map<string, number>;

/** Rank 0 weighs 1, the last artist in the list weighs ~0.25. */
export function rankWeight(rank: number, total: number): number {
  if (total <= 1) return 1;
  return 1 - 0.75 * (rank / (total - 1));
}

function artistVector(artists: Artist[]): Vec {
  const v: Vec = new Map();
  artists.forEach((a, i) => v.set(a.id, rankWeight(i, artists.length)));
  return v;
}

/** Genre weights are inherited from the artists that carry them. */
function genreVectors(artists: Artist[]): { exact: Vec; family: Vec } {
  const exact: Vec = new Map();
  const family: Vec = new Map();
  artists.forEach((a, i) => {
    const w = rankWeight(i, artists.length);
    const fams = new Set<string>();
    for (const g of a.genres) {
      const key = g.toLowerCase();
      exact.set(key, (exact.get(key) ?? 0) + w);
      familiesOf(key).forEach((f) => fams.add(f));
    }
    fams.forEach((f) => family.set(f, (family.get(f) ?? 0) + w));
  });
  return { exact, family };
}

function cosine(a: Vec, b: Vec): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const [k, x] of a) {
    na += x * x;
    const y = b.get(k);
    if (y !== undefined) dot += x * y;
  }
  for (const y of b.values()) nb += y * y;
  if (na === 0 || nb === 0) return 0;
  return dot / Math.sqrt(na * nb);
}

/**
 * Overlap of weighted artist lists, normalised by the smaller list so that
 * someone with a short list isn't punished. A shared artist ranked high by
 * both people counts much more than one ranked low by either.
 */
function artistOverlap(a: Vec, b: Vec): number {
  let shared = 0;
  for (const [k, x] of a) {
    const y = b.get(k);
    if (y !== undefined) shared += Math.min(x, y);
  }
  const sum = (v: Vec) => [...v.values()].reduce((s, x) => s + x, 0);
  const denom = Math.min(sum(a), sum(b));
  return denom === 0 ? 0 : shared / denom;
}

export function computeMatch(me: MusicProfile, them: MusicProfile): MatchResult {
  const artistScore = artistOverlap(artistVector(me.topArtists), artistVector(them.topArtists));

  const gm = genreVectors(me.topArtists);
  const gt = genreVectors(them.topArtists);
  const genreScore = 0.5 * cosine(gm.exact, gt.exact) + 0.5 * cosine(gm.family, gt.family);

  const raw = ARTIST_WEIGHT * artistScore + GENRE_WEIGHT * genreScore;
  // sqrt lifts the middle of the range: overlaps between real people are small
  // numbers, and "31%" feels worse than the taste similarity it represents.
  const percent = Math.round(100 * Math.sqrt(Math.min(1, Math.max(0, raw))));

  const theirIds = new Set(them.topArtists.map((a) => a.id));
  const sharedArtists = me.topArtists.filter((a) => theirIds.has(a.id)).map((a) => a.name);

  const sharedGenres = [...gm.exact.keys()]
    .filter((g) => gt.exact.has(g))
    .sort((x, y) => gm.exact.get(y)! + gt.exact.get(y)! - (gm.exact.get(x)! + gt.exact.get(x)!));

  return { percent, artistScore, genreScore, sharedArtists, sharedGenres };
}
