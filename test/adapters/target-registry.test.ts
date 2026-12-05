import { describe, expect, test } from 'vitest';
import { getTargetAdapter } from '../../src/adapters/target/registry';
import type { CompiledEntry } from '../../src/core/types';

const entry: CompiledEntry = {
  concept: 'water.n',
  roman: 'mizu',
  native: '水',
  confidence: 'machine',
  sources: ['test'],
  english: 'water',
  forms: ['water'],
  pos: 'n',
  needsDet: false,
  collidesWithEnglish: true,
};

describe('getTargetAdapter', () => {
  test('ja adapter syllabifies colliding roman', () => {
    expect(getTargetAdapter('ja').display(entry)).toBe('mi·zu');
  });

  test('kn adapter returns plain roman', () => {
    const knEntry = { ...entry, roman: 'neeru', collidesWithEnglish: false };
    expect(getTargetAdapter('kn').display(knEntry)).toBe('neeru');
  });
});