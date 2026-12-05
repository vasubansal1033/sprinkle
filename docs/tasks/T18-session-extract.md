# T18: Extract shared Sprinkle session

Wave F, own worktree. Model: composer-2.5-fast.

## You own

`src/core/session.ts`, refactor `src/sites/youtube/controller.ts` to use it, `test/core/session.test.ts`, keep `test/sites/youtube/controller.test.ts` passing.

Read: `docs/WEB_TEXT.md` (Architecture — `session.ts` bullet). Skim current `controller.ts` only.

## `session.ts`

Shared lifecycle: load settings, vocab, pack, user entries, merge to active pack, rebuild form index on `storage.onChanged`, debounced vocab save, `ingestWord`, sightings recording hooks, daily-new count. Export a factory or object the YouTube and web controllers inject.

YouTube controller keeps: cue timing, rAF loop, overlay, native caption hide, video ID, capture status.

## Tests

Session unit tests with fakes; **all existing YouTube controller tests must pass unchanged** (behaviour, not necessarily line counts).

## Done when

`npx vitest run test/core/session test/sites/youtube/controller` pass. Commit: `T18: shared session for video and web`.