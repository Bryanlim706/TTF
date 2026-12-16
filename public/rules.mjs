export const TIERS = {
  plankton: { name: 'Plankton', score: 10, emoji: '🫧', color: '#8fa3c4', blurb: 'The answer everyone blurts out.' },
  tooclever: { name: 'Too Clever', score: 15, emoji: '🤡', color: '#ff9f43', blurb: 'The obscure answer the whole school thought of.' },
  schooler: { name: 'Schooler', score: 30, emoji: '🐟', color: '#4de3ff', blurb: 'Solid — swims with the school.' },
  rare: { name: 'Rare', score: 60, emoji: '🦑', color: '#ff5252', blurb: 'An uncommon answer. Nice pull.' },
  deepcut: { name: 'Deep Cut', score: 85, emoji: '🏮', color: '#9d7bff', blurb: 'True obscurity. Few go this deep.' },
  krillion: { name: 'One in a Nichollion', score: 100, emoji: '🌟', color: '#ffd166', blurb: 'The designated gem. Trench floor.' },
};
export const BANDS = [
  { min: 0, max: 150, tier: 'plankton', name: 'Plankton', text: 'Plenty of ocean left down there.' },
  { min: 151, max: 250, tier: 'schooler', name: 'Schooler', text: 'Swimming with the school.' },
  { min: 251, max: 350, tier: 'rare', name: 'Rare', text: 'Below the thermocline. Nice.' },
  { min: 351, max: 449, tier: 'deepcut', name: 'Deep cut', text: 'Seriously deep dive.' },
  { min: 450, max: 700, tier: 'krillion', name: 'One in a nichollion', text: 'Trench dweller. Absurd.' },
];
export const ROUND_MS = 25000;
export const PREVIEW_MS = 3000;
// A dive has up to 7 prompts. Every point sinks you 10 metres.
export const ROUNDS = 7;
export const metresPerPoint = () => 10;
// A full dive is rated by total score. A shorter dive is rated by its average answer's tier.
export const bandMin = (band, rounds = ROUNDS) => rounds >= ROUNDS ? band.min : band.min && TIERS[band.tier].score * rounds;
export const bandFor = (score, rounds = ROUNDS) => [...BANDS].reverse().find(b => score >= bandMin(b, rounds)) || BANDS[0];
export const normalize = value => String(value).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, 'and').replace(/[^\p{L}\p{N}]/gu, '');
// The daily dive changes at midnight in this time zone, which must not use daylight saving.
const ZONE = { name: 'Asia/Singapore', offset: '+08:00' };
export function gameDate(now = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONE.name, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));
}
export const resetAt = date => Date.parse(`${date}T00:00:00${ZONE.offset}`) + 86400000;
export function distance(a, b, limit = Infinity) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...next) > limit) return limit + 1;
    row = next;
  }
  return row[b.length];
}
// Forgiving matching: shorthand and spellings that mean the same thing are treated as equal.
const PHRASES = [
  [/\bofficer in charge\b/g, ' oic '], [/\b(?:2nd|second) in command\b/g, ' 2ic '], [/\bin charge(?: of)?\b/g, ' ic '],
  [/\bi\s*[./\\]?\s*c\b/g, ' ic '], [/\b2\s+ic\b/g, ' 2ic '], [/\bo\s*[./]?\s*i\s*[./]?\s*c\b/g, ' oic '],
];
const WORDS = { oic: 'ic', officer: 'ic', incharge: 'ic', sect: 'section', sec: 'section', comd: 'commander', cmdr: 'commander',
  comdr: 'commander', cdr: 'commander', commandr: 'commander', plt: 'platoon', pl: 'platoon', two: '2', one: '1' };
const FILLER = new Set(['the', 'a', 'an', 'of', 'for', 'role', 'as', 'in', 'and', 'guy', 'person', 'dude']);
/** Words of an answer after shorthand, plurals and filler words are evened out. */
export function words(value) {
  let text = ` ${String(value).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '')} `;
  for (const [from, to] of PHRASES) text = text.replace(from, to);
  return text.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
    .map(w => WORDS[w] || w).map(w => w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)
    .filter(w => !FILLER.has(w));
}
function keys(value) {
  const all = words(value), core = all.filter(w => w !== 'ic');
  return { full: all.join(''), joined: core.join(''), sorted: [...core].sort().join(' '), core };
}
// The single best answer, or null when the best two are different answers that tie.
function best(candidates) {
  candidates.sort((a, b) => a.rank - b.rank);
  const [first, second] = candidates;
  if (!first) return null;
  return !second || first.rank < second.rank || first.a === second.a ? first.a : null;
}
export function matchAnswer(input, answers) {
  const key = normalize(input);
  if (!key || key.length > 256) return null;
  const entries = answers.flatMap(a => [a.answer, ...(a.aliases || [])].map(word => ({ word, a, key: normalize(word), ...keys(word) })));
  // 1. The same text, or the same words in another spelling, order or shorthand: accepted as is.
  const typed = keys(input);
  const same = entries.find(e => e.key === key)?.a || entries.find(e => typed.full && e.full === typed.full)?.a
    || (typed.sorted ? best(entries.filter(e => e.sorted === typed.sorted || e.joined === typed.joined).map(e => ({ a: e.a, rank: 0 }))) : null);
  if (same) return { ...same, correction: false };
  // 2. Typos: a few letters out, more for longer answers. Shown as a correction to confirm.
  const allow = n => n < 4 ? 0 : n < 7 ? 1 : n < 11 ? 2 : 3;
  const typos = entries.flatMap(e => [[key, e.key], [typed.joined, e.joined]].filter(([x, y]) => x && y).map(([x, y]) => {
    const limit = allow(Math.min(x.length, y.length)), d = distance(x, y, limit);
    return d <= limit ? { a: e.a, rank: d } : null;
  })).filter(Boolean);
  const typo = best(typos);
  if (typo) return { ...typo, correction: true };
  // 3. Words that all belong to one answer, e.g. "section commander". Also a correction.
  if (!typed.core.length) return null;
  const close = (x, y) => x === y || (Math.min(x.length, y.length) >= 5 && distance(x, y, 1) <= 1);
  const partial = entries.map(e => {
    if (!typed.core.every(t => e.core.some(w => close(t, w)))) return null;
    const share = e.core.filter(w => typed.core.some(t => close(t, w))).length / e.core.length;
    return { a: e.a, share, rank: 1 - share };
  }).filter(Boolean);
  // A single word ("dumbbell") counts only if it is at least 3 letters and belongs to just one answer.
  if (typed.core.length === 1) {
    const owners = new Set(partial.map(p => p.a));
    return typed.core[0].length >= 3 && owners.size === 1 ? { ...partial[0].a, correction: true } : null;
  }
  const part = best(partial.filter(p => p.share >= 0.5));
  return part ? { ...part, correction: true } : null;
}
export function shareText(day, results, { practice = false, link = '', rounds = ROUNDS } = {}) {
  const score = results.reduce((s, r) => s + r.score, 0);
  return `Nichollion ${practice ? 'practice ' : ''}#${day} 🦐\n${score}/${rounds * 100} · ${Math.round(score * metresPerPoint(rounds))}m\n${results.map(r => TIERS[r.tier]?.emoji || '⬛').join('')}${link && '\n' + link}`;
}
