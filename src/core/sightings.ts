import { enAdapter } from '../adapters/source/en';
import { CONFIG } from './config';
import { normaliseEnglish } from './ingest/normalise';
import { resolveConcept, type EnglishConcepts } from './ingest/resolve';
import type { CompiledPack, ConceptId, Cue, SourceAdapter, Token } from './types';
import type { StorageArea } from './storage/store';

export const SIGHTINGS_STORAGE_KEY = 'sightings';
export const SIGHTINGS_CAP = 2000;
export const SIGHTINGS_MIN_LEN = 3;

const BUILTIN_STOP_WORDS = [
  'a',
  'an',
  'the',
  'and',
  'or',
  'but',
  'if',
  'then',
  'so',
  'as',
  'at',
  'by',
  'for',
  'from',
  'in',
  'into',
  'of',
  'on',
  'to',
  'with',
  'is',
  'am',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'have',
  'has',
  'had',
  'do',
  'does',
  'did',
  'will',
  'would',
  'could',
  'should',
  'may',
  'might',
  'must',
  'can',
  'not',
  'no',
  'yes',
  'it',
  'its',
  'this',
  'that',
  'these',
  'those',
  'i',
  'me',
  'my',
  'we',
  'our',
  'you',
  'your',
  'he',
  'him',
  'his',
  'she',
  'her',
  'they',
  'them',
  'their',
  'what',
  'which',
  'who',
  'whom',
  'when',
  'where',
  'why',
  'how',
  'all',
  'each',
  'every',
  'both',
  'few',
  'more',
  'most',
  'other',
  'some',
  'such',
  'than',
  'too',
  'very',
  'just',
  'only',
  'own',
  'same',
  'now',
  'here',
  'there',
  'up',
  'down',
  'out',
  'over',
  'under',
  'again',
  'once',
];

type ConfigWithStopWords = typeof CONFIG & { SIGHTING_STOP_WORDS?: readonly string[] };

export function sightingStopWords(): Set<string> {
  const fromConfig = (CONFIG as ConfigWithStopWords).SIGHTING_STOP_WORDS;
  const list = fromConfig ?? BUILTIN_STOP_WORDS;
  return new Set(list.map((w) => w.toLowerCase()));
}

export interface SightingRecord {
  count: number;
  lastSeen: number;
  sample: string;
}

export type SightingsMap = Record<string, SightingRecord>;

export interface SightingSuggestion {
  lemma: string;
  count: number;
  lastSeen: number;
  sample: string;
}

function firstWordTokenIndex(tokens: Token[]): number {
  return tokens.findIndex((t) => t.isWord);
}

function isCapitalisedWord(text: string): boolean {
  const first = text[0];
  return first !== undefined && first >= 'A' && first <= 'Z';
}

export function isProperNounMidLine(tokens: Token[], index: number): boolean {
  const token = tokens[index];
  if (!token?.isWord) {
    return false;
  }
  const firstWord = firstWordTokenIndex(tokens);
  return isCapitalisedWord(token.text) && index !== firstWord;
}

export function isSightingLemma(lemma: string, stopWords = sightingStopWords()): boolean {
  const lower = lemma.toLowerCase();
  if (lower.length < SIGHTINGS_MIN_LEN) {
    return false;
  }
  if (stopWords.has(lower)) {
    return false;
  }
  return true;
}

function hasPackEntry(
  lemmaCandidates: string[],
  formIndex: Map<string, ConceptId>,
  pack: CompiledPack,
): boolean {
  for (const form of lemmaCandidates) {
    const conceptId = formIndex.get(form);
    if (!conceptId) {
      continue;
    }
    const entry = pack.entries[conceptId];
    if (entry && !entry.disabled) {
      return true;
    }
  }
  return false;
}

