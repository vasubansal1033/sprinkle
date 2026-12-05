import type { ConceptId, Confidence, Concept, PackEntry, Pos } from '../types';

const ROMAN_PATTERN = /^[a-z·]+$/;
const CONCEPT_ID_PATTERN = /^[a-z]+\.(n|adj|adv)(\.[a-z]+)?$/;

export const SUPPORTED_POS: readonly Pos[] = ['n', 'adj', 'adv'];

export type EntryForRules = Pick<
  PackEntry,
  'roman' | 'confidence' | 'collidesWithEnglish' | 'pronHint'
>;

/** Lowercase ASCII letters and middle dots only; non-empty. */
export function validateRoman(roman: string): string | null {
  if (!roman) {
    return 'roman must be non-empty';
  }
  if (!ROMAN_PATTERN.test(roman)) {
    return 'roman must be lowercase ASCII letters and middle dots only';
  }
  return null;
}

/** Concept ids must encode a supported part of speech. */
export function validateConceptIdPos(conceptId: string): string | null {
  const match = CONCEPT_ID_PATTERN.exec(conceptId);
  if (!match) {
    return `concept id "${conceptId}" is invalid or uses an unsupported POS`;
  }
  const pos = match[1] as Pos;
  if (!SUPPORTED_POS.includes(pos)) {
    return `POS "${pos}" is not supported`;
  }
  return null;
}

export interface DuplicateEnglishForm {
  form: string;
  conceptIds: string[];
}

export function findDuplicateEnglishForms(
  concepts: Record<string, Pick<Concept, 'forms'>>,
): DuplicateEnglishForm[] {
  const formToIds = new Map<string, string[]>();
  for (const [id, concept] of Object.entries(concepts)) {
    for (const form of concept.forms) {
      const list = formToIds.get(form) ?? [];
      list.push(id);
      formToIds.set(form, list);
    }
  }
  const duplicates: DuplicateEnglishForm[] = [];
  for (const [form, conceptIds] of formToIds) {
    if (conceptIds.length > 1) {
      duplicates.push({ form, conceptIds });
    }
  }
  return duplicates;
}

export function duplicateEnglishFormErrors(
  concepts: Record<string, Pick<Concept, 'forms'>>,
  conceptsFile: string,
): string[] {
  return findDuplicateEnglishForms(concepts).map(
    ({ form, conceptIds }) =>
      `${conceptsFile}: english form "${form}" used by concepts ${conceptIds.join(' and ')}`,
  );
}

/** Match confidence tier to external validation-report passing check count. */
export function validateConfidenceMatch(
  passingChecks: number,
  confidence: Confidence,
): string | null {
  if (confidence === 'verified-2-sources' && passingChecks < 2) {
    return `confidence verified-2-sources requires ≥2 passing checks (has ${passingChecks})`;
  }
  if (confidence === 'single-source' && passingChecks !== 1) {
    return `confidence single-source requires exactly 1 passing check (has ${passingChecks})`;
  }
  if (confidence === 'machine' && passingChecks !== 0) {
    return `confidence machine requires 0 passing checks (has ${passingChecks})`;
  }
  return null;
}

export function validateEnglishCollision(
  entry: EntryForRules,
  isEnglishWord: (romanWithoutDots: string) => boolean,
): string | null {
  const romanKey = entry.roman.replace(/·/g, '');
  const hitsEnglish = isEnglishWord(romanKey);
  if (hitsEnglish) {
    if (!entry.collidesWithEnglish || !entry.pronHint) {
      return `roman "${entry.roman}" collides with English; set collidesWithEnglish and pronHint`;
    }
  } else if (entry.collidesWithEnglish) {
    return 'collidesWithEnglish must not be set when roman is not an English word';
  }
  return null;
}

/** Runtime ingest and popup use this helper. */
export function validatePos(pos: Pos): string | null {
  if (!SUPPORTED_POS.includes(pos)) {
    return `POS "${pos}" is not supported`;
  }
  return null;
}

export type EntryRuleFields = EntryForRules;

/** Alias for ingest pipeline (`isEnglishWord` receives lowercased roman without dots). */
export function validateCollisionRules(
  entry: EntryRuleFields,
  isEnglishWord: (word: string) => boolean,
): string | null {
  return validateEnglishCollision(entry, (roman) => isEnglishWord(roman.toLowerCase()));
}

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