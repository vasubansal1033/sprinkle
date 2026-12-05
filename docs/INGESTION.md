# Vocabulary ingestion: design proposal

Status: accepted 2026-12-05 (open-question recommendations adopted), not built. Builds on [DESIGN.md](DESIGN.md) phase 2 ("user overlay, CSV").

## Problem

Today vocabulary only grows when a maintainer edits `packs/<id>/entries.json` and ships a release. That has three costs:

1. **The pack doesn't match what the learner watches.** A cooking channel needs "onion" and "pan"; the shipped 150 words are generic. Swaps feel random, and the learner hears words they never see swapped.
2. **The learner can't act on curiosity.** When they wonder "what is *river* in Kannada?", there is nowhere to put the answer.
3. **Contributors have no on-ramp.** Adding a language pair means hand-editing JSON and running the validator from a clone.

The user overlay (`setOverlayEntry` in `src/core/storage/store.ts`) can only **patch concepts that already exist in the pack**. `activeEntries` in `src/core/storage/merge.ts` loops over `pack.entries`, so a word the pack lacks can never appear. Ingestion has to add new concepts, not just edit existing ones.

## Goal and non-goals

**Goal:** a learner can add a word they care about in under 10 seconds, without leaving the video, and see it swapped from the next caption onwards. Words they add can flow upstream into the shared pack if they choose.

**Non-goals for this phase:** accounts, cloud sync, a hosted shared dictionary, runtime machine translation, phrases or verbs (verbs need conjugation, out of scope per DESIGN.md).

## Users and jobs

| Who | Job | Ingestion path |
|---|---|---|
| Learner, mid-video | "I want *this* word" | Select in caption → Add (I1) |
| Learner, after a week | "Which words do I keep hearing?" | Missing-word suggestions (I2) |
| Learner with a teacher or word list | "Load my 40 class words" | CSV/TSV paste import (I3) |
| Contributor | "Grow the shared en-kn pack, or start en-ta" | Export as pack patch → PR (I3) |

## On the RocksDB idea

RocksDB is a good engine for a server holding millions of keys under heavy writes. It doesn't fit here, for four reasons:

1. **It can't run in the extension.** RocksDB is a native C++ library. A Chrome MV3 extension can only use browser storage (`chrome.storage`, IndexedDB). Using RocksDB means running a backend server, and the design is local-first with no backend.
2. **The data is tiny.** One entry is about 200 bytes. Even 5,000 user words plus a 20,000-word base pack is under 5 MB, which fits in memory, so a storage engine buys nothing.
3. **Ingestion needs queries, and RocksDB only gives keys.** Moderation and suggestions ask things like "pending entries for en-kn, newest first" or "lemmas seen more than 5 times with no entry". A key-value store makes you build those indexes by hand.
4. **Shared data already has a store: git.** Packs are JSON in the repo, licensed ODbL, checked by the validator in CI. Pull requests already provide review, history and attribution, which a database would have to rebuild.

Options compared:

| Option | Runs where | Fits now? | When it would make sense |
|---|---|---|---|
| `chrome.storage.local` + `unlimitedStorage` | extension, readable from content scripts | **Yes (recommended for I1–I3)** | Already used. User words number in the hundreds. |
| IndexedDB in the background worker | extension origin only | Later | If sightings or imports grow past ~10k rows and need indexed queries. Content scripts must message the background, because IndexedDB opened in a content script belongs to youtube.com, not the extension. |
| Git packs + PRs | GitHub | **Yes, for shared vocabulary** | Already the source of truth. |
| Hosted DB (SQLite/D1/Postgres) | server | Not yet | Only if we add accounts, sync, or one-click community submissions without GitHub. Even then a relational store fits better than RocksDB because of the query needs above. |

**Recommendation:** no new database. User entries go in `chrome.storage.local`, the shared pack stays in git, and moving to IndexedDB is a known path if volume ever requires it.

## Data model changes

### User concepts

A user word needs a concept ID. Rule:

- If the English lemma (via `enAdapter`) matches a concept in `packs/en/concepts.json`, reuse that ID (`river.n`). The user word then counts as a translation of the shared concept, and an upstream contribution merges cleanly.
- Otherwise create `u.<lemma>.<pos>` (e.g. `u.ghee.n`). The `u.` prefix can never collide with a pack concept, and a maintainer renames it when it goes upstream.