export function capSightings(map: SightingsMap, max = SIGHTINGS_CAP): SightingsMap {
  const keys = Object.keys(map);
  if (keys.length <= max) {
    return map;
  }
  const sorted = keys
    .map((lemma) => ({ lemma, record: map[lemma]! }))
    .sort((a, b) => {
      if (a.record.count !== b.record.count) {
        return a.record.count - b.record.count;
      }
      return a.record.lastSeen - b.record.lastSeen;
    });
  const drop = sorted.slice(0, keys.length - max);
  const next = { ...map };
  for (const { lemma } of drop) {
    delete next[lemma];
  }
  return next;
}

export function incrementSighting(
  map: SightingsMap,
  lemma: string,
  sample: string,
  now: number,
  max = SIGHTINGS_CAP,
): SightingsMap {
  const key = lemma.toLowerCase();
  const existing = map[key];
  const next: SightingsMap = {
    ...map,
    [key]: {
      count: (existing?.count ?? 0) + 1,
      lastSeen: now,
      sample: sample.trim() || existing?.sample || key,
    },
  };
  return capSightings(next, max);
}

export interface SightingsCueContext {
  source: SourceAdapter;
  formIndex: Map<string, ConceptId>;
  activePack: CompiledPack;
  englishConcepts: EnglishConcepts;
}

export function recordSightingsFromCues(
  cues: Cue[],
  ctx: SightingsCueContext,
  sightings: SightingsMap,
  now: number,
): SightingsMap {
  let next = sightings;
  const stopWords = sightingStopWords();

  for (const cue of cues) {
    const tokens = ctx.source.tokenize(cue.text);
    for (let index = 0; index < tokens.length; index++) {
      const token = tokens[index];
      if (!token?.isWord) {
        continue;
      }
      if (isProperNounMidLine(tokens, index)) {
        continue;
      }
      const normalised = normaliseEnglish(token.text, ctx.source);
      if (!isSightingLemma(normalised.lemma, stopWords)) {
        continue;
      }
      const resolved = resolveConcept(
        normalised.lemma,
        normalised.candidates,
        ctx.englishConcepts,
      );
      if (resolved.pos !== 'n' && resolved.pos !== 'adj') {
        continue;
      }
      if (hasPackEntry(normalised.candidates, ctx.formIndex, ctx.activePack)) {
        continue;
      }
      next = incrementSighting(next, normalised.lemma, cue.text, now);
    }
  }

  return next;
}

export function listSuggestions(map: SightingsMap): SightingSuggestion[] {
  return Object.entries(map)
    .map(([lemma, record]) => ({
      lemma,
      count: record.count,
      lastSeen: record.lastSeen,
      sample: record.sample,
    }))
    .sort((a, b) => {
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      return b.lastSeen - a.lastSeen;
    });
}

export interface SightingsStorage {
  load(): Promise<SightingsMap>;
  save(map: SightingsMap): Promise<void>;
}

export function createSightingsStorage(area: StorageArea): SightingsStorage {
  return {
    async load(): Promise<SightingsMap> {
      const result = await area.get(SIGHTINGS_STORAGE_KEY);
      const raw = result[SIGHTINGS_STORAGE_KEY];
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        return raw as SightingsMap;
      }
      return {};
    },
    async save(map: SightingsMap): Promise<void> {
      await area.set({ [SIGHTINGS_STORAGE_KEY]: map });
    },
  };
}

/** In-memory sightings for unit tests and environments without chrome.storage. */
export function createMemorySightingsStorage(
  initial: SightingsMap = {},
): SightingsStorage {
  let data = { ...initial };
  return {
    async load(): Promise<SightingsMap> {
      return { ...data };
    },
    async save(map: SightingsMap): Promise<void> {
      data = { ...map };
    },
  };
}

export function createDefaultSightingsStorage(): SightingsStorage {
  const chromeRef = (globalThis as { chrome?: { storage: { local: StorageArea } } })
    .chrome;
  if (chromeRef?.storage?.local) {
    return createSightingsStorage(chromeRef.storage.local);
  }
  return createMemorySightingsStorage();
}

/** Default English adapter for tests that omit a custom source. */
export const defaultSightingsSource = enAdapter;