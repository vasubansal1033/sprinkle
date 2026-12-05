import { join } from 'node:path';
import { collides } from './collisions.js';
import {
  discoverPackDirs,
  formatLoadError,
  loadPacks,
  type LoadedPack,
} from './load.js';

export interface ValidateResult {
  noPacks: boolean;
  errors: string[];
  ok: { packId: string; count: number }[];
}

function duplicateEnglishForms(concepts: LoadedPack['concepts'], conceptsFile: string): string[] {
  const formToIds = new Map<string, string[]>();
  for (const [id, concept] of Object.entries(concepts)) {
    for (const form of concept.forms) {
      const list = formToIds.get(form) ?? [];
      list.push(id);
      formToIds.set(form, list);
    }
  }
  const errors: string[] = [];
  for (const [form, ids] of formToIds) {
    if (ids.length > 1) {
      errors.push(
        `${conceptsFile}: english form "${form}" used by concepts ${ids.join(' and ')}`,
      );
    }
  }
  return errors;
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

  errors.push(...duplicateEnglishForms(pack.concepts, conceptsFile));

  for (const conceptId of Object.keys(pack.entries)) {
    if (!pack.concepts[conceptId]) {
      errors.push(
        `${entriesPath}: ${conceptId}: concept not in ${conceptsFile}`,
      );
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
    const passes = passingChecks(pack, conceptId);
    if (entry.confidence === 'verified-2-sources' && passes < 2) {
      errors.push(
        `${entriesPath}: ${conceptId}: confidence verified-2-sources requires ≥2 passing checks (has ${passes})`,
      );
    } else if (entry.confidence === 'single-source' && passes !== 1) {
      errors.push(
        `${entriesPath}: ${conceptId}: confidence single-source requires exactly 1 passing check (has ${passes})`,
      );
    } else if (entry.confidence === 'machine' && passes !== 0) {
      errors.push(
        `${entriesPath}: ${conceptId}: confidence machine requires 0 passing checks (has ${passes})`,
      );
    }

    const romanKey = entry.roman.replace(/·/g, '');
    const hitsEnglish = collides(romanKey);
    if (hitsEnglish) {
      if (!entry.collidesWithEnglish || !entry.pronHint) {
        errors.push(
          `${entriesPath}: ${conceptId}: roman "${entry.roman}" collides with English; set collidesWithEnglish and pronHint`,
        );
      }
    } else if (entry.collidesWithEnglish) {
      errors.push(
        `${entriesPath}: ${conceptId}: collidesWithEnglish must not be set when roman is not an English word`,
      );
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