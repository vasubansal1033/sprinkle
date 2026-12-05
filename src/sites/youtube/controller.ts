import { enAdapter } from '../../adapters/source/en';
import { getTargetAdapter } from '../../adapters/target/registry';
import { CONFIG } from '../../core/config';
import { chooseSwap } from '../../core/engine/select';
import type { IngestCapture } from '../../core/ingest/ingest';
import { normaliseEnglish } from '../../core/ingest/normalise';
import { resolveConcept, type EnglishConcepts } from '../../core/ingest/resolve';
import {
  createSprinkleSession,
  type ConceptsLoader,
  type PackLoader,
  type SprinkleSession,
} from '../../core/session';
import type { Store } from '../../core/storage/store';
import type {
  CompiledPack,
  ConceptId,
  Cue,
  PackId,
  SiteAdapter,
  SourceAdapter,
  StatusReply,
  StatusRequest,
  TargetAdapter,
  Token,
  VocabKey,
} from '../../core/types';
import {
  mountCaptionAddForm,
  type CaptionAddFormHandle,
} from './addForm';
import { renderLines, type OverlayLine } from './overlay';

export type { PackLoader, ConceptsLoader };

const packModules = import.meta.glob<CompiledPack>(
  '../../generated/packs/*.json',
  { import: 'default' },
);

export function defaultPackLoader(packId: PackId): Promise<CompiledPack | null> {
  const key = `../../generated/packs/${packId}.json`;
  const load = packModules[key];
  if (!load) {
    return Promise.resolve(null);
  }
  return load();
}

const conceptModules = import.meta.glob<EnglishConcepts>(
  '../../packs/*/concepts.json',
  { import: 'default' },
);

export function defaultConceptsLoader(sourceLang: string): Promise<EnglishConcepts> {
  const key = `../../packs/${sourceLang}/concepts.json`;
  const load = conceptModules[key];
  if (!load) {
    return Promise.resolve({});
  }
  return load();
}

const SEEK_JUMP_MS = 1500;

interface PlannedCue {
  tokens: Token[];
  swap?: {
    index: number;
    display: string;
    english: string;
    hint?: string;
    vocabKey: VocabKey;
  };
}

export interface SprinkleControllerOptions {
  adapter: SiteAdapter;
  store: Store;
  loadPack: PackLoader;
  loadConcepts?: ConceptsLoader;
  source?: SourceAdapter;
  target?: TargetAdapter;
  now?: () => number;
  session?: SprinkleSession;
  installMessageListener?: (
    handler: (request: unknown, sendResponse: (reply: StatusReply) => void) => boolean,
  ) => () => void;
}

function defaultMessageListener(
  handler: (request: unknown, sendResponse: (reply: StatusReply) => void) => boolean,
): () => void {
  const chromeRef = (globalThis as { chrome?: { runtime: { onMessage: { addListener: Function; removeListener: Function } } } })
    .chrome;
  if (!chromeRef?.runtime?.onMessage) {
    return () => {};
  }
  const listener = (
    request: unknown,
    _sender: unknown,
    sendResponse: (reply: StatusReply) => void,
  ): boolean => handler(request, sendResponse);
  chromeRef.runtime.onMessage.addListener(listener);
  return () => chromeRef.runtime.onMessage.removeListener(listener);
}

function clearSwapState(
  plans: Map<number, PlannedCue>,
  state: {
    lastSwapAt: number;
    lastRenderKey: string;
    dismissAddForm: () => void;
  },
): void {
  state.dismissAddForm();
  plans.clear();
  state.lastSwapAt = -Infinity;
  state.lastRenderKey = '';
}

