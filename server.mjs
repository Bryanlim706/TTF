import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { extname } from 'node:path';
import app from './src/app.mjs';
import { openDatabase } from './src/db.mjs';
import { parseDives } from './src/questions.mjs';

const MIME = { '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const MAX_BODY = 8000;

const publicDir = new URL('public/', import.meta.url);
const files = new Map(readdirSync(publicDir, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => {
  const inAssets = f.parentPath.replaceAll('\\', '/').replace(/\/$/, '').endsWith('/assets');
  const path = (inAssets ? 'assets/' : '') + f.name;
  return ['/' + path, { body: readFileSync(new URL(path, publicDir)), type: MIME[extname(f.name)] ?? 'application/octet-stream' }];
}));

const env = {
  DIVES: parseDives(readFileSync(new URL('questions.txt', import.meta.url), 'utf8')),
  // In memory by default: Render's free disk is wiped on restart anyway.
  DB: openDatabase(process.env.DATABASE_PATH || ':memory:'),
  LOCAL_DEVELOPMENT: !process.env.RENDER,
  asset: path => files.get(path),
};

async function toRequest(req) {
  const proto = req.headers['x-forwarded-proto']?.split(',')[0].trim() === 'https' ? 'https' : 'http';
  const url = new URL(req.url, `${proto}://${req.headers.host}`);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  headers.set('X-Client-IP', req.headers['cf-connecting-ip'] ?? req.headers['x-forwarded-for']?.split(',')[0].trim() ?? req.socket.remoteAddress ?? '');
  let body;
  if (!['GET', 'HEAD'].includes(req.method)) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_BODY) return null;
      chunks.push(chunk);
    }
    body = Buffer.concat(chunks);
  }
  return new Request(url, { method: req.method, headers, body });
}

const server = createServer(async (req, res) => {
  try {
    const request = await toRequest(req);
    if (!request) {
      res.writeHead(413, { 'Content-Type': 'application/json', Connection: 'close' });
      return res.end('{"error":"Request is too large."}');
    }
    const response = await app.fetch(request, env);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    if (!res.headersSent) res.writeHead(400);
    res.end();
  }
});
const port = process.env.PORT || 3000;
server.listen(port, '0.0.0.0', () => console.log(`${env.DIVES.flat().length} questions loaded. Play at http://localhost:${port}`));
