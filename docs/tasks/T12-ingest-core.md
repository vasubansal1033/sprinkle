# T12: Ingest pipeline and merge order

Wave B, own worktree. Model: composer-2.5-fast.

## You own

`src/core/ingest/*.ts`, `src/core/storage/merge.ts`, `src/core/storage/store.ts` (userEntries getters/setters only), `test/core/ingest/*.test.ts`, `test/core/storage/merge-user.test.ts`.

Read: `docs/INGESTION.md` (Pipeline, Merge order), `src/adapters/source/en.ts`, T10 types on `main`.

## Pipeline (`src/core/ingest/`)

1. `normalise.ts` — English lemma via enAdapter patterns; roman normalisation
2. `validate.ts` — call `src/core/packs/rules.ts`
3. `resolve.ts` — pack entry exists → return overlay patch path vs new user entry
4. `ingest.ts` — orchestrate capture → store

## Store

- `getUserEntries(packId)`, `setUserEntry`, `removeUserEntry`, `onUserEntriesChanged(cb)` wrapping storage listener

## Merge

Replace `activeEntries` order: **base pack → user entries (add/replace) → overlay patches → drop disabled → confidence filter**, with **user entries always kept** regardless of `includeUnverified`.

## Tests

In-memory storage; merge order with pack + user + overlay; user concept `river.n` not in pack appears in compiled output.

## Done when

Tests and typecheck pass. Commit: `T12: ingest core and user merge order`.