export function createSprinkleController(options: SprinkleControllerOptions): {
  stop: () => void;
  ready: Promise<void>;
  /** Exposed for tests */
  tick: (timeMs: number) => void;
  getSwapsThisVideo: () => number;
} {
  const {
    adapter,
    store,
    loadPack,
    source = enAdapter,
    target: targetOverride,
    now = () => Date.now(),
    loadConcepts = defaultConceptsLoader,
    installMessageListener = defaultMessageListener,
  } = options;

  let addFormHandle: CaptionAddFormHandle | null = null;
  let addFormCueText = '';

  let cues: Cue[] = [];
  let cuesVideoId: string | null = null;
  let hasCuesForCurrent = false;

  const plans = new Map<number, PlannedCue>();
  let lastSwapAt = -Infinity;
  let lastRenderKey = '';
  let lastTimeMs: number | null = null;
  let swapsThisVideo = 0;
  let lastVideoId: string | null = null;
  let rafId = 0;
  let stopped = false;

  function dismissAddForm(): void {
    addFormHandle?.dismiss();
    addFormHandle = null;
  }

  const swapUiState = {
    get lastSwapAt() {
      return lastSwapAt;
    },
    set lastSwapAt(v: number) {
      lastSwapAt = v;
    },
    get lastRenderKey() {
      return lastRenderKey;
    },
    set lastRenderKey(v: string) {
      lastRenderKey = v;
    },
    dismissAddForm,
  };

  const session =
    options.session ??
    createSprinkleSession({
      store,
      loadPack,
      loadConcepts,
      now,
      onPackDataChange: () => {
        clearSwapState(plans, swapUiState);
      },
    });

  function resetForVideoChange(videoId: string | null): void {
    dismissAddForm();
    lastVideoId = videoId;
    plans.clear();
    lastSwapAt = -Infinity;
    lastRenderKey = '';
    lastTimeMs = null;
    swapsThisVideo = 0;
    cues = [];
    cuesVideoId = null;
    hasCuesForCurrent = false;
    adapter.hideNativeCaptions(false);
    if (videoId && isActive()) {
      adapter.ensureCaptionsOn();
    }
  }

  function openAddForm(root: HTMLElement, word: string, cueText: string): void {
    const basePack = session.getBasePack();
    if (!basePack) {
      return;
    }
    dismissAddForm();
    addFormCueText = cueText;
    const normalised = normaliseEnglish(word, source);
    const resolved = resolveConcept(
      normalised.lemma,
      normalised.candidates,
      session.getEnglishConcepts(),
    );
    const videoId = adapter.videoId() ?? '';
    const settings = session.getSettings();
    addFormHandle = mountCaptionAddForm(root, {
      prefill: { english: normalised.lemma, pos: resolved.pos },
      onDismiss: () => {
        addFormHandle = null;
      },
      onSubmit: async (values) => {
        const capture: IngestCapture = {
          englishText: values.english,
          roman: values.roman,
          native: values.native.trim() || undefined,
          pos: values.pos,
          origin: 'user',
          context: { videoId, cueText: addFormCueText },
        };
        const result = await session.ingestCapture(capture);
        if (!result.ok) {
          return { ok: false, errors: result.errors };
        }
        return { ok: true };
      },
    });
  }

  function isPaused(videoId: string | null): boolean {
    if (!videoId) {
      return false;
    }
    return session.getSettings().pausedVideoIds.includes(videoId);
  }

  function isActive(): boolean {
    const id = adapter.videoId();
    return session.getSettings().enabled && id != null && !isPaused(id);
  }

  function onCaptions(videoId: string, nextCues: Cue[]): void {
    if (videoId !== adapter.videoId()) {
      return;
    }
    cues = nextCues;
    cuesVideoId = videoId;
    hasCuesForCurrent = true;
    session.recordCueSightings(nextCues, source);
  }

  function detectSeek(timeMs: number): void {
    if (lastTimeMs == null) {
      lastTimeMs = timeMs;
      return;
    }
    const delta = Math.abs(timeMs - lastTimeMs);
    if (delta >= SEEK_JUMP_MS) {
      lastSwapAt = -Infinity;
      lastRenderKey = '';
    }
    lastTimeMs = timeMs;
  }

  function planCue(index: number, cue: Cue): PlannedCue {
    const existing = plans.get(index);
    if (existing) {
      return existing;
    }

    const tokens = source.tokenize(cue.text);
    const timestamp = now();
    const settings = session.getSettings();
    const activePack = session.getActivePack();
    const vocab = session.getVocab();
    let swap: PlannedCue['swap'];

    if (activePack && cue.start - lastSwapAt >= CONFIG.LEVEL_GAP_MS[settings.level]) {
      const canIntroduce = session.canIntroduceNew(timestamp);
      const choice = chooseSwap(tokens, {
        pack: activePack,
        index: session.getFormIndex(),
        vocab,
        packId: settings.packId,
        now: timestamp,
        canIntroduce,
        source,
      });
      if (choice) {
        const entry = activePack.entries[choice.concept];
        if (entry) {
          const vocabKey = `${settings.packId}:${choice.concept}` as VocabKey;
          session.recordSwapExposure(vocabKey, timestamp);
          lastSwapAt = cue.start;
          swapsThisVideo += 1;
          const target =
            targetOverride ?? getTargetAdapter(activePack.meta.targetAdapter);
          swap = {
            index: choice.tokenIndex,
            display: target.display(entry),
            english: entry.english,
            hint: entry.pronHint,
            vocabKey,
          };
        }
      }
    }

    const planned: PlannedCue = { tokens, swap };
    plans.set(index, planned);
    return planned;
  }

  function plannedToOverlayLine(planned: PlannedCue): OverlayLine {
    const swapIndex = planned.swap?.index;
    const addableIndices: number[] = [];
    planned.tokens.forEach((token, index) => {
      if (token.isWord && index !== swapIndex) {
        addableIndices.push(index);
      }
    });
    return {
      tokens: planned.tokens.map((t) => t.text),
      addableIndices,
      swap: planned.swap
        ? {
            index: planned.swap.index,
            display: planned.swap.display,
            english: planned.swap.english,
            hint: planned.swap.hint,
          }
        : undefined,
    };
  }

  function tick(timeMs: number): void {
    const videoId = adapter.videoId();
    if (videoId !== lastVideoId) {
      if (lastVideoId !== null) {
        resetForVideoChange(videoId);
      } else {
        lastVideoId = videoId;
        if (videoId && isActive()) {
          adapter.ensureCaptionsOn();
        }
      }
    }

    const root = adapter.mountOverlay();
    if (!root) {
      return;
    }

    const activePack = session.getActivePack();
    if (!isActive() || !activePack) {
      adapter.hideNativeCaptions(false);
      if (root.childNodes.length > 0) {
        renderLines(root, []);
      }
      return;
    }

    detectSeek(timeMs);

    const activeIndexes: number[] = [];
    for (let i = 0; i < cues.length; i++) {
      const cue = cues[i];
      if (cue && cue.start <= timeMs && timeMs < cue.end) {
        activeIndexes.push(i);
      }
    }
    const visible = activeIndexes.slice(-2);
    const renderKey = visible.join(',');

    if (hasCuesForCurrent) {
      adapter.hideNativeCaptions(true);
    } else {
      adapter.hideNativeCaptions(false);
    }

    if (renderKey === lastRenderKey) {
      return;
    }
    lastRenderKey = renderKey;

    const lines: OverlayLine[] = [];
    const visibleCueTexts: string[] = [];
    for (const index of visible) {
      const cue = cues[index];
      if (!cue) {
        continue;
      }
      visibleCueTexts.push(cue.text);
      const planned = planCue(index, cue);
      lines.push(plannedToOverlayLine(planned));
    }

    renderLines(root, lines, {
      onHover: (tokenIndex) => {
        for (const index of visible) {
          const planned = plans.get(index);
          if (planned?.swap?.index === tokenIndex) {
            session.recordVocabHover(planned.swap.vocabKey);
            break;
          }
        }
      },
      onAddWord: (lineIndex, _tokenIndex, word) => {
        const cueText = visibleCueTexts[lineIndex] ?? word;
        openAddForm(root, word, cueText);
      },
    });
  }

  function frame(): void {
    if (stopped) {
      return;
    }
    const time = adapter.currentTimeMs();
    if (time != null) {
      tick(time);
    }
    rafId = requestAnimationFrame(frame);
  }

  adapter.onCaptions(onCaptions);

  const unsubMessage = installMessageListener((request, sendResponse) => {
    const req = request as Partial<StatusRequest>;
    if (req?.type !== 'sprinkle:status') {
      return false;
    }
    sendResponse({
      videoId: adapter.videoId(),
      captureStatus: adapter.captureStatus(),
      swapsThisVideo,
    });
    return true;
  });

  const ready = session.ready.then(() => {
    if (!stopped) {
      rafId = requestAnimationFrame(frame);
    }
  });

  return {
    ready,
    stop() {
      stopped = true;
      cancelAnimationFrame(rafId);
      dismissAddForm();
      unsubMessage();
      session.stop();
      adapter.hideNativeCaptions(false);
    },
    tick,
    getSwapsThisVideo: () => swapsThisVideo,
  };
}