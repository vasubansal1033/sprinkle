# T15: Missing-word suggestions (I2)

Wave D, own worktree. Model: composer-2.5-fast.

## You own

`src/core/sightings.ts`, `src/sites/youtube/controller.ts` (increment sightings), `src/entrypoints/popup/views/suggested.ts`, tests under `test/core/sightings.test.ts`, `test/popup/suggested.test.ts`.

Read: `docs/INGESTION.md` (I2).

## Sightings

Local map lemma → `{ count, lastSeen, sample }`, cap 2000, evict lowest count. Filters: stop words list in `config`, proper noun rule (capitalised mid-line), min length 3.

## Popup

Suggested tab → Add opens same flow as T13 (import shared module or duplicate minimal opener hook).

Sightings **not** included in backup export.

## Done when

Tests pass. Commit: `T15: sightings and suggested words`.