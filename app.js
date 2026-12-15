import { createServer } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { InvalidQuestion, TIERS, cleanQuestion } from './questions.js';

const adminPage = readFileSync(new URL('public/admin.html', import.meta.url));
const MAX_BODY = 1_000_000;
const sha = (text) => createHash('sha256').update(text).digest();

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function isAdmin(req, password) {
  if (!password) return true; // only possible locally, see server.js
  const [scheme, encoded = ''] = (req.headers.authorization ?? '').split(' ');
  if (scheme.toLowerCase() !== 'basic') return false;
  const login = Buffer.from(encoded, 'base64').toString();
  return timingSafeEqual(sha(login.slice(login.indexOf(':') + 1)), sha(password));
}

async function readJson(req) {
  // Other websites can't send this type without permission, which blocks forged requests.
  if (!req.headers['content-type']?.startsWith('application/json')) throw new HttpError(415, 'Send JSON.');
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new HttpError(413, 'That question is too large.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks));
  } catch {
    throw new HttpError(400, 'Invalid JSON.');
  }
}

export function createApp({ store, password }) {
  async function handle(req, res) {
    const path = req.url.split('?')[0];
    const json = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    };

    if (path === '/healthz') return json(200, { ok: true });
    if (path === '/') {
      res.writeHead(302, { Location: '/admin' }); // until the game itself exists
      return res.end();
    }
    if (path !== '/admin' && !path.startsWith('/api/admin/')) throw new HttpError(404, 'Not found.');

    if (!isAdmin(req, password)) {
      res.setHeader('WWW-Authenticate', 'Basic realm="TTF Krillion admin", charset="UTF-8"');
      throw new HttpError(401, 'Password needed.');
    }
    if (path === '/admin' && req.method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache',
        'X-Frame-Options': 'DENY',
      });
      return res.end(adminPage);
    }
    if (path === '/api/admin/questions') {
      if (req.method === 'GET') return json(200, { tiers: TIERS, questions: await store.list() });
      if (req.method === 'POST') {
        const question = cleanQuestion(await readJson(req));
        return json(201, { id: await store.create(question), ...question });
      }
    }
    const id = path.match(/^\/api\/admin\/questions\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/)?.[1];
    if (id && req.method === 'PUT') {
      const question = cleanQuestion(await readJson(req));
      if (!(await store.update(id, question))) throw new HttpError(404, 'This question was deleted.');
      return json(200, { id, ...question });
    }
    if (id && req.method === 'DELETE') {
      await store.remove(id);
      return json(200, { ok: true });
    }
    throw new HttpError(404, 'Not found.');
  }

  return createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    handle(req, res).catch((error) => {
      const status = error instanceof InvalidQuestion ? 400 : (error.status ?? 500);
      if (status === 500) console.error(error);
      if (res.headersSent) return res.destroy();
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: status === 500 ? 'Something went wrong on the server.' : error.message }));
    });
  });
}
