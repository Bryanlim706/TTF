import { ROUNDS, TIERS, normalize } from '../public/rules.mjs';

/** Parse questions.txt into dives of seven prompts. Throws with a line number on mistakes. */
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
    const tier = Object.keys(TIERS).find(id => TIERS[id].name.toLowerCase() === label);
    if (!tier) fail(`unknown tier "${line.slice(0, colon).trim()}". Use: ${Object.values(TIERS).map(t => t.name).join(', ')}`);
    if (!prompts.length) fail('answers appear before the first "Q:" line');
    for (const entry of value.split(',')) {
      if (!entry.trim()) continue;
      const names = entry.split('=').map(n => n.trim());
      for (const key of new Set(names.map(normalize))) {
        if (!key) fail(`"${entry.trim()}" has a blank name`);
        if (seen.has(key)) fail(`"${names[0]}" clashes with "${seen.get(key)}" in the same question`);
        seen.set(key, names[0]);
      }
      prompts.at(-1).answers.push({ answer: names[0], tier, aliases: names.slice(1) });
    }
  });
  const empty = prompts.find(p => !p.answers.length);
  if (empty) throw new Error(`questions.txt: "${empty.text}" has no answers`);
  if (!prompts.length || prompts.length % ROUNDS) {
    throw new Error(`questions.txt has ${prompts.length} questions. Each dive needs ${ROUNDS}, so use ${ROUNDS}, ${ROUNDS * 2}, ${ROUNDS * 3}, ...`);
  }
  return Array.from({ length: prompts.length / ROUNDS }, (_, i) => prompts.slice(i * ROUNDS, (i + 1) * ROUNDS));
}
