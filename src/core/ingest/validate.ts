import {
  findDuplicateEnglishForm,
  validateCollisionRules,
  validatePos,
  validateRoman,
} from '../packs/rules';
import type { ConceptId, Pos, UserEntry } from '../types';

export interface ValidateIngestInput {
  conceptId: ConceptId;
  roman: string;
  pos: Pos;
  forms: string[];
  collidesWithEnglish?: boolean;
  pronHint?: string;
}

export function validateIngestCandidate(
  input: ValidateIngestInput,
  formToConcept: ReadonlyMap<string, ConceptId>,
  isEnglishWord: (word: string) => boolean = () => false,
): string[] {
  const errors: string[] = [];
  const romanError = validateRoman(input.roman);
  if (romanError) {
    errors.push(romanError);
  }
  const posError = validatePos(input.pos);
  if (posError) {
    errors.push(posError);
  }
  const collisionError = validateCollisionRules(
    {
      roman: input.roman,
      confidence: 'user',
      collidesWithEnglish: input.collidesWithEnglish,
      pronHint: input.pronHint,
    },
    isEnglishWord,
  );
  if (collisionError) {
    errors.push(collisionError);
  }
  for (const form of input.forms) {
    const dup = findDuplicateEnglishForm(form, input.conceptId, formToConcept);
    if (dup) {
      errors.push(dup);
    }
  }
  return errors;
}

export function userEntryPassesRules(
  entry: UserEntry,
  formToConcept: ReadonlyMap<string, ConceptId>,
  isEnglishWord: (word: string) => boolean = () => false,
): string[] {
  return validateIngestCandidate(
    {
      conceptId: entry.concept,
      roman: entry.roman,
      pos: entry.pos,
      forms: entry.forms,
      collidesWithEnglish: entry.collidesWithEnglish,
      pronHint: entry.pronHint,
    },
    formToConcept,
    isEnglishWord,
  );
}