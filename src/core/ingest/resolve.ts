import type {
  CompiledPack,
  ConceptId,
  PackEntry,
  Pos,
  UserEntry,
} from '../types';

export type EnglishConcepts = Record<
  ConceptId,
  { forms: string[]; pos: Pos; needsDet?: boolean }
>;

export interface ResolvedConcept {
  conceptId: ConceptId;
  pos: Pos;
  needsDet: boolean;
  forms: string[];
}

export function matchSharedConcept(
  lemmaCandidates: string[],
  concepts: EnglishConcepts,
): ResolvedConcept | null {
  for (const lemma of lemmaCandidates) {
    for (const [conceptId, concept] of Object.entries(concepts)) {
      if (concept.forms.some((f) => f.toLowerCase() === lemma)) {
        return {
          conceptId,
          pos: concept.pos,
          needsDet: concept.needsDet ?? false,
          forms: [...concept.forms],
        };
      }
    }
  }
  return null;
}

export function userOnlyConceptId(lemma: string, pos: Pos): ConceptId {
  return `u.${lemma}.${pos}`;
}

export function resolveConcept(
  lemma: string,
  lemmaCandidates: string[],
  concepts: EnglishConcepts,
  posOverride?: Pos,
): ResolvedConcept {
  const shared = matchSharedConcept(lemmaCandidates, concepts);
  if (shared) {
    return shared;
  }
  const pos = posOverride ?? 'n';
  return {
    conceptId: userOnlyConceptId(lemma, pos),
    pos,
    needsDet: false,
    forms: [lemma],
  };
}

export type IngestStorePath = 'user-entry' | 'overlay-patch';

export interface ResolveStoreTarget {
  path: IngestStorePath;
  conceptId: ConceptId;
  userEntry?: UserEntry;
  overlayPatch?: Partial<PackEntry>;
}

/** Pack entry exists and the learner replaces it → overlay patch; otherwise a new user row. */
export function resolveStoreTarget(
  pack: CompiledPack,
  conceptId: ConceptId,
  userEntry: UserEntry,
  replacePackEntry: boolean,
): ResolveStoreTarget {
  if (pack.entries[conceptId] && replacePackEntry) {
    return {
      path: 'overlay-patch',
      conceptId,
      overlayPatch: {
        roman: userEntry.roman,
        native: userEntry.native,
        confidence: userEntry.confidence,
        sources: userEntry.sources,
        collidesWithEnglish: userEntry.collidesWithEnglish,
        pronHint: userEntry.pronHint,
        disabled: userEntry.disabled,
      },
    };
  }
  return {
    path: 'user-entry',
    conceptId,
    userEntry,
  };
}