### New types (sketch, for the contract task)

```ts
type Origin = 'pack' | 'user' | 'import';

interface UserEntry extends PackEntry {     // roman, native, confidence, ...
  concept: ConceptId;
  english: string;                          // display lemma
  forms: string[];                          // surface forms, default from enAdapter
  pos: Pos;
  needsDet: boolean;
  origin: Exclude<Origin, 'pack'>;
  addedAt: number;
  context?: { videoId: string; cueText: string };  // where it was captured
}
// Confidence gains 'user'.
// Storage key 'userEntries': Record<PackId, Record<ConceptId, UserEntry>>
```

`native` becomes optional for user entries. A learner who can't read Kannada can't type it, and romanised-only display is already the default.

### Merge order (replaces current `activeEntries`)

`base pack → user entries (add new or replace base) → overlay patches → drop disabled → confidence filter`

User entries always pass the confidence filter: the learner wrote them, so hiding them behind "include unverified words" would be confusing.

## Pipeline

Every ingestion path runs the same five steps, implemented once in `src/core/ingest/` so the popup, content script and import all share it.

1. **Capture.** Raw input: selected text, CSV row, or a suggestion accepted.
2. **Normalise.** Lemmatise English with `enAdapter` ("rivers" → "river"), lowercase, trim. Romanised text: lowercase ASCII, collapse spaces, strip middle dots (display adds them back).
3. **Validate.** The same rules as the pack validator: POS is supported, roman is non-empty ASCII, no duplicate surface form within the pack. This needs the pure rules moved from `scripts/lib/validate.ts` into `src/core/packs/rules.ts`, so the build script and the extension share one rule set and can't drift.
4. **Resolve conflicts.** If the concept already has a pack entry, show it ("Pack says *nadi*. Use yours instead?"). Yes stores an overlay patch, not a duplicate entry.
5. **Store and apply.** Write `userEntries`. The content script listens on `storage.onChanged`, rebuilds the form index and clears memoised cue plans, so the word can swap from the next cue.

Example walk-through: the learner selects "rivers" in a caption and types `nadi`. Normalise gives lemma `river`, POS `n` (from concepts.json), roman `nadi`. Validation passes. There's no pack entry for `river.n`, so the stored entry is `en-kn:river.n` with origin `user`. On the next cue, "the river was cold" can swap to "the **nadi** was cold".

## Features by phase

### I1: Add from caption (MVP of ingestion)

- **Hover or select** an unswapped caption word → small "+" chip → mini form: English (prefilled lemma, editable), romanised (required), Kannada script (optional), POS (prefilled from concepts.json, else noun).
- The video **does not pause** automatically. Passive learning matters more than the form, and the learner can pause themselves.
- Popup **"My words"** list: edit, disable, delete user entries.
- Backup export v2 includes `userEntries`. Import still accepts v1.
- New user words **skip the 10-new-words-a-day cap**. The learner asked for them, so they count as an intentional add.

### I2: Missing-word suggestions

- The controller already tokenises every cue. For nouns and adjectives with no entry, increment a local `sightings` counter (lemma → count, last seen, one sample line). Cap at the top 2,000 lemmas, drop the rest, keep it local, and leave it out of the export.
- Popup "Suggested" tab: "You heard *onion* 23 times this week" → Add opens the I1 form.
- This is the differentiator: the vocabulary grows from what this learner actually watches, which no shipped pack can match.
- Filters: stop words, proper nouns (existing capitalised-mid-line rule), lemmas shorter than 3 letters.

### I3: Bulk import and contribute upstream

- **Paste import:** CSV or TSV with columns `english, roman[, native, pos]`, shown as a preview table with per-row validation errors before committing. Rows that fail are skipped with a reason, never silently dropped.
- **Contribute:** "Export for pack" writes `entries.patch.json` in exact pack format (`u.` concepts listed separately with proposed IDs) and opens a prefilled GitHub "new issue" link with instructions. The maintainer runs `npm run validate:packs` and the Alar/Google cross-check, so a contributed word enters the pack as `single-source` or `verified-2-sources` like any other. User data never reaches GitHub without the user clicking.
- New script `npm run packs:apply-patch <file>` merges a patch into a pack and runs the validator. That lets contributors skip hand-editing JSON.

