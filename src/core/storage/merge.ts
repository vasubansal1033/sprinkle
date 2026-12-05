import type {
  CompiledEntry,
  CompiledPack,
  ConceptId,
  PackEntry,
  UserEntry,
} from '../types';

function userEntryToCompiled(entry: UserEntry): CompiledEntry {
  return {
    concept: entry.concept,
    roman: entry.roman,
    native: entry.native ?? '',
    confidence: entry.confidence,
    sources: entry.sources,
    collidesWithEnglish: entry.collidesWithEnglish,
    pronHint: entry.pronHint,
    disabled: entry.disabled,
    english: entry.english,
    forms: entry.forms,
    pos: entry.pos,
    needsDet: entry.needsDet,
  };
}

export function activeEntries(
  pack: CompiledPack,
  overlay: Record<ConceptId, Partial<PackEntry>>,
  includeUnverified: boolean,
  userEntries: Record<ConceptId, UserEntry> = {},
): CompiledPack {
  const entries: Record<ConceptId, CompiledEntry> = {};

  for (const [conceptId, base] of Object.entries(pack.entries)) {
    entries[conceptId] = { ...base };
  }

  for (const [conceptId, user] of Object.entries(userEntries)) {
    entries[conceptId] = userEntryToCompiled(user);
  }

  for (const [conceptId, patch] of Object.entries(overlay)) {
    const current = entries[conceptId];
    if (current && patch) {
      entries[conceptId] = { ...current, ...patch };
    }
  }

  const filtered: Record<ConceptId, CompiledEntry> = {};
  for (const [conceptId, merged] of Object.entries(entries)) {
    if (merged.disabled) {
      continue;
    }
    const isUser = userEntries[conceptId] !== undefined;
    if (
      !isUser &&
      !includeUnverified &&
      (merged.confidence === 'single-source' || merged.confidence === 'machine')
    ) {
      continue;
    }
    filtered[conceptId] = merged;
  }

  return { meta: pack.meta, entries: filtered };
}