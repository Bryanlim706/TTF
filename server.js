import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { parseQuestions, score } from './game.js';

const SECONDS = 25;
const questions = parseQuestions(readFileSync(new URL('questions.txt', import.meta.url), 'utf8'));
const page = readFileSync(new URL('public/index.html', import.meta.url));

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(type.startsWith('application/json') ? JSON.stringify(body) : body);
}

async function readJson(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 2000) throw new Error('too large');
  }
  return JSON.parse(body);
}

const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  const reading = req.method === 'GET' || req.method === 'HEAD';

  if (reading && path === '/') return send(res, 200, page, 'text/html; charset=utf-8');
  if (reading && path === '/healthz') return send(res, 200, { ok: true });
  if (reading && path === '/api/game') {
    return send(res, 200, { seconds: SECONDS, prompts: questions.map((q) => q.prompt) });
  }
  if (req.method === 'POST' && path === '/api/answer') {
    try {
      const { question, guess } = await readJson(req);
      if (!Number.isInteger(question) || !questions[question] || typeof guess !== 'string' || guess.length > 100) {
        return send(res, 400, { error: 'Invalid answer' });
      }
      return send(res, 200, score(questions[question], guess));
    } catch {
      return send(res, 400, { error: 'Invalid request' });
    }
  }
  send(res, 404, { error: 'Not found' });
});

const port = process.env.PORT || 3000;
server.listen(port, '0.0.0.0', () => {
  console.log(`${questions.length} questions loaded. Playing at http://localhost:${port}`);
});
