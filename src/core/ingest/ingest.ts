import type { Store } from '../storage/store';
import type {
  CompiledPack,
  ConceptId,
  PackId,
  Pos,
  UserEntry,
} from '../types';
import { defaultUserPos, normaliseEnglish, normaliseRoman } from './normalise';
import { resolveConcept, resolveStoreTarget, type EnglishConcepts } from './resolve';
import { validateIngestCandidate } from './validate';

export interface IngestCapture {
  englishText: string;
  roman: string;
  native?: string;
  pos?: Pos;
  origin: UserEntry['origin'];
  context?: UserEntry['context'];
  /** When the pack already has this concept, store an overlay patch instead of a user row. */
  replacePackEntry?: boolean;
}

export interface IngestResultOk {
  ok: true;
  conceptId: ConceptId;
  path: 'user-entry' | 'overlay-patch';
}

export interface IngestResultFail {
  ok: false;
  errors: string[];
}

export type IngestResult = IngestResultOk | IngestResultFail;

export function buildFormIndexForPack(
  pack: CompiledPack,
  userEntries: Record<ConceptId, UserEntry>,
): Map<string, ConceptId> {
  const formToConcept = new Map<string, ConceptId>();
  const addForms = (conceptId: ConceptId, forms: string[]) => {
    for (const form of forms) {
      formToConcept.set(form.toLowerCase(), conceptId);
    }
  };
  for (const [conceptId, entry] of Object.entries(pack.entries)) {
    addForms(conceptId, entry.forms);
  }
  for (const [conceptId, entry] of Object.entries(userEntries)) {
    addForms(conceptId, entry.forms);
  }
  return formToConcept;
}

export async function ingestWord(
  store: Store,
  packId: PackId,
  pack: CompiledPack,
  concepts: EnglishConcepts,
  capture: IngestCapture,
  options: {
    now?: () => number;
    isEnglishWord?: (word: string) => boolean;
  } = {},
): Promise<IngestResult> {
  const now = options.now ?? (() => Date.now());
  const english = normaliseEnglish(capture.englishText);
  const roman = normaliseRoman(capture.roman);
  const resolved = resolveConcept(
    english.lemma,
    english.candidates,
    concepts,
    capture.pos ?? defaultUserPos(),
  );

  const existingUser = await store.getUserEntries(packId);
  const formToConcept = buildFormIndexForPack(pack, existingUser);

  const errors = validateIngestCandidate(
    {
      conceptId: resolved.conceptId,
      roman,
      pos: resolved.pos,
      forms: english.forms,
      collidesWithEnglish: undefined,
      pronHint: undefined,
    },
    formToConcept,
    options.isEnglishWord,
  );
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const userEntry: UserEntry = {
    concept: resolved.conceptId,
    english: english.lemma,
    forms: english.forms,
    pos: resolved.pos,
    needsDet: resolved.needsDet,
    roman,
    native: capture.native,
    confidence: 'user',
    sources: ['learner'],
    origin: capture.origin,
    addedAt: now(),
    context: capture.context,
  };

  const target = resolveStoreTarget(
    pack,
    resolved.conceptId,
    userEntry,
    capture.replacePackEntry ?? false,
  );

  if (target.path === 'overlay-patch' && target.overlayPatch) {
    await store.setOverlayEntry(packId, target.conceptId, target.overlayPatch);
    return { ok: true, conceptId: target.conceptId, path: 'overlay-patch' };
  }

  if (target.userEntry) {
    await store.setUserEntry(packId, target.conceptId, target.userEntry);
  }
  return { ok: true, conceptId: target.conceptId, path: 'user-entry' };
}