import { describe, expect, test } from 'vitest';
import { enAdapter } from '../../../src/adapters/source/en';
import { CONFIG } from '../../../src/core/config';
import { buildFormIndex } from '../../../src/core/engine/select';
import type { CompiledPack, Vocab, VocabKey } from '../../../src/core/types';
import { planBlockText } from '../../../src/sites/web/planner';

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
    'river.n': {
      concept: 'river.n',
      roman: 'nadi',
      native: 'ನದಿ',
      confidence: 'verified-2-sources',
      sources: ['test'],
      english: 'river',
      forms: ['river', 'rivers'],
      pos: 'n',
      needsDet: false,
    },
    'bank.n.river': {
      concept: 'bank.n.river',
      roman: 'teer',
      native: 'ತೀರ',
      confidence: 'verified-2-sources',
      sources: ['test'],
      english: 'bank',
      forms: ['bank', 'banks'],
      pos: 'n',
      needsDet: false,
    },
  },
};

const index = buildFormIndex(pack);
const packId = 'en-kn';
const key = (concept: string): VocabKey => `${packId}:${concept}`;

describe('planBlockText walk-through', () => {
  const paragraph =
    'The river was cold. We walked along the bank for an hour before we found the house.';
  const now = 1_000_000;

  test('medium gap with prior exposure picks river only in the first sentence', () => {
    const vocab: Vocab = {
      [key('river.n')]: {
        exp: CONFIG.LEARNING_AT,
        lastExpAt: now - CONFIG.SPACING_MS - 1,
        firstSeenAt: now - 86400000,
        hovers: 0,
      },
    };

    const { plan, wordsSinceLastSwap } = planBlockText(paragraph, {
      level: 'medium',
      wordsSinceLastSwap: 95,
      conceptSwapCount: {},
      ctx: {
        pack,
        index,
        vocab,
        packId,
        now,
        canIntroduce: true,
        source: enAdapter,
      },
    });

    expect(plan.swaps).toHaveLength(1);
    expect(plan.swaps[0]?.english).toBe('river');
    expect(plan.swaps[0]?.concept).toBe('river.n');
    expect(paragraph.slice(plan.swaps[0]!.start, plan.swaps[0]!.end)).toBe('river');
    expect(wordsSinceLastSwap).toBe(17);
  });

  test('second sentence bank swap blocked by word gap after river swap', () => {
    const vocab: Vocab = {
      [key('river.n')]: {
        exp: CONFIG.LEARNING_AT,
        lastExpAt: now - CONFIG.SPACING_MS - 1,
        firstSeenAt: now - 86400000,
        hovers: 0,
      },
      [key('bank.n.river')]: {
        exp: CONFIG.LEARNING_AT,
        lastExpAt: now - CONFIG.SPACING_MS - 1,
        firstSeenAt: now - 86400000,
        hovers: 0,
      },
    };

    const { plan } = planBlockText(paragraph, {
      level: 'medium',
      wordsSinceLastSwap: 95,
      conceptSwapCount: {},
      ctx: {
        pack,
        index,
        vocab,
        packId,
        now,
        canIntroduce: true,
        source: enAdapter,
      },
    });

    expect(plan.swaps.some((s) => s.english === 'bank')).toBe(false);
  });
});

describe('planBlockText per-page concept cap', () => {
  test('stops swapping a concept after TEXT_MAX_PER_CONCEPT', () => {
    const longText =
      'The river flows. ' +
      'Another river appears. '.repeat(5) +
      'Yet the river remains. '.repeat(5);
    const now = 1_000_000;
    const vocab: Vocab = {
      [key('river.n')]: {
        exp: CONFIG.LEARNING_AT,
        lastExpAt: now - CONFIG.SPACING_MS - 1,
        firstSeenAt: now - 86400000,
        hovers: 0,
      },
    };

    const { plan } = planBlockText(longText, {
      level: 'heavy',
      wordsSinceLastSwap: CONFIG.TEXT_GAP_WORDS.heavy,
      conceptSwapCount: { 'river.n': CONFIG.TEXT_MAX_PER_CONCEPT },
      ctx: {
        pack,
        index,
        vocab,
        packId,
        now,
        canIntroduce: true,
        source: enAdapter,
      },
    });

    expect(plan.swaps).toHaveLength(0);
  });
});