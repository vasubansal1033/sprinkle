# T04: Pack build and validator scripts

Wave 1, own worktree. Model: Sonnet. Node scripts only, run with `tsx`.

## You own

`scripts/build-packs.ts`, `scripts/validate-packs.ts`, `scripts/lib/*.ts`, `test/scripts/*.test.ts`, `test/fixtures/packs/*`.

Read also: `packs/schema/*.json`, `packs/_template/*`.

## Pack layout (inputs)

```
packs/en/concepts.json            # ConceptId -> { forms, pos, needsDet? }   (source language data)
packs/<packId>/pack.json          # PackMeta
packs/<packId>/entries.json       # ConceptId -> PackEntry minus "concept"
packs/<packId>/validation-report.json
```

A pack folder is any folder under `packs/` containing `pack.json`, except `_template`. The source data folder is named by `meta.source`.

## `scripts/lib/load.ts`

Load and validate (Ajv 2020 + ajv-formats) all of the above. Return structured errors `{ file, path, message }`, never throw on bad data.

## `scripts/validate-packs.ts`

Checks, all errors collected and printed one per line, exit 1 if any:
1. Schema validity of every file.
2. Every entry's concept exists in the source concepts.
3. No English form appears in two concepts (print both IDs).
4. `confidence` matches the report: `verified-2-sources` needs ≥2 passing checks in `validation-report.json` for that concept; `single-source` needs exactly 1; `machine` needs 0. Every entry must appear in the report.
5. Collisions: the roman form (with `·` removed) appears in the English word list (`an-array-of-english-words`) → `collidesWithEnglish` must be true **and** `pronHint` must be set. Not in the list → `collidesWithEnglish` must be absent or false.

Print `OK <packId>: <N> entries` per valid pack. With no packs present, print `no packs` and exit 0.

## `scripts/build-packs.ts`

Run validation; on success write `src/generated/packs/<packId>.json` as a `CompiledPack` (`entries` keyed by concept, each merged with `english` = first form, `forms`, `pos`, `needsDet` default false). Also write `src/generated/packs/index.json`: `PackMeta[]`. Exit 1 on validation failure.

## `scripts/lib/collisions.ts`

Export `collides(roman: string): boolean` so T05 can reuse it.

## Tests

Fixture packs under `test/fixtures/packs/` (a valid one and one broken per rule). Each rule has a failing case and the valid fixture compiles to the expected `CompiledPack`. Make the scripts' core logic importable functions taking a root dir, so tests don't spawn processes.

## Done when

Tests and typecheck pass, and `npm run validate:packs` prints `no packs` on this branch. Commit: `T04: pack validator and builder`.
