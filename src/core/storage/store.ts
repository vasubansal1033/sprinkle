import { CONFIG, USER_ENTRIES_STORAGE_KEY } from '../config';
import type {
  ConceptId,
  HabitStats,
  PackEntry,
  PackId,
  Settings,
  UserEntry,
  UserEntries,
  Vocab,
} from '../types';

export interface StorageArea {
  get(
    keys: string | string[] | Record<string, unknown> | null,
  ): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

export interface StorageChange {
  oldValue?: unknown;
  newValue?: unknown;
}

export type SettingsChangeListener = (
  changes: Record<string, StorageChange>,
  areaName: string,
) => void;

export interface StorageListeners {
  addListener(listener: SettingsChangeListener): void;
  removeListener(listener: SettingsChangeListener): void;
}

const STORAGE_KEYS = {
  settings: 'settings',
  vocab: 'vocab',
  habit: 'habit',
  overlay: 'overlay',
} as const;

type OverlayStore = Record<PackId, Record<ConceptId, Partial<PackEntry>>>;

const noopOnChanged: StorageListeners = {
  addListener() {},
  removeListener() {},
};

function extensionOnChanged(): StorageListeners {
  const chromeRef = (globalThis as { chrome?: { storage: { onChanged: StorageListeners } } })
    .chrome;
  return chromeRef?.storage.onChanged ?? noopOnChanged;
}

const DEFAULT_HABIT: HabitStats = {
  activeDays: [],
  swapsByDay: {},
  pauses: 0,
  quizzesDone: 0,
};

function localDateYmd(now: number): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createStore(area: StorageArea, onChanged?: StorageListeners) {
  const settingsListeners = onChanged ?? extensionOnChanged();
  async function readOverlayStore(): Promise<OverlayStore> {
    const result = await area.get(STORAGE_KEYS.overlay);
    const raw = result[STORAGE_KEYS.overlay];
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      return raw as OverlayStore;
    }
    return {};
  }

  async function writeOverlayStore(store: OverlayStore): Promise<void> {
    await area.set({ [STORAGE_KEYS.overlay]: store });
  }

