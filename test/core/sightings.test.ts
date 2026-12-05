import { describe, expect, test } from 'vitest';
import { exportAll } from '../../src/core/storage/backup';
import type { StorageArea } from '../../src/core/storage/store';
import {
  capSightings,
  incrementSighting,
  isProperNounMidLine,
  isSightingLemma,
  listSuggestions,
  recordSightingsFromCues,
  SIGHTINGS_STORAGE_KEY,
  sightingStopWords,
} from '../../src/core/sightings';
import type { CompiledPack, Cue, Token } from '../../src/core/types';
import { enAdapter } from '../../src/adapters/source/en';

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
      sources: ['t'],
      english: 'water',
      forms: ['water'],
      pos: 'n',
      needsDet: false,
    },
  },
};

function memoryStorage(data: Record<string, unknown> = {}): StorageArea {
  const bag = { ...data };
  return {
    async get(keys) {
      if (typeof keys === 'string') {
        return { [keys]: bag[keys] };
      }
      return { ...bag };
    },
    async set(items) {
      Object.assign(bag, items);
    },
  };
}

describe('sightings filters', () => {
  test('drops stop words and short lemmas', () => {
    const stops = sightingStopWords();
    expect(isSightingLemma('the', stops)).toBe(false);
    expect(isSightingLemma('am', stops)).toBe(false);
    expect(isSightingLemma('go', stops)).toBe(false);
    expect(isSightingLemma('onion', stops)).toBe(true);
  });

  test('proper noun mid-line', () => {
    const tokens: Token[] = [
      { text: 'Visit', isWord: true },
      { text: ' ', isWord: false },
      { text: 'Paris', isWord: true },
    ];
    expect(isProperNounMidLine(tokens, 2)).toBe(true);
    expect(isProperNounMidLine(tokens, 0)).toBe(false);
  });
});

describe('sightings map', () => {
  test('increments and caps by lowest count', () => {
    let map = incrementSighting({}, 'onion', 'chop the onion', 100);
    map = incrementSighting(map, 'onion', 'chop the onion', 200);
    expect(map.onion?.count).toBe(2);
    expect(map.onion?.sample).toContain('onion');

    const tiny: Record<string, { count: number; lastSeen: number; sample: string }> = {
      low: { count: 1, lastSeen: 1, sample: 'a' },
      high: { count: 5, lastSeen: 2, sample: 'b' },
    };
    const capped = capSightings(tiny, 1);
    expect(capped.low).toBeUndefined();
    expect(capped.high?.count).toBe(5);
  });

  test('lists suggestions by count', () => {
    const list = listSuggestions({
      onion: { count: 3, lastSeen: 1, sample: 'onion' },
      pan: { count: 10, lastSeen: 2, sample: 'pan' },
    });
    expect(list[0]?.lemma).toBe('pan');
  });
});

describe('recordSightingsFromCues', () => {
  test('counts missing nouns and skips pack entries', () => {
    const cues: Cue[] = [{ start: 0, end: 1000, text: 'chop the onion and add water' }];
    const formIndex = new Map([['water', 'water.n']]);
    const next = recordSightingsFromCues(
      cues,
      {
        source: enAdapter,
        formIndex,
        activePack: pack,
        englishConcepts: {},
      },
      {},
      500,
    );
    expect(next.onion?.count).toBe(1);
    expect(next.water).toBeUndefined();
  });

  test('skips capitalised names mid-line', () => {
    const cues: Cue[] = [{ start: 0, end: 1000, text: 'meet Chef Ramsey tonight' }];
    const next = recordSightingsFromCues(
      cues,
      {
        source: enAdapter,
        formIndex: new Map(),
        activePack: pack,
        englishConcepts: {},
      },
      {},
      500,
    );
    expect(next.ramsey).toBeUndefined();
    expect(next.chef).toBeUndefined();
    expect(next.tonight?.count).toBe(1);
  });
});

describe('backup', () => {
  test('export does not include sightings', async () => {
    const area = memoryStorage({
      [SIGHTINGS_STORAGE_KEY]: { onion: { count: 2, lastSeen: 1, sample: 'x' } },
      settings: { enabled: true, packId: 'en-kn', level: 'medium', newPerDay: 10, includeUnverified: true, pausedVideoIds: [], onboarded: true },
      vocab: {},
      habit: { activeDays: [], swapsByDay: {}, pauses: 0, quizzesDone: 0 },
      overlay: {},
    });
    const json = await exportAll(area);
    const parsed = JSON.parse(json) as Record<string, unknown>;
    expect(parsed[SIGHTINGS_STORAGE_KEY]).toBeUndefined();
  });
});