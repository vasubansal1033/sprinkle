import { join } from 'node:path';
import { collides } from './collisions.js';
import {
  discoverPackDirs,
  formatLoadError,
  loadPacks,
  type LoadedPack,
} from './load.js';
import {
  duplicateEnglishFormErrors,
  validateConfidenceMatch,
  validateConceptIdPos,
  validateEnglishCollision,
  validateRoman,
} from '../../src/core/packs/rules.js';

export interface ValidateResult {
  noPacks: boolean;
  errors: string[];
  ok: { packId: string; count: number }[];
}

function passingChecks(pack: LoadedPack, conceptId: string): number {
  const entry = pack.report.entries[conceptId];
  if (!entry) return 0;
  return entry.checks.filter((c) => c.pass).length;
}

function validatePackRules(pack: LoadedPack, root: string): string[] {
  const errors: string[] = [];
  const conceptsFile = join(root, 'packs', pack.meta.source, 'concepts.json');
  const entriesPath = join(pack.packDir, 'entries.json');

  errors.push(...duplicateEnglishFormErrors(pack.concepts, conceptsFile));

  for (const conceptId of Object.keys(pack.entries)) {
    if (!pack.concepts[conceptId]) {
      errors.push(
        `${entriesPath}: ${conceptId}: concept not in ${conceptsFile}`,
      );
    }
    const posError = validateConceptIdPos(conceptId);
    if (posError) {
      errors.push(`${entriesPath}: ${conceptId}: ${posError}`);
    }
  }

  for (const [conceptId, entry] of Object.entries(pack.entries)) {
    const reportEntry = pack.report.entries[conceptId];
    if (!reportEntry) {
      errors.push(
        `${entriesPath}: ${conceptId}: missing from validation-report.json`,
      );
      continue;
    }

    const romanError = validateRoman(entry.roman);
    if (romanError) {
      errors.push(`${entriesPath}: ${conceptId}: ${romanError}`);
    }

    const confidenceError = validateConfidenceMatch(
      passingChecks(pack, conceptId),
      entry.confidence,
    );
    if (confidenceError) {
      errors.push(`${entriesPath}: ${conceptId}: ${confidenceError}`);
    }

    const collisionError = validateEnglishCollision(entry, collides);
    if (collisionError) {
      errors.push(`${entriesPath}: ${conceptId}: ${collisionError}`);
    }
  }

  return errors;
}

/** Validate all packs under root/packs. */
export function validatePacks(root: string): ValidateResult {
  const packsRoot = join(root, 'packs');
  const dirs = discoverPackDirs(packsRoot);
  if (dirs.length === 0) {
    return { noPacks: true, errors: [], ok: [] };
  }

  const { packs, errors: loadErrors } = loadPacks(root);
  const errors = loadErrors.map(formatLoadError);
  const ok: { packId: string; count: number }[] = [];

  for (const pack of packs) {
    const packErrors = validatePackRules(pack, root);
    if (packErrors.length === 0) {
      ok.push({ packId: pack.packId, count: Object.keys(pack.entries).length });
    } else {
      errors.push(...packErrors);
    }
  }

  return { noPacks: false, errors, ok };
}