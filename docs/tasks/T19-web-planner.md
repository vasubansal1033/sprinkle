# T19: Web extract and planner (pure)

Wave F, own worktree. Model: composer-2.5-fast.

## You own

`src/sites/web/extract.ts`, `src/sites/web/planner.ts`, `test/sites/web/extract.test.ts`, `test/sites/web/planner.test.ts`.

Read: `docs/WEB_TEXT.md` (§2 Which text, §3 word gap, §4 engine reuse, Walk-through). Read `src/core/engine/select.ts` signatures only.

## `extract.ts`

DOM helpers: find reading root (`article`, `main`, role=main, fallback heuristic), list block elements (`p`, `li`, …), skip selectors from WEB_TEXT, English check (`lang` + stop-word sample). Export functions testable in happy-dom with fixture HTML strings.

## `planner.ts`

Pure: given block plain text, settings level → word gap from `CONFIG.TEXT_GAP_WORDS`, call `chooseSwap` per sentence with sentence-start rule, enforce `TEXT_MAX_PER_CONCEPT` per page map. Return plan: offsets and swap targets (no DOM).

## Tests

Fixtures for extract (nav skipped, article found). Planner tests without DOM: paragraph from walk-through expects one `river` swap.

## Done when

Tests and typecheck pass. Commit: `T19: web extract and planner`.