### I4 (later, ties into DESIGN phase 3): assisted fill

- **Offline hint:** a build-time English→Kannada candidate index derived from Alar (ODbL, compatible), trimmed to common English lemmas. The add form shows "Alar suggests: *nadi, hole*", and the user picks one, so they're not typing from memory.
- **Online provider:** only with the user's own API key, per DESIGN phase 3. Results are marked `machine`.
- Needs a size check: if the trimmed index is over ~1 MB, ship it as a separate lazy-loaded asset.

## Collisions for user words

Runtime collision checking would need the English word list (`an-array-of-english-words`, several MB) in the extension. Cheaper plan: ship a compact set of the 20k most common English words (~150 KB) in the add form and warn "*mane* looks like English *mane*. Add a pronunciation hint?" The full check still runs upstream in CI when a word is contributed.

## Success metrics (local, never sent anywhere)

- 70% of active learners add at least 5 words in their first two weeks. Measured by the learner themselves via habit stats, since there's no telemetry.
- Share of swaps from user words versus pack words: a growing share means the pack is personalising.
- Upstream: number of merged contribution patches per release.

## Risks

| Risk | Mitigation |
|---|---|
| Learners save wrong translations and memorise them | Show the pack's or Alar's entry next to theirs when they differ. User words are tagged "yours" in the hover. |
| A bad contributed word reaches everyone | Upstream goes through the same validator plus two-source check, and single-source words stay off by default. |
| The add UI breaks passive viewing | One chip, no auto-pause, form dismisses with Esc. Words take effect from the next cue. |
| Storage quota | `unlimitedStorage` permission; sightings capped at 2,000 lemmas. |
| Validator rules diverge between build and runtime | One shared `src/core/packs/rules.ts`. |

## Suggested build tasks (herdr waves, same style as BUILD_PLAN)

| Wave | Task | Owns |
|---|---|---|
| A | T10 contracts: `UserEntry`, `Origin`, `'user'` confidence, storage keys, backup v2 schema | `types.ts`, `config.ts`, schemas |
| B | T11 shared rules: move pure checks to `src/core/packs/rules.ts`, scripts import them | `src/core/packs/`, `scripts/lib/validate.ts` |
| B | T12 ingest core: normalise, validate, resolve, store; merge order; `storage.onChanged` rebuild | `src/core/ingest/`, `merge.ts`, `store.ts` |
| C | T13 caption add chip and form | `src/sites/youtube/overlay*`, new `addForm.ts` |
| C | T14 popup "My words", backup v2 | `popup/views/words.ts`, `backup.ts` |
| D | T15 sightings and suggestions (I2) | controller hook, `popup/views/suggested.ts` |
| D | T16 paste import, pack-patch export, `packs:apply-patch` (I3) | `popup/views/import.ts`, `scripts/` |

## Open questions

1. **Does a user word go live at once, or after a check?** Recommendation: at once. Delay kills the "I just learned this" moment.
2. **Should user words count towards the 10-a-day cap?** Recommendation: no (see I1).
3. **Is a server ever in scope** (sync across devices, one-click community submissions)? Recommendation: not now. Revisit if a contributor base appears, and use a relational store then.
4. **Upstream channel:** GitHub issue with attachment (low friction for non-developers) or PR only? Recommendation: issue first, maintainers convert.
5. **Should sightings also record Kannada words heard in Kannada videos?** That's the reverse direction (Kannada → English); out of scope until a second direction exists.

## Symptom and cause (for when it's built)

| Symptom | Likely cause |
|---|---|
| Added word never swaps | Lemma mismatch: user typed "rivers", form index has only "river"; or the word is a verb (unsupported POS) |
| Added word swaps only after reload | Content script missed `storage.onChanged`, or memoised cue plans not cleared |
| Word hidden despite being added | Merge order wrong: confidence filter applied before user entries were exempted |
| Suggestions full of names | Capitalised-mid-line filter not applied to sightings |
| Import silently drops rows | Row errors not surfaced in preview table |
| Contributed patch fails CI | `u.` concept not renamed to a real concept ID, or missing `pronHint` on a collision |
