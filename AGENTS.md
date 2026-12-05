# Rules for agents working on Sprinkle

Sprinkle is a Chrome extension (TypeScript, WXT, Manifest V3) that swaps a few words in English YouTube captions into the language being learned. Full design: `docs/DESIGN.md`. **Workers do not read it**; your task brief has everything you need.

## Before you start

Read only:
1. This file.
2. Your task brief in `docs/tasks/`.
3. `src/core/types.ts` and `src/core/config.ts` (once T01 has merged).
4. Any other file your brief explicitly lists.

Do not explore the repository, search the web, or read other task briefs.

## While you work

- Edit only the files your brief lists under "You own". If you need to change anything else, stop and report BLOCKED.
- Do not edit `package.json`, `package-lock.json`, `src/core/types.ts` or `src/core/config.ts` (T00 and T01 own them). Need a dependency or a type change? Report BLOCKED with the exact change.
- Run only your own tests: `npx vitest run <your test path> 2>&1 | tail -n 30`.
- If the same test fails twice after trying to fix it, stop and report BLOCKED with the error.
- Keep code simple. No features beyond the brief, no speculative options.
- Code, comments and commit messages are in plain English.

## When you finish

1. All your tests pass and `npx tsc --noEmit 2>&1 | tail -n 20` is clean.
2. Commit on your branch with a short message: `<task id>: <what it does>`. Do not push.
3. End with exactly this report and nothing after it:

```
STATUS: DONE | BLOCKED
TASK: T0x
BRANCH: <branch name>
FILES: <files you created or changed, comma-separated>
TESTS: <command> → <N passed / N failed>
NOTES: <at most 3 lines: anything the lead or human must do or know>
```
