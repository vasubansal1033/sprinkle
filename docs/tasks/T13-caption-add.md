# T13: Add word from caption (I1 UI)

Wave C, own worktree. Model: composer-2.5-fast.

## You own

`src/sites/youtube/addForm.ts`, changes to `src/sites/youtube/overlay.ts`, `overlay.css`, `controller.ts` (wire ingest + clear memo on storage change), `test/sites/youtube/addForm.test.ts`.

Read: `docs/INGESTION.md` (I1), `src/core/ingest/`, `src/sites/youtube/adapter.ts`.

## UI

- Select or hover unswapped token → "+" chip → mini form (english, roman required, native optional, POS)
- No auto-pause; Esc dismisses
- On save call ingest pipeline; listen `onUserEntriesChanged` to rebuild form index and clear cue memoisation

## Tests

happy-dom: form validation, submit calls ingest stub, controller clears plan cache on user entry change (mock storage event)

## Done when

Tests pass; `npm run build` succeeds. Commit: `T13: caption add-word chip and form`.