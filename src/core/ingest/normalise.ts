import { enAdapter } from '../../adapters/source/en';
import type { Pos, SourceAdapter } from '../types';

export interface NormalisedEnglish {
  lemma: string;
  forms: string[];
  candidates: string[];
}

/** Lowercase lemma via the source adapter; default surface forms are the lemma plus the raw word. */
export function normaliseEnglish(
  raw: string,
  adapter: SourceAdapter = enAdapter,
): NormalisedEnglish {
  const trimmed = raw.trim();
  const candidates = adapter.lemmaCandidates(trimmed);
  const lemma = candidates[candidates.length - 1] ?? trimmed.toLowerCase();
  const forms = new Set<string>([lemma]);
  const lower = trimmed.toLowerCase();
  if (lower) {
    forms.add(lower);
  }
  for (const c of candidates) {
    forms.add(c);
  }
  return { lemma, forms: [...forms], candidates };
}

/** Lowercase ASCII, collapse whitespace, strip syllable middle dots (display adds them back). */
export function normaliseRoman(roman: string): string {
  return roman
    .trim()
    .toLowerCase()
    .replace(/·/g, '')
    .replace(/\s+/g, '');
}

export function defaultUserPos(): Pos {
  return 'n';
}