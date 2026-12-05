import type { HabitStats, PackEntry, PackId, Settings, Vocab, ConceptId } from '../types';
import { createStore, type StorageArea } from './store';

const BACKUP_FORMAT = 'sprinkle-backup';
const BACKUP_VERSION = 1;

export interface SprinkleBackup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  settings: Settings;
  vocab: Vocab;
  habit: HabitStats;
  overlay: Record<PackId, Record<ConceptId, Partial<PackEntry>>>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function extensionLocal(): StorageArea {
  const chromeRef = (globalThis as { chrome?: { storage: { local: StorageArea } } }).chrome;
  if (!chromeRef) {
    throw new Error('chrome.storage.local is not available');
  }
  return chromeRef.storage.local;
}

export async function exportAll(area?: StorageArea): Promise<string> {
  const storageArea = area ?? extensionLocal();
  const store = createStore(storageArea);
  const [settings, vocab, habit] = await Promise.all([
    store.getSettings(),
    store.getVocab(),
    store.getHabit(),
  ]);
  const result = await storageArea.get('overlay');
  const overlay =
    result.overlay && isRecord(result.overlay)
      ? (result.overlay as SprinkleBackup['overlay'])
      : {};

  const payload: SprinkleBackup = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    settings,
    vocab,
    habit,
    overlay,
  };

  return JSON.stringify(payload);
}

export async function importAll(json: string, area?: StorageArea): Promise<void> {
  const storageArea = area ?? extensionLocal();
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Backup is not valid JSON.');
  }

  if (!isRecord(parsed)) {
    throw new Error('Backup must be a JSON object.');
  }

  if (parsed.format !== BACKUP_FORMAT) {
    throw new Error(`Unsupported backup format: ${String(parsed.format)}`);
  }

  if (parsed.version !== BACKUP_VERSION) {
    throw new Error(`Unsupported backup version: ${String(parsed.version)}`);
  }

  if (!isRecord(parsed.settings)) {
    throw new Error('Backup is missing valid settings.');
  }
  if (!isRecord(parsed.vocab)) {
    throw new Error('Backup is missing valid vocab.');
  }
  if (!isRecord(parsed.habit)) {
    throw new Error('Backup is missing valid habit.');
  }
  if (!isRecord(parsed.overlay)) {
    throw new Error('Backup is missing valid overlay.');
  }

  await storageArea.set({
    settings: parsed.settings,
    vocab: parsed.vocab,
    habit: parsed.habit,
    overlay: parsed.overlay,
  });
}