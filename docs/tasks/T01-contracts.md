# T01: Shared types, config, pack schemas

Runs in the main checkout after T00. Model: Sonnet.

## Goal

Write the contracts every parallel task codes against. After this merges, nobody else edits these files.

## You own

`src/core/types.ts`, `src/core/config.ts`, `packs/schema/*.json`, `packs/_template/*`.

## `src/core/config.ts`

Export one `CONFIG` object (`as const`):

| Key | Value | Meaning |
|---|---|---|
| `LEVEL_GAP_MS` | `{ light: 20000, medium: 8000, heavy: 0 }` | min video time between swaps |
| `MAX_SWAPS_PER_LINE` | `1` | |
| `SPACING_MS` | `120000` | min gap for an exposure to count |
| `LEARNING_AT` | `4` | counted exposures to reach learning |
| `KNOWN_AT` | `10` | counted exposures to reach known |
| `REVIEW_AFTER_MS` | `7 * 24 * 3600 * 1000` | known word resurfaces after this |
| `QUIZ_KNEW_BONUS` | `2` | |
| `QUIZ_MISS_CAP` | `2` | |
| `QUIZ_SIZE` | `10` | |
| `DEFAULT_SETTINGS` | see `Settings` below: enabled true, packId `'en-kn'`, level `'medium'`, newPerDay 10, includeUnverified false, pausedVideoIds [], onboarded false | |

## `src/core/types.ts`

Export exactly these (add JSDoc one-liners):

```ts
export type ConceptId = string;              // "water.n", "bank.n.river"
export type PackId = string;                 // "en-kn"
export type VocabKey = `${PackId}:${ConceptId}`;
export type Pos = 'n' | 'adj' | 'adv';
export type Confidence = 'verified-2-sources' | 'single-source' | 'machine';
export type Level = 'light' | 'medium' | 'heavy';
export type WordState = 'new' | 'seen' | 'learning' | 'known';

export interface Concept { id: ConceptId; forms: string[]; pos: Pos; needsDet?: boolean }
export interface PackMeta {
  id: PackId; name: string; source: string; target: string; version: string;
  schemaVersion: 1; license: string; romanization: string;
  sourceAdapter: string; targetAdapter: string;
}
export interface PackEntry {
  concept: ConceptId; roman: string; native: string; confidence: Confidence;
  sources: string[]; collidesWithEnglish?: boolean; pronHint?: string; disabled?: boolean;
}
export interface CompiledEntry extends PackEntry { english: string; forms: string[]; pos: Pos; needsDet: boolean }
export interface CompiledPack { meta: PackMeta; entries: Record<ConceptId, CompiledEntry> }

export interface VocabEntry { exp: number; lastExpAt: number; firstSeenAt: number; hovers: number; known?: boolean }
export type Vocab = Record<VocabKey, VocabEntry>;

export interface Settings {
  enabled: boolean; packId: PackId; level: Level; newPerDay: number;
  includeUnverified: boolean; pausedVideoIds: string[]; onboarded: boolean;
}
export interface HabitStats { activeDays: string[]; swapsByDay: Record<string, number>; pauses: number; quizzesDone: number }

export interface Cue { start: number; end: number; text: string }   // ms
export interface Token { text: string; isWord: boolean }
export interface SwapChoice { tokenIndex: number; concept: ConceptId }

export interface SourceAdapter {
  tokenize(text: string): Token[];
  lemmaCandidates(word: string): string[];        // "trees" -> ["trees","tree"]
  isSwappable(tokens: Token[], index: number, entry: CompiledEntry): boolean;
}
export interface TargetAdapter { display(entry: CompiledEntry): string }

export type CaptureStatus = 'pending' | 'captured' | 'no-track';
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
export interface TimedTextMessage { type: 'sprinkle:timedtext'; url: string; body: string }
/** Popup -> content script request and reply. */
export interface StatusRequest { type: 'sprinkle:status' }
export interface StatusReply { videoId: string | null; captureStatus: CaptureStatus; swapsThisVideo: number }
```

## Pack schemas (JSON Schema draft 2020-12)

- `packs/schema/concepts.schema.json`: object keyed by concept ID (pattern `^[a-z]+\.(n|adj|adv)(\.[a-z]+)?$`), value `{ forms: string[] (min 1, lowercase), pos, needsDet? }`.
- `packs/schema/pack.schema.json`: `PackMeta`, all required, `schemaVersion` const 1.
- `packs/schema/entries.schema.json`: object keyed by concept ID, value = `PackEntry` without `concept` (the key is the concept). `roman` pattern `^[a-z·]+$`.
- `packs/schema/validation-report.schema.json`: `{ generatedAt: string, entries: { [conceptId]: { checks: { name: string, pass: boolean, detail?: string }[] } } }`.

## Template

`packs/_template/pack.json` (placeholder values) and `packs/_template/entries.json` with one example entry, both valid against the schemas.

## Tests

`test/core/schemas.test.ts`: the template files validate with Ajv (`ajv/dist/2020`).

## Done when

Tests and typecheck pass. Commit: `T01: shared contracts and pack schemas`.
