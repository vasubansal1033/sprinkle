# T10: Ingestion contracts and backup v2

Wave A, main checkout only (no worktree). Model: composer-2.5-fast.

## Goal

Add types and storage keys for user vocabulary ingestion per `docs/INGESTION.md`. After this merges, T11–T16 code against these contracts.

## You own

`src/core/types.ts`, `src/core/config.ts`, `packs/schema/*.json` (only if new fields need schema), `test/core/ingestion-contracts.test.ts`.

Read: `docs/INGESTION.md` (Data model + sketch types only).

## Types

- `Origin = 'pack' | 'user' | 'import'`
- Extend `Confidence` with `'user'`
- `UserEntry` per INGESTION.md: `concept`, `english`, `forms`, `pos`, `needsDet`, `roman`, optional `native`, `confidence`, `sources`, `origin` (`user` | `import`), `addedAt`, optional `context: { videoId, cueText }`
- Storage key constant in `CONFIG` or `config.ts`: `userEntries` key name documented in JSDoc
- Backup v2: `exportAll`/`importAll` types only here as `BackupPayload` with `version: 2` and `userEntries` field (implementation in T14/T12)

## Config

- Document in `CONFIG` that user-added words bypass `newPerDay` (comment or boolean flag the controller will read later).

## Tests

`test/core/ingestion-contracts.test.ts`: type-level smoke via constructing sample `UserEntry` objects and JSON schema validation if you add schema fields.

## Done when

`npx vitest run test/core/ingestion-contracts.test.ts` and `npx tsc --noEmit` pass. One commit: `T10: ingestion types and backup v2 contract`.