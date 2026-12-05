import { describe, expect, test } from 'vitest';
import { enAdapter } from '../../../src/adapters/source/en';
import { CONFIG } from '../../../src/core/config';
import {
  countNewToday,
  gradeQuiz,
  recordExposure,
  recordHover,
  stats,
} from '../../../src/core/engine/learning';
import { quizQueue } from '../../../src/core/engine/quiz';
import {
  buildFormIndex,
  chooseSwap,
  stateOf,
} from '../../../src/core/engine/select';
import type { CompiledPack, Vocab, VocabKey } from '../../../src/core/types';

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

const index = buildFormIndex(pack);
const packId = 'en-kn';
const key = (concept: string): VocabKey => `${packId}:${concept}`;

describe('buildFormIndex', () => {
  test('maps every form to concept', () => {
    expect(index.get('water')).toBe('water.n');
    expect(index.get('banks')).toBe('bank.n.river');
  });
});

describe('stateOf', () => {
  test('thresholds', () => {
    expect(stateOf(undefined)).toBe('new');
    expect(stateOf({ exp: 1, lastExpAt: 0, firstSeenAt: 0, hovers: 0 })).toBe('seen');
    expect(
      stateOf({ exp: CONFIG.LEARNING_AT, lastExpAt: 0, firstSeenAt: 0, hovers: 0 }),
    ).toBe('learning');
    expect(
      stateOf({ exp: CONFIG.KNOWN_AT, lastExpAt: 0, firstSeenAt: 0, hovers: 0 }),
    ).toBe('known');
    expect(
      stateOf({
        exp: 1,
        known: true,
        lastExpAt: 0,
        firstSeenAt: 0,
        hovers: 0,
      }),
    ).toBe('known');
  });
});

describe('chooseSwap', () => {
  const now = 1_000_000;

  test('priority order favors spaced seen over new', () => {
    const vocab: Vocab = {
      [key('good.adj')]: {
        exp: 2,
        lastExpAt: now - CONFIG.SPACING_MS - 1,
        firstSeenAt: now - 86400000,
        hovers: 0,
      },
    };
    const tokens = enAdapter.tokenize('good water');
    const choice = chooseSwap(tokens, {
      pack,
      index,
      vocab,
      packId,
      now,
      canIntroduce: true,
      source: enAdapter,
    });
    expect(choice?.concept).toBe('good.adj');
  });

  test('daily cap via canIntroduce blocks new words', () => {
    const vocab: Vocab = {};
    const tokens = enAdapter.tokenize('fresh water');
    const blocked = chooseSwap(tokens, {
      pack,
      index,
      vocab,
      packId,
      now,
      canIntroduce: false,
      source: enAdapter,
    });
    expect(blocked).toBeNull();
  });

  test('skips disabled entries', () => {
    const vocab: Vocab = {};
    const tokens = enAdapter.tokenize('run fast');
    const choice = chooseSwap(tokens, {
      pack,
      index,
      vocab,
      packId,
      now,
      canIntroduce: true,
      source: enAdapter,
    });
    expect(choice).toBeNull();
  });

  test('plural match only for nouns', () => {
    const vocab: Vocab = {
      [key('good.adj')]: {
        exp: 2,
        lastExpAt: now - CONFIG.SPACING_MS - 1,
        firstSeenAt: now - 86400000,
        hovers: 0,
      },
    };
    const tokens = enAdapter.tokenize('betters');
    const choice = chooseSwap(tokens, {
      pack,
      index,
      vocab,
      packId,
      now,
      canIntroduce: true,
      source: enAdapter,
    });
    expect(choice).toBeNull();
  });

  test('known due for review gets priority 2', () => {
    const vocab: Vocab = {
      [key('bank.n.river')]: {
        exp: CONFIG.KNOWN_AT,
        lastExpAt: now - CONFIG.REVIEW_AFTER_MS - 1,
        firstSeenAt: now - 86400000 * 10,
        hovers: 0,
        known: true,
      },
      [key('water.n')]: {
        exp: 1,
        lastExpAt: now - CONFIG.SPACING_MS - 1,
        firstSeenAt: now - 86400000,
        hovers: 0,
      },
    };
    const tokens = enAdapter.tokenize('the bank');
    const choice = chooseSwap(tokens, {
      pack,
      index,
      vocab,
      packId,
      now,
      canIntroduce: true,
      source: enAdapter,
    });
    expect(choice?.concept).toBe('bank.n.river');
  });
});

