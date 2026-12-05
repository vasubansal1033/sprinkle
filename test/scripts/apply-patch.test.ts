import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyPatch, type Patch } from '../../scripts/packs/apply-patch';

const repo = process.cwd();
const packId = 'en-kn';
let root: string;

function entriesOf(r: string): Record<string, Record<string, unknown>> {
  return JSON.parse(readFileSync(join(r, 'packs', packId, 'entries.json'), 'utf8'));
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'apply-patch-'));
  cpSync(join(repo, 'packs'), join(root, 'packs'), { recursive: true });
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('applyPatch', () => {
  it('overrides an existing entry and keeps the rest', () => {
    const before = entriesOf(root);
    const [firstId, firstEntry] = Object.entries(before)[0] as [string, Record<string, unknown>];
    const patch: Patch = {
      [firstId]: { ...firstEntry, disabled: true } as Patch[string],
    };

    expect(applyPatch(root, packId, patch)).toEqual([]);

    const after = entriesOf(root);
    expect(Object.keys(after)).toHaveLength(Object.keys(before).length);
    expect(after[firstId]).toMatchObject({ disabled: true });
  });

  it('adds a new concept from the source pack', () => {
    const before = entriesOf(root);
    const source = (JSON.parse(readFileSync(join(root, 'packs', packId, 'pack.json'), 'utf8')) as {
      source: string;
    }).source;
    const conceptsPath = join(root, 'packs', source, 'concepts.json');
    const concepts = JSON.parse(readFileSync(conceptsPath, 'utf8')) as Record<string, unknown>;
    const missing = 'zztest.n';
    concepts[missing] = { forms: ['zztest'], pos: 'n' };
    writeFileSync(conceptsPath, JSON.stringify(concepts, null, 2));
    expect(missing in before).toBe(false);

    const patch: Patch = {
      [missing]: {
        roman: 'testword',
        native: 'ಪರೀಕ್ಷೆ',
        confidence: 'single-source',
        sources: ['learner'],
      },
    };

    expect(applyPatch(root, packId, patch)).toEqual([]);
    expect(entriesOf(root)[missing]).toMatchObject({ roman: 'testword' });
  });

  it('refuses u. concepts and leaves the file unchanged', () => {
    const original = readFileSync(join(root, 'packs', packId, 'entries.json'), 'utf8');
    const errors = applyPatch(root, packId, {
      'u.ghee.n': { roman: 'tuppa', native: '', confidence: 'single-source', sources: ['learner'] },
    });

    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('u.ghee.n');
    expect(readFileSync(join(root, 'packs', packId, 'entries.json'), 'utf8')).toBe(original);
  });

  it('refuses a concept that is not in the source pack and restores the file', () => {
    const original = readFileSync(join(root, 'packs', packId, 'entries.json'), 'utf8');
    const errors = applyPatch(root, packId, {
      'no-such-concept.n': { roman: 'x', native: '', confidence: 'single-source', sources: ['learner'] },
    });

    expect(errors.some((e) => e.includes('no-such-concept.n'))).toBe(true);
    expect(readFileSync(join(root, 'packs', packId, 'entries.json'), 'utf8')).toBe(original);
  });

  it('refuses an entry that fails the schema and restores the file', () => {
    const original = readFileSync(join(root, 'packs', packId, 'entries.json'), 'utf8');
    const firstId = Object.keys(entriesOf(root))[0] as string;
    const errors = applyPatch(root, packId, {
      [firstId]: { roman: 'x', native: '', confidence: 'not-a-confidence', sources: [] } as never,
    });

    expect(errors.length).toBeGreaterThan(0);
    expect(readFileSync(join(root, 'packs', packId, 'entries.json'), 'utf8')).toBe(original);
  });

  it('reports a missing pack', () => {
    expect(applyPatch(root, 'xx-yy', {})).toEqual([
      expect.stringContaining('pack not found'),
    ]);
    expect(readdirSync(join(root, 'packs')).includes('xx-yy')).toBe(false);
  });
});
