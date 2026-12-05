# T06: Storage layer and pack merge

Wave 1, own worktree. Model: Sonnet.

## You own

`src/core/storage/store.ts`, `src/core/storage/merge.ts`, `src/core/storage/backup.ts`, `test/core/storage/*.test.ts`.

All data lives in `chrome.storage.local` under these keys: `settings`, `vocab`, `habit`, `overlay`.

## `store.ts`

Accept an injectable storage area (`chrome.storage.local`-compatible `get/set`) so tests can pass an in-memory fake.

- `getSettings(): Promise<Settings>`: merged over `CONFIG.DEFAULT_SETTINGS`.
- `setSettings(patch: Partial<Settings>): Promise<Settings>`.
- `getVocab(): Promise<Vocab>`.
- `createVocabSaver(delayMs = 1000)`: returns `{ schedule(vocab), flush() }`, debounced writes.
- `getHabit()`, and `bumpHabit(event: 'swap' | 'pause' | 'quiz', now)`: updates `activeDays` (local date `YYYY-MM-DD`, unique), `swapsByDay[date]++`, `pauses++`, `quizzesDone++`.
- `getOverlay(packId): Promise<Record<ConceptId, Partial<PackEntry>>>` and `setOverlayEntry(packId, conceptId, patch | null)` (null removes).
- `onSettingsChanged(cb)`: wraps `chrome.storage.onChanged` for the `settings` key.

## `merge.ts`

`activeEntries(pack: CompiledPack, overlay, includeUnverified): CompiledPack`. Merge order: base entry → overlay patch → drop if `disabled`. Drop `single-source` and `machine` entries unless `includeUnverified`. Overlay entries for concepts not in the base pack are ignored in phase 1.

## `backup.ts`

- `exportAll(): Promise<string>`: JSON `{ format: 'sprinkle-backup', version: 1, exportedAt, settings, vocab, habit, overlay }`.
- `importAll(json: string): Promise<void>`: validates `format` and `version`, then replaces all four keys. Throws a readable error on bad input.

## Tests

In-memory fake storage; cover defaults, patching, debounce (`vi.useFakeTimers`), habit counters across two days, merge order and confidence filtering, export/import round trip, and rejecting a bad backup.

## Done when

Tests and typecheck pass. Commit: `T06: storage, overlay merge, backup`.
