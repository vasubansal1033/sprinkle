# Build plan: multi-agent with herdr

This plan builds phases 0 and 1 of [DESIGN.md](DESIGN.md) with one **lead** Claude Code agent coordinating several **worker** agents, each in its own herdr pane and git worktree. It is written to keep token use low: every worker gets a small, self-contained brief and never needs the whole design.

Herdr commands below follow the herdr agent skill for v0.9.5 (`herdr --skill` prints the copy bundled with your binary). Check `herdr agent --help` once on your installed version before starting.

## Roles

| Role | Model | Does | Never does |
|---|---|---|---|
| **Lead** | Opus | Spawns workers, merges branches, runs the full test suite, updates the task board | Writes feature code, reads full diffs, explores source files |
| **Worker** | `composer-2.5-fast` (`claude-haiku-5-5-thinking-medium` for T05) | One task brief, in its own worktree, **one atomic commit** on its branch | Reads other tasks' briefs, edits files outside its ownership list, adds dependencies |
| **Reviewer** (optional, once per wave) | `composer-2.5-fast` | Reads `git diff main...<branch>` for a finished wave, reports bugs in ≤10 lines | Edits code |
| **Human** (you) | | Approves blocked prompts, runs the manual browser checks, supplies the Google API key | |

## Token rules

These rules are why the plan is cheap. The lead enforces them, and `AGENTS.md` repeats the worker-facing ones.

1. **Small briefs.** Each task brief in `docs/tasks/` is under ~80 lines and lists exactly which files to read and which files the worker owns. Workers do not explore the repository.
2. **Contracts first.** T01 writes every shared type and interface in `src/core/types.ts` and `src/core/config.ts` before any parallel work starts. Parallel workers code against those contracts, so they never need to read each other's code.
3. **Fresh agent per task.** A worker is started for one task and stopped when it reports DONE. No long-lived worker accumulates context.
4. **Short reports.** Workers end with the fixed 6-line report (see `AGENTS.md`). The lead reads only the last ~25 lines of a worker's pane, never the full transcript.
5. **Tests are the review.** The lead judges a branch by its test output and `git diff --stat`, not by reading code. One optional reviewer pass per wave, on the diff only.
6. **Targeted commands.** Workers run only their own tests (`npx vitest run <path>`) and pipe long output through `tail -n 30`.
7. **No dependency changes in parallel.** T00 installs every dependency. A worker that needs a new package reports BLOCKED instead of editing `package.json`.
8. **Two attempts, then stop.** A worker that fails the same test twice reports BLOCKED with the error instead of looping.
9. **No web research by workers,** except T05, which is a data task. Facts workers need are already in their brief.
10. **Model tiering.** Lead stays on a strong model (session default). Workers default to `composer-2.5-fast`. T05 uses `claude-haiku-5-5-thinking-medium`. Grok Build: `/sprinkle-build` or `.grok/workflows/sprinkle-build.js` (wave `0`–`3`).

## Task board

Tasks in the same wave run in parallel and own disjoint files. A wave starts only after the previous wave is merged into `main`.

| Wave | Task | Title | Depends on | Model | Human gate |
|---|---|---|---|---|---|
| 0 | [T00](tasks/T00-scaffold.md) | Scaffold repo, tooling, CI | none | Sonnet | none ✅ |
| 0 | [T01](tasks/T01-contracts.md) | Shared types, config, pack schemas | T00 | Sonnet | none ✅ |
| 1 | [T02](tasks/T02-caption-spike.md) | YouTube caption capture + parser (Phase 0 spike) | T01 | Sonnet | **load unpacked, play 5 videos** ✅ |
| 1 | [T03](tasks/T03-engine.md) | Engine + English source adapter + Kannada target adapter | T01 | Sonnet | none ✅ |
| 1 | [T04](tasks/T04-pack-tooling.md) | Pack build and validator scripts | T01 | Sonnet | none ✅ |
| 1 | [T05](tasks/T05-word-data.md) | 150 verified en-kn words | T01 | Opus | Alar-only ✅ |
| 1 | [T06](tasks/T06-storage.md) | Storage layer and pack merge | T01 | Sonnet | none ✅ |
| 2 | [T07](tasks/T07-youtube-overlay.md) | YouTube site adapter and overlay | T02, T03, T04, T06 | Sonnet | **manual check on 5 videos** ✅ |
| 2 | [T08](tasks/T08-popup.md) | Popup: first run, settings, stats, quiz, export | T03, T06 | Sonnet | none ✅ |
| 3 | [T09](tasks/T09-release.md) | Integration, README, CONTRIBUTING, release zip | all | Sonnet | **final manual check** ✅ |

