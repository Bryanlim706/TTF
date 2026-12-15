import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { createApp } from '../app.js';
import { cleanQuestion } from '../questions.js';
import { fileStore, postgresStore } from '../store.js';

const sample = {
  prompt: ' Name a country ',
  answers: [
    { tier: 'krillion', names: ['Timor-Leste ', ' East Timor'] },
    { tier: 'plankton', names: ['France'] },
  ],
};

test('rejects bad questions with a helpful message', () => {
  const withAnswers = (...answers) => () => cleanQuestion({ prompt: 'Q', answers });
  assert.throws(() => cleanQuestion({ prompt: ' ', answers: [] }), /Enter a question/);
  assert.throws(() => cleanQuestion(null), /Enter a question/);
  assert.throws(withAnswers({ tier: 'nope', names: ['a'] }), /unknown tier/);
  assert.throws(withAnswers({ tier: 'rare', names: ['a', ' '] }), /blank name/);
  assert.throws(
    withAnswers({ tier: 'rare', names: ["Côte d'Ivoire"] }, { tier: 'plankton', names: ['cote divoire'] }),
    /"cote divoire" \(Plankton\) is the same as "Côte d'Ivoire" \(Rare\)/,
  );
});

async function checkAdmin(store) {
  const server = createApp({ store, password: 'sécret' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, body, { password = 'sécret', type = 'application/json' } = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: {
        Authorization: 'Basic ' + Buffer.from(`admin:${password}`).toString('base64'),
        ...(body && { 'Content-Type': type }),
      },
      body: body && JSON.stringify(body),
    });
    return { status: res.status, data: await res.json() };
  };
  const api = '/api/admin/questions';
  try {
    assert.equal((await fetch(base + '/healthz')).status, 200);
    assert.equal((await fetch(base + '/admin')).status, 401);
    assert.equal((await fetch(base + api)).status, 401);
    assert.equal((await call('GET', api, null, { password: 'wrong' })).status, 401);
    assert.equal((await call('POST', api, sample, { type: 'text/plain' })).status, 415);
    assert.equal((await call('POST', api, { prompt: '', answers: [] })).status, 400);

    const { status, data: created } = await call('POST', api, sample);
    assert.equal(status, 201);
    const second = (await call('POST', api, { prompt: 'Second', answers: [] })).data;
    let list = (await call('GET', api)).data.questions;
    assert.deepEqual(list, [
      { id: created.id, prompt: 'Name a country', answers: [
        { names: ['Timor-Leste', 'East Timor'], tier: 'krillion' },
        { names: ['France'], tier: 'plankton' },
      ] },
      second,
    ]);

    const path = `${api}/${created.id}`;
    assert.equal((await call('PUT', path, { prompt: 'Changed', answers: [] })).status, 200);
    list = (await call('GET', api)).data.questions;
    assert.deepEqual(list.map((q) => q.prompt), ['Changed', 'Second']);
    assert.equal((await call('DELETE', path)).status, 200);
    assert.equal((await call('PUT', path, sample)).status, 404);
    assert.deepEqual((await call('GET', api)).data.questions, [second]);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test('admin API with the local file', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'krillion-'));
  try {
    const path = join(dir, 'data', 'questions.json');
    await checkAdmin(await fileStore(path));
    assert.equal((await (await fileStore(path)).list())[0].prompt, 'Second'); // survives a restart
  } finally {
    await rm(dir, { recursive: true });
  }
});

test('admin API with Postgres', async () => {
  const db = new PGlite();
  await checkAdmin(await postgresStore(db));
  assert.equal((await (await postgresStore(db)).list()).length, 1);
  await db.close();
});
