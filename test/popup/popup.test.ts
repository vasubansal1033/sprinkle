import { describe, expect, test, vi } from 'vitest';
import { CONFIG } from '../../src/core/config';
import { runPopup } from '../../src/entrypoints/popup/main';
import { formatStatusMessage, renderHome, statusMessageForCapture } from '../../src/entrypoints/popup/views/home';
import { renderOnboarding } from '../../src/entrypoints/popup/views/onboarding';
import { renderQuiz } from '../../src/entrypoints/popup/views/quiz';
import { renderSettings } from '../../src/entrypoints/popup/views/settings';
import type { StorageArea } from '../../src/core/storage/store';
import type { CompiledPack, PackMeta, Settings, StatusReply, Vocab, VocabKey } from '../../src/core/types';

const packMeta: PackMeta[] = [
  {
    id: 'en-kn',
    name: 'English → Kannada',
    source: 'en',
    target: 'kn',
    version: '0.1.0',
    schemaVersion: 1,
    license: 'ODbL-1.0',
    romanization: 'informal-v1',
    sourceAdapter: 'en',
    targetAdapter: 'kn',
  },
];

const compiledPack: CompiledPack = {
  meta: packMeta[0]!,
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
      if (keys == null) {
        return { ...bag };
      }
      return { ...bag };
    },
    async set(items) {
      Object.assign(bag, items);
    },
  };
}

const defaultSettings: Settings = { ...CONFIG.DEFAULT_SETTINGS, onboarded: true };

describe('popup status messages', () => {
  test('no content script', () => {
    expect(formatStatusMessage('no-tab')).toBe(
      'Open a YouTube watch page to start sprinkling.',
    );
  });

  test('capture statuses', () => {
    expect(
      statusMessageForCapture('captured', 4),
    ).toBe('Captions captured · 4 words this video');
    expect(statusMessageForCapture('no-track', 0)).toBe(
      'No English captions on this video',
    );
    expect(statusMessageForCapture('pending', 0)).toBe('Waiting for captions…');
  });

  test('singular swap label', () => {
    const reply: StatusReply = {
      videoId: 'v',
      captureStatus: 'captured',
      swapsThisVideo: 1,
    };
    expect(formatStatusMessage(reply)).toBe('Captions captured · 1 word this video');
  });
});

describe('onboarding gate', () => {
  test('shows first-run UI when not onboarded', async () => {
    const root = document.createElement('div');
    const area = memoryStorage({
      settings: { ...CONFIG.DEFAULT_SETTINGS, onboarded: false },
    });
    await runPopup(root, {
      loadPackIndex: async () => packMeta,
      loadPack: async () => compiledPack,
      createStorage: () => area,
      fetchVideoStatus: async () => 'no-tab',
      downloadBackup: () => {},
      now: () => 1_000_000,
    });
    expect(root.textContent).toContain('Welcome');
    expect(root.textContent).toContain('Start learning');
  });

  test('renderOnboarding calls onStart', async () => {
    const root = document.createElement('div');
    const onStart = vi.fn().mockResolvedValue(undefined);
    renderOnboarding(root, {
      packs: packMeta,
      selectedPackId: 'en-kn',
      selectedLevel: 'medium',
      onStart,
    });
    const start = root.querySelector('button.primary') as HTMLButtonElement;
    start.click();
    expect(onStart).toHaveBeenCalledWith('en-kn', 'medium');
  });
});

describe('home pause toggle', () => {
  test('calls onTogglePause with video id', async () => {
    const root = document.createElement('div');
    const onTogglePause = vi.fn().mockResolvedValue(undefined);
    renderHome(root, {
      settings: { ...defaultSettings, pausedVideoIds: [] },
      vocab: {},
      habit: { activeDays: [], swapsByDay: {}, pauses: 0, quizzesDone: 0 },
      now: () => 1_000_000,
      quizCount: 0,
      fetchVideoStatus: async () => ({
        videoId: 'vid-9',
        captureStatus: 'captured',
        swapsThisVideo: 2,
      }),
      onTogglePause,
      onOpenQuiz: () => {},
      onOpenSettings: () => {},
    });
    await Promise.resolve();
    const checkbox = root.querySelector('input[type="checkbox"]') as HTMLInputElement;
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    expect(onTogglePause).toHaveBeenCalledWith('vid-9', true);
  });
});

describe('quiz flow', () => {
  test('grades vocab on knew it', async () => {
    const root = document.createElement('div');
    const key: VocabKey = 'en-kn:water.n';
    const vocab: Vocab = {
      [key]: { exp: 2, lastExpAt: 0, firstSeenAt: 0, hovers: 0 },
    };
    const onSaveVocab = vi.fn().mockResolvedValue(undefined);
    const onFinish = vi.fn().mockResolvedValue(undefined);

    renderQuiz(root, {
      pack: compiledPack,
      vocab,
      queue: [key],
      onSaveVocab,
      onFinish,
      onCancel: () => {},
    });

    const show = [...root.querySelectorAll('button')].find(
      (b) => b.textContent === 'Show English',
    ) as HTMLButtonElement;
    show.click();
    const knew = [...root.querySelectorAll('button')].find((b) => b.textContent === 'Knew it');
    knew?.click();
    await Promise.resolve();

    expect(onSaveVocab).toHaveBeenCalled();
    const saved = onSaveVocab.mock.calls[0]?.[0] as Vocab;
    expect(saved[key]?.exp).toBeGreaterThan(2);
    expect(onFinish).toHaveBeenCalled();
  });
});

describe('settings writes', () => {
  test('onSave receives edited values', async () => {
    const root = document.createElement('div');
    const onSave = vi.fn().mockResolvedValue(undefined);
    renderSettings(root, {
      settings: defaultSettings,
      packs: packMeta,
      onSave,
      onExport: async () => {},
      onImport: async () => {},
      onBack: () => {},
    });

    const perDay = root.querySelector('input[type="number"]') as HTMLInputElement;
    perDay.value = '12';

    const save = [...root.querySelectorAll('button')].find(
      (b) => b.textContent === 'Save changes',
    );
    save?.click();
    await Promise.resolve();

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ newPerDay: 12 }),
    );
  });

  test('shows import errors', async () => {
    const root = document.createElement('div');
    renderSettings(root, {
      settings: defaultSettings,
      packs: packMeta,
      onSave: async () => {},
      onExport: async () => {},
      onImport: async () => {
        throw new Error('Backup is not valid JSON.');
      },
      onBack: () => {},
    });

    const input = root.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['bad'], 'backup.json', { type: 'application/json' });
    Object.defineProperty(input, 'files', { value: [file] });
    input.dispatchEvent(new Event('change'));
    await Promise.resolve();
    await Promise.resolve();

    const error = root.querySelector('.error');
    expect(error?.textContent).toBe('Backup is not valid JSON.');
  });
});