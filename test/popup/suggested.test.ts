import { describe, expect, test, vi } from 'vitest';
import { createStore, type StorageArea } from '../../src/core/storage/store';
import {
  formatSightingLine,
  mountSuggestedAddForm,
  renderSuggested,
} from '../../src/entrypoints/popup/views/suggested';
import type { CompiledPack } from '../../src/core/types';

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
  entries: {},
};

function memoryStorage(): StorageArea {
  const bag: Record<string, unknown> = {
    settings: {
      enabled: true,
      packId: 'en-kn',
      level: 'medium',
      newPerDay: 10,
      includeUnverified: true,
      pausedVideoIds: [],
      onboarded: true,
    },
  };
  return {
    async get(keys) {
      if (typeof keys === 'string') {
        return { [keys]: bag[keys] };
      }
      return { ...bag };
    },
    async set(items) {
      Object.assign(bag, items);
    },
  };
}

describe('suggested view', () => {
  test('shows empty state', () => {
    const root = document.createElement('div');
    renderSuggested(root, {
      suggestions: [],
      now: () => 0,
      onBack: () => {},
      onAdd: () => {},
    });
    expect(root.textContent).toContain('No suggestions yet');
  });

  test('format uses week label for recent sightings', () => {
    const now = 1_000_000;
    const line = formatSightingLine('onion', 3, now - 1000, now);
    expect(line).toBe('You heard onion 3 times this week');
  });

  test('add button opens ingest flow', async () => {
    const root = document.createElement('div');
    const ingestWordFn = vi.fn().mockResolvedValue({ ok: true, conceptId: 'u.onion.n' });
    const store = createStore(memoryStorage());

    renderSuggested(root, {
      suggestions: [
        {
          lemma: 'onion',
          count: 4,
          lastSeen: 1,
          sample: 'slice the onion',
        },
      ],
      now: () => 100,
      onBack: () => {},
      onAdd: (lemma, sample, parent) => {
        mountSuggestedAddForm(parent, {
          store,
          packId: 'en-kn',
          pack,
          englishConcepts: {},
          ingestWordFn,
        }, lemma, sample);
      },
    });

    const add = [...root.querySelectorAll('button')].find((b) => b.textContent === 'Add');
    add?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    const inputs = root.querySelectorAll('input.sprinkle-add-form-input');
    expect(inputs.length).toBeGreaterThanOrEqual(2);
    const romanInput = inputs[1] as HTMLInputElement;
    romanInput.value = 'irulli';

    root.querySelector('.sprinkle-add-form-btn-primary')?.dispatchEvent(
      new MouseEvent('click', { bubbles: true }),
    );
    await Promise.resolve();
    await Promise.resolve();
    expect(ingestWordFn).toHaveBeenCalledWith(
      store,
      'en-kn',
      pack,
      {},
      expect.objectContaining({
        englishText: 'onion',
        roman: 'irulli',
        origin: 'user',
        context: { videoId: '', cueText: 'slice the onion' },
      }),
    );
  });
});