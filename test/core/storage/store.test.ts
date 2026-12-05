import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../../../src/core/config';
import {
  createStore,
  type StorageArea,
  type StorageChange,
  type StorageListeners,
} from '../../../src/core/storage/store';
import type { Vocab } from '../../../src/core/types';

function createMemoryStorage(): StorageArea & { data: Record<string, unknown> } {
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
      if (Array.isArray(keys)) {
        const out: Record<string, unknown> = {};
        for (const key of keys) {
          if (key in data) {
            out[key] = data[key];
          }
        }
        return out;
      }
      const out: Record<string, unknown> = {};
      for (const [key, defaultValue] of Object.entries(keys)) {
        out[key] = key in data ? data[key] : defaultValue;
      }
      return out;
    },
    async set(items) {
      Object.assign(data, items);
    },
  };
}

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

describe('createStore', () => {
  let storage: ReturnType<typeof createMemoryStorage>;

  beforeEach(() => {
    storage = createMemoryStorage();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns default settings when storage is empty', async () => {
    const store = createStore(storage);
    await expect(store.getSettings()).resolves.toEqual(CONFIG.DEFAULT_SETTINGS);
  });

  it('merges stored settings over defaults', async () => {
    await storage.set({ settings: { level: 'heavy', enabled: false } });
    const store = createStore(storage);
    const settings = await store.getSettings();
    expect(settings.level).toBe('heavy');
    expect(settings.enabled).toBe(false);
    expect(settings.packId).toBe(CONFIG.DEFAULT_SETTINGS.packId);
  });

  it('patches settings and persists', async () => {
    const store = createStore(storage);
    const next = await store.setSettings({ newPerDay: 3 });
    expect(next.newPerDay).toBe(3);
    expect(storage.data.settings).toEqual({ ...CONFIG.DEFAULT_SETTINGS, newPerDay: 3 });
  });

  it('returns empty vocab by default', async () => {
    const store = createStore(storage);
    await expect(store.getVocab()).resolves.toEqual({});
  });

  it('debounces vocab writes', async () => {
    vi.useFakeTimers();
    const store = createStore(storage);
    const saver = store.createVocabSaver(1000);
    const vocab: Vocab = { 'en-kn:water.n': { exp: 1, lastExpAt: 0, firstSeenAt: 0, hovers: 0 } };

    saver.schedule(vocab);
    expect(storage.data.vocab).toBeUndefined();

    vi.advanceTimersByTime(999);
    expect(storage.data.vocab).toBeUndefined();

    vi.advanceTimersByTime(1);
    await vi.runAllTimersAsync();
    expect(storage.data.vocab).toEqual(vocab);
  });

  it('flush writes vocab immediately', async () => {
    vi.useFakeTimers();
    const store = createStore(storage);
    const saver = store.createVocabSaver(1000);
    const vocab: Vocab = { 'en-kn:water.n': { exp: 2, lastExpAt: 1, firstSeenAt: 1, hovers: 0 } };

    saver.schedule(vocab);
    await saver.flush();
    expect(storage.data.vocab).toEqual(vocab);
  });

  it('tracks habit counters across two local days', async () => {
    const store = createStore(storage);
    const day1 = new Date(2025, 0, 10, 12, 0, 0).getTime();
    const day2 = new Date(2025, 0, 11, 8, 0, 0).getTime();

    await store.bumpHabit('swap', day1);
    await store.bumpHabit('swap', day1);
    await store.bumpHabit('pause', day1);
    await store.bumpHabit('quiz', day1);
    await store.bumpHabit('swap', day2);

    const habit = await store.getHabit();
    expect(habit.activeDays).toEqual(['2025-01-10', '2025-01-11']);
    expect(habit.swapsByDay['2025-01-10']).toBe(2);
    expect(habit.swapsByDay['2025-01-11']).toBe(1);
    expect(habit.pauses).toBe(1);
    expect(habit.quizzesDone).toBe(1);
  });

  it('stores and removes overlay entries per pack', async () => {
    const store = createStore(storage);
    await store.setOverlayEntry('en-kn', 'water.n', { disabled: true });
    await expect(store.getOverlay('en-kn')).resolves.toEqual({ 'water.n': { disabled: true } });

    await store.setOverlayEntry('en-kn', 'water.n', { roman: 'test' });
    await expect(store.getOverlay('en-kn')).resolves.toEqual({
      'water.n': { disabled: true, roman: 'test' },
    });

    await store.setOverlayEntry('en-kn', 'water.n', null);
    await expect(store.getOverlay('en-kn')).resolves.toEqual({});
  });

  it('notifies on settings changes', async () => {
    const onChanged = createFakeOnChanged();
    const store = createStore(storage, onChanged);
    const cb = vi.fn();
    const unsub = store.onSettingsChanged(cb);

    onChanged.emit(
      { settings: { newValue: { ...CONFIG.DEFAULT_SETTINGS, level: 'light' } } },
      'local',
    );
    expect(cb).toHaveBeenCalledWith({ ...CONFIG.DEFAULT_SETTINGS, level: 'light' });

    unsub();
    onChanged.emit({ settings: { newValue: { ...CONFIG.DEFAULT_SETTINGS, level: 'heavy' } } }, 'local');
    expect(cb).toHaveBeenCalledTimes(1);
  });
});