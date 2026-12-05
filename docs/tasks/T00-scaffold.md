# T00: Scaffold repo, tooling, CI

Runs in the main checkout (no worktree). Model: Sonnet.

## Goal

An empty but working project: WXT extension that builds, Vitest that runs, CI that passes, and every dependency later tasks need already installed.

## You own

Everything at the repo root except `docs/`, `AGENTS.md` and `CLAUDE.md`, which already exist.

## Steps

1. `git init -b main`, then commit the existing `docs/`, `AGENTS.md`, `CLAUDE.md` as the first commit: `T00: add design and build plan`.
2. `npm init -y`, set `"private": true`, `"type": "module"`, `"license": "MIT"`, name `sprinkle`.
3. Install dev dependencies (exact set; later tasks may not add any):
   `wxt typescript vitest happy-dom ajv ajv-formats yaml tsx an-array-of-english-words @types/node`
4. `wxt.config.ts`: `srcDir: 'src'`, manifest name "Sprinkle", description "Learn a language passively from YouTube captions.", `permissions: ['storage']`, `host_permissions: ['https://www.youtube.com/*']`.
5. `tsconfig.json` extending `.wxt/tsconfig.json`, `strict: true`.
6. `vitest.config.ts`: `environment: 'happy-dom'`, `include: ['test/**/*.test.ts']`.
7. `package.json` scripts:
   - `dev`: `wxt`
   - `prebuild`: `npm run build:packs`
   - `build`: `wxt build`
   - `zip`: `wxt zip`
   - `test`: `vitest run`
   - `typecheck`: `wxt prepare && tsc --noEmit`
   - `build:packs`: `tsx scripts/build-packs.ts`
   - `validate:packs`: `tsx scripts/validate-packs.ts`
   - `words:check`: `tsx scripts/words/check.ts`
8. Stub scripts that print `not implemented yet` and exit 0: `scripts/build-packs.ts`, `scripts/validate-packs.ts`, `scripts/words/check.ts`. (T04 and T05 replace them.)
9. Empty folders with `.gitkeep`: `src/core`, `src/adapters/source`, `src/adapters/target`, `src/sites/youtube`, `src/entrypoints/popup`, `src/generated`, `packs`, `test/fixtures/captions`.
10. One placeholder test `test/smoke.test.ts` (`expect(1).toBe(1)`) so the suite is never empty.
11. `.gitignore`: `node_modules`, `.output`, `.wxt`, `.cache`, `src/generated/*` except `.gitkeep`.
12. `.github/workflows/ci.yml`: on push and pull_request, Node 22, `npm ci`, `npm run build:packs`, `npm run typecheck`, `npm test`, `npm run validate:packs`. (Packs are built first because code imports the generated files.)
13. `LICENSE`: MIT, copyright "Sprinkle contributors". `packs/LICENSE`: one paragraph saying pack data is licensed under the Open Database License (ODbL) 1.0 with a link to https://opendatacommons.org/licenses/odbl/1-0/.
14. `.claude/settings.json`:
    ```json
    { "permissions": { "allow": [
      "Bash(npm run *)", "Bash(npm test*)", "Bash(npx vitest *)", "Bash(npx tsc *)", "Bash(npx tsx *)",
      "Bash(git add *)", "Bash(git commit *)", "Bash(git status*)", "Bash(git diff*)", "Bash(git log*)"
    ] } }
    ```
15. `README.md`: three lines: name, one-sentence description, "Pre-alpha. See docs/DESIGN.md."
16. Save the lead's herdr helpers as executable scripts, copied verbatim from the "Lead loop" section of `docs/BUILD_PLAN.md`: the body of `spawn()` as `tools/herd/spawn.sh` (args `$1` task, `$2` model) and the body of `merge()` as `tools/herd/merge.sh` (arg `$1` branch), each starting with `#!/usr/bin/env bash` and `set -euo pipefail`. Add `"Bash(tools/herd/*)"` to the allow-list in step 14.

## Done when

- `npm test`, `npm run typecheck`, `npm run build` and `npm run validate:packs` all succeed.
- Commit: `T00: scaffold project`.
