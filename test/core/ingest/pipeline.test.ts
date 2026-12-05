import { describe, expect, it, vi } from 'vitest';
import { ingestWord } from '../../../src/core/ingest/ingest';
import { normaliseEnglish, normaliseRoman } from '../../../src/core/ingest/normalise';
import { matchSharedConcept, resolveStoreTarget } from '../../../src/core/ingest/resolve';
import {
  createStore,
  type StorageArea,
  type StorageChange,
  type StorageListeners,
} from '../../../src/core/storage/store';
import type { CompiledPack, PackMeta, UserEntry } from '../../../src/core/types';

function createFakeOnChanged(): StorageListeners & {
  emit: (changes: Record<string, StorageChange>, areaName: string) => void;
} {
  const listeners = new Set<
    (changes: Record<string, StorageChange>, areaName: string) => void
  >();
  return {
    addListener(listener) {
      listeners.add(listener);
    },
    removeListener(listener) {
      listeners.delete(listener);
    },
    emit(changes, areaName) {
      for (const listener of listeners) {
        listener(changes, areaName);
      }
    },
  };
}

function memoryStorage(): StorageArea & { data: Record<string, unknown> } {
  const data: Record<string, unknown> = {};
  return {
    data,
    async get(keys) {
      if (keys === null) {
        return { ...data };
      }
      if (typeof keys === 'string') {
        return keys in data ? { [keys]: data[keys] } : {};
      }
      return {};
    },
    async set(items) {
      Object.assign(data, items);
    },
  };
}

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

const concepts = {
  'river.n': { forms: ['river'], pos: 'n' as const },
  'water.n': { forms: ['water'], pos: 'n' as const, needsDet: false },
};

const basePack: CompiledPack = {
  meta,
  entries: {
    'water.n': {
      concept: 'water.n',
      roman: 'neeru',
      native: 'n',
      confidence: 'verified-2-sources',
      sources: ['s'],
      english: 'water',
      forms: ['water'],
      pos: 'n',
      needsDet: false,
    },
  },
};

describe('normalise', () => {
  it('lemmatises English and normalises roman', () => {
    expect(normaliseEnglish('Rivers').lemma).toBe('river');
    expect(normaliseRoman(' NaDi ')).toBe('nadi');
    expect(normaliseRoman('ha·li')).toBe('hali');
  });
});

describe('resolve', () => {
  it('reuses shared concept ids from the English concept list', () => {
    const match = matchSharedConcept(['river'], concepts);
    expect(match?.conceptId).toBe('river.n');
  });

  it('stores overlay patch when replacing an existing pack entry', () => {
    const userEntry: UserEntry = {
      concept: 'water.n',
      english: 'water',
      forms: ['water'],
      pos: 'n',
      needsDet: false,
      roman: 'mine',
      confidence: 'user',
      sources: ['learner'],
      origin: 'user',
      addedAt: 1,
    };
    const target = resolveStoreTarget(basePack, 'water.n', userEntry, true);
    expect(target.path).toBe('overlay-patch');
    expect(target.overlayPatch?.roman).toBe('mine');
  });
});

describe('ingestWord', () => {
  it('persists a new user concept and notifies listeners', async () => {
    const storage = memoryStorage();
    const onChanged = createFakeOnChanged();
    const store = createStore(storage, onChanged);
    const cb = vi.fn();
    store.onUserEntriesChanged((packId, entries) => {
      cb(packId, entries);
    });

    const result = await ingestWord(store, 'en-kn', basePack, concepts, {
      englishText: 'rivers',
      roman: 'nadi',
      origin: 'user',
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.conceptId).toBe('river.n');
      expect(result.path).toBe('user-entry');
    }

    const saved = await store.getUserEntries('en-kn');
    expect(saved['river.n']?.roman).toBe('nadi');

    onChanged.emit({ userEntries: { newValue: { 'en-kn': saved } } }, 'local');
    expect(cb).toHaveBeenCalled();
  });

  it('rejects empty roman', async () => {
    const store = createStore(memoryStorage());
    const result = await ingestWord(store, 'en-kn', basePack, concepts, {
      englishText: 'river',
      roman: '   ',
      origin: 'user',
    });
    expect(result.ok).toBe(false);
  });
});