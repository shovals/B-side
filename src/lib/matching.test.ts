/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeMatch, rankWeight } from './matching.ts';
import type { Artist, MusicProfile } from './types.ts';

const art = (id: string, ...genres: string[]): Artist => ({ id, name: id, genres });
const prof = (...artists: Artist[]): MusicProfile => ({ topArtists: artists, lastPlayed: null, source: 'demo' });

const radiohead = art('radiohead', 'alternative rock', 'art rock');
const muse = art('muse', 'alternative rock', 'modern rock');
const arctic = art('arctic', 'garage rock', 'indie rock');
const kendrick = art('kendrick', 'hip hop', 'west coast rap');
const drake = art('drake', 'hip hop', 'rap', 'pop rap');
const omer = art('omer', 'israeli mediterranean', 'mizrahi');

test('identical taste is 100%', () => {
  const p = prof(radiohead, muse, arctic);
  assert.equal(computeMatch(p, p).percent, 100);
});

test('nothing in common is 0%', () => {
  assert.equal(computeMatch(prof(radiohead), prof(omer)).percent, 0);
});

test('empty profiles do not crash', () => {
  assert.equal(computeMatch(prof(), prof(radiohead)).percent, 0);
});

test('score is symmetric', () => {
  const a = prof(radiohead, kendrick, muse);
  const b = prof(drake, radiohead, omer, arctic);
  assert.equal(computeMatch(a, b).percent, computeMatch(b, a).percent);
});

test('related genres score without shared artists', () => {
  const r = computeMatch(prof(radiohead, muse), prof(arctic));
  assert.equal(r.artistScore, 0);
  assert.ok(r.genreScore > 0, 'rock family should overlap');
  assert.ok(r.percent > 0);
});

test('same genre world beats different world', () => {
  const me = prof(kendrick);
  assert.ok(computeMatch(me, prof(drake)).percent > computeMatch(me, prof(radiohead)).percent);
});

test('sharing a top-ranked artist beats sharing a low-ranked one', () => {
  const me = prof(radiohead, kendrick, omer, muse);
  const topShared = prof(radiohead, drake);
  const lowShared = prof(drake, art('x', 'jazz'), art('y', 'jazz'), muse);
  assert.ok(computeMatch(me, topShared).artistScore > computeMatch(me, lowShared).artistScore);
});

test('shared artists are listed in my rank order', () => {
  const r = computeMatch(prof(radiohead, kendrick, muse), prof(muse, radiohead));
  assert.deepEqual(r.sharedArtists, ['radiohead', 'muse']);
});

test('rankWeight runs from 1 down to 0.25', () => {
  assert.equal(rankWeight(0, 10), 1);
  assert.equal(rankWeight(9, 10), 0.25);
  assert.equal(rankWeight(0, 1), 1);
});
