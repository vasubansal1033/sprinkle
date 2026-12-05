# T11: Shared pack validation rules

Wave B, own worktree. Model: composer-2.5-fast.

## You own

`src/core/packs/rules.ts`, `test/core/packs/rules.test.ts`, and edits to `scripts/lib/validate.ts` to import rules from `src/core/packs/rules.ts` (re-export or thin wrapper).

Read: `docs/INGESTION.md` (Validate step), `scripts/lib/validate.ts`, `scripts/lib/collisions.ts`.

## `rules.ts`

Pure functions, no Node-only APIs beyond what `collisions.ts` needs (pass `collides(roman)` in or move `collides` here with dynamic import avoided in extension — duplicate the English-word check via injected `isEnglishWord: (s) => boolean` in tests).

Extract from validate script: per-entry checks (roman ASCII, confidence/pronHint/collidesWithEnglish rules, POS supported, duplicate form detection within a pack). Export validators the build script and runtime ingest will share.

## Tests

Cover pass/fail cases already exercised in `test/scripts/pack-tooling.test.ts` at unit level (at least collision flag, missing pronHint, bad confidence).

## Done when

`npm run validate:packs` still passes; `npx vitest run test/core/packs/rules.test.ts test/scripts/pack-tooling.test.ts` pass. Commit: `T11: shared pack validation rules`.