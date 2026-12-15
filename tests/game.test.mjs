// Adapted from OpenKrillion's test suite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import app from '../src/app.mjs';
import { openDatabase } from '../src/db.mjs';
import { parseDives } from '../src/questions.mjs';
import { gameDate, resetAt, normalize, matchAnswer, shareText } from '../public/rules.mjs';

const prompt = (i, dive = 1) => `Q: Dive ${dive} question ${i}\nOne in a Krillion: Gem ${'abcdefg'[i]} = Alias ${'abcdefg'[i]}\nPlankton: Common thing\n`;
const dive = n => Array.from({ length: 7 }, (_, i) => prompt(i, n)).join('');

function service(source = dive(1)) {
  const env = { DB: openDatabase(), DIVES: parseDives(source), LOCAL_DEVELOPMENT: true, asset: () => undefined };
  let cookie = '';
  return { env, async call(path, data, extra = {}) {
    const r = await app.fetch(new Request('http://localhost:3000' + path, {
      ...(data !== undefined && { method: 'POST', body: JSON.stringify(data) }),
      headers: { 'Content-Type': 'application/json', Cookie: cookie, ...extra },
    }), env);
    if (r.headers.get('Set-Cookie')) cookie = r.headers.get('Set-Cookie').split(';')[0];
    return { status: r.status, body: await r.json() };
  } };
}

test('questions.txt is valid', () => {
  parseDives(readFileSync(new URL('../questions.txt', import.meta.url), 'utf8'));
});
test('question mistakes are reported with the line number', () => {
  assert.throws(() => parseDives('Q: x\nSuper Rare: y'), /line 2: unknown tier/);
  assert.throws(() => parseDives('Q: x\nRare: y\nPlankton: Y'), /line 3: .*clashes/);
  assert.throws(() => parseDives('Q: x\nRare: y = '), /line 2: .*blank name/);
  assert.throws(() => parseDives('Rare: y'), /before the first/);
  assert.throws(() => parseDives('Q: x'), /no answers/);
  assert.throws(() => parseDives(prompt(1) + prompt(2)), /has 2 questions/);
  assert.equal(parseDives(dive(1) + dive(2)).length, 2);
});
test('the day changes at midnight in Singapore', () => {
  assert.equal(gameDate(Date.parse('2026-12-15T15:59:59Z')), '2026-12-15');
  assert.equal(gameDate(Date.parse('2026-12-15T16:00:00Z')), '2026-12-16');
  assert.equal(new Date(resetAt('2026-12-15')).toISOString(), '2026-12-15T16:00:00.000Z');
});
test('answer matching handles accents, aliases, other scripts and typos', () => {
  const answers = [{ answer: 'São Tomé & Príncipe', tier: 'rare', aliases: ['STP'] }, { answer: '新加坡', tier: 'rare' }];
  assert.equal(normalize('São Tomé & Príncipe'), 'saotomeandprincipe');
  assert.equal(matchAnswer('sao tome and principe', answers).correction, false);
  assert.equal(matchAnswer('stp', answers).correction, true);
  assert.equal(matchAnswer('sao tome and princpe', answers).correction, true);
  assert.equal(matchAnswer('新加坡', answers).answer, '新加坡');
  assert.equal(matchAnswer('xyz', answers), null);
});
test('share text includes the link only when wanted', () => {
  assert.match(shareText(3, [{ tier: 'rare', score: 60 }], { link: 'https://x.test' }), /^TTF's Krillion #3 .*\n60\/700 · 600m\n.*\nhttps:\/\/x\.test$/u);
  assert.ok(!shareText(3, []).includes('http'));
});
test('seven rounds are scored on the server, once each, and only for their owner', async () => {
  const s = service();
  let { body: game } = await s.call('/api/start', {});
  const id = game.runId;
  assert.ok(!JSON.stringify(game).includes('Gem'));
  assert.equal((await s.call('/api/answer', { runId: id, round: 0, answer: 'alias a' })).body.correction, 'Gem a');
  assert.equal((await s.call('/api/answer', { runId: id, round: 0, answer: 'zzzzzzzzzz' })).body.rejected, true);
  for (let i = 0; i < 7; i++) {
    const answer = `Gem ${'abcdefg'[i]}`;
    const result = await s.call('/api/answer', { runId: id, round: i, answer, confirm: true, score: 99999 });
    assert.equal(result.body.result.score, 100);
    game = result.body.state;
    assert.equal((await s.call('/api/answer', { runId: id, round: i, answer })).body.alreadyScored, true);
    if (i < 6) assert.equal((await s.call('/api/next', { runId: id })).body.round, i + 1);
  }
  assert.equal(game.score, 700);
  assert.equal(game.completed, true);
  assert.equal((await s.call('/api/start', {})).body.runId, id);
  assert.equal((await s.call('/api/review?run=' + id)).body.population, 0);
  assert.equal((await service().call('/api/state?run=' + id)).status, 404);
  assert.equal((await s.call('/api/start', {}, { Origin: 'https://evil.example' })).status, 403);
});
test('review stays locked, pausing is server-side and practice is separate', async () => {
  const s = service(), { body: g } = await s.call('/api/start', {});
  assert.equal((await s.call('/api/review?run=' + g.runId)).status, 403);
  assert.ok((await s.call('/api/pause', { runId: g.runId, paused: true })).body.pausedAt);
  assert.equal((await s.call('/api/pause', { runId: g.runId, paused: false })).body.pausedAt, null);
  const practice = await s.call('/api/start', { practice: true });
  assert.notEqual(practice.body.runId, g.runId);
});
test('late answers score nothing', async () => {
  const s = service(), { body: g } = await s.call('/api/start', {});
  s.env.LOCAL_DEVELOPMENT = false;
  await s.env.DB.prepare('UPDATE runs SET round_start=? WHERE id=?').bind(Date.now() - 30000, g.runId).run();
  const late = await s.call('/api/answer', { runId: g.runId, round: 0, answer: 'Gem a', confirm: true, timeout: true });
  assert.equal(late.body.result.score, 0);
});
test('dives rotate daily and a started day keeps its questions', async () => {
  const s = service(dive(1) + dive(2));
  const { body: g } = await s.call('/api/start', {});
  s.env.DIVES = parseDives(dive(3));
  assert.equal((await s.call('/api/state?run=' + g.runId)).body.prompts[0].text, g.prompts[0].text);
  const day = g.dayNumber;
  assert.equal(g.prompts[0].text, `Dive ${(((day - 1) % 2) + 2) % 2 + 1} question 0`);
});
