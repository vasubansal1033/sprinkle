import { describe, expect, it } from 'vitest';
import { activeEntries } from '../../../src/core/storage/merge';
import type {
  CompiledEntry,
  CompiledPack,
  PackMeta,
  UserEntry,
} from '../../../src/core/types';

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

function packEntry(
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

function userRow(concept: string, extra: Partial<UserEntry> = {}): UserEntry {
  return {
    concept,
    english: 'river',
    forms: ['river', 'rivers'],
    pos: 'n',
    needsDet: false,
    roman: 'nadi',
    confidence: 'user',
    sources: ['learner'],
    origin: 'user',
    addedAt: 1,
    ...extra,
  };
}

describe('activeEntries with user vocabulary', () => {
  it('adds user concepts not present in the base pack', () => {
    const base = pack({
      'water.n': packEntry('water.n', 'verified-2-sources', {
        english: 'water',
        forms: ['water'],
        roman: 'neeru',
      }),
    });
    const userEntries = { 'river.n': userRow('river.n') };
    const result = activeEntries(base, {}, true, userEntries);
    expect(result.entries['river.n']?.roman).toBe('nadi');
    expect(result.entries['river.n']?.english).toBe('river');
  });

  it('merges base then user then overlay then filters', () => {
    const base = pack({
      'water.n': packEntry('water.n', 'verified-2-sources', {
        english: 'water',
        forms: ['water'],
        roman: 'pack-roman',
        native: 'pack-native',
      }),
    });
    const userEntries = {
      'water.n': userRow('water.n', {
        english: 'water',
        forms: ['water'],
        roman: 'user-roman',
      }),
    };
    const result = activeEntries(
      base,
      { 'water.n': { native: 'overlay-native' } },
      true,
      userEntries,
    );
    expect(result.entries['water.n']?.roman).toBe('user-roman');
    expect(result.entries['water.n']?.native).toBe('overlay-native');
  });

  it('keeps user entries when includeUnverified is false', () => {
    const base = pack({
      machine: packEntry('machine', 'machine'),
    });
    const userEntries = {
      'river.n': userRow('river.n', { confidence: 'single-source' }),
    };
    const result = activeEntries(base, {}, false, userEntries);
    expect(result.entries['machine']).toBeUndefined();
    expect(result.entries['river.n']?.roman).toBe('nadi');
  });
});