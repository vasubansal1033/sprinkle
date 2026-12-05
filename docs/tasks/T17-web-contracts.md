# T17: Web text contracts

Wave E, main checkout only. Model: composer-2.5-fast.

## Goal

Types and config for article swapping per `docs/WEB_TEXT.md` (Key decisions §3, §9, Architecture status fields). T18–T22 code against these.

## You own

`src/core/types.ts`, `src/core/config.ts`, `test/core/web-contracts.test.ts`.

Read: `docs/WEB_TEXT.md` (sections Key decisions 1–3, 9, Architecture status line only).

## Config

Add `TEXT_GAP_WORDS: { light: 250, medium: 80, heavy: 25 }` and `TEXT_MAX_PER_CONCEPT: 3` to `CONFIG`.

## Settings

Extend `Settings` with `textSites: string[]` (granted origin patterns, default `[]`). Add to `DEFAULT_SETTINGS`.

## Types

- `surface: 'video' | 'text'` on status messages (extend `StatusRequest` / `StatusReply` as needed).
- Text status union: `TextPageStatus = 'active' | 'not-english' | 'no-content' | 'off'`.
- Extend `StatusReply` with optional `surface`, `textStatus`, `swapsThisPage`, `wordsOnPage` (names per brief; match WEB_TEXT popup needs).
- Union for user capture context: caption `{ videoId, cueText }` | web `{ url, text }` on `UserEntry.context` (if not already flexible).

## Tests

Construct sample objects; assert `CONFIG.TEXT_GAP_WORDS.medium === 80`.

## Done when

`npx vitest run test/core/web-contracts.test.ts` and `npx tsc --noEmit` pass. Commit: `T17: web text types and config`.