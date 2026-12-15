import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseQuestions, score } from '../game.js';

const [q] = parseQuestions(`
Q: Test: a question
One in a Krillion: Timor-Leste = East Timor
Deep Cut: Côte d'Ivoire, Cat
Rare: Slovakia, Slovenia
Plankton: The Beatles, Area 51, Planet, Planer
`);
const points = (guess) => score(q, guess).points;

test('questions.txt is valid', () => {
  parseQuestions(readFileSync(new URL('../questions.txt', import.meta.url), 'utf8'));
});

test('matches names, aliases, accents, articles and plurals', () => {
  assert.equal(q.prompt, 'Test: a question');
  assert.equal(points('east timor'), 100);
  assert.equal(score(q, 'EAST TIMOR').answer, 'Timor-Leste');
  assert.equal(points('cote divoire'), 85);
  assert.equal(points('cats'), 85);
  assert.equal(points('beatles'), 10);
});

test('forgives typos, but not short words, numbers or ambiguous ones', () => {
  assert.equal(points('slovakja'), 60);
  assert.equal(points('cot'), 0);
  assert.equal(points('area 52'), 0);
  assert.equal(points('planex'), 0);
  assert.equal(points('nonsense'), 0);
  assert.equal(points('  '), 0);
});

test('reports mistakes with the line number', () => {
  assert.throws(() => parseQuestions('Q: x\nSuper Rare: y'), /line 2: unknown tier/);
  assert.throws(() => parseQuestions('Q: x\nRare: y\nPlankton: Y'), /line 3: .*clashes/);
  assert.throws(() => parseQuestions('Rare: y'), /before the first/);
  assert.throws(() => parseQuestions('Q: x'), /no answers/);
});
