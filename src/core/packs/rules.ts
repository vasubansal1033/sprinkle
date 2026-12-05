import type { ConceptId, Confidence, Pos } from '../types';

const SUPPORTED_POS: Pos[] = ['n', 'adj', 'adv'];
const ROMAN_PATTERN = /^[a-z·]+$/;

export interface EntryRuleFields {
  roman: string;
  confidence: Confidence;
  collidesWithEnglish?: boolean;
  pronHint?: string;
}

/** Returns an error message, or null when roman is valid for a pack or user entry. */
export function validateRoman(roman: string): string | null {
  const trimmed = roman.trim();
  if (!trimmed) {
    return 'roman is required';
  }
  const withoutDots = trimmed.replace(/·/g, '');
  if (!/^[a-z]+$/.test(withoutDots)) {
    return 'roman must use ASCII letters';
  }
  if (!ROMAN_PATTERN.test(trimmed.toLowerCase())) {
    return 'roman must match pack roman pattern';
  }
  return null;
}

export function validatePos(pos: Pos): string | null {
  if (!SUPPORTED_POS.includes(pos)) {
    return `unsupported pos: ${pos}`;
  }
  return null;
}

export function validateCollisionRules(
  entry: EntryRuleFields,
  isEnglishWord: (word: string) => boolean,
): string | null {
  const key = entry.roman.replace(/·/g, '').toLowerCase();
  const hitsEnglish = isEnglishWord(key);
  if (hitsEnglish) {
    if (!entry.collidesWithEnglish || !entry.pronHint) {
      return 'roman collides with English; set collidesWithEnglish and pronHint';
    }
  } else if (entry.collidesWithEnglish) {
    return 'collidesWithEnglish must not be set when roman is not an English word';
  }
  return null;
}

/** Detects when a surface form is already claimed by another concept in the same pack. */
export function findDuplicateEnglishForm(
  form: string,
  conceptId: ConceptId,
  formToConcept: ReadonlyMap<string, ConceptId>,
): string | null {
  const key = form.toLowerCase();
  const owner = formToConcept.get(key);
  if (owner !== undefined && owner !== conceptId) {
    return `english form "${form}" already used by ${owner}`;
  }
  return null;
}