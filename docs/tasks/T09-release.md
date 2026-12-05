# T09: Integration, docs, release zip

Runs in the main checkout after waves 1 and 2 are merged. Model: Sonnet.

## You own

`README.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `packs/_template/README.md`, and small integration fixes anywhere (list each in FILES).

## Steps

1. `npm ci && npm run typecheck && npm test && npm run validate:packs && npm run build`. Fix integration breaks only; anything larger → BLOCKED with details.
2. **README.md**: what Sprinkle does (one paragraph and one example caption line), status (pre-alpha), install from a release zip (load unpacked steps), build from source, how it learns (states table from `docs/DESIGN.md` "Learning model"), privacy (nothing leaves the browser), licenses (MIT code, ODbL packs), link to CONTRIBUTING.
3. **CONTRIBUTING.md**: dev setup; adding words to an existing pack (edit `entries.json`, run `npm run words:check` with an optional `GOOGLE_TRANSLATE_API_KEY`, then `npm run validate:packs`); adding a new language pack (copy `packs/_template`, write a target adapter in `src/adapters/target/<lang>.ts`, register it); adding a site (implement `SiteAdapter`, reuse `controller.ts`); the confidence rules; PR checklist.
4. **packs/_template/README.md**: field-by-field explanation of `pack.json` and `entries.json`.
5. **CHANGELOG.md**: `0.1.0`: first pre-alpha.
6. Set version `0.1.0` in `package.json` (this task may edit it) and run `npm run zip`.

## Human gate (put in NOTES)

Final watch-through, then `git push`, tag `v0.1.0`, and attach `.output/sprinkle-0.1.0-chrome.zip` to a GitHub release.

## Done when

All commands in step 1 pass, the zip exists. Commit: `T09: docs and 0.1.0 release prep`.