### Ingestion ([INGESTION.md](INGESTION.md))

Spawn with `tools/herd/wave-ingest.sh A` … `D`. Stop stale workers: `tools/herd/stop-worker.sh <name>`.

**Lead coordinates workers** (run in this Herdr pane; you get one summary when finished):

```bash
tools/herd/lead-finish-wave.sh D   # wait STATUS → merge → test → stop panes
```

Or wait only: `tools/herd/lead-coordinate.sh w-t15 w-t16`

| Wave | Task | Title | Depends on | Model |
|---|---|---|---|---|
| A | [T10](tasks/T10-ingestion-contracts.md) | Ingestion types, backup v2 contract | T09 | composer-2.5-fast ✅ |
| B | [T11](tasks/T11-pack-rules.md) | Shared pack rules | T10 | composer-2.5-fast ✅ |
| B | [T12](tasks/T12-ingest-core.md) | Ingest pipeline and merge | T10, T11 | composer-2.5-fast ✅ |
| C | [T13](tasks/T13-caption-add.md) | Add from caption (I1) | T12 | composer-2.5-fast ✅ |
| C | [T14](tasks/T14-popup-words.md) | My words + backup v2 | T12 | composer-2.5-fast ✅ |
| D | [T15](tasks/T15-sightings.md) | Suggestions (I2) | T12, T13 | composer-2.5-fast ✅ |
| D | [T16](tasks/T16-import-contribute.md) | Import + pack patch (I3) | T12, T14 | haiku-medium ✅ |

### Web text ([WEB_TEXT.md](WEB_TEXT.md))

```bash
tools/herd/wave-web.sh E   # … through H
tools/herd/lead-finish-wave.sh E
tools/herd/cleanup-worktrees.sh   # after all merges
```

| Wave | Task | Title | Depends on | Model |
|---|---|---|---|---|
| E | [T17](tasks/T17-web-contracts.md) | Web text types and config | T16 | composer-2.5-fast ✅ |
| F | [T18](tasks/T18-session-extract.md) | Shared `session.ts` | T17 | composer-2.5-fast ✅ |
| F | [T19](tasks/T19-web-planner.md) | extract + planner | T17 | composer-2.5-fast ✅ |
| G | [T20](tasks/T20-web-render.md) | render + tooltip | T19 | composer-2.5-fast ✅ |
| G | [T21](tasks/T21-web-permissions.md) | manifest + popup + background | T17 | composer-2.5-fast ✅ |
| H | [T22](tasks/T22-web-controller.md) | web controller + entrypoint | T18–T21 | composer-2.5-fast ✅ |

T00 and T01 run one after the other in the main checkout (they touch shared files). Waves 1 and 2 use one worktree per task.

## One-time setup (human)

```bash
brew install herdr jq
```

```bash
herdr integration install claude
```

Create the repository folder (this folder already holds `docs/`), then open it in herdr:

```bash
cd ~/projects/sprinkle && herdr
```

In the first pane, start the lead:

```bash
claude --model opus
```

Give the lead this prompt (Grok in Herdr):

> You are the lead for this repo. Read docs/BUILD_PLAN.md and AGENTS.md only. Follow the "Lead loop" in BUILD_PLAN.md. Spawn workers with `tools/herd/wave-spawn.sh` or `tools/herd/spawn.sh`; never use Grok Execute `sprinkle-build` while Herdr is active.

## Lead loop

