// Hard filter for excluded topics in any free text (library search, goal
// notes, reflections). Word-boundary matching against a data-file lexicon.

import safety from '../content/safety.json';

export interface SafetyHit {
  topic: string;
  term: string;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const compiled = safety.patterns.flatMap((p) =>
  p.terms.map((term) => ({
    topic: p.topic,
    term,
    re: new RegExp(`(^|[^a-z0-9])${escape(term.toLowerCase())}($|[^a-z0-9])`, 'i'),
  })),
);

export function checkText(text: string): SafetyHit | null {
  const t = text.toLowerCase().replace(/[’']/g, "'");
  for (const c of compiled) if (c.re.test(t)) return { topic: c.topic, term: c.term };
  return null;
}

export const safetyMessage = { title: safety.message_title, body: safety.message_body };

const NEGATION = /\b(no|never|not|don't|doesn't|won't|isn't|aren't|avoid|we don't|without)\b|n't\b/i;

/**
 * Content audit used by tests: every sentence in seed content that mentions an
 * excluded term must be a warning against it (contain a negation).
 */
export function auditSentence(sentence: string): SafetyHit | null {
  const hit = checkText(sentence);
  if (!hit) return null;
  return NEGATION.test(sentence) ? null : hit;
}
