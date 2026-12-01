/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildQuestions, predictChoice, agreementCount, GAME_LENGTH } from './game.ts';
import type { Artist, MusicProfile } from './types.ts';

const art = (name: string, ...genres: string[]): Artist => ({ id: name, name, genres });
const all = [
  art('Radiohead', 'alternative rock'),
  art('Coldplay', 'pop rock'),
  art('Kendrick Lamar', 'hip hop'),
  art('Drake', 'hip hop', 'rap'),
  art('Metallica', 'thrash metal'),
  art('Iron Maiden', 'heavy metal'),
  art('Daft Punk', 'french touch', 'electronic'),
  art('Justice', 'electro'),
  art('Oasis', 'britpop'),
  art('Blur', 'britpop'),
  art('Miles Davis', 'jazz'),
  art('John Coltrane', 'jazz'),
  art('Bach', 'baroque'),
  art('Mozart', 'classical'),
  art('Nirvana', 'grunge'),
  art('Pearl Jam', 'grunge'),
  art('Bob Marley', 'reggae'),
  art('Peter Tosh', 'reggae'),
];
const catalog = new Map(all.map((a) => [a.name, a]));
const matchups: [string, string][] = [
  ['Radiohead', 'Coldplay'],
  ['Kendrick Lamar', 'Drake'],
  ['Metallica', 'Iron Maiden'],
  ['Daft Punk', 'Justice'],
  ['Oasis', 'Blur'],
  ['Miles Davis', 'John Coltrane'],
  ['Bach', 'Mozart'],
  ['Nirvana', 'Pearl Jam'],
  ['Bob Marley', 'Peter Tosh'],
];
const prof = (...names: string[]): MusicProfile => ({
  topArtists: names.map((n) => catalog.get(n)!),
  lastPlayed: null,
  source: 'demo',
});

test('builds the full number of questions with no repeated artist', () => {
  const qs = buildQuestions(prof('Radiohead', 'Oasis'), prof('Drake', 'Justice'), matchups, catalog, 's');
  assert.equal(qs.length, GAME_LENGTH);
  const names = qs.flatMap((q) => [q.a, q.b]);
  assert.equal(new Set(names).size, names.length);
});

test('first question is my #1 vs their #1', () => {
  const qs = buildQuestions(prof('Miles Davis'), prof('Bach'), matchups, catalog, 's');
  assert.deepEqual(new Set([qs[0].a, qs[0].b]), new Set(['Miles Davis', 'Bach']));
});

test('relevant matchups come before irrelevant ones', () => {
  const qs = buildQuestions(prof('Iron Maiden'), prof('Metallica'), matchups, catalog, 's');
  // Q1 is personal (Iron Maiden vs Metallica); none of the next ones can reuse them,
  // so the first curated pick should be the closest remaining family: rock (grunge).
  assert.deepEqual(new Set([qs[1].a, qs[1].b]), new Set(['Nirvana', 'Pearl Jam']));
});

test('empty profiles still get a full game', () => {
  assert.equal(buildQuestions(prof(), prof(), matchups, catalog, 's').length, 7);
});

test('is deterministic for the same seed', () => {
  const a = buildQuestions(prof('Radiohead'), prof('Drake'), matchups, catalog, 'x');
  const b = buildQuestions(prof('Radiohead'), prof('Drake'), matchups, catalog, 'x');
  assert.deepEqual(a, b);
});

test('predictChoice prefers an artist the person listens to', () => {
  const p = prof('Drake');
  assert.equal(predictChoice(p, { a: 'Kendrick Lamar', b: 'Drake' }, catalog, 's'), 1);
});

test('predictChoice falls back to genre', () => {
  const p = prof('Metallica');
  assert.equal(predictChoice(p, { a: 'Bach', b: 'Iron Maiden' }, catalog, 's'), 1);
});

test('agreementCount', () => {
  assert.equal(agreementCount([0, 1, 1, 0], [0, 0, 1, 1]), 2);
});
