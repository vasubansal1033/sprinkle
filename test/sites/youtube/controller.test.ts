import { describe, expect, test, vi } from 'vitest';
import { CONFIG } from '../../../src/core/config';
import { createStore, type StorageArea } from '../../../src/core/storage/store';
import { createSprinkleController } from '../../../src/sites/youtube/controller';
import type {
  CaptureStatus,
  CompiledPack,
  Cue,
  Settings,
  SiteAdapter,
  StatusReply,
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
    'good.adj': {
      concept: 'good.adj',
      roman: 'olleyadu',
      native: 'ಒಳ್ಳೆಯದು',
      confidence: 'verified-2-sources',
      sources: ['t'],
      english: 'good',
      forms: ['good'],
      pos: 'adj',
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

class FakeAdapter implements SiteAdapter {
  id = 'fake';
  private captionsCb: ((videoId: string, cues: Cue[]) => void) | null = null;
  hideCalls: boolean[] = [];
  overlay: HTMLElement;

  constructor(
    public videoIdValue: string | null = 'v1',
    public timeMs: number | null = 0,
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

  hideNativeCaptions(hide: boolean): void {
    this.hideCalls.push(hide);
  }

  ensureCaptionsOn(): void {}

  captureStatus(): CaptureStatus {
    return 'pending';
  }
}

const defaultSettings: Settings = { ...CONFIG.DEFAULT_SETTINGS, enabled: true };

function createTestController(
  adapter: FakeAdapter,
  settings: Partial<Settings> = {},
  now = 1_000_000,
) {
  const area = memoryStorage({
    settings: { ...defaultSettings, ...settings },
    vocab: {},
    habit: { activeDays: [], swapsByDay: {}, pauses: 0, quizzesDone: 0 },
  });
  const store = createStore(area);
  const controller = createSprinkleController({
    adapter,
    store,
    loadPack: async () => pack,
    now: () => now,
    installMessageListener: () => () => {},
  });
  return { controller, store, area };
}

describe('createSprinkleController', () => {
  test('respects pause list: native stays visible and overlay cleared', async () => {
    const adapter = new FakeAdapter('paused-vid', 500);
    const { controller } = createTestController(adapter, {
      pausedVideoIds: ['paused-vid'],
    });
    await controller.ready;

    adapter.deliverCaptions([{ start: 0, end: 2000, text: 'water' }]);
    controller.tick(500);

    expect(adapter.hideCalls.at(-1)).toBe(false);
    expect(adapter.overlay.childNodes.length).toBe(0);
    controller.stop();
  });

  test('hides native captions only after cues arrive', async () => {
    const adapter = new FakeAdapter('v1', 500);
    const { controller } = createTestController(adapter);
    await controller.ready;

    controller.tick(500);
    expect(adapter.hideCalls.at(-1)).toBe(false);

    adapter.deliverCaptions([{ start: 0, end: 2000, text: 'water' }]);
    controller.tick(500);
    expect(adapter.hideCalls.at(-1)).toBe(true);
    controller.stop();
  });

  test('memoises plans: no double exposure on re-render', async () => {
    const adapter = new FakeAdapter('v1', 500);
    const { controller, area } = createTestController(adapter);
    await controller.ready;

    const cues: Cue[] = [
      { start: 0, end: 1000, text: 'water' },
      { start: 1000, end: 2000, text: 'water again' },
    ];
    adapter.deliverCaptions(cues);

    controller.tick(500);
    controller.tick(500);
    adapter.timeMs = 1500;
    controller.tick(1500);

    const vocab = (await area.get('vocab')).vocab as Record<string, unknown>;
    const exposures = Object.keys(vocab).length;
    expect(exposures).toBe(1);
    controller.stop();
  });

  test('swap spacing by level: light level swaps only first cue in gap window', async () => {
    const adapter = new FakeAdapter('v1', 500);
    const { controller } = createTestController(adapter, { level: 'light' });
    await controller.ready;

    adapter.deliverCaptions([
      { start: 0, end: 1000, text: 'water' },
      { start: 5000, end: 6000, text: 'good' },
      { start: 24_000, end: 26_000, text: 'good' },
    ]);

    controller.tick(500);
    expect(controller.getSwapsThisVideo()).toBe(1);

    for (let t = 600; t <= 5500; t += 100) {
      adapter.timeMs = t;
      controller.tick(t);
    }
    expect(controller.getSwapsThisVideo()).toBe(1);

    for (let t = 5600; t <= 25_000; t += 100) {
      adapter.timeMs = t;
      controller.tick(t);
    }
    expect(controller.getSwapsThisVideo()).toBe(2);
    controller.stop();
  });

  test('answers status requests', async () => {
    const adapter = new FakeAdapter('v-status', 0);
    let messageHandler:
      | ((
          request: unknown,
          sendResponse: (reply: StatusReply) => void,
        ) => boolean)
      | undefined;

    const area = memoryStorage({ settings: defaultSettings, vocab: {} });
    const store = createStore(area);
    const ctl = createSprinkleController({
      adapter,
      store,
      loadPack: async () => pack,
      installMessageListener: (handler) => {
        messageHandler = handler;
        return () => {};
      },
    });
    await ctl.ready;

    let reply: StatusReply | undefined;
    const handled = messageHandler?.({ type: 'sprinkle:status' }, (r) => {
      reply = r;
    });
    expect(handled).toBe(true);
    expect(reply?.videoId).toBe('v-status');
    ctl.stop();
  });
});