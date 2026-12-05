import { enAdapter } from '../../adapters/source/en';
import { getTargetAdapter } from '../../adapters/target/registry';
import { CONFIG } from '../../core/config';
import { buildFormIndex } from '../../core/engine/select';
import { normaliseEnglish } from '../../core/ingest/normalise';
import { resolveConcept } from '../../core/ingest/resolve';
import {
  createSprinkleSession,
  type ConceptsLoader,
  type PackLoader,
  type SprinkleSession,
} from '../../core/session';
import type { Store } from '../../core/storage/store';
import type {
  ConceptId,
  Cue,
  PackId,
  SourceAdapter,
  StatusReply,
  StatusRequest,
  TargetAdapter,
  TextPageStatus,
  VocabKey,
} from '../../core/types';
import {
  collectReadingBlocks,
  countWords,
  findReadingRoot,
  isEnglishDocument,
} from './extract';
import { planBlockText, splitSentences } from './planner';
import {
  applyBlockSwaps,
  attachCopyHandler,
  clearBlockRenderMemo,
  detachCopyHandler,
  restoreBlock,
  type RenderSwap,
} from './render';
import { createWebTooltipHost, type WebTooltipHost } from './tooltip';

export type { PackLoader, ConceptsLoader };

const NEAR_VIEWPORT_ROOT_MARGIN = '1000px';
const MUTATION_DEBOUNCE_MS = 300;
const EXPOSURE_VISIBLE_RATIO = 0.5;
const EXPOSURE_VISIBLE_MS = 1000;

export function originPatternFromPageUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return `${parsed.protocol}//${parsed.hostname}/*`;
  } catch {
    return null;
  }
}

export async function isTextOriginGranted(
  href: string,
  textSites: string[],
): Promise<boolean> {
  const pattern = originPatternFromPageUrl(href);
  if (!pattern || !textSites.includes(pattern)) {
    return false;
  }
  const chromeRef = (globalThis as {
    chrome?: { permissions?: { contains: (d: { origins: string[] }) => Promise<boolean> } };
  }).chrome;
  if (chromeRef?.permissions?.contains) {
    return chromeRef.permissions.contains({ origins: [pattern] });
  }
  return true;
}

export function computeTextPageStatus(input: {
  enabled: boolean;
  english: boolean;
  blockCount: number;
}): TextPageStatus {
  if (!input.enabled) {
    return 'off';
  }
  if (!input.english) {
    return 'not-english';
  }
  if (input.blockCount === 0) {
    return 'no-content';
  }
  return 'active';
}

export function buildTextStatusReply(input: {
  textStatus: TextPageStatus;
  swapsThisPage: number;
  wordsOnPage: number;
}): StatusReply {
  return {
    videoId: null,
    captureStatus: 'pending',
    swapsThisVideo: 0,
    surface: 'text',
    textStatus: input.textStatus,
    swapsThisPage: input.swapsThisPage,
    wordsOnPage: input.wordsOnPage,
  };
}

export interface WebControllerOptions {
  store: Store;
  loadPack: PackLoader;
  loadConcepts?: ConceptsLoader;
  session?: SprinkleSession;
  doc?: Document;
  source?: SourceAdapter;
  target?: TargetAdapter;
  now?: () => number;
  installMessageListener?: (
    handler: (request: unknown, sendResponse: (reply: StatusReply | { ok?: boolean }) => void) => boolean,
  ) => () => void;
  isOriginGranted?: (href: string, textSites: string[]) => Promise<boolean>;
  createNearViewportObserver?: (
    callback: IntersectionObserverCallback,
    options: IntersectionObserverInit,
  ) => IntersectionObserver;
  createExposureObserver?: (
    callback: IntersectionObserverCallback,
    options: IntersectionObserverInit,
  ) => IntersectionObserver;
}

