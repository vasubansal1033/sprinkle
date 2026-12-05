# T08: Popup

Wave 2, own worktree. Model: Sonnet. Plain TypeScript and DOM, no UI framework.

## You own

`src/entrypoints/popup/index.html`, `src/entrypoints/popup/main.ts`, `src/entrypoints/popup/views/*.ts`, `src/entrypoints/popup/style.css`, `test/popup/*.test.ts`.

Read also (exports only): `src/core/storage/*.ts`, `src/core/engine/learning.ts`, `src/core/engine/quiz.ts`. Pack list: `src/generated/packs/index.json` (array of `PackMeta`), loaded via `import.meta.glob('../../generated/packs/index.json')` (not a static import) and injected through `deps`; in tests, use an inline fixture.

## Views (one module each, each a function `render(root, deps)`; `deps` injected for tests)

1. **First run** (when `settings.onboarded` is false): pick a pack (from the index) and a density, then "Start" sets `onboarded: true`.
2. **Home** (default):
   - Status line from the active tab's content script (`chrome.tabs.query` active tab, then `chrome.tabs.sendMessage(StatusRequest)`; on error, "Open a YouTube video"): "Captions captured ✓ · 4 words this video", "No English captions on this video", or "Waiting for captions…".
   - "Pause on this video" toggle (adds or removes the video ID in `pausedVideoIds`, `bumpHabit('pause')` when pausing).
   - Counts: new today, seen, learning, known; days active; quizzes done.
   - Buttons: "Quiz (N)" (hidden when the queue is empty), "Settings".
3. **Quiz:** cards from `quizQueue`. Each shows the romanised word (display form via `knAdapter.display`) → "Show" reveals English → "Knew it" / "Not yet" calls `gradeQuiz` and saves. After the last card, `bumpHabit('quiz')` and return home.
4. **Settings:** enabled, pack, density (Light / Medium / Heavy with rough per-minute hints), new words per day (1–50), include unverified words, Export (downloads `sprinkle-backup-YYYY-MM-DD.json`), Import (file input, shows the error message on failure).

Width 320 px. Respect `prefers-color-scheme`.

## Tests

Render each view into a happy-dom container with fake deps; check the onboarding gate, status messages for each `CaptureStatus` and the no-content-script case, pause toggle, quiz flow grading, and settings writes.

## Done when

Tests, typecheck and `npm run build` pass. Commit: `T08: popup`.
