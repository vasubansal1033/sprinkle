import { describe, expect, test, vi } from 'vitest';
import { renderWords } from '../../src/entrypoints/popup/views/words';
import type { UserEntry } from '../../src/core/types';

const entry: UserEntry = {
  concept: 'river.n',
  english: 'river',
  forms: ['river'],
  pos: 'n',
  needsDet: false,
  roman: 'nadi',
  native: 'ನದಿ',
  confidence: 'user',
  sources: [],
  origin: 'user',
  addedAt: 1,
};

describe('my words view', () => {
  test('shows empty state', () => {
    const root = document.createElement('div');
    renderWords(root, {
      packId: 'en-kn',
      entries: {},
      onSave: async () => {},
      onToggleDisabled: async () => {},
      onDelete: async () => {},
      onBack: () => {},
    });
    expect(root.textContent).toContain('No words yet');
  });

  test('save sends edited roman and native', async () => {
    const root = document.createElement('div');
    const onSave = vi.fn().mockResolvedValue(undefined);
    renderWords(root, {
      packId: 'en-kn',
      entries: { 'river.n': entry },
      onSave,
      onToggleDisabled: async () => {},
      onDelete: async () => {},
      onBack: () => {},
    });

    const inputs = root.querySelectorAll('input[type="text"]');
    const roman = inputs[0] as HTMLInputElement;
    const native = inputs[1] as HTMLInputElement;
    roman.value = 'hole';
    native.value = '';

    const save = [...root.querySelectorAll('button')].find((b) => b.textContent === 'Save');
    save?.click();
    await Promise.resolve();

    expect(onSave).toHaveBeenCalledWith(
      'river.n',
      expect.objectContaining({ roman: 'hole', native: undefined }),
    );
  });

  test('disable toggle calls handler', async () => {
    const root = document.createElement('div');
    const onToggleDisabled = vi.fn().mockResolvedValue(undefined);
    renderWords(root, {
      packId: 'en-kn',
      entries: { 'river.n': entry },
      onSave: async () => {},
      onToggleDisabled,
      onDelete: async () => {},
      onBack: () => {},
    });

    const checkbox = root.querySelector('input[type="checkbox"]') as HTMLInputElement;
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    await Promise.resolve();

    expect(onToggleDisabled).toHaveBeenCalledWith('river.n', true);
  });

  test('delete calls handler', async () => {
    const root = document.createElement('div');
    const onDelete = vi.fn().mockResolvedValue(undefined);
    renderWords(root, {
      packId: 'en-kn',
      entries: { 'river.n': entry },
      onSave: async () => {},
      onToggleDisabled: async () => {},
      onDelete,
      onBack: () => {},
    });

    const del = [...root.querySelectorAll('button')].find((b) => b.textContent === 'Delete');
    del?.click();
    await Promise.resolve();

    expect(onDelete).toHaveBeenCalledWith('river.n');
  });
});