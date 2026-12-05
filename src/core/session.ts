import { CONFIG } from './config';
import { countNewToday, recordExposure, recordHover } from './engine/learning';
import {
  buildFormIndexForPack,
  ingestWord,
  type IngestCapture,
  type IngestResult,
} from './ingest/ingest';
import type { EnglishConcepts } from './ingest/resolve';
import {
  createDefaultSightingsStorage,
  recordSightingsFromCues,
  type SightingsMap,
  type SightingsStorage,
} from './sightings';
import { activeEntries } from './storage/merge';
import type { Store } from './storage/store';
import type {
  CompiledPack,
  ConceptId,
  Cue,
  PackId,
  Settings,
  SourceAdapter,
  Vocab,
  UserEntry,
  VocabKey,
} from './types';

export type PackLoader = (packId: PackId) => Promise<CompiledPack | null>;
export type ConceptsLoader = (sourceLang: string) => Promise<EnglishConcepts>;

export interface SprinkleSessionOptions {
  store: Store;
  loadPack: PackLoader;
  loadConcepts?: ConceptsLoader;
  ingestWordFn?: typeof ingestWord;
  sightingsStorage?: SightingsStorage;
  now?: () => number;
  /** Called when settings or user entries change and pack data is being reloaded. */
  onPackDataChange?: () => void;
}

export interface SprinkleSession {
  ready: Promise<void>;
  stop(): void;
  getSettings(): Settings;
  getVocab(): Vocab;
  getBasePack(): CompiledPack | null;
  getActivePack(): CompiledPack | null;
  getEnglishConcepts(): EnglishConcepts;
  getFormIndex(): Map<string, ConceptId>;
  canIntroduceNew(at: number): boolean;
  recordSwapExposure(vocabKey: VocabKey, at: number): void;
  recordVocabHover(vocabKey: VocabKey): void;
  ingestCapture(capture: IngestCapture): Promise<IngestResult>;
  recordCueSightings(cues: Cue[], source: SourceAdapter): void;
}

async function defaultConceptsLoader(_sourceLang: string): Promise<EnglishConcepts> {
  return {};
}

export function createSprinkleSession(options: SprinkleSessionOptions): SprinkleSession {
  const {
    store,
    loadPack,
    loadConcepts = defaultConceptsLoader,
    ingestWordFn = ingestWord,
    sightingsStorage = createDefaultSightingsStorage(),
    now = () => Date.now(),
    onPackDataChange,
  } = options;

  let settings: Settings = { ...CONFIG.DEFAULT_SETTINGS };
  let vocab: Vocab = {};
  let basePack: CompiledPack | null = null;
  let activePack: CompiledPack | null = null;
  let userEntries: Record<ConceptId, UserEntry> = {};
  let englishConcepts: EnglishConcepts = {};
  let formIndex = new Map<string, ConceptId>();
  let sightings: SightingsMap = {};

  const vocabSaver = store.createVocabSaver();
  let resolveReady!: () => void;
  const ready = new Promise<void>((resolve) => {
    resolveReady = resolve;
  });

  async function reloadPack(): Promise<void> {
    const overlay = await store.getOverlay(settings.packId);
    userEntries = await store.getUserEntries(settings.packId);
    basePack = await loadPack(settings.packId);
    if (!basePack) {
      activePack = null;
      formIndex = new Map();
      return;
    }
    englishConcepts = await loadConcepts(basePack.meta.source);
    activePack = activeEntries(
      basePack,
      overlay,
      settings.includeUnverified,
      userEntries,
    );
    formIndex = buildFormIndexForPack(basePack, userEntries);
  }

  async function init(): Promise<void> {
    settings = await store.getSettings();
    vocab = await store.getVocab();
    sightings = await sightingsStorage.load();
    await reloadPack();
  }

  function notifyPackDataChange(): void {
    onPackDataChange?.();
    void reloadPack();
  }

  const unsubSettings = store.onSettingsChanged((next) => {
    settings = next;
    notifyPackDataChange();
  });

  const unsubUserEntries = store.onUserEntriesChanged((packId) => {
    if (packId !== settings.packId) {
      return;
    }
    notifyPackDataChange();
  });

  void init().then(() => {
    resolveReady();
  });

  return {
    ready,
    stop() {
      unsubSettings();
      unsubUserEntries();
      void vocabSaver.flush();
    },
    getSettings: () => settings,
    getVocab: () => vocab,
    getBasePack: () => basePack,
    getActivePack: () => activePack,
    getEnglishConcepts: () => englishConcepts,
    getFormIndex: () => formIndex,
    canIntroduceNew(at: number) {
      return countNewToday(vocab, settings.packId, at) < settings.newPerDay;
    },
    recordSwapExposure(vocabKey: VocabKey, at: number) {
      recordExposure(vocab, vocabKey, at);
      void store.bumpHabit('swap', at);
      vocabSaver.schedule(vocab);
    },
    recordVocabHover(vocabKey: VocabKey) {
      recordHover(vocab, vocabKey);
      vocabSaver.schedule(vocab);
    },
    async ingestCapture(capture: IngestCapture): Promise<IngestResult> {
      if (!basePack) {
        return { ok: false, errors: ['Pack not loaded'] };
      }
      return ingestWordFn(
        store,
        settings.packId,
        basePack,
        englishConcepts,
        capture,
      );
    },
    recordCueSightings(cues: Cue[], source: SourceAdapter) {
      if (!activePack) {
        return;
      }
      const timestamp = now();
      const nextSightings = recordSightingsFromCues(
        cues,
        {
          source,
          formIndex,
          activePack,
          englishConcepts,
        },
        sightings,
        timestamp,
      );
      if (nextSightings !== sightings) {
        sightings = nextSightings;
        void sightingsStorage.save(sightings);
      }
    },
  };
}