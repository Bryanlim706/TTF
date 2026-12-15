import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';

// Both stores offer list(), create(question), update(id, question) and remove(id).
// update and remove return false when the question no longer exists.

export async function postgresStore(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS questions (
    id uuid PRIMARY KEY,
    prompt text NOT NULL,
    answers jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`);
  return {
    async list() {
      return (await db.query('SELECT id, prompt, answers FROM questions ORDER BY created_at, id')).rows;
    },
    async create({ prompt, answers }) {
      const id = randomUUID();
      await db.query('INSERT INTO questions (id, prompt, answers) VALUES ($1, $2, $3)', [id, prompt, JSON.stringify(answers)]);
      return id;
    },
    async update(id, { prompt, answers }) {
      const { rows } = await db.query(
        'UPDATE questions SET prompt = $2, answers = $3 WHERE id = $1 RETURNING id',
        [id, prompt, JSON.stringify(answers)],
      );
      return rows.length > 0;
    },
    async remove(id) {
      return (await db.query('DELETE FROM questions WHERE id = $1 RETURNING id', [id])).rows.length > 0;
    },
  };
}

/** For local development only: Render's free disk is wiped on every restart. */
export async function fileStore(path) {
  let questions = [];
  try {
    questions = JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  let queue = Promise.resolve();
  const change = (next) => {
    const run = queue.then(async () => {
      const updated = next(questions);
      if (!updated) return false;
      await mkdir(dirname(path), { recursive: true });
      await writeFile(`${path}.tmp`, JSON.stringify(updated, null, 2));
      await rename(`${path}.tmp`, path);
      questions = updated;
      return true;
    });
    queue = run.catch(() => {});
    return run;
  };
  const has = (list, id) => list.some((q) => q.id === id);
  return {
    list: async () => questions,
    async create({ prompt, answers }) {
      const id = randomUUID();
      await change((list) => [...list, { id, prompt, answers }]);
      return id;
    },
    update: (id, { prompt, answers }) =>
      change((list) => has(list, id) && list.map((q) => (q.id === id ? { id, prompt, answers } : q))),
    remove: (id) => change((list) => has(list, id) && list.filter((q) => q.id !== id)),
  };
}
