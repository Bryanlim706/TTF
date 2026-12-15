export const TIERS = [
  { id: 'krillion', name: 'One in a Krillion', points: 100 },
  { id: 'deep-cut', name: 'Deep Cut', points: 85 },
  { id: 'rare', name: 'Rare', points: 60 },
  { id: 'schooler', name: 'Schooler', points: 30 },
  { id: 'too-clever', name: 'Too Clever', points: 15 },
  { id: 'plankton', name: 'Plankton', points: 10 },
];

/** Reduce a name to the form used to decide whether two answers are the same. */
export function normalize(text) {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

export class InvalidQuestion extends Error {}

/** Check a submitted question and return a clean copy, or throw InvalidQuestion. */
export function cleanQuestion(input) {
  const prompt = typeof input?.prompt === 'string' ? input.prompt.trim() : '';
  if (!prompt) throw new InvalidQuestion('Enter a question.');
  if (prompt.length > 300) throw new InvalidQuestion('Keep the question under 300 characters.');
  if (!Array.isArray(input.answers)) throw new InvalidQuestion('Answers are missing.');

  const seen = new Map();
  const answers = input.answers.map((answer) => {
    const tier = TIERS.find((t) => t.id === answer?.tier);
    if (!tier) throw new InvalidQuestion('An answer has an unknown tier.');
    if (!Array.isArray(answer.names) || !answer.names.length || answer.names.some((n) => typeof n !== 'string')) {
      throw new InvalidQuestion(`An answer in ${tier.name} has no name.`);
    }
    const names = answer.names.map((n) => n.trim());
    for (const name of names) {
      if (!normalize(name)) throw new InvalidQuestion(`${tier.name} has a blank name in "${names.join(' = ')}".`);
      if (name.length > 100) throw new InvalidQuestion(`"${name.slice(0, 30)}…" is over 100 characters.`);
    }
    for (const key of new Set(names.map(normalize))) {
      const other = seen.get(key);
      if (other) {
        throw new InvalidQuestion(`"${names[0]}" (${tier.name}) is the same as "${other.name}" (${other.tier}).`);
      }
      seen.set(key, { name: names[0], tier: tier.name });
    }
    return { names, tier: tier.id };
  });
  return { prompt, answers };
}
