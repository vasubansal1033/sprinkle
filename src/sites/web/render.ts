import type { ConceptId } from '../../core/types';

export interface RenderSwap {
  start: number;
  end: number;
  display: string;
  english: string;
  concept: ConceptId;
}

export interface ApplyBlockSwapsOptions {
  accentColor?: string;
  onSpanCreated?: (span: HTMLSpanElement, swap: RenderSwap) => void;
}

interface BlockMemo {
  signature: string;
}

const blockMemo = new WeakMap<Element, BlockMemo>();

const SKIP_TEXT_PARENT =
  'script, style, textarea, input, select, [contenteditable], .sprinkle-sr-en';

function swapSignature(swaps: RenderSwap[]): string {
  return swaps
    .map((swap) => `${swap.start}:${swap.end}:${swap.concept}:${swap.display}`)
    .join('|');
}

function collectTextSegments(block: Element): { node: Text; start: number; end: number }[] {
  const segments: { node: Text; start: number; end: number }[] = [];
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  let offset = 0;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const node = n as Text;
    const parent = node.parentElement;
    if (!parent || parent.closest(SKIP_TEXT_PARENT)) {
      continue;
    }
    if (parent.classList.contains('sprinkle-word')) {
      continue;
    }
    const len = node.data.length;
    if (len > 0) {
      segments.push({ node, start: offset, end: offset + len });
      offset += len;
    }
  }
  return segments;
}

function parseRgb(color: string): [number, number, number] | null {
  const m = color.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (!m) {
    return null;
  }
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** Pick dotted underline accent from block background luminance (WEB_TEXT §7). */
export function accentColorForBlock(block: Element, doc: Document = document): string {
  const view = doc.defaultView;
  if (!view) {
    return '#d97706';
  }
  let el: Element | null = block;
  let rgb: [number, number, number] | null = null;
  while (el) {
    const bg = view.getComputedStyle(el).backgroundColor;
    rgb = parseRgb(bg);
    if (rgb && (rgb[0] !== 0 || rgb[1] !== 0 || rgb[2] !== 0) && bg !== 'rgba(0, 0, 0, 0)') {
      break;
    }
    el = el.parentElement;
  }
  if (!rgb) {
    return '#d97706';
  }
  const [r, g, b] = rgb;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#d97706' : '#fbbf24';
}

function createSwapSpan(
  swap: RenderSwap,
  accentColor: string,
  doc: Document,
): HTMLSpanElement {
  const span = doc.createElement('span');
  span.className = 'sprinkle-word';
  span.setAttribute('data-sprinkle-en', swap.english);
  span.setAttribute('data-sprinkle-concept', swap.concept);
  span.setAttribute('lang', 'kn-Latn');
  span.style.setProperty('--sprinkle-accent', accentColor);

  const display = doc.createElement('span');
  display.className = 'sprinkle-word-display';
  display.setAttribute('aria-hidden', 'true');
  display.appendChild(doc.createTextNode(swap.display));
  span.appendChild(display);

  const sr = doc.createElement('span');
  sr.className = 'sprinkle-sr-en';
  sr.appendChild(doc.createTextNode(swap.english));
  span.appendChild(sr);

  return span;
}

function applyOneSwap(
  block: Element,
  swap: RenderSwap,
  accentColor: string,
  doc: Document,
  onSpanCreated?: ApplyBlockSwapsOptions['onSpanCreated'],
): void {
  const segments = collectTextSegments(block);
  const seg = segments.find((s) => swap.start >= s.start && swap.end <= s.end);
  if (!seg) {
    return;
  }
  const localStart = swap.start - seg.start;
  const localEnd = swap.end - seg.start;
  const node = seg.node;
  const full = node.data;
  const before = full.slice(0, localStart);
  const after = full.slice(localEnd);
  const parent = node.parentNode;
  if (!parent) {
    return;
  }

  const span = createSwapSpan(swap, accentColor, doc);
  onSpanCreated?.(span, swap);

  if (before) {
    parent.insertBefore(doc.createTextNode(before), node);
  }
  parent.insertBefore(span, node);
  if (after) {
    node.data = after;
  } else {
    parent.removeChild(node);
  }
}

export function applyBlockSwaps(
  block: Element,
  swaps: RenderSwap[],
  options: ApplyBlockSwapsOptions = {},
): void {
  const signature = swapSignature(swaps);
  const memo = blockMemo.get(block);
  if (memo?.signature === signature && block.querySelector('span.sprinkle-word')) {
    return;
  }

  restoreBlock(block);
  if (swaps.length === 0) {
    blockMemo.set(block, { signature });
    return;
  }

  const doc = block.ownerDocument;
  const accent = options.accentColor ?? accentColorForBlock(block, doc);
  const ordered = [...swaps].sort((a, b) => b.start - a.start);
  for (const swap of ordered) {
    applyOneSwap(block, swap, accent, doc, options.onSpanCreated);
  }
  blockMemo.set(block, { signature });
}

export function restoreBlock(block: Element): void {
  const spans = [...block.querySelectorAll('span.sprinkle-word')];
  for (const span of spans) {
    const english = span.getAttribute('data-sprinkle-en') ?? '';
    span.replaceWith(document.createTextNode(english));
  }
  block.normalize();
  blockMemo.delete(block);
}

export function clearBlockRenderMemo(block: Element): void {
  blockMemo.delete(block);
}

function fragmentToEnglishText(fragment: DocumentFragment): string {
  const parts: string[] = [];
  const walk = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      parts.push(node.textContent ?? '');
      return;
    }
    if (node instanceof HTMLElement && node.classList.contains('sprinkle-word')) {
      parts.push(node.getAttribute('data-sprinkle-en') ?? '');
      return;
    }
    node.childNodes.forEach(walk);
  };
  fragment.childNodes.forEach(walk);
  return parts.join('');
}

export function selectionTextForCopy(selection: Selection): string | null {
  if (selection.rangeCount === 0 || selection.isCollapsed) {
    return null;
  }
  const range = selection.getRangeAt(0);
  const fragment = range.cloneContents();
  if (!fragment.querySelector('.sprinkle-word')) {
    return null;
  }
  return fragmentToEnglishText(fragment);
}

let copyListenerDoc: Document | null = null;

export function attachCopyHandler(doc: Document = document): void {
  if (copyListenerDoc === doc) {
    return;
  }
  copyListenerDoc = doc;
  doc.addEventListener('copy', (event) => {
    const selection = doc.getSelection();
    if (!selection) {
      return;
    }
    const text = selectionTextForCopy(selection);
    if (text === null || !event.clipboardData) {
      return;
    }
    event.clipboardData.setData('text/plain', text);
    event.preventDefault();
  });
}

export function detachCopyHandler(doc: Document = document): void {
  if (copyListenerDoc !== doc) {
    return;
  }
  copyListenerDoc = null;
}