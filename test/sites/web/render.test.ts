import { describe, expect, test, vi } from 'vitest';
import {
  applyBlockSwaps,
  attachCopyHandler,
  restoreBlock,
  selectionTextForCopy,
} from '../../../src/sites/web/render';

describe('web render', () => {
  test('split and restore round trip restores original text', () => {
    const block = document.createElement('p');
    block.textContent = 'The river was cold.';
    document.body.appendChild(block);

    applyBlockSwaps(block, [
      {
        start: 4,
        end: 9,
        display: 'nadi',
        english: 'river',
        concept: 'river.n',
      },
    ]);

    expect(block.textContent).toContain('nadi');
    expect(block.querySelector('span.sprinkle-word')).not.toBeNull();

    restoreBlock(block);
    expect(block.textContent).toBe('The river was cold.');
    expect(block.querySelector('span.sprinkle-word')).toBeNull();

    block.remove();
  });

  test('copy listener pastes English for swapped spans in the selection', () => {
    const block = document.createElement('p');
    block.textContent = 'The river was cold.';
    document.body.appendChild(block);
    attachCopyHandler(document);

    applyBlockSwaps(block, [
      {
        start: 4,
        end: 9,
        display: 'nadi',
        english: 'river',
        concept: 'river.n',
      },
    ]);

    const span = block.querySelector('span.sprinkle-word');
    expect(span).not.toBeNull();

    const range = document.createRange();
    range.selectNodeContents(block);
    const selection = document.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);

    const clipboard = new DataTransfer();
    const onCopy = vi.fn((event: ClipboardEvent) => {
      const text = selectionTextForCopy(selection!);
      if (text !== null && event.clipboardData) {
        event.clipboardData.setData('text/plain', text);
        event.preventDefault();
      }
    });
    document.addEventListener('copy', onCopy);
    document.dispatchEvent(
      new ClipboardEvent('copy', {
        bubbles: true,
        cancelable: true,
        clipboardData: clipboard,
      }),
    );
    document.removeEventListener('copy', onCopy);

    expect(onCopy).toHaveBeenCalled();
    expect(clipboard.getData('text/plain')).toBe('The river was cold.');

    attachCopyHandler(document);
    const handlerClipboard = new DataTransfer();
    document.dispatchEvent(
      new ClipboardEvent('copy', {
        bubbles: true,
        cancelable: true,
        clipboardData: handlerClipboard,
      }),
    );
    expect(handlerClipboard.getData('text/plain')).toBe('The river was cold.');

    block.remove();
  });

  test('swap span keeps english in data attribute, lang, and a11y twin', () => {
    const block = document.createElement('p');
    block.textContent = 'Along the bank.';
    document.body.appendChild(block);

    applyBlockSwaps(block, [
      {
        start: 10,
        end: 14,
        display: 'teer',
        english: 'bank',
        concept: 'bank.n.river',
      },
    ]);

    const span = block.querySelector('span.sprinkle-word') as HTMLSpanElement;
    expect(span.getAttribute('data-sprinkle-en')).toBe('bank');
    expect(span.getAttribute('lang')).toBe('kn-Latn');

    const display = span.querySelector('.sprinkle-word-display');
    expect(display?.getAttribute('aria-hidden')).toBe('true');
    expect(display?.textContent).toBe('teer');

    const sr = span.querySelector('.sprinkle-sr-en');
    expect(sr?.textContent).toBe('bank');

    block.remove();
  });
});