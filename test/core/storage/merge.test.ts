import { describe, expect, it } from 'vitest';
import { activeEntries } from '../../../src/core/storage/merge';
import type { CompiledEntry, CompiledPack, PackMeta } from '../../../src/core/types';

const meta: PackMeta = {
  id: 'en-kn',
  name: 'Test',
  source: 'en',
  target: 'kn',
  version: '1',
  schemaVersion: 1,
  license: 'test',
  romanization: 'none',
  sourceAdapter: 'en',
  targetAdapter: 'kn',
};

function entry(
  concept: string,
  confidence: CompiledEntry['confidence'],
  extra: Partial<CompiledEntry> = {},
): CompiledEntry {
  return {
    concept,
    roman: 'r',
    native: 'n',
    confidence,
    sources: ['s'],
    english: 'water',
    forms: ['water'],
    pos: 'n',
    needsDet: false,
    ...extra,
  };
}

function pack(entries: Record<string, CompiledEntry>): CompiledPack {
  return { meta, entries };
}

describe('activeEntries', () => {
  it('applies overlay patches in merge order over base entries', () => {
    const base = pack({
      'water.n': entry('water.n', 'verified-2-sources', { roman: 'base' }),
    });
    const result = activeEntries(base, { 'water.n': { native: 'from-overlay' } }, true);
    const water = result.entries['water.n'];
    expect(water?.roman).toBe('base');
    expect(water?.native).toBe('from-overlay');
  });

  it('drops disabled entries after merge', () => {
    const base = pack({
      'water.n': entry('water.n', 'verified-2-sources'),
    });
    const result = activeEntries(base, { 'water.n': { disabled: true } }, true);
    expect(result.entries['water.n']).toBeUndefined();
  });

  it('filters single-source and machine unless includeUnverified', () => {
    const base = pack({
      verified: entry('verified', 'verified-2-sources'),
      single: entry('single', 'single-source'),
      machine: entry('machine', 'machine'),
    });

    const filtered = activeEntries(base, {}, false);
    expect(Object.keys(filtered.entries)).toEqual(['verified']);

    const all = activeEntries(base, {}, true);
    expect(Object.keys(all.entries).sort()).toEqual(['machine', 'single', 'verified']);
  });

  it('ignores overlay keys not present in the base pack', () => {
    const base = pack({
      'water.n': entry('water.n', 'verified-2-sources'),
    });
    const result = activeEntries(
      base,
      { 'ghost.n': { disabled: true }, 'water.n': { native: 'kn' } },
      true,
    );
    expect(Object.keys(result.entries)).toEqual(['water.n']);
    expect(result.entries['water.n']?.native).toBe('kn');
  });
});