import { ROUNDS, TIERS, normalize } from '../public/rules.mjs';

// Each tier can be written by its full name, its short name or its id ("Deep Cut", "Deepcut", "Nichollion", "Krillion").
const TIER_LABELS = Object.fromEntries(Object.entries(TIERS).flatMap(([id, t]) =>
  [id, t.name, t.name.replace(/^one in a /i, ''), id === 'krillion' && 'One in a Krillion'].filter(Boolean).map(n => [normalize(n), id])));
const QUOTED = /["“”]([^"“”]*)["“”]/g;
/** Split on commas that are not inside a "comment". */
function splitEntries(value) {
  const parts = [''];
  let open = false;
  for (const ch of value) {
    if ('"“”'.includes(ch)) open = !open;
    if (ch === ',' && !open) parts.push(''); else parts[parts.length - 1] += ch;
  }
  return parts.filter(p => p.trim());
}

/** Parse questions.txt into dives: up to seven prompts make one dive, more are split into dives of seven. Throws with a line number on mistakes. */
export function parseDives(source) {
  const prompts = [];
  let seen;
  source.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const fail = message => { throw new Error(`questions.txt line ${i + 1}: ${message}`); };
    const colon = line.indexOf(':');
    if (colon < 0) fail('expected "Q: ..." or "<tier>: answers"');
    const label = line.slice(0, colon).trim().toLowerCase(), value = line.slice(colon + 1).trim();
    if (label === 'q') {
      if (!value) fail('the question is empty');
      prompts.push({ id: `p${prompts.length + 1}`, text: value, answers: [] });
      seen = new Map();
      return;
    }
    const tier = TIER_LABELS[normalize(label)];
    if (!tier) fail(`unknown tier "${line.slice(0, colon).trim()}". Use: ${Object.values(TIERS).map(t => t.name).join(', ')}`);
    if (!prompts.length) fail('answers appear before the first "Q:" line');
    for (const entry of splitEntries(value)) {
      const quotes = [...entry.matchAll(QUOTED)].map(m => m[1].trim());
      if (quotes.length > 1) fail(`"${entry.trim()}" has more than one "comment"`);
      const text = entry.replace(QUOTED, ' ').trim();
      if (!text) { if (quotes.length) fail(`the comment "${quotes[0]}" has no answer before it`); continue; }
      const names = text.split(/\s*=\s*|\s+\/\s+/).map(n => n.trim());
      for (const key of new Set(names.map(normalize))) {
        if (!key) fail(`"${text}" has a blank name`);
        if (seen.has(key)) fail(`"${names[0]}" clashes with "${seen.get(key)}" in the same question`);
        seen.set(key, names[0]);
      }
      prompts.at(-1).answers.push({ answer: names[0], tier, aliases: names.slice(1), ...(quotes[0] && { quip: quotes[0] }) });
    }
  });
  const empty = prompts.find(p => !p.answers.length);
  if (empty) throw new Error(`questions.txt: "${empty.text}" has no answers`);
  if (!prompts.length) throw new Error('questions.txt has no questions');
  if (prompts.length <= ROUNDS) return [prompts];
  if (prompts.length % ROUNDS) {
    throw new Error(`questions.txt has ${prompts.length} questions. Use up to ${ROUNDS} for one dive, or ${ROUNDS * 2}, ${ROUNDS * 3}, ... for a different dive each day`);
  }
  return Array.from({ length: prompts.length / ROUNDS }, (_, i) => prompts.slice(i * ROUNDS, (i + 1) * ROUNDS));
}
