import { DatabaseSync } from 'node:sqlite';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS puzzles (date TEXT PRIMARY KEY, content TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY,
  player TEXT NOT NULL,
  date TEXT NOT NULL,
  mode TEXT NOT NULL CHECK(mode IN ('daily','practice')),
  next_round INTEGER NOT NULL DEFAULT 0,
  round_start INTEGER,
  paused_at INTEGER,
  completed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS one_daily_per_player ON runs(player,date) WHERE mode='daily';
CREATE INDEX IF NOT EXISTS daily_results ON runs(date,mode,completed);
CREATE TABLE IF NOT EXISTS answers (
  run_id TEXT NOT NULL REFERENCES runs(id),
  round INTEGER NOT NULL,
  raw_answer TEXT,
  answer TEXT,
  tier TEXT,
  score INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY(run_id,round)
);
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT NOT NULL,
  window INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY(key,window)
);`;

/** SQLite with the small part of Cloudflare D1's interface that the game uses. */
export function openDatabase(path = ':memory:') {
  const db = new DatabaseSync(path);
  db.exec(SCHEMA);
  const statement = (sql, args = []) => ({
    bind: (...values) => statement(sql, values),
    async first() { return db.prepare(sql).get(...args) ?? null; },
    async all() { return { results: db.prepare(sql).all(...args) }; },
    async run() { db.prepare(sql).run(...args); },
    runNow() { db.prepare(sql).run(...args); },
  });
  return {
    prepare: sql => statement(sql),
    async batch(statements) {
      // No awaits in here: other requests must not slip into the transaction.
      db.exec('BEGIN');
      try { for (const s of statements) s.runNow(); db.exec('COMMIT'); }
      catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    close: () => db.close(),
  };
}
