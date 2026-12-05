import { describe, expect, test } from 'vitest';
import { enAdapter } from '../../src/adapters/source/en';
import { knAdapter } from '../../src/adapters/target/kn';
import type { CompiledEntry, CompiledPack } from '../../src/core/types';

const pack: CompiledPack = {
  meta: {
    id: 'en-kn',
    name: 'Test',
    source: 'en',
    target: 'kn',
    version: '0',
    schemaVersion: 1,
    license: 'test',
    romanization: 'test',
    sourceAdapter: 'en',
    targetAdapter: 'kn',
  },
  entries: {
    'water.n': {
      concept: 'water.n',
      roman: 'neeru',
      native: 'ನೀರು',
      confidence: 'verified-2-sources',
      sources: ['test'],
      english: 'water',
      forms: ['water', 'waters'],
      pos: 'n',
      needsDet: false,
    },
    'bank.n.river': {
      concept: 'bank.n.river',
      roman: 'male',
      native: 'ಮಲೆ',
      confidence: 'verified-2-sources',
      sources: ['test'],
      collidesWithEnglish: true,
      english: 'bank',
      forms: ['bank', 'banks'],
      pos: 'n',
      needsDet: false,
    },
    'good.adj': {
      concept: 'good.adj',
      roman: 'olleyadu',
      native: 'ಒಳ್ಳೆಯದು',
      confidence: 'single-source',
      sources: ['test'],
      english: 'good',
      forms: ['good', 'better'],
      pos: 'adj',
      needsDet: false,
    },
    'hand.n': {
      concept: 'hand.n',
      roman: 'kai',
      native: 'ಕೈ',
      confidence: 'verified-2-sources',
      sources: ['test'],
      collidesWithEnglish: true,
      english: 'hand',
      forms: ['hand', 'hands'],
      pos: 'n',
      needsDet: true,
    },
    'run.disabled': {
      concept: 'run.disabled',
      roman: 'od',
      native: 'ಓಡು',
      confidence: 'machine',
      sources: ['test'],
      english: 'run',
      forms: ['run', 'runs'],
      pos: 'adv',
      needsDet: false,
      disabled: true,
    },
  },
};

function packEntry(concept: keyof typeof pack.entries): CompiledEntry {
  return pack.entries[concept]!;
}

describe('enAdapter', () => {
  test('tokenizer round trip', () => {
    const lines = [
      'Hello, world!',
      "it's John's book.",
      'price: $3.50 — ok',
    ];
    for (const line of lines) {
      const tokens = enAdapter.tokenize(line);
      expect(tokens.map((t) => t.text).join('')).toBe(line);
    }
  });

  test('lemma candidates', () => {
    expect(enAdapter.lemmaCandidates('Water')).toEqual(['water']);
    expect(enAdapter.lemmaCandidates("dog's")).toEqual(['dog']);
    expect(enAdapter.lemmaCandidates('berries')).toEqual(['berries', 'berry']);
    expect(enAdapter.lemmaCandidates('boxes')).toContain('box');
    expect(enAdapter.lemmaCandidates('cats')).toEqual(['cats', 'cat']);
  });

  test('needsDet rule', () => {
    const hand = packEntry('hand.n');
    const withDet = enAdapter.tokenize('the hand');
    const handWithDet = withDet.findIndex((t) => t.text === 'hand');
    expect(enAdapter.isSwappable(withDet, handWithDet, hand)).toBe(true);
    const withMy = enAdapter.tokenize('my hand');
    const handIdx = withMy.findIndex((t) => t.text === 'hand');
    expect(enAdapter.isSwappable(withMy, handIdx, hand)).toBe(true);
    const bare = enAdapter.tokenize('hand waves');
    expect(enAdapter.isSwappable(bare, 0, hand)).toBe(false);
  });

  test('proper-noun skip', () => {
    const water = packEntry('water.n');
    const tokens = enAdapter.tokenize('see London water');
    const londonIdx = tokens.findIndex((t) => t.text === 'London');
    expect(enAdapter.isSwappable(tokens, londonIdx, water)).toBe(false);
    const start = enAdapter.tokenize('Water is cold');
    expect(enAdapter.isSwappable(start, 0, water)).toBe(true);
  });
});

describe('knAdapter', () => {
  test('collision display', () => {
    const bank = packEntry('bank.n.river');
    expect(knAdapter.display(bank)).toBe('ma·le');
    expect(knAdapter.display({ ...bank, roman: 'hana' })).toBe('ha·na');
    expect(knAdapter.display({ ...bank, roman: 'kai' })).toBe('kai');
    expect(knAdapter.display({ ...packEntry('water.n'), collidesWithEnglish: false })).toBe(
      'neeru',
    );
  });
});