function defaultMessageListener(
  handler: (request: unknown, sendResponse: (reply: StatusReply | { ok?: boolean }) => void) => boolean,
): () => void {
  const chromeRef = (globalThis as {
    chrome?: { runtime: { onMessage: { addListener: Function; removeListener: Function } } };
  }).chrome;
  if (!chromeRef?.runtime?.onMessage) {
    return () => {};
  }
  const listener = (
    request: unknown,
    _sender: unknown,
    sendResponse: (reply: StatusReply | { ok?: boolean }) => void,
  ): boolean => handler(request, sendResponse);
  chromeRef.runtime.onMessage.addListener(listener);
  return () => chromeRef.runtime.onMessage.removeListener(listener);
}

function vocabKey(packId: PackId, concept: ConceptId): VocabKey {
  return `${packId}:${concept}`;
}

function sentenceForWord(wordStart: number, blockText: string): string {
  for (const span of splitSentences(blockText)) {
    const end = span.start + span.text.length;
    if (wordStart >= span.start && wordStart < end) {
      return span.text;
    }
  }
  return blockText.trim();
}

export interface WebController {
  ready: Promise<void>;
  stop(): void;
  getStatusReply(): StatusReply;
  /** Exposed for tests: plan a single block as if it entered the near-viewport observer. */
  planBlockForTest(block: Element): void;
}

