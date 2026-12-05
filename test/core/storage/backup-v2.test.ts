import { describe, expect, it } from 'vitest';
import { USER_ENTRIES_STORAGE_KEY } from '../../../src/core/config';
import { CONFIG } from '../../../src/core/config';
import { exportAll, importAll } from '../../../src/core/storage/backup';
import { createStore, type StorageArea } from '../../../src/core/storage/store';
import type { UserEntry } from '../../../src/core/types';

function createMemoryStorage(): StorageArea & { data: Record<string, unknown> } {
  const data: Record<string, unknown> = {};
  return {
    data,
    async get(keys) {
      if (typeof keys === 'string') {
        return keys in data ? { [keys]: data[keys] } : {};
      }
      if (Array.isArray(keys)) {
        const out: Record<string, unknown> = {};
        for (const key of keys) {
          if (key in data) {
            out[key] = data[key];
          }
        }
        return out;
      }
      return { ...data };
    },
    async set(items) {
      Object.assign(data, items);
    },
  };
}

const sampleUserEntry: UserEntry = {
  concept: 'river.n',
  english: 'river',
  forms: ['river'],
  pos: 'n',
  needsDet: false,
  roman: 'nadi',
  confidence: 'user',
  sources: [],
  origin: 'user',
  addedAt: 1_700_000_000_000,
};

describe('backup v2', () => {
  it('exports version 2 with userEntries', async () => {
    const storage = createMemoryStorage();
    await storage.set({
      [USER_ENTRIES_STORAGE_KEY]: { 'en-kn': { 'river.n': sampleUserEntry } },
    });

    const exported = await exportAll(storage);
    const parsed = JSON.parse(exported) as { version: number; userEntries: unknown };

    expect(parsed.version).toBe(2);
    expect(parsed.userEntries).toEqual({ 'en-kn': { 'river.n': sampleUserEntry } });
  });

  it('round-trips userEntries on v2 export', async () => {
    const storage = createMemoryStorage();
    const store = createStore(storage);
    await store.setUserEntry('en-kn', 'river.n', sampleUserEntry);
    await storage.set({
      vocab: {},
      habit: { activeDays: [], swapsByDay: {}, pauses: 0, quizzesDone: 0 },
    });

    const exported = await exportAll(storage);
    const target = createMemoryStorage();
    await importAll(exported, target);

    const restored = createStore(target);
    await expect(restored.getUserEntries('en-kn')).resolves.toEqual({
      'river.n': sampleUserEntry,
    });
  });

  it('imports v1 backup without userEntries key', async () => {
    const storage = createMemoryStorage();
    await storage.set({
      [USER_ENTRIES_STORAGE_KEY]: { 'en-kn': { 'river.n': sampleUserEntry } },
    });

    const v1 = JSON.stringify({
      format: 'sprinkle-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: CONFIG.DEFAULT_SETTINGS,
      vocab: {},
      habit: { activeDays: [], swapsByDay: {}, pauses: 0, quizzesDone: 0 },
      overlay: {},
    });

    const target = createMemoryStorage();
    await target.set({
      [USER_ENTRIES_STORAGE_KEY]: { 'en-kn': { 'river.n': sampleUserEntry } },
    });
    await importAll(v1, target);

    expect(target.data[USER_ENTRIES_STORAGE_KEY]).toEqual({
      'en-kn': { 'river.n': sampleUserEntry },
    });
    const store = createStore(target);
    await expect(store.getSettings()).resolves.toEqual(CONFIG.DEFAULT_SETTINGS);
  });

  it('rejects v2 backup missing userEntries', async () => {
    const storage = createMemoryStorage();
    const bad = JSON.stringify({
      format: 'sprinkle-backup',
      version: 2,
      exportedAt: new Date().toISOString(),
      settings: CONFIG.DEFAULT_SETTINGS,
      vocab: {},
      habit: { activeDays: [], swapsByDay: {}, pauses: 0, quizzesDone: 0 },
      overlay: {},
    });
    await expect(importAll(bad, storage)).rejects.toThrow(/userEntries/i);
  });
});