  async function readUserEntriesStore(): Promise<UserEntries> {
    const result = await area.get(USER_ENTRIES_STORAGE_KEY);
    const raw = result[USER_ENTRIES_STORAGE_KEY];
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      return raw as UserEntries;
    }
    return {};
  }

  async function writeUserEntriesStore(store: UserEntries): Promise<void> {
    await area.set({ [USER_ENTRIES_STORAGE_KEY]: store });
  }

  async function getSettings(): Promise<Settings> {
    const result = await area.get(STORAGE_KEYS.settings);
    const stored = result[STORAGE_KEYS.settings];
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
      return { ...CONFIG.DEFAULT_SETTINGS, ...(stored as Partial<Settings>) };
    }
    return { ...CONFIG.DEFAULT_SETTINGS };
  }

  async function setSettings(patch: Partial<Settings>): Promise<Settings> {
    const current = await getSettings();
    const next: Settings = { ...current, ...patch };
    await area.set({ [STORAGE_KEYS.settings]: next });
    return next;
  }

  async function getVocab(): Promise<Vocab> {
    const result = await area.get(STORAGE_KEYS.vocab);
    const stored = result[STORAGE_KEYS.vocab];
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
      return stored as Vocab;
    }
    return {};
  }

  function createVocabSaver(delayMs = 1000) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending: Vocab | undefined;

    async function flush(): Promise<void> {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
      if (pending !== undefined) {
        const vocab = pending;
        pending = undefined;
        await area.set({ [STORAGE_KEYS.vocab]: vocab });
      }
    }

    function schedule(vocab: Vocab): void {
      pending = vocab;
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      timer = setTimeout(() => {
        timer = undefined;
        void flush();
      }, delayMs);
    }

    return { schedule, flush };
  }

  async function getHabit(): Promise<HabitStats> {
    const result = await area.get(STORAGE_KEYS.habit);
    const stored = result[STORAGE_KEYS.habit];
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
      const h = stored as HabitStats;
      return {
        activeDays: [...(h.activeDays ?? [])],
        swapsByDay: { ...(h.swapsByDay ?? {}) },
        pauses: h.pauses ?? 0,
        quizzesDone: h.quizzesDone ?? 0,
      };
    }
    return { ...DEFAULT_HABIT, activeDays: [], swapsByDay: {} };
  }

  async function writeHabit(habit: HabitStats): Promise<void> {
    await area.set({ [STORAGE_KEYS.habit]: habit });
  }

  async function bumpHabit(
    event: 'swap' | 'pause' | 'quiz',
    now: number,
  ): Promise<HabitStats> {
    const habit = await getHabit();
    const date = localDateYmd(now);

    if (!habit.activeDays.includes(date)) {
      habit.activeDays.push(date);
    }

    if (event === 'swap') {
      habit.swapsByDay[date] = (habit.swapsByDay[date] ?? 0) + 1;
    } else if (event === 'pause') {
      habit.pauses += 1;
    } else {
      habit.quizzesDone += 1;
    }

    await writeHabit(habit);
    return habit;
  }

  async function getOverlay(
    packId: PackId,
  ): Promise<Record<ConceptId, Partial<PackEntry>>> {
    const store = await readOverlayStore();
    return { ...(store[packId] ?? {}) };
  }

  async function setOverlayEntry(
    packId: PackId,
    conceptId: ConceptId,
    patch: Partial<PackEntry> | null,
  ): Promise<void> {
    const store = await readOverlayStore();
    const packOverlay = { ...(store[packId] ?? {}) };

    if (patch === null) {
      delete packOverlay[conceptId];
    } else {
      packOverlay[conceptId] = { ...(packOverlay[conceptId] ?? {}), ...patch };
    }

    if (Object.keys(packOverlay).length === 0) {
      delete store[packId];
    } else {
      store[packId] = packOverlay;
    }

    await writeOverlayStore(store);
  }

  async function getUserEntries(
    packId: PackId,
  ): Promise<Record<ConceptId, UserEntry>> {
    const store = await readUserEntriesStore();
    return { ...(store[packId] ?? {}) };
  }

  async function setUserEntry(
    packId: PackId,
    conceptId: ConceptId,
    entry: UserEntry,
  ): Promise<void> {
    const store = await readUserEntriesStore();
    const packEntries = { ...(store[packId] ?? {}) };
    packEntries[conceptId] = entry;
    store[packId] = packEntries;
    await writeUserEntriesStore(store);
  }

  async function removeUserEntry(
    packId: PackId,
    conceptId: ConceptId,
  ): Promise<void> {
    const store = await readUserEntriesStore();
    const packEntries = { ...(store[packId] ?? {}) };
    delete packEntries[conceptId];
    if (Object.keys(packEntries).length === 0) {
      delete store[packId];
    } else {
      store[packId] = packEntries;
    }
    await writeUserEntriesStore(store);
  }

  function onUserEntriesChanged(
    cb: (packId: PackId, entries: Record<ConceptId, UserEntry>) => void,
  ): () => void {
    const listener: SettingsChangeListener = (changes, areaName) => {
      if (areaName !== 'local') {
        return;
      }
      const change = changes[USER_ENTRIES_STORAGE_KEY];
      if (!change) {
        return;
      }
      const next = change.newValue;
      if (next && typeof next === 'object' && !Array.isArray(next)) {
        const all = next as UserEntries;
        for (const [packId, entries] of Object.entries(all)) {
          cb(packId, entries ?? {});
        }
        return;
      }
      cb(CONFIG.DEFAULT_SETTINGS.packId, {});
    };

    settingsListeners.addListener(listener);
    return () => settingsListeners.removeListener(listener);
  }

  function onSettingsChanged(cb: (settings: Settings) => void): () => void {
    const listener: SettingsChangeListener = (changes, areaName) => {
      if (areaName !== 'local') {
        return;
      }
      const change = changes[STORAGE_KEYS.settings];
      if (!change) {
        return;
      }
      const next = change.newValue;
      if (next && typeof next === 'object' && !Array.isArray(next)) {
        cb({ ...CONFIG.DEFAULT_SETTINGS, ...(next as Partial<Settings>) });
      } else {
        cb({ ...CONFIG.DEFAULT_SETTINGS });
      }
    };

    settingsListeners.addListener(listener);
    return () => settingsListeners.removeListener(listener);
  }

  return {
    getSettings,
    setSettings,
    getVocab,
    createVocabSaver,
    getHabit,
    bumpHabit,
    getOverlay,
    setOverlayEntry,
    getUserEntries,
    setUserEntry,
    removeUserEntry,
    onUserEntriesChanged,
    onSettingsChanged,
  };
}

export type Store = ReturnType<typeof createStore>;