Each Bash call the lead makes starts a fresh shell, so shell functions don't persist between calls. Herdr helpers live in `tools/herd/`: `spawn.sh` (one worker + worktree + grok pane), `wave-spawn.sh` (parallel wave), `merge.sh`, `wait-report.sh`. Wave 1 with Alar-only: `SPRINKLE_T05_ALAR_ONLY=1 tools/herd/wave-spawn.sh 1`. Paths assume the main checkout is `~/projects/sprinkle` and worktrees go next to it.

### Spawn a worker

```bash
spawn() { # usage: spawn T03 sonnet
  local task=$1 model=$2
  local name="w-$(echo "$task" | tr 'A-Z' 'a-z')"
  local dir="$HOME/projects/sprinkle-$name"
  git -C ~/projects/sprinkle worktree add "$dir" -b "$name" main
  (cd "$dir" && npm ci --silent)
  local pane
  pane=$(herdr pane split --current --direction down --cwd "$dir" --no-focus | jq -r .result.pane.pane_id)
  herdr agent start "$name" --kind claude --pane "$pane" -- --model "$model"
  herdr agent prompt "$name" "Do task $task. Read AGENTS.md and the brief in docs/tasks/ whose name starts with $task. Nothing else unless the brief says so."
}
```

For wave 0, skip the worktree: run T00 and then T01 in a pane whose cwd is the main checkout.

### Wait for and read a worker

```bash
herdr agent wait w-t03 --timeout 3600000
```

```bash
herdr agent read w-t03 --source recent-unwrapped --lines 25
```

If the state is `blocked`, the worker is at a permission prompt or asking a question. Tell the human. Do not approve permission prompts on the human's behalf.

### Merge a finished task

```bash
merge() { # usage: merge w-t03
  local name=$1
  cd ~/projects/sprinkle
  git merge --no-ff "$name" -m "Merge $name"
  npm test 2>&1 | tail -n 30
  git worktree remove "$HOME/projects/sprinkle-$name"
}
```

Merge wave tasks in board order. T04 must merge before T05; after merging T05, run `npm run validate:packs`. T05 writes collision flags by eye before T04's checker exists, so a few `pronHint` errors are expected there: hand them to a short fix worker. If tests fail after a merge, start a fresh worker with a one-paragraph fix brief that names the failing test and the two branches involved.

### Stop a worker

When a worker reports DONE, exit its agent (`herdr agent send-keys w-t03 ctrl+c` twice, or type `/exit` in its pane) and close the pane.

### Update the board

After each merge, the lead adds `✅` to the task's row in this file and commits. That is the only shared state between sessions: a new lead resumes by reading this table.

## Human gates

| Gate | When | What you do |
|---|---|---|
| Spike (T02) | After T02 reports DONE | `npm run build`, load `.output/chrome-mv3` unpacked in Chrome, play the 5 videos listed in T02's report, run the export snippet it gives you, and save the captured responses to `test/fixtures/captions/`. Tell the lead pass or fail. |
| API key (T05) | Before T05 starts | `export GOOGLE_TRANSLATE_API_KEY=...` in T05's pane, with the key restricted to the Cloud Translation API and a daily quota cap. Or tell the lead to run Alar-only (all words `single-source`). |
| Overlay check (T07) | After T07 reports DONE | Reload the extension and watch 2 minutes of each spike video. Report anything wrong in one line per issue. |
| Release (T09) | Before tagging | Final watch-through, then `git push` and create the GitHub release yourself. |

## Permissions

T00 writes `.claude/settings.json` with an allow-list for the commands workers run all the time (`npm`, `npx vitest`, `npx tsx`, `git add/commit/status/diff/log`). That removes most permission prompts without giving workers `git push` or network tools.

## Expected cost profile

- The lead reads about 25 lines per worker report and about 30 lines of test output per merge, so its context stays small across the whole build.
- Each worker reads `AGENTS.md`, `src/core/types.ts`, `src/core/config.ts` and its brief, which is roughly 300 lines before it writes anything.
- The expensive tasks are T05 (word data and verification) and T07 (YouTube integration). Everything else is small and mechanical.
