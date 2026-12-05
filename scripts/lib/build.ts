import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CompiledEntry, CompiledPack, PackMeta } from '../../src/core/types.js';
import { loadPacks } from './load.js';
import { validatePacks } from './validate.js';

export interface BuildResult {
  success: boolean;
  errors: string[];
  noPacks: boolean;
}

function compilePack(pack: ReturnType<typeof loadPacks>['packs'][number]): CompiledPack {
  const entries: Record<string, CompiledEntry> = {};
  for (const [conceptId, entry] of Object.entries(pack.entries)) {
    const concept = pack.concepts[conceptId];
    if (!concept) continue;
    entries[conceptId] = {
      concept: conceptId,
      ...entry,
      english: concept.forms[0]!,
      forms: concept.forms,
      pos: concept.pos,
      needsDet: concept.needsDet ?? false,
    };
  }
  return { meta: pack.meta, entries };
}

/** Validate packs then write compiled output under outDir. */
export function buildPacks(root: string, outDir: string): BuildResult {
  const validation = validatePacks(root);
  if (validation.noPacks) {
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, 'index.json'), `${JSON.stringify([], null, 2)}\n`);
    return { success: true, errors: [], noPacks: true };
  }

  if (validation.errors.length > 0) {
    return { success: false, errors: validation.errors, noPacks: false };
  }

  const { packs } = loadPacks(root);
  mkdirSync(outDir, { recursive: true });
  const index: PackMeta[] = [];

  for (const pack of packs) {
    const compiled = compilePack(pack);
    const outPath = join(outDir, `${pack.packId}.json`);
    writeFileSync(outPath, `${JSON.stringify(compiled, null, 2)}\n`);
    index.push(pack.meta);
  }

  index.sort((a, b) => a.id.localeCompare(b.id));
  writeFileSync(join(outDir, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);

  return { success: true, errors: [], noPacks: false };
}