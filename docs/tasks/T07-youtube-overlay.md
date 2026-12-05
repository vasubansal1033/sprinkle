# T07: YouTube site adapter and caption overlay

Wave 2, own worktree. Model: Sonnet.

## You own

`src/sites/youtube/adapter.ts`, `src/sites/youtube/overlay.ts`, `src/sites/youtube/controller.ts`, `src/sites/youtube/overlay.css`, `src/entrypoints/youtube.content.ts`, `test/sites/youtube/adapter.test.ts`, `test/sites/youtube/controller.test.ts`.

Read also (exports only, skim signatures): `src/sites/youtube/capture.ts`, `src/core/engine/*.ts`, `src/adapters/source/en.ts`, `src/adapters/target/kn.ts`, `src/core/storage/*.ts`.

## `adapter.ts`: `youtubeAdapter: SiteAdapter`

- `videoId()`: `v` query param on `/watch`, else null.
- `onCaptions(cb)`: uses `listenForCaptions`; caches cues per video ID so returning to a video reuses them; also re-emits the cached cues on `yt-navigate-finish`.
- `currentTimeMs()`: from `video.html5-main-video`.
- `mountOverlay()`: a `div.sprinkle-overlay` appended to `#movie_player`, created once.
- `hideNativeCaptions(hide)`: toggles class `sprinkle-active` on `#movie_player`; CSS hides `.ytp-caption-window-container` under that class.
- `ensureCaptionsOn()`: click `.ytp-subtitles-button` if `aria-pressed="false"`.
- `captureStatus()`: `captured` once cues arrived for the current video; `no-track` if 5 s after `ensureCaptionsOn` nothing arrived; else `pending`.

## `controller.ts`: site-independent logic, takes a `SiteAdapter` (this is what makes Netflix a later drop-in)

- Loads settings, vocab and the compiled pack, then applies `activeEntries`. Load packs with `import.meta.glob('../../generated/packs/*.json')` (not a static import), so typecheck and tests work without generated files. Accept the pack loader as an injected dependency so tests pass a fixture.
- Inactive when `!enabled` or the video ID is in `pausedVideoIds`: native captions shown, overlay empty.
- Render loop on `requestAnimationFrame`: find cues active at the current time, show the last 2. Re-render only when the set of active cue indexes changes.
- Each cue is planned **once** (memoised by index): tokenise, and if `cue.start - lastSwapAt >= LEVEL_GAP_MS[level]`, call `chooseSwap` with `canIntroduce = countNewToday < newPerDay`. On a swap: `recordExposure`, `bumpHabit('swap')`, schedule a vocab save, set `lastSwapAt = cue.start`.
- Reset `lastSwapAt` and the render key on seek; reset all plans on video change and on settings change.
- Hide native captions only after cues exist for the current video.
- Answer `StatusRequest` messages (`chrome.runtime.onMessage`) with a `StatusReply`.

## `overlay.ts`: DOM only, no logic

- `renderLines(root, lines: { tokens, swap?: { index, display, english, hint? } }[])` using DOM APIs only (never `innerHTML` with caption text).
- Swapped word: `span.sprinkle-word` containing the display text and a hover tooltip `span.sprinkle-tip` showing `english` and, if present, `hint`. The first `mouseenter` per rendered span calls an `onHover` callback (controller does `recordHover` and saves).
- Styling in `overlay.css`: caption-like dark boxes centred above the controls, bottom moves down when `.ytp-autohide`; swapped word bold in a warm yellow; tooltip white on dark.

## Tests

- Adapter: video ID parsing, status transitions with fake timers, CC button click logic (happy-dom).
- Controller with a fake `SiteAdapter` and fake storage: swap spacing by level, plans memoised (no double exposure on re-render), pause list respected, native captions hidden only after cues arrive.

## Human gate (put in NOTES)

Reload the extension and watch 2 minutes of each spike video; report issues one line each.

## Done when

Tests, typecheck and `npm run build` pass. Commit: `T07: YouTube adapter, controller and overlay`.
