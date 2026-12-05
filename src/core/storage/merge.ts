import type { CompiledEntry, CompiledPack, ConceptId, PackEntry } from '../types';

export function activeEntries(
  pack: CompiledPack,
  overlay: Record<ConceptId, Partial<PackEntry>>,
  includeUnverified: boolean,
): CompiledPack {
  const entries: Record<ConceptId, CompiledEntry> = {};

  for (const [conceptId, base] of Object.entries(pack.entries)) {
    const patch = overlay[conceptId];
    const merged: CompiledEntry = patch ? { ...base, ...patch } : { ...base };

    if (merged.disabled) {
      continue;
    }
    if (
      !includeUnverified &&
      (merged.confidence === 'single-source' || merged.confidence === 'machine')
    ) {
      continue;
    }
    entries[conceptId] = merged;
  }

  return { meta: pack.meta, entries };
}