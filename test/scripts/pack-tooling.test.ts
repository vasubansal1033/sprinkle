import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { buildPacks } from '../../scripts/lib/build.js';
import { collides } from '../../scripts/lib/collisions.js';
import { validatePacks } from '../../scripts/lib/validate.js';
import type { CompiledPack } from '../../src/core/types';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..', '..');
const fixtureRoot = join(repoRoot, 'test', 'fixtures');
function isolatedPackRoot(...dirs: string[]): string {
  const tmp = mkdtempSync(join(tmpdir(), 'sprinkle-packs-'));
  const packsDir = join(tmp, 'packs');
  for (const dir of dirs) {
    cpSync(join(fixtureRoot, 'packs', dir), join(packsDir, dir), { recursive: true });
  }
  cpSync(join(repoRoot, 'packs', 'schema'), join(packsDir, 'schema'), { recursive: true });
  return tmp;
}

test('collides detects english dictionary words', () => {
  expect(collides('male')).toBe(true);
  expect(collides('ma·le')).toBe(true);
  expect(collides('neeru')).toBe(false);
});

test('valid fixture passes validation', () => {
  const root = isolatedPackRoot('en', 'en-xx');
  const result = validatePacks(root);
  expect(result.errors).toEqual([]);
  expect(result.ok).toEqual([{ packId: 'en-xx', count: 2 }]);
  rmSync(root, { recursive: true });
});

test('schema errors are reported', () => {
  const root = isolatedPackRoot('en', 'bad-schema');
  const result = validatePacks(root);
  expect(
    result.errors.some((e) => e.includes('bad-schema/entries.json') && e.includes('confidence')),
  ).toBe(true);
  rmSync(root, { recursive: true });
});

test('missing concept is reported', () => {
  const root = isolatedPackRoot('en', 'bad-concept');
  const result = validatePacks(root);
  expect(
    result.errors.some(
      (e) => e.includes('bad-concept/entries.json') && e.includes('missing.n'),
    ),
  ).toBe(true);
  rmSync(root, { recursive: true });
});

test('duplicate english forms are reported', () => {
  const root = isolatedPackRoot('en-dup', 'bad-dup');
  const result = validatePacks(root);
  expect(
    result.errors.some(
      (e) => e.includes('en-dup/concepts.json') && e.includes('water.n') && e.includes('lake.n'),
    ),
  ).toBe(true);
  rmSync(root, { recursive: true });
});

test('confidence mismatch is reported', () => {
  const root = isolatedPackRoot('en', 'bad-confidence');
  const result = validatePacks(root);
  expect(
    result.errors.some(
      (e) => e.includes('bad-confidence/entries.json') && e.includes('verified-2-sources'),
    ),
  ).toBe(true);
  rmSync(root, { recursive: true });
});

test('english collision flags are enforced', () => {
  const root = isolatedPackRoot('en', 'bad-collision');
  const result = validatePacks(root);
  expect(
    result.errors.some(
      (e) => e.includes('bad-collision/entries.json') && e.includes('collides with English'),
    ),
  ).toBe(true);
  rmSync(root, { recursive: true });
});

test('valid fixture compiles to expected CompiledPack', () => {
  const root = isolatedPackRoot('en', 'en-xx');
  const outDir = join(root, 'out');
  const result = buildPacks(root, outDir);
  expect(result.success).toBe(true);

  const compiled = JSON.parse(
    readFileSync(join(outDir, 'en-xx.json'), 'utf8'),
  ) as CompiledPack;

  expect(compiled.meta.id).toBe('en-xx');
  expect(compiled.entries['water.n']).toMatchObject({
    concept: 'water.n',
    english: 'water',
    forms: ['water'],
    pos: 'n',
    needsDet: false,
    roman: 'neeru',
    confidence: 'machine',
  });
  expect(compiled.entries['bank.n.river']).toMatchObject({
    concept: 'bank.n.river',
    english: 'bank',
    collidesWithEnglish: true,
    pronHint: 'MAH-lay',
    needsDet: false,
  });

  const index = JSON.parse(readFileSync(join(outDir, 'index.json'), 'utf8'));
  expect(index).toEqual([compiled.meta]);

  rmSync(root, { recursive: true });
});