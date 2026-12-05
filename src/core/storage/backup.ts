import { USER_ENTRIES_STORAGE_KEY } from '../config';
import type {
  BackupPayloadV1,
  BackupPayloadV2,
  ConceptId,
  HabitStats,
  PackEntry,
  PackId,
  Settings,
  UserEntries,
  Vocab,
} from '../types';
import { createStore, type StorageArea } from './store';

const BACKUP_FORMAT = 'sprinkle-backup';
const BACKUP_VERSION_V1 = 1;
const BACKUP_VERSION_V2 = 2;

export type SprinkleBackup = BackupPayloadV2;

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
  const result = await storageArea.get(['overlay', USER_ENTRIES_STORAGE_KEY]);
  const overlay =
    result.overlay && isRecord(result.overlay)
      ? (result.overlay as BackupPayloadV2['overlay'])
      : {};
  const userEntries =
    result[USER_ENTRIES_STORAGE_KEY] && isRecord(result[USER_ENTRIES_STORAGE_KEY])
      ? (result[USER_ENTRIES_STORAGE_KEY] as UserEntries)
      : {};

  const payload: BackupPayloadV2 = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION_V2,
    exportedAt: new Date().toISOString(),
    settings,
    vocab,
    habit,
    overlay,
    userEntries,
  };

  return JSON.stringify(payload);
}

function parseBackupPayload(parsed: Record<string, unknown>): BackupPayloadV1 | BackupPayloadV2 {
  if (parsed.format !== BACKUP_FORMAT) {
    throw new Error(`Unsupported backup format: ${String(parsed.format)}`);
  }

  const version = parsed.version;
  if (version !== BACKUP_VERSION_V1 && version !== BACKUP_VERSION_V2) {
    throw new Error(`Unsupported backup version: ${String(version)}`);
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

  if (version === BACKUP_VERSION_V1) {
    return {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION_V1,
      exportedAt: String(parsed.exportedAt ?? ''),
      settings: parsed.settings as unknown as Settings,
      vocab: parsed.vocab as Vocab,
      habit: parsed.habit as unknown as HabitStats,
      overlay: parsed.overlay as Record<PackId, Record<ConceptId, Partial<PackEntry>>>,
    };
  }

  const userEntriesRaw = parsed.userEntries;
  if (!isRecord(userEntriesRaw)) {
    throw new Error('Backup is missing valid userEntries.');
  }

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION_V2,
    exportedAt: String(parsed.exportedAt ?? ''),
    settings: parsed.settings as unknown as Settings,
    vocab: parsed.vocab as Vocab,
    habit: parsed.habit as unknown as HabitStats,
    overlay: parsed.overlay as Record<PackId, Record<ConceptId, Partial<PackEntry>>>,
    userEntries: userEntriesRaw as UserEntries,
  };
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

  const payload = parseBackupPayload(parsed);

  const toSet: Record<string, unknown> = {
    settings: payload.settings,
    vocab: payload.vocab,
    habit: payload.habit,
    overlay: payload.overlay,
  };

  if (payload.version === BACKUP_VERSION_V2) {
    toSet[USER_ENTRIES_STORAGE_KEY] = payload.userEntries;
  }

  await storageArea.set(toSet);
}