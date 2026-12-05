import { describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../../../src/core/config';
import {
  createStore,
  type StorageArea,
  type StorageChange,
  type StorageListeners,
} from '../../../src/core/storage/store';
import { createSprinkleController } from '../../../src/sites/youtube/controller';
import {
  mountCaptionAddForm,
  validateAddForm,
} from '../../../src/sites/youtube/addForm';
import type {
  CaptureStatus,
  CompiledPack,
  Cue,
  Settings,
  SiteAdapter,
} from '../../../src/core/types';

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

class FakeAdapter implements SiteAdapter {
  id = 'fake';
  private captionsCb: ((videoId: string, cues: Cue[]) => void) | null = null;
  overlay: HTMLElement;

  constructor(
    public videoIdValue: string | null = 'v1',
    public timeMs: number | null = 500,
  ) {
    this.overlay = document.createElement('div');
    const player = document.createElement('div');
    player.id = 'movie_player';
    player.appendChild(this.overlay);
    document.body.appendChild(player);
  }

  videoId(): string | null {
    return this.videoIdValue;
  }

  onCaptions(cb: (videoId: string, cues: Cue[]) => void): void {
    this.captionsCb = cb;
  }

  deliverCaptions(cues: Cue[], videoId = this.videoIdValue ?? 'v1'): void {
    this.captionsCb?.(videoId, cues);
  }

  currentTimeMs(): number | null {
    return this.timeMs;
  }

  mountOverlay(): HTMLElement | null {
    return this.overlay;
  }

  hideNativeCaptions(): void {}

  ensureCaptionsOn(): void {}

  captureStatus(): CaptureStatus {
    return 'captured';
  }
}

describe('validateAddForm', () => {
  it('requires roman and english', () => {
    expect(
      validateAddForm({ english: '', roman: '', native: '', pos: 'n' }),
    ).toEqual(expect.arrayContaining(['English word is required']));
    expect(
      validateAddForm({ english: 'river', roman: '  ', native: '', pos: 'n' }),
    ).not.toHaveLength(0);
  });
});

describe('mountCaptionAddForm', () => {
  it('calls ingest submit handler with saved values', async () => {
    const parent = document.createElement('div');
    const onSubmit = vi.fn().mockResolvedValue({ ok: true as const });
    mountCaptionAddForm(parent, {
      prefill: { english: 'river', pos: 'n' },
      onDismiss: () => {},
      onSubmit,
    });

    const inputs = parent.querySelectorAll('input.sprinkle-add-form-input');
    const roman = inputs[1] as HTMLInputElement;
    roman.value = 'nadi';

    parent.querySelector('.sprinkle-add-form-btn-primary')?.dispatchEvent(
      new MouseEvent('click', { bubbles: true }),
    );

    await Promise.resolve();
    await Promise.resolve();

    expect(onSubmit).toHaveBeenCalledWith({
      english: 'river',
      roman: 'nadi',
      native: '',
      pos: 'n',
    });
  });
});

describe('controller user entry changes', () => {
  it('clears memoised cue plans on storage userEntries change', async () => {
    const adapter = new FakeAdapter('v1', 500);
    const onChanged = createFakeOnChanged();
    const area = memoryStorage({
      settings: {
        ...CONFIG.DEFAULT_SETTINGS,
        enabled: true,
        level: 'heavy',
      } satisfies Settings,
      vocab: {},
      habit: { activeDays: [], swapsByDay: {}, pauses: 0, quizzesDone: 0 },
    });
    const store = createStore(area, onChanged);
    const controller = createSprinkleController({
      adapter,
      store,
      loadPack: async () => pack,
      loadConcepts: async () => ({}),
      now: () => 1_000_000,
      installMessageListener: () => () => {},
    });
    await controller.ready;

    adapter.deliverCaptions([{ start: 0, end: 5000, text: 'water' }]);
    controller.tick(500);
    controller.tick(500);
    expect(controller.getSwapsThisVideo()).toBe(1);

    onChanged.emit({ userEntries: { newValue: { 'en-kn': {} } } }, 'local');
    await Promise.resolve();
    await Promise.resolve();

    controller.tick(500);
    expect(controller.getSwapsThisVideo()).toBe(2);
    controller.stop();
  });
});