import type { Artist, GameQuestion, MusicProfile } from './types.ts';
import { familiesOf } from './genres.ts';
import { rankWeight } from './matching.ts';

export const GAME_LENGTH = 7;

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function familyWeights(p: MusicProfile): Map<string, number> {
  const m = new Map<string, number>();
  p.topArtists.forEach((a, i) => {
    const w = rankWeight(i, p.topArtists.length);
    new Set(a.genres.flatMap(familiesOf)).forEach((f) => m.set(f, (m.get(f) ?? 0) + w));
  });
  return m;
}

function affinity(fam: Map<string, number>, artist: Artist | undefined): number {
  if (!artist) return 0;
  const fs = new Set(artist.genres.flatMap(familiesOf));
  let s = 0;
  fs.forEach((f) => (s += fam.get(f) ?? 0));
  return s;
}

/**
 * Builds the questions for one match: up to two personal ones
 * ("your #1 vs. their #1"), then classic matchups ranked by how relevant
 * they are to the two people's genres.
 */
export function buildQuestions(
  me: MusicProfile,
  them: MusicProfile,
  matchups: [string, string][],
  catalog: Map<string, Artist>,
  seed: string,
): GameQuestion[] {
  const out: GameQuestion[] = [];
  const used = new Set<string>();
  const add = (a: string, b: string) => {
    if (a === b || used.has(a) || used.has(b)) return;
    used.add(a);
    used.add(b);
    out.push(hash(seed + a + b) % 2 ? { a, b } : { a: b, b: a });
  };

  const mine = me.topArtists.map((a) => a.name);
  const theirs = them.topArtists.map((a) => a.name).filter((n) => !mine.includes(n));
  for (let i = 0; i < 2 && i < mine.length && i < theirs.length; i++) add(mine[i], theirs[i]);

  const fm = familyWeights(me);
  const ft = familyWeights(them);
  const scored = matchups.map(([a, b]) => {
    const rel =
      affinity(fm, catalog.get(a)) + affinity(fm, catalog.get(b)) + affinity(ft, catalog.get(a)) + affinity(ft, catalog.get(b));
    return { a, b, rel, tie: hash(seed + a) };
  });
  scored.sort((x, y) => y.rel - x.rel || x.tie - y.tie);
  for (const s of scored) {
    if (out.length >= GAME_LENGTH) break;
    add(s.a, s.b);
  }
  return out;
}

/** What a profile would pick: an artist they listen to, else the closer genre, else a stable coin flip. */
export function predictChoice(
  p: MusicProfile,
  q: GameQuestion,
  catalog: Map<string, Artist>,
  seed: string,
): 0 | 1 {
  const rank = (n: string) => {
    const i = p.topArtists.findIndex((a) => a.name === n);
    return i < 0 ? Infinity : i;
  };
  const ra = rank(q.a);
  const rb = rank(q.b);
  if (ra !== rb) return ra < rb ? 0 : 1;

  const fam = familyWeights(p);
  const aa = affinity(fam, catalog.get(q.a));
  const ab = affinity(fam, catalog.get(q.b));
  if (Math.abs(aa - ab) > 0.01) return aa > ab ? 0 : 1;

  return (hash(seed + q.a + q.b) % 2) as 0 | 1;
}

export function agreementCount(mine: (0 | 1)[], theirs: (0 | 1)[]): number {
  return mine.reduce<number>((n, c, i) => n + (c === theirs[i] ? 1 : 0), 0);
}
