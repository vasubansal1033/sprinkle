# T14: Popup "My words" and backup v2

Wave C, own worktree. Model: composer-2.5-fast.

## You own

`src/entrypoints/popup/views/words.ts`, `src/core/storage/backup.ts` (v2 export/import), popup router wiring, `test/core/storage/backup-v2.test.ts`, `test/popup/words.test.ts` if present pattern.

Read: `docs/INGESTION.md` (I1 My words, backup v2), T10 backup shape.

## Popup

List user entries for active pack: edit roman/native, disable (overlay or user flag per brief in INGESTION), delete.

## Backup

- Export `version: 2` includes `userEntries`
- Import accepts v1 (no user entries) and v2

## Done when

Tests pass. Commit: `T14: popup my words and backup v2`.