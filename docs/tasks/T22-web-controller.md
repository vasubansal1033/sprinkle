# T22: Web content controller

Wave H, own worktree. Model: composer-2.5-fast.

## You own

`src/sites/web/controller.ts`, `src/entrypoints/web.content.ts`, `test/sites/web/controller.test.ts`.

Read: `docs/WEB_TEXT.md` (§5 exposure, §6 observers, Architecture). Depends on T18 session, T19 planner, T20 render on `main`.

## Controller

Wire session + extract + planner + render + tooltip. Observers: near-viewport planning (1000px), visible 50% for 1s exposure, mutation debounce 300ms. `StatusReply` with `surface: 'text'`. Sightings with source `web`. Skip when `textSites` not granted for origin.

## Entrypoint

WXT content script `web.content.ts` → start controller; exclude YouTube URLs.

## Tests

Mock DOM + session; status reply shape; lazy plan not run for far blocks.

## Done when

`npm test`, `npm run build` pass. Commit: `T22: web text controller and content script`.

NOTES for human: manual check on news site, Medium-style blog, Wikipedia per BUILD_PLAN.