export function createWebController(options: WebControllerOptions): WebController {
  const doc = options.doc ?? document;
  const source = options.source ?? enAdapter;
  const now = options.now ?? (() => Date.now());
  const installMessageListener = options.installMessageListener ?? defaultMessageListener;
  const isOriginGranted = options.isOriginGranted ?? isTextOriginGranted;
  const createNearViewportObserver =
    options.createNearViewportObserver ??
    ((cb, opts) => new IntersectionObserver(cb, opts));
  const createExposureObserver =
    options.createExposureObserver ??
    ((cb, opts) => new IntersectionObserver(cb, opts));

  let stopped = false;
  let showOriginal = false;
  let swapsThisPage = 0;
  let wordsSinceLastSwap: number = CONFIG.TEXT_GAP_WORDS.medium;
  const conceptSwapCount: Record<ConceptId, number> = {};
  const observedBlocks = new Set<Element>();
  const plannedBlocks = new WeakMap<Element, true>();
  let readingBlocks: Element[] = [];
  let wordsOnPage = 0;
  let textStatus: TextPageStatus = 'off';
  let mutationTimer: ReturnType<typeof setTimeout> | null = null;

  const tooltip: WebTooltipHost = createWebTooltipHost(doc);
  attachCopyHandler(doc);

  let session: SprinkleSession;
  if (options.session) {
    session = options.session;
  } else {
    session = createSprinkleSession({
      store: options.store,
      loadPack: options.loadPack,
      loadConcepts: options.loadConcepts,
      onPackDataChange: () => {
        resetPageSwaps();
        refreshBlocks();
      },
    });
  }

  const exposureTimers = new WeakMap<Element, ReturnType<typeof setTimeout>>();

  const exposureObserver = createExposureObserver(
    (entries) => {
      for (const entry of entries) {
        const span = entry.target;
        if (!(span instanceof HTMLSpanElement) || !span.classList.contains('sprinkle-word')) {
          continue;
        }
        if (entry.intersectionRatio >= EXPOSURE_VISIBLE_RATIO) {
          if (!exposureTimers.has(span)) {
            const timer = setTimeout(() => {
              exposureTimers.delete(span);
              const concept = span.getAttribute('data-sprinkle-concept');
              const settings = session.getSettings();
              if (concept) {
                session.recordSwapExposure(vocabKey(settings.packId, concept), now());
              }
              exposureObserver.unobserve(span);
            }, EXPOSURE_VISIBLE_MS);
            exposureTimers.set(span, timer);
          }
        } else {
          const existing = exposureTimers.get(span);
          if (existing) {
            clearTimeout(existing);
            exposureTimers.delete(span);
          }
        }
      }
    },
    { threshold: [0, EXPOSURE_VISIBLE_RATIO, 1] },
  );

  const nearViewportObserver = createNearViewportObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) {
        continue;
      }
      const block = entry.target;
      if (block instanceof Element) {
        planAndRenderBlock(block);
      }
    }
  }, { root: null, rootMargin: NEAR_VIEWPORT_ROOT_MARGIN, threshold: 0 });

  function blocksNearViewport(): Element[] {
    const margin = 1000;
    const viewH = doc.defaultView?.innerHeight ?? 800;
    return readingBlocks.filter((block) => {
      const rect = block.getBoundingClientRect();
      return rect.top < viewH + margin && rect.bottom > -margin;
    });
  }

  const mutationObserver = new MutationObserver(() => {
    if (mutationTimer) {
      clearTimeout(mutationTimer);
    }
    mutationTimer = setTimeout(() => {
      mutationTimer = null;
      refreshBlocks();
      clearPlannedState();
      for (const block of readingBlocks) {
        restoreBlock(block);
        clearBlockRenderMemo(block);
      }
      for (const block of blocksNearViewport()) {
        planAndRenderBlock(block);
      }
    }, MUTATION_DEBOUNCE_MS);
  });

  function targetAdapter(): TargetAdapter {
    const pack = session.getActivePack();
    const code = pack?.meta.target ?? 'kn';
    return options.target ?? getTargetAdapter(code);
  }

  function refreshStatus(): void {
    const settings = session.getSettings();
    const english = isEnglishDocument(doc);
    textStatus = computeTextPageStatus({
      enabled: settings.enabled,
      english,
      blockCount: readingBlocks.length,
    });
  }

  function resetPageSwaps(): void {
    for (const block of readingBlocks) {
      restoreBlock(block);
      clearBlockRenderMemo(block);
    }
    swapsThisPage = 0;
    wordsSinceLastSwap = CONFIG.TEXT_GAP_WORDS[session.getSettings().level];
    for (const key of Object.keys(conceptSwapCount)) {
      delete conceptSwapCount[key];
    }
    for (const block of readingBlocks) {
      plannedBlocks.delete(block);
    }
  }

  function clearPlannedState(): void {
    for (const block of readingBlocks) {
      plannedBlocks.delete(block);
    }
  }

  function countWordsOnPage(): number {
    let total = 0;
    for (const block of readingBlocks) {
      total += countWords(block.textContent ?? '');
    }
    return total;
  }

  function observeBlock(block: Element): void {
    if (observedBlocks.has(block)) {
      return;
    }
    observedBlocks.add(block);
    nearViewportObserver.observe(block);
  }

  function refreshBlocks(): void {
    if (stopped || showOriginal) {
      return;
    }
    const settings = session.getSettings();
    if (!settings.enabled) {
      readingBlocks = [];
      wordsOnPage = 0;
      refreshStatus();
      return;
    }

    const root = findReadingRoot(doc);
    readingBlocks = collectReadingBlocks(root);
    wordsOnPage = countWordsOnPage();
    refreshStatus();

    for (const block of readingBlocks) {
      observeBlock(block);
    }
  }

  function recordWebSightings(block: Element): void {
    const text = block.textContent ?? '';
    const cues: Cue[] = splitSentences(text).map((sentence) => ({
      start: 0,
      end: 0,
      text: sentence.text,
    }));
    if (cues.length > 0) {
      session.recordCueSightings(cues, source);
    }
  }

  function planAndRenderBlock(block: Element): void {
    if (stopped || showOriginal || plannedBlocks.has(block)) {
      return;
    }
    const settings = session.getSettings();
    const pack = session.getActivePack();
    if (!settings.enabled || !pack) {
      return;
    }

    const blockText = block.textContent ?? '';
    const index = buildFormIndex(pack);
    const at = now();
    const result = planBlockText(blockText, {
      level: settings.level,
      wordsSinceLastSwap,
      conceptSwapCount,
      ctx: {
        pack,
        index,
        vocab: session.getVocab(),
        packId: settings.packId,
        now: at,
        canIntroduce: session.canIntroduceNew(at),
        source,
      },
    });
    wordsSinceLastSwap = result.wordsSinceLastSwap;
    Object.assign(conceptSwapCount, result.conceptSwapCount);

    recordWebSightings(block);

    if (result.plan.swaps.length === 0) {
      plannedBlocks.set(block, true);
      return;
    }

    const target = targetAdapter();
    const renderSwaps: RenderSwap[] = result.plan.swaps.map((swap) => {
      const entry = pack.entries[swap.concept];
      const display = entry ? target.display(entry) : swap.english;
      return {
        start: swap.start,
        end: swap.end,
        display,
        english: swap.english,
        concept: swap.concept,
      };
    });

    applyBlockSwaps(block, renderSwaps, {
      onSpanCreated: (span, swap) => {
        swapsThisPage += 1;
        const entry = pack.entries[swap.concept];
        const settingsNow = session.getSettings();
        const key = vocabKey(settingsNow.packId, swap.concept);
        tooltip.bindSwapSpan(
          span,
          { english: swap.english, pronHint: entry?.pronHint },
          {
            onFirstHover: () => session.recordVocabHover(key),
            onAdd: () => {
              const sentence = sentenceForWord(swap.start, blockText);
              const normalised = normaliseEnglish(swap.english, source);
              const resolved = resolveConcept(
                normalised.lemma,
                normalised.candidates,
                session.getEnglishConcepts(),
              );
              tooltip.mountAddForm({
                prefill: { english: normalised.lemma, pos: resolved.pos },
                onDismiss: () => {},
                onSubmit: async (values) => {
                  const result = await session.ingestCapture({
                    englishText: values.english,
                    roman: values.roman,
                    native: values.native.trim() || undefined,
                    pos: values.pos,
                    origin: 'user',
                    context: { url: doc.location.href, text: sentence },
                  });
                  if (!result.ok) {
                    return { ok: false, errors: result.errors };
                  }
                  return { ok: true };
                },
              });
            },
            onKnew: () => {
              const vocab = session.getVocab();
              const entryV = vocab[key];
              if (entryV) {
                entryV.known = true;
                entryV.exp = CONFIG.KNOWN_AT;
              }
              session.recordVocabHover(key);
            },
          },
        );
        exposureObserver.observe(span);
      },
    });

    plannedBlocks.set(block, true);
  }

  function getStatusReply(): StatusReply {
    refreshStatus();
    return buildTextStatusReply({
      textStatus,
      swapsThisPage,
      wordsOnPage,
    });
  }

  const unsubMessage = installMessageListener((request, sendResponse) => {
    const raw = request as { type?: string; surface?: string; showOriginal?: boolean };
    if (raw?.type === 'sprinkle:show-original') {
      showOriginal = Boolean(raw.showOriginal);
      if (showOriginal) {
        for (const block of readingBlocks) {
          restoreBlock(block);
          clearBlockRenderMemo(block);
        }
      } else {
        clearPlannedState();
        for (const block of readingBlocks) {
          planAndRenderBlock(block);
        }
      }
      sendResponse({ ok: true });
      return true;
    }
    const req = request as Partial<StatusRequest>;
    if (req?.type !== 'sprinkle:status') {
      return false;
    }
    if (req.surface === 'video') {
      return false;
    }
    sendResponse(getStatusReply());
    return true;
  });

  const ready = session.ready.then(async () => {
    if (stopped) {
      return;
    }
    const settings = session.getSettings();
    wordsSinceLastSwap = CONFIG.TEXT_GAP_WORDS[settings.level];
    const granted = await isOriginGranted(doc.location.href, settings.textSites);
    if (!granted) {
      return;
    }
    refreshBlocks();
    mutationObserver.observe(doc.body, { childList: true, subtree: true });
  });

  return {
    ready,
    stop() {
      stopped = true;
      if (mutationTimer) {
        clearTimeout(mutationTimer);
      }
      mutationObserver.disconnect();
      nearViewportObserver.disconnect();
      exposureObserver.disconnect();
      unsubMessage();
      tooltip.dismissSelectionChip();
      tooltip.hideTooltip();
      detachCopyHandler(doc);
      session.stop();
    },
    getStatusReply,
    planBlockForTest(block: Element) {
      planAndRenderBlock(block);
    },
  };
}