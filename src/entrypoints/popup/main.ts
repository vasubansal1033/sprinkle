import './style.css';
import { exportAll, importAll } from '../../core/storage/backup';
import { createStore, type StorageArea } from '../../core/storage/store';
import { quizQueue } from '../../core/engine/quiz';
import type {
  CompiledPack,
  PackId,
  PackMeta,
  Settings,
  StatusReply,
  StatusRequest,
  Vocab,
} from '../../core/types';
import { renderHome } from './views/home';
import { renderOnboarding } from './views/onboarding';
import { renderQuiz } from './views/quiz';
import { renderSettings } from './views/settings';
import { renderWords } from './views/words';

export type PopupView = 'onboarding' | 'home' | 'quiz' | 'settings' | 'words';

export interface PopupRuntime {
  loadPackIndex: () => Promise<PackMeta[]>;
  loadPack: (packId: PackId) => Promise<CompiledPack | null>;
  createStorage: () => StorageArea;
  fetchVideoStatus: () => Promise<StatusReply | 'no-tab'>;
  downloadBackup: (filename: string, content: string) => void;
  now: () => number;
}

const packIndexModules = import.meta.glob<PackMeta[]>(
  '../../generated/packs/index.json',
  { import: 'default' },
);

const compiledPackModules = import.meta.glob<CompiledPack>(
  '../../generated/packs/*.json',
  { import: 'default' },
);

export async function loadPackIndex(): Promise<PackMeta[]> {
  const loader = packIndexModules['../../generated/packs/index.json'];
  if (!loader) {
    return [];
  }
  return loader();
}

export async function loadCompiledPack(packId: PackId): Promise<CompiledPack | null> {
  const key = `../../generated/packs/${packId}.json`;
  const loader = compiledPackModules[key];
  if (!loader) {
    return null;
  }
  return loader();
}

function defaultFetchVideoStatus(): Promise<StatusReply | 'no-tab'> {
  const chromeRef = (globalThis as {
    chrome?: {
      tabs?: {
        query: (q: { active: boolean; currentWindow: boolean }) => Promise<{ id?: number }[]>;
        sendMessage: (tabId: number, message: StatusRequest) => Promise<StatusReply>;
      };
    };
  }).chrome;

  if (!chromeRef?.tabs?.query || !chromeRef.tabs.sendMessage) {
    return Promise.resolve('no-tab');
  }

  return chromeRef.tabs
    .query({ active: true, currentWindow: true })
    .then(async (tabs): Promise<StatusReply | 'no-tab'> => {
      const tabId = tabs[0]?.id;
      if (tabId == null) {
        return 'no-tab';
      }
      const request: StatusRequest = { type: 'sprinkle:status' };
      return chromeRef.tabs!.sendMessage(tabId, request);
    })
    .catch(() => 'no-tab' as const);
}

function defaultDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function defaultStorage(): StorageArea {
  const chromeRef = (globalThis as { chrome?: { storage: { local: StorageArea } } }).chrome;
  if (!chromeRef?.storage?.local) {
    throw new Error('chrome.storage.local is not available');
  }
  return chromeRef.storage.local;
}

export async function runPopup(
  root: HTMLElement,
  runtime: PopupRuntime = {
    loadPackIndex,
    loadPack: loadCompiledPack,
    createStorage: defaultStorage,
    fetchVideoStatus: defaultFetchVideoStatus,
    downloadBackup: defaultDownload,
    now: () => Date.now(),
  },
): Promise<void> {
  const store = createStore(runtime.createStorage());
  let view: PopupView = 'home';
  let packs = await runtime.loadPackIndex();
  let settings = await store.getSettings();
  let vocab: Vocab = await store.getVocab();
  let habit = await store.getHabit();

  const navigate = (next: PopupView) => {
    view = next;
    void paint();
  };

  async function paint(): Promise<void> {
    settings = await store.getSettings();
    vocab = await store.getVocab();
    habit = await store.getHabit();
    packs = await runtime.loadPackIndex();

    if (!settings.onboarded) {
      renderOnboarding(root, {
        packs,
        selectedPackId: settings.packId,
        selectedLevel: settings.level,
        onStart: async (packId, level) => {
          await store.setSettings({ onboarded: true, packId, level });
          navigate('home');
        },
      });
      return;
    }

    if (view === 'words') {
      const userEntries = await store.getUserEntries(settings.packId);
      renderWords(root, {
        packId: settings.packId,
        entries: userEntries,
        onSave: async (conceptId, entry) => {
          await store.setUserEntry(settings.packId, conceptId, entry);
          await paint();
        },
        onToggleDisabled: async (conceptId, disabled) => {
          const current = await store.getUserEntries(settings.packId);
          const entry = current[conceptId];
          if (!entry) {
            return;
          }
          await store.setUserEntry(settings.packId, conceptId, { ...entry, disabled });
          await paint();
        },
        onDelete: async (conceptId) => {
          await store.removeUserEntry(settings.packId, conceptId);
          await paint();
        },
        onBack: () => navigate('home'),
      });
      return;
    }

    if (view === 'settings') {
      renderSettings(root, {
        settings,
        packs,
        onSave: async (patch) => {
          await store.setSettings(patch);
          navigate('home');
        },
        onExport: async () => {
          const json = await exportAll(runtime.createStorage());
          const date = new Date(runtime.now()).toISOString().slice(0, 10);
          runtime.downloadBackup(`sprinkle-backup-${date}.json`, json);
        },
        onImport: async (file) => {
          const text = await file.text();
          await importAll(text, runtime.createStorage());
          navigate('home');
        },
        onBack: () => navigate('home'),
      });
      return;
    }

    if (view === 'quiz') {
      const pack = await runtime.loadPack(settings.packId);
      const queue = quizQueue(vocab, settings.packId, runtime.now());
      if (!pack || queue.length === 0) {
        navigate('home');
        return;
      }
      renderQuiz(root, {
        pack,
        targetAdapter: pack.meta.targetAdapter,
        vocab,
        queue,
        onSaveVocab: async (next) => {
          vocab = next;
          await runtime.createStorage().set({ vocab: next });
        },
        onFinish: async () => {
          await store.bumpHabit('quiz', runtime.now());
          navigate('home');
        },
        onCancel: () => navigate('home'),
      });
      return;
    }

    const queue = quizQueue(vocab, settings.packId, runtime.now());
    renderHome(root, {
      settings,
      vocab,
      habit,
      now: runtime.now,
      quizCount: queue.length,
      fetchVideoStatus: runtime.fetchVideoStatus,
      onTogglePause: async (videoId, pause) => {
        const ids = new Set(settings.pausedVideoIds);
        if (pause) {
          ids.add(videoId);
          await store.bumpHabit('pause', runtime.now());
        } else {
          ids.delete(videoId);
        }
        await store.setSettings({ pausedVideoIds: [...ids] });
        settings = await store.getSettings();
      },
      onOpenQuiz: () => navigate('quiz'),
      onOpenWords: () => navigate('words'),
      onOpenSettings: () => navigate('settings'),
    });
  }

  await paint();
}

const app = document.getElementById('app');
if (app) {
  void runPopup(app);
}