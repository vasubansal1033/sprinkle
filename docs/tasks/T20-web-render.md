# T20: Web render, tooltip, accessibility

Wave G, own worktree. Model: composer-2.5-fast.

## You own

`src/sites/web/render.ts`, `src/sites/web/tooltip.ts`, `src/sites/web/web-text.css` (or adjacent css), `test/sites/web/render.test.ts`.

Read: `docs/WEB_TEXT.md` (§6 DOM, §7 look, §8 ingestion chip, tooltip shadow root).

## `render.ts`

Split/restore text nodes (`span.sprinkle-word`, `data-sprinkle-en`), `WeakMap` memo per block, merge on restore, copy handler for English clipboard, a11y hidden English twin.

## `tooltip.ts`

Single `#sprinkle-root` shadow host on `body`; tooltip UI (English, pronHint, hover actions); reuse add-form flow from captions where possible (import `addForm` or shared module — read only).

Accent underline colour from block luminance per WEB_TEXT.

## Tests

happy-dom: split/restore round trip, copy listener, one swap span attributes.

## Done when

Tests pass; `npm run build` still succeeds. Commit: `T20: web render and tooltip shell`.