describe('learning', () => {
  const t0 = Date.UTC(2025, 5, 15, 12, 0, 0);

  test('spacing: repeat within 2 min not counted', () => {
    const vocab: Vocab = {};
    const k = key('water.n');
    expect(recordExposure(vocab, k, t0)).toBe(true);
    const entry0 = vocab[k]!;
    expect(entry0.exp).toBe(1);
    recordExposure(vocab, k, t0 + 60_000);
    expect(vocab[k]!.exp).toBe(1);
    recordExposure(vocab, k, t0 + CONFIG.SPACING_MS);
    expect(vocab[k]!.exp).toBe(2);
  });

  test('hover and quiz math', () => {
    const vocab: Vocab = {
      [key('water.n')]: {
        exp: CONFIG.KNOWN_AT,
        lastExpAt: t0,
        firstSeenAt: t0,
        hovers: 0,
        known: true,
      },
    };
    const k = key('water.n');
    const entry1 = vocab[k]!;
    recordHover(vocab, k);
    expect(entry1.hovers).toBe(1);
    expect(entry1.known).toBe(false);
    expect(entry1.exp).toBe(CONFIG.KNOWN_AT - 2);

    gradeQuiz(vocab, k, true);
    expect(entry1.exp).toBe(CONFIG.KNOWN_AT);
    gradeQuiz(vocab, k, false);
    expect(entry1.exp).toBe(CONFIG.QUIZ_MISS_CAP);
    expect(entry1.known).toBe(false);
  });

  test('countNewToday and stats', () => {
    const midnight = new Date(t0);
    midnight.setHours(0, 0, 0, 0);
    const vocab: Vocab = {
      [key('water.n')]: {
        exp: 1,
        lastExpAt: t0,
        firstSeenAt: midnight.getTime() + 1000,
        hovers: 0,
      },
      [key('bank.n.river')]: {
        exp: CONFIG.LEARNING_AT,
        lastExpAt: t0,
        firstSeenAt: midnight.getTime() - 86400000,
        hovers: 0,
      },
      [key('good.adj')]: {
        exp: CONFIG.KNOWN_AT,
        lastExpAt: t0,
        firstSeenAt: midnight.getTime() - 86400000,
        hovers: 0,
      },
    };
    expect(countNewToday(vocab, packId, t0)).toBe(1);
    expect(stats(vocab, packId)).toEqual({ seen: 1, learning: 1, known: 1 });
  });
});

describe('quizQueue', () => {
  test('seen today first then review due after 7 days', () => {
    const now = Date.UTC(2025, 5, 15, 18, 0, 0);
    const midnight = new Date(now);
    midnight.setHours(0, 0, 0, 0);
    const vocab: Vocab = {
      [key('water.n')]: {
        exp: 2,
        lastExpAt: now - 1000,
        firstSeenAt: midnight.getTime() + 1000,
        hovers: 0,
      },
      [key('bank.n.river')]: {
        exp: CONFIG.KNOWN_AT,
        lastExpAt: now - CONFIG.REVIEW_AFTER_MS - 1,
        firstSeenAt: midnight.getTime() - 86400000 * 30,
        hovers: 0,
        known: true,
      },
      [key('good.adj')]: {
        exp: CONFIG.KNOWN_AT,
        lastExpAt: now - 1000,
        firstSeenAt: midnight.getTime() - 86400000,
        hovers: 0,
      },
    };

    const queue = quizQueue(vocab, packId, now);
    expect(queue[0]).toBe(key('water.n'));
    expect(queue).toContain(key('bank.n.river'));
    expect(queue.length).toBeLessThanOrEqual(CONFIG.QUIZ_SIZE);
  });
});