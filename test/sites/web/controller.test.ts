import { describe, expect, test, vi } from 'vitest';
import { CONFIG } from '../../../src/core/config';
import { createSprinkleSession, type SprinkleSession } from '../../../src/core/session';
import { createStore, type StorageArea } from '../../../src/core/storage/store';
import type { CompiledPack, Settings, StatusReply } from '../../../src/core/types';
import * as planner from '../../../src/sites/web/planner';
import {
  buildTextStatusReply,
  computeTextPageStatus,
  createWebController,
  originPatternFromPageUrl,
} from '../../../src/sites/web/controller';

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
    'river.n': {
      concept: 'river.n',
      roman: 'nadi',
      native: 'ನದಿ',
      confidence: 'verified-2-sources',
      sources: ['test'],
      english: 'river',
      forms: ['river', 'rivers'],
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

function mockSession(settings: Settings, overrides: Partial<SprinkleSession> = {}): SprinkleSession {
  return {
    ready: Promise.resolve(),
    stop: () => {},
    getSettings: () => settings,
    getVocab: () => ({}),
    getBasePack: () => pack,
    getActivePack: () => pack,
    getEnglishConcepts: () => ({}),
    getFormIndex: () => new Map(),
    canIntroduceNew: () => true,
    recordSwapExposure: () => {},
    recordVocabHover: () => {},
    ingestCapture: async () => ({ ok: false, errors: ['mock'] }),
    recordCueSightings: () => {},
    ...overrides,
  };
}

describe('web controller helpers', () => {
  test('originPatternFromPageUrl builds host pattern', () => {
    expect(originPatternFromPageUrl('https://medium.com/post')).toBe('https://medium.com/*');
  });

  test('computeTextPageStatus covers popup states', () => {
    expect(computeTextPageStatus({ enabled: false, english: true, blockCount: 3 })).toBe('off');
    expect(computeTextPageStatus({ enabled: true, english: false, blockCount: 3 })).toBe(
      'not-english',
    );
    expect(computeTextPageStatus({ enabled: true, english: true, blockCount: 0 })).toBe(
      'no-content',
    );
    expect(computeTextPageStatus({ enabled: true, english: true, blockCount: 2 })).toBe('active');
  });

  test('buildTextStatusReply includes text surface fields', () => {
    const reply = buildTextStatusReply({
      textStatus: 'active',
      swapsThisPage: 4,
      wordsOnPage: 400,
    });
    expect(reply).toMatchObject({
      surface: 'text',
      textStatus: 'active',
      swapsThisPage: 4,
      wordsOnPage: 400,
      videoId: null,
      swapsThisVideo: 0,
    } satisfies Partial<StatusReply>);
  });
});

describe('createWebController', () => {
  test('status handler returns text StatusReply', async () => {
    const settings: Settings = {
      ...CONFIG.DEFAULT_SETTINGS,
      textSites: ['https://example.com/*'],
    };
    const session = mockSession(settings);
    let handler:
      | ((request: unknown, sendResponse: (reply: StatusReply) => void) => boolean)
      | undefined;

    document.documentElement.lang = 'en';
    document.body.innerHTML = `
      <article>
        <p>The river was cold and deep today for swimmers.</p>
      </article>
    `;

    const controller = createWebController({
      store: createStore(memoryStorage({ settings })),
      loadPack: async () => pack,
      session,
      isOriginGranted: async () => true,
      installMessageListener: (h) => {
        handler = h as typeof handler;
        return () => {};
      },
      createNearViewportObserver: () =>
        ({
          observe: () => {},
          unobserve: () => {},
          disconnect: () => {},
        }) as unknown as IntersectionObserver,
      createExposureObserver: () =>
        ({
          observe: () => {},
          unobserve: () => {},
          disconnect: () => {},
        }) as unknown as IntersectionObserver,
    });

    await controller.ready;

    let reply: StatusReply | undefined;
    const handled = handler?.(
      { type: 'sprinkle:status', surface: 'text' },
      (r) => {
        reply = r;
      },
    );

    expect(handled).toBe(true);
    expect(reply?.surface).toBe('text');
    expect(reply?.textStatus).toBe('active');

    controller.stop();
  });

  test('lazy plan does not run for blocks outside the near-viewport observer', async () => {
    const planSpy = vi.spyOn(planner, 'planBlockText');
    planSpy.mockClear();

    const settings: Settings = {
      ...CONFIG.DEFAULT_SETTINGS,
      enabled: true,
      level: 'heavy',
      textSites: ['https://example.com/*'],
    };
    const session = mockSession(settings);

    document.documentElement.lang = 'en';
    document.body.innerHTML = `
      <article>
        <p id="far">The river was cold and deep today for swimmers.</p>
      </article>
    `;

    createWebController({
      store: createStore(memoryStorage({ settings })),
      loadPack: async () => pack,
      session,
      isOriginGranted: async () => true,
      installMessageListener: () => () => {},
      createNearViewportObserver: () =>
        ({
          observe: () => {},
          unobserve: () => {},
          disconnect: () => {},
        }) as unknown as IntersectionObserver,
      createExposureObserver: () =>
        ({
          observe: () => {},
          unobserve: () => {},
          disconnect: () => {},
        }) as unknown as IntersectionObserver,
    });

    await new Promise((r) => setTimeout(r, 0));

    expect(planSpy).not.toHaveBeenCalled();

    planSpy.mockRestore();
  });

  test('planBlockForTest invokes planner for a block', () => {
    const planSpy = vi.spyOn(planner, 'planBlockText');

    const settings: Settings = { ...CONFIG.DEFAULT_SETTINGS, level: 'heavy' };
    const session = mockSession(settings);
    const block = document.createElement('p');
    block.textContent = 'The river was cold and deep today for swimmers.';

    const controller = createWebController({
      store: createStore(memoryStorage()),
      loadPack: async () => pack,
      session,
      isOriginGranted: async () => true,
      installMessageListener: () => () => {},
      createNearViewportObserver: () =>
        ({
          observe: () => {},
          unobserve: () => {},
          disconnect: () => {},
        }) as unknown as IntersectionObserver,
      createExposureObserver: () =>
        ({
          observe: () => {},
          unobserve: () => {},
          disconnect: () => {},
        }) as unknown as IntersectionObserver,
    });

    controller.planBlockForTest(block);
    expect(planSpy).toHaveBeenCalled();
    planSpy.mockRestore();
    controller.stop();
  });
});