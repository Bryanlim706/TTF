export const TIERS = [
  { name: 'One in a Krillion', points: 100 },
  { name: 'Deep Cut', points: 85 },
  { name: 'Rare', points: 60 },
  { name: 'Schooler', points: 30 },
  { name: 'Too Clever', points: 15 },
  { name: 'Plankton', points: 10 },
];

export function normalize(text) {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/^(the|an|a) (?=.)/, '')
    .replace(/ /g, '');
}

const singular = (s) => (s.length > 3 && /[^s]s$/.test(s) ? s.slice(0, -1) : s);

export function parseQuestions(source) {
  const questions = [];
  let seen;
  source.replace(/^﻿/, '').split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const fail = (message) => {
      throw new Error(`questions.txt line ${i + 1}: ${message}`);
    };
    const colon = line.indexOf(':');
    if (colon < 0) fail('expected "Q: ..." or "<tier>: answers"');
    const label = line.slice(0, colon).trim();
    const value = line.slice(colon + 1).trim();

    if (label.toLowerCase() === 'q') {
      if (!value) fail('the question is empty');
      questions.push({ prompt: value, answers: [] });
      seen = new Map();
      return;
    }
    const tier = TIERS.find((t) => t.name.toLowerCase() === label.toLowerCase());
    if (!tier) fail(`unknown tier "${label}". Use: ${TIERS.map((t) => t.name).join(', ')}`);
    if (!questions.length) fail('answers appear before the first "Q:" line');

    for (const entry of value.split(',')) {
      if (!entry.trim()) continue; // blank tier or trailing comma
      const names = entry.split('=').map((n) => n.trim());
      const keys = names.map(normalize);
      if (keys.includes('')) fail(`"${entry.trim()}" has a blank name`);
      for (const key of new Set(keys)) {
        if (seen.has(key)) fail(`"${names[0]}" clashes with "${seen.get(key)}" in the same question`);
        seen.set(key, names[0]);
      }
      questions.at(-1).answers.push({ name: names[0], keys, tier });
    }
  });
  if (!questions.length) throw new Error('questions.txt: no questions found');
  for (const q of questions) {
    if (!q.answers.length) throw new Error(`questions.txt: "${q.prompt}" has no answers`);
  }
  return questions;
}

function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length];
}

/** Find the listed answer a guess refers to, or null. */
export function findAnswer(question, guess) {
  const g = normalize(guess);
  if (!g) return null;
  const exact = question.answers.find((a) => a.keys.includes(g));
  if (exact) return exact;
  const plural = question.answers.find((a) => a.keys.some((k) => singular(k) === singular(g)));
  if (plural) return plural;

  // Forgive small typos in longer words; never guess with numbers or ties.
  if (g.length < 5 || /\p{N}/u.test(g)) return null;
  let best = null;
  let bestDistance = Infinity;
  let tied = false;
  for (const answer of question.answers) {
    const d = Math.min(
      ...answer.keys.map((k) => {
        const allowed = k.length >= 9 ? 2 : k.length >= 5 ? 1 : 0;
        if (Math.abs(k.length - g.length) > allowed) return Infinity;
        const dist = distance(k, g);
        return dist <= allowed ? dist : Infinity;
      }),
    );
    if (d === Infinity) continue;
    if (d < bestDistance) [best, bestDistance, tied] = [answer, d, false];
    else if (d === bestDistance) tied = true;
  }
  return tied ? null : best;
}

export function score(question, guess) {
  const hit = findAnswer(question, guess);
  return {
    answer: hit?.name ?? null,
    tier: hit?.tier.name ?? null,
    points: hit?.tier.points ?? 0,
    gems: question.answers.filter((a) => a.tier === TIERS[0]).map((a) => a.name),
  };
}
