import { describe, expect, test, vi } from 'vitest';
import { CONFIG, USER_ENTRIES_STORAGE_KEY } from '../../src/core/config';
import { createSprinkleSession } from '../../src/core/session';
import {
  createStore,
  type SettingsChangeListener,
  type StorageArea,
} from '../../src/core/storage/store';
import type { CompiledPack, Cue, Settings } from '../../src/core/types';
import { enAdapter } from '../../src/adapters/source/en';
import { createMemorySightingsStorage } from '../../src/core/sightings';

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

function memoryStorage(initial: Record<string, unknown> = {}): StorageArea {
  const bag = { ...initial };
  return {
    async get(keys) {
      if (keys == null) {
        return { ...bag };
      }
      if (typeof keys === 'string') {
        return { [keys]: bag[keys] };
      }
      if (Array.isArray(keys)) {
        const out: Record<string, unknown> = {};
        for (const k of keys) {
          out[k] = bag[k];
        }
        return out;
      }
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(keys)) {
        out[k] = bag[k] ?? v;
      }
      return out;
    },
    async set(items) {
      Object.assign(bag, items);
    },
  };
}

function mutableOnChanged() {
  const listeners = new Set<SettingsChangeListener>();
  return {
    addListener(listener: SettingsChangeListener) {
      listeners.add(listener);
    },
    removeListener(listener: SettingsChangeListener) {
      listeners.delete(listener);
    },
    emit(changes: Record<string, { oldValue?: unknown; newValue?: unknown }>) {
      for (const listener of listeners) {
        listener(changes, 'local');
      }
    },
  };
}

const defaultSettings: Settings = { ...CONFIG.DEFAULT_SETTINGS, enabled: true };

describe('createSprinkleSession', () => {
  test('loads settings, vocab, and active pack on ready', async () => {
    const session = createSprinkleSession({
      store: createStore(
        memoryStorage({ settings: defaultSettings, vocab: {} }),
      ),
      loadPack: async () => pack,
      loadConcepts: async () => ({}),
    });
    await session.ready;
    expect(session.getSettings().packId).toBe('en-kn');
    expect(session.getActivePack()?.entries['water.n']).toBeDefined();
    expect(session.getFormIndex().get('water')).toBe('water.n');
    session.stop();
  });

  test('canIntroduceNew respects newPerDay', async () => {
    const noon = new Date('2025-06-01T12:00:00').getTime();
    const vocab = {
      'en-kn:water.n': {
        exp: 1,
        lastExpAt: noon,
        firstSeenAt: noon,
        hovers: 0,
      },
    };
    const session = createSprinkleSession({
      store: createStore(
        memoryStorage({
          settings: { ...defaultSettings, newPerDay: 1 },
          vocab,
        }),
      ),
      loadPack: async () => pack,
      now: () => noon + 1000,
    });
    await session.ready;
    expect(session.canIntroduceNew(noon + 1000)).toBe(false);
    session.stop();
  });

  test('recordSwapExposure updates vocab and habit', async () => {
    vi.useFakeTimers();
    try {
      const area = memoryStorage({
        settings: defaultSettings,
        vocab: {},
        habit: { activeDays: [], swapsByDay: {}, pauses: 0, quizzesDone: 0 },
      });
      const session = createSprinkleSession({
        store: createStore(area),
        loadPack: async () => pack,
        now: () => 1_000_000,
      });
      await session.ready;
      session.recordSwapExposure('en-kn:water.n', 1_000_000);
      await vi.runAllTimersAsync();
      const stored = await area.get('vocab');
      expect(stored.vocab).toMatchObject({
        'en-kn:water.n': { exp: 1 },
      });
      const habit = (await area.get('habit')).habit as { swapsByDay: Record<string, number> };
      expect(Object.values(habit.swapsByDay).some((n) => n >= 1)).toBe(true);
      session.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  test('reloads pack when user entries change in storage', async () => {
    const onChanged = mutableOnChanged();
    const area = memoryStorage({
      settings: defaultSettings,
      vocab: {},
      [USER_ENTRIES_STORAGE_KEY]: {},
    });
    const onPackDataChange = vi.fn();
    const session = createSprinkleSession({
      store: createStore(area, onChanged),
      loadPack: async () => pack,
      loadConcepts: async () => ({
        custom: { forms: ['custom'], pos: 'n' },
      }),
      onPackDataChange,
    });
    await session.ready;
    const nextEntries = {
      'en-kn': {
        'custom.n': {
          concept: 'custom.n',
          english: 'custom',
          forms: ['custom'],
          pos: 'n' as const,
          needsDet: false,
          roman: 'x',
          confidence: 'user' as const,
          sources: [],
          origin: 'user' as const,
          addedAt: 1,
        },
      },
    };
    await area.set({ [USER_ENTRIES_STORAGE_KEY]: nextEntries });
    onChanged.emit({
      [USER_ENTRIES_STORAGE_KEY]: { oldValue: {}, newValue: nextEntries },
    });
    await vi.waitFor(() => {
      expect(session.getFormIndex().get('custom')).toBe('custom.n');
    });
    expect(onPackDataChange).toHaveBeenCalled();
    session.stop();
  });

  test('recordCueSightings persists unknown lemmas', async () => {
    const sightingsStorage = createMemorySightingsStorage();
    const session = createSprinkleSession({
      store: createStore(memoryStorage({ settings: defaultSettings, vocab: {} })),
      loadPack: async () => pack,
      loadConcepts: async () => ({
        unknownword: { forms: ['unknownword'], pos: 'n' },
      }),
      sightingsStorage,
    });
    await session.ready;
    const cues: Cue[] = [{ start: 0, end: 1000, text: 'unknownword here' }];
    session.recordCueSightings(cues, enAdapter);
    const map = await sightingsStorage.load();
    expect(map.unknownword?.count).toBe(1);
    session.stop();
  });
});