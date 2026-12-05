# T16: Paste import and pack patch (I3)

Wave D, own worktree. Model: claude-haiku-5-5-thinking-medium.

## You own

`src/entrypoints/popup/views/import.ts`, `scripts/packs/apply-patch.ts`, `test/scripts/apply-patch.test.ts`. Do not edit `package.json`; report BLOCKED with the script line for the lead.

Read: `docs/INGESTION.md` (I3), `scripts/lib/load.ts`.

## Paste import

CSV/TSV preview table with per-row errors; commit valid rows through ingest pipeline with `origin: 'import'`.

## Contribute

Export `entries.patch.json` in pack format; `u.` concepts listed; GitHub issue URL template in UI (no network call).

## `packs:apply-patch`

CLI: merge patch file into pack dir, run validator, exit non-zero on errors.

## Done when

`npx vitest run test` paths you own; `npm run validate:packs` passes. Commit: `T16: import UI and apply-patch script`.