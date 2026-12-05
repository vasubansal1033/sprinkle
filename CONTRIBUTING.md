# Contributing to Sprinkle

Thanks for helping improve Sprinkle. This project is a TypeScript Chrome extension (WXT, Manifest V3) with language packs kept as JSON in the repo.

## Dev setup

1. Install [Node.js](https://nodejs.org/) 20+ and npm.
2. Clone the repo and install dependencies:

   ```bash
   npm ci
   ```

3. Build packs and the extension:

   ```bash
   npm run build
   ```

4. Load `.output/chrome-mv3` at `chrome://extensions` → **Load unpacked**.

5. Before opening a PR, run:

   ```bash
   npm run typecheck
   npm test
   npm run validate:packs
   npm run build
   ```

## Adding words to an existing pack

1. Edit `packs/<pack-id>/entries.json`. Each key is a concept ID (for example `water.n`). English lemmas live in `packs/en/concepts.json`; the pack file only holds translations.
2. Run the word checker (optional but recommended when adding many entries):

   ```bash
   GOOGLE_TRANSLATE_API_KEY=your_key npm run words:check
   ```

   The key is optional; without it, steps that call Google Translate are skipped.
3. Validate:

   ```bash
   npm run validate:packs
   ```

4. Rebuild packs into the extension:

   ```bash
   npm run build:packs
   ```

## Adding a new language pack

1. Copy `packs/_template/` to `packs/en-<target>/` (for example `packs/en-es/`).
2. Edit `pack.json` and `entries.json`. See [packs/_template/README.md](packs/_template/README.md).
3. Add or extend concepts in `packs/en/concepts.json` if you need new English lemmas.
4. Implement `src/adapters/target/<lang>.ts` exporting a `TargetAdapter` (see `src/adapters/target/kn.ts` for Kannada). Set `targetAdapter` in `pack.json` to the same short code (for example `kn`).
5. Wire the adapter where the UI renders target text (today `src/sites/youtube/controller.ts` and `src/entrypoints/popup/views/quiz.ts` default to `knAdapter`; point them at your adapter or add a small registry when you add a second target language).
6. Run `npm run validate:packs` and `npm run build:packs`.

## Adding a new video site

1. Implement `SiteAdapter` (see `src/sites/youtube/adapter.ts`): video ID, caption stream, overlay mount, hide native captions, turn captions on.
2. Add a content entrypoint that calls `createSprinkleController` from `src/sites/youtube/controller.ts` with your adapter. The controller is site-agnostic.
3. Add caption capture in the page context if the site does not expose timed text to the content script (YouTube uses `youtube-hook.content.ts`).
4. Register host permissions in `wxt.config.ts` and tests for the adapter.

## Confidence rules

Each entry has a `confidence` field:

| Value | Meaning | Shown by default |
|-------|---------|------------------|
| `verified-2-sources` | At least two independent checks passed in `validation-report.json` | Yes |
| `single-source` | One check passed | No (enable **Include unverified words** in settings) |
| `machine` | Machine translation or unchecked | No |

The validator enforces that `confidence` matches `validation-report.json`. Do not bump a word to `verified-2-sources` without evidence in the report.

## Pull request checklist

- [ ] `npm run typecheck` passes
- [ ] `npm test` passes
- [ ] `npm run validate:packs` passes (if packs changed)
- [ ] `npm run build` passes
- [ ] User-visible behavior described in the PR summary
- [ ] No secrets or API keys in committed files

## Design reference

Architecture and learning rules: [docs/DESIGN.md](docs/DESIGN.md). Task breakdown for agents: [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md).