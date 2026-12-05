/** Subtrees that must not be scanned for reading blocks (WEB_TEXT §2). */
export const SKIP_SELECTORS =
  'nav, header, footer, aside, form, button, label, code, pre, kbd, samp, script, style, textarea, input, select, [contenteditable], [aria-hidden="true"], [hidden]';

const BLOCK_TAGS = new Set(['P', 'LI', 'BLOCKQUOTE', 'DD', 'FIGCAPTION']);

export const MIN_WORDS_IN_BLOCK = 8;

const ENGLISH_STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'but',
  'by',
  'for',
  'from',
  'had',
  'has',
  'have',
  'he',
  'her',
  'his',
  'i',
  'in',
  'is',
  'it',
  'its',
  'not',
  'of',
  'on',
  'or',
  'she',
  'that',
  'the',
  'their',
  'they',
  'this',
  'to',
  'was',
  'we',
  'were',
  'with',
  'you',
]);

const WORD_RE = /\b[A-Za-z']+\b/g;

export function countWords(text: string): number {
  return text.match(WORD_RE)?.length ?? 0;
}

export function matchesSkipSelector(element: Element): boolean {
  if (element.matches(SKIP_SELECTORS)) {
    return true;
  }
  if (element.closest('.sprinkle-word, .sprinkle-root, [class*="sprinkle-"]')) {
    return true;
  }
  return element.closest(SKIP_SELECTORS) !== null;
}

export function findReadingRoot(doc: Document): Element {
  const selectors = ['article', 'main', '[role="main"]'];
  for (const selector of selectors) {
    const el = doc.querySelector(selector);
    if (el instanceof Element) {
      return el;
    }
  }

  const body = doc.body;
  if (!body) {
    throw new Error('Document has no body');
  }

  let best: Element = body;
  let bestScore = 0;
  for (const el of body.querySelectorAll('*')) {
    if (!(el instanceof HTMLElement)) {
      continue;
    }
    let score = 0;
    for (const p of el.querySelectorAll('p')) {
      score += countWords(p.textContent ?? '');
    }
    if (score > bestScore) {
      bestScore = score;
      best = el;
    }
  }

  return bestScore > 0 ? best : body;
}

export function isReadingBlock(element: Element): boolean {
  if (!BLOCK_TAGS.has(element.tagName)) {
    return false;
  }
  if (matchesSkipSelector(element)) {
    return false;
  }
  return countWords(element.textContent ?? '') >= MIN_WORDS_IN_BLOCK;
}

export function collectReadingBlocks(readingRoot: Element): Element[] {
  const blocks: Element[] = [];
  const walker = readingRoot.ownerDocument.createTreeWalker(
    readingRoot,
    NodeFilter.SHOW_ELEMENT,
  );

  let node = walker.currentNode as Element | null;
  while (node) {
    if (node instanceof Element && isReadingBlock(node)) {
      blocks.push(node);
    }
    node = walker.nextNode() as Element | null;
  }

  return blocks;
}

export function sampleTextFromRoot(root: Element, maxWords: number): string {
  const parts: string[] = [];
  let words = 0;
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let textNode = walker.nextNode();
  while (textNode && words < maxWords) {
    const chunk = textNode.textContent ?? '';
    if (chunk.trim()) {
      parts.push(chunk);
      words += countWords(chunk);
    }
    textNode = walker.nextNode();
  }
  return parts.join(' ');
}

export function englishStopWordRatio(text: string): number {
  const words = text.match(WORD_RE);
  if (!words || words.length === 0) {
    return 0;
  }
  let stops = 0;
  for (const w of words) {
    if (ENGLISH_STOP_WORDS.has(w.toLowerCase())) {
      stops++;
    }
  }
  return stops / words.length;
}

/** True when {@html lang} is English or missing and the sample looks like English. */
export function isEnglishDocument(doc: Document): boolean {
  const lang = (doc.documentElement.lang ?? '').trim().toLowerCase();
  if (lang && !lang.startsWith('en')) {
    return false;
  }
  const root = findReadingRoot(doc);
  const sample = sampleTextFromRoot(root, 300);
  return englishStopWordRatio(sample) >= 0.15;
}

export function parseHtml(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}