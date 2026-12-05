import { describe, expect, test } from 'vitest';
import {
  collectReadingBlocks,
  countWords,
  findReadingRoot,
  isEnglishDocument,
  isReadingBlock,
  matchesSkipSelector,
  parseHtml,
} from '../../../src/sites/web/extract';

describe('findReadingRoot', () => {
  test('prefers article over main', () => {
    const doc = parseHtml(`
      <main><p>${'word '.repeat(10)}</p></main>
      <article><p>${'word '.repeat(10)}</p></article>
    `);
    expect(findReadingRoot(doc).tagName).toBe('ARTICLE');
  });

  test('uses main or role=main before paragraph heuristic', () => {
    const doc = parseHtml(`
      <div><p>${'word '.repeat(20)}</p></div>
      <main><p>${'word '.repeat(10)}</p></main>
    `);
    expect(findReadingRoot(doc).tagName).toBe('MAIN');

    const roleMain = parseHtml(
      `<div role="main"><p>${'word '.repeat(10)}</p></div>`,
    );
    expect(findReadingRoot(roleMain).getAttribute('role')).toBe('main');
  });

  test('falls back to the element with the most paragraph text', () => {
    const doc = parseHtml(`
      <body>
        <div id="sidebar"><p>${'tiny '.repeat(3)}</p></div>
        <div id="content"><p>${'longer '.repeat(30)}</p></div>
      </body>
    `);
    const root = findReadingRoot(doc);
    expect(root.id).toBe('content');
  });
});

describe('collectReadingBlocks', () => {
  test('finds article paragraphs and skips navigation', () => {
    const doc = parseHtml(`
      <article>
        <nav><p>${'skip this navigation copy '.repeat(3)}</p></nav>
        <p>${'The river was cold and wide. '.repeat(2)}</p>
        <p>${'short'}</p>
      </article>
    `);
    const root = findReadingRoot(doc);
    const blocks = collectReadingBlocks(root);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]?.textContent).toContain('river');
    expect(matchesSkipSelector(doc.querySelector('nav')!)).toBe(true);
  });

  test('isReadingBlock requires at least eight words', () => {
    const doc = parseHtml(`<p>${'one two three four five six seven'}</p>`);
    const p = doc.querySelector('p')!;
    expect(countWords(p.textContent ?? '')).toBe(7);
    expect(isReadingBlock(p)).toBe(false);
  });
});

describe('isEnglishDocument', () => {
  test('accepts English sample with missing lang', () => {
    const doc = parseHtml(`
      <article>
        <p>
          The river was cold and we walked along the bank for an hour before we found the house.
          It was a long day and the water was still in the evening light.
        </p>
      </article>
    `);
    expect(isEnglishDocument(doc)).toBe(true);
  });

  test('rejects explicit non-English lang', () => {
    const doc = parseHtml(`<html lang="de"><body><p>${'word '.repeat(40)}</p></body></html>`);
    expect(isEnglishDocument(doc)).toBe(false);
  });
});