import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../../src/core/config';
import { exportAll, importAll } from '../../../src/core/storage/backup';
import { createStore, type StorageArea } from '../../../src/core/storage/store';

function createMemoryStorage(): StorageArea & { data: Record<string, unknown> } {
  const data: Record<string, unknown> = {};
  return {
    data,
    async get(keys) {
      if (typeof keys === 'string') {
        return keys in data ? { [keys]: data[keys] } : {};
      }
      return { ...data };
    },
    async set(items) {
      Object.assign(data, items);
    },
  };
}

describe('backup', () => {
  it('round-trips all storage keys', async () => {
    const storage = createMemoryStorage();
    const store = createStore(storage);

    await store.setSettings({ newPerDay: 5 });
    await store.setOverlayEntry('en-kn', 'water.n', { disabled: true });
    await storage.set({
      vocab: { 'en-kn:water.n': { exp: 1, lastExpAt: 0, firstSeenAt: 0, hovers: 0 } },
      habit: {
        activeDays: ['2025-01-01'],
        swapsByDay: { '2025-01-01': 2 },
        pauses: 1,
        quizzesDone: 0,
      },
    });

    const exported = await exportAll(storage);
    const target = createMemoryStorage();
    await importAll(exported, target);

    const restored = createStore(target);
    await expect(restored.getSettings()).resolves.toEqual({
      ...CONFIG.DEFAULT_SETTINGS,
      newPerDay: 5,
    });
    await expect(restored.getVocab()).resolves.toEqual(storage.data.vocab);
    await expect(restored.getHabit()).resolves.toEqual(storage.data.habit);
    await expect(restored.getOverlay('en-kn')).resolves.toEqual({ 'water.n': { disabled: true } });
  });

  it('rejects invalid backup input', async () => {
    const storage = createMemoryStorage();
    await expect(importAll('not-json', storage)).rejects.toThrow(/valid JSON/i);
    await expect(importAll(JSON.stringify({ format: 'other' }), storage)).rejects.toThrow(
      /format/i,
    );
    await expect(
      importAll(
        JSON.stringify({
          format: 'sprinkle-backup',
          version: 99,
          settings: {},
          vocab: {},
          habit: {},
          overlay: {},
        }),
        storage,
      ),
    ).rejects.toThrow(/version/i);
  });
});