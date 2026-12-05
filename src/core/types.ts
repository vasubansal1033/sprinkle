/** Concept identifier, e.g. "water.n" or "bank.n.river". */
export type ConceptId = string;
/** Pack identifier, e.g. "en-kn". */
export type PackId = string;
/** Vocabulary key combining pack and concept. */
export type VocabKey = `${PackId}:${ConceptId}`;
/** Part of speech for a concept. */
export type Pos = 'n' | 'adj' | 'adv';
/** Where a vocabulary row came from. */
export type Origin = 'pack' | 'user' | 'import';
/** How trustworthy a translation entry is. */
export type Confidence = 'verified-2-sources' | 'single-source' | 'machine' | 'user';
/** How often Sprinkle swaps words in captions. */
export type Level = 'light' | 'medium' | 'heavy';
/** Progress state for a word in the user's vocabulary. */
export type WordState = 'new' | 'seen' | 'learning' | 'known';

/** A learnable meaning with surface forms in the source language. */
export interface Concept {
  id: ConceptId;
  forms: string[];
  pos: Pos;
  needsDet?: boolean;
}

/** Metadata for a language pack. */
export interface PackMeta {
  id: PackId;
  name: string;
  source: string;
  target: string;
  version: string;
  schemaVersion: 1;
  license: string;
  romanization: string;
  sourceAdapter: string;
  targetAdapter: string;
}

/** One translation row in a pack before compilation. */
export interface PackEntry {
  concept: ConceptId;
  roman: string;
  native: string;
  confidence: Confidence;
  sources: string[];
  collidesWithEnglish?: boolean;
  pronHint?: string;
  disabled?: boolean;
}

/** Pack entry enriched with English lemma data for swapping. */
export interface CompiledEntry extends PackEntry {
  english: string;
  forms: string[];
  pos: Pos;
  needsDet: boolean;
}

/** Pack ready for runtime swapping. */
export interface CompiledPack {
  meta: PackMeta;
  entries: Record<ConceptId, CompiledEntry>;
}

/** Per-word learning stats stored in the extension. */
export interface VocabEntry {
  exp: number;
  lastExpAt: number;
  firstSeenAt: number;
  hovers: number;
  known?: boolean;
}

/** All vocabulary entries keyed by pack and concept. */
export type Vocab = Record<VocabKey, VocabEntry>;

/** Learner-added or imported translation, merged on top of the base pack. */
export interface UserEntry {
  concept: ConceptId;
  english: string;
  forms: string[];
  pos: Pos;
  needsDet: boolean;
  roman: string;
  native?: string;
  confidence: Confidence;
  sources: string[];
  origin: Exclude<Origin, 'pack'>;
  addedAt: number;
  context?: UserEntryContext;
  collidesWithEnglish?: boolean;
  pronHint?: string;
  disabled?: boolean;
}

/** User vocabulary keyed by pack, then concept. Stored under CONFIG.USER_ENTRIES_KEY. */
export type UserEntries = Record<PackId, Record<ConceptId, UserEntry>>;

/** Shared fields in sprinkle-backup export files (v1 and v2). */
export interface BackupPayloadBase {
  format: 'sprinkle-backup';
  exportedAt: string;
  settings: Settings;
  vocab: Vocab;
  habit: HabitStats;
  overlay: Record<PackId, Record<ConceptId, Partial<PackEntry>>>;
}

/** Backup file shape before user vocabulary ingestion (import still accepted). */
export interface BackupPayloadV1 extends BackupPayloadBase {
  version: 1;
}

/** Backup file shape including learner-added words (export/import in T14). */
export interface BackupPayloadV2 extends BackupPayloadBase {
  version: 2;
  userEntries: UserEntries;
}

/** Discriminated union for backup import validation. */
export type BackupPayload = BackupPayloadV1 | BackupPayloadV2;

/** User preferences persisted in storage. */
export interface Settings {
  enabled: boolean;
  packId: PackId;
  level: Level;
  newPerDay: number;
  includeUnverified: boolean;
  pausedVideoIds: string[];
  /** Granted origin patterns for article text swapping (optional_host_permissions). */
  textSites: string[];
  onboarded: boolean;
}

/** Where a captured word came from: YouTube captions or a web article. */
export type UserEntryContext =
  | { videoId: string; cueText: string }
  | { url: string; text: string };

/** Lightweight habit and engagement counters. */
export interface HabitStats {
  activeDays: string[];
  swapsByDay: Record<string, number>;
  pauses: number;
  quizzesDone: number;
}

/** One caption segment with timing in milliseconds. */
export interface Cue {
  start: number;
  end: number;
  text: string;
}

/** Token from source-language caption text. */
export interface Token {
  text: string;
  isWord: boolean;
}

/** Which token to replace and which concept to show. */
export interface SwapChoice {
  tokenIndex: number;
  concept: ConceptId;
}

/** Tokenization and lemma rules for the source language. */
export interface SourceAdapter {
  tokenize(text: string): Token[];
  lemmaCandidates(word: string): string[];
  isSwappable(tokens: Token[], index: number, entry: CompiledEntry): boolean;
}

/** How to render the target-language form on screen. */
export interface TargetAdapter {
  display(entry: CompiledEntry): string;
}

/** Whether timed-text capture has succeeded for the current video. */
export type CaptureStatus = 'pending' | 'captured' | 'no-track';

/** Site-specific hooks for video, captions, and overlay UI. */
export interface SiteAdapter {
  id: string;
  videoId(): string | null;
  onCaptions(cb: (videoId: string, cues: Cue[]) => void): void;
  currentTimeMs(): number | null;
  mountOverlay(): HTMLElement | null;
  hideNativeCaptions(hide: boolean): void;
  ensureCaptionsOn(): void;
  captureStatus(): CaptureStatus;
}

/** Posted by the page-world hook to the content script. */
export interface TimedTextMessage {
  type: 'sprinkle:timedtext';
  url: string;
  body: string;
}

/** Which UI surface answered a status request. */
export type Surface = 'video' | 'text';

/** Article page state reported to the popup (web text). */
export type TextPageStatus = 'active' | 'not-english' | 'no-content' | 'off';

/** Popup -> content script request and reply. */
export interface StatusRequest {
  type: 'sprinkle:status';
  surface?: Surface;
}

export interface StatusReply {
  videoId: string | null;
  captureStatus: CaptureStatus;
  swapsThisVideo: number;
  surface?: Surface;
  textStatus?: TextPageStatus;
  swapsThisPage?: number;
  wordsOnPage?: number;
}