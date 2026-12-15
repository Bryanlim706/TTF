import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { createApp } from './app.js';
import { fileStore, postgresStore } from './store.js';

const { ADMIN_PASSWORD, DATABASE_URL, RENDER, PORT = 3000 } = process.env;

if (RENDER && !(ADMIN_PASSWORD && DATABASE_URL)) {
  console.error('Set ADMIN_PASSWORD and DATABASE_URL in the Render dashboard.');
  process.exit(1);
}

let store;
if (DATABASE_URL) {
  const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 5 });
  pool.on('error', (error) => console.error('Database connection lost:', error.message));
  store = await postgresStore(pool);
} else {
  store = await fileStore(fileURLToPath(new URL('data/questions.json', import.meta.url)));
}

// Without a password the admin page is open, so only this computer may reach it.
const host = ADMIN_PASSWORD ? '0.0.0.0' : '127.0.0.1';
createApp({ store, password: ADMIN_PASSWORD }).listen(PORT, host, () => {
  console.log(`Admin page: http://localhost:${PORT}/admin`);
  console.log(`Saving to: ${DATABASE_URL ? 'Postgres' : 'data/questions.json'}`);
});
