# T21: Per-site permissions and popup UI

Wave G, own worktree. Model: composer-2.5-fast.

## You own

`wxt.config.ts`, `src/entrypoints/background.ts`, `src/entrypoints/popup/views/home.ts` (page section only), `test/background/web-registration.test.ts` if feasible with mocks.

Read: `docs/WEB_TEXT.md` (§1 per-site opt-in, §9 popup). Depends on T17 types on `main`.

## Manifest

Add `scripting` permission and `optional_host_permissions: ['https://*/*']`. Do **not** add `<all_urls>` host permission.

## Background

On grant: `chrome.scripting.registerContentScripts` for web entrypoint on that origin. On revoke: unregister. "Try on this page" one-shot `executeScript` path (stub OK if entrypoint not merged yet — register TODO for T22).

## Popup

When active tab is not YouTube: show site toggle, try-on-page, show-original toggle wiring (message to content script — stub listener OK until T22).

## Done when

`npm run typecheck` and popup tests if added pass. Commit: `T21: web text permissions and popup section`.