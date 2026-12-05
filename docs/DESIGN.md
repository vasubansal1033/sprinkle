# Sprinkle design

Sprinkle is an open-source Chrome extension for passive language learning. While you watch English YouTube videos, a few words in the captions are replaced by the language you are learning. The first language pack is English → Kannada, shown in romanised form.

This file is the source of truth for product decisions. Agents implementing tasks read their task brief in `docs/tasks/`, not this file; the lead agent and humans read this one.

## Product

- **Mode:** passive. You watch your usual English content and change nothing about your habits.
- **What you see:** at most one word per caption line is replaced, for example "I drank some **neeru** after the run." Hovering the word shows the English meaning.
- **Who it is for:** built for the author first, open-sourced so anyone can use it and add language packs.
- **Platform:** Chrome desktop only. Netflix and other streaming sites are deferred, but the site-specific code sits behind a `SiteAdapter` interface so they can be added later.

### Success criteria for phase 1

1. 100 words reach "known" within 30 days of real use.
2. The extension stays enabled for 2 weeks without being turned off.

## Language decisions (en-kn pack)

- **Romanisation only.** No Kannada script in captions, no audio. The script is stored in the pack for verification but not displayed.
- **Informal romanisation:** double vowels for long sounds (aa, ee, oo), retroflex consonants unmarked (ḷ→l, ṇ→n), no diacritics. Example: ನೀರು → `neeru`.
- **Collisions with English words** (`male` = rain, `mane` = house, `hana` = money, `kai` = hand): the build sets `collidesWithEnglish` automatically by checking against an English word list. Colliding words are displayed with a middle dot between syllables (`ma·le`), and the hover shows a hand-written `pronHint` such as "MAH-lay".
- **Word types:** nouns, adjectives and time words (today, tomorrow, yesterday). No verbs, phrases or numbers.
- **Initial size:** 150 words, each verified by two independent sources (see "Word verification").
- **Proper nouns in auto-generated captions:** those captions are lowercase, so names like "rose" can be swapped by mistake. This is accepted for now.

## Swap rules

- At most one swap per caption line.
- Density levels set the minimum video time between swaps: Light 20 s, Medium 8 s (default), Heavy 0 s.
- At most 10 new words introduced per day (configurable).
- Words that are often verbs in English ("rain", "work", "help") are marked `needsDet` and only swapped right after a determiner such as "the", "my" or "a".
- Words capitalised in the middle of a line are skipped as likely proper nouns.
- Selection priority within a line: review due > seen/learning word due > new word under the daily cap > nothing.

## Learning model

All numbers live in one config file so they can be tuned.

| State | Rule |
|---|---|
| new | never shown |
| seen | 1 to 3 counted exposures |
| learning | 4 to 9 counted exposures |
| known | 10 or more counted exposures, or marked known by the user |

- An exposure counts only if at least 2 minutes have passed since the last counted exposure of that word. This keeps one long video from marking a word known.
- Hovering a word means the user did not recall it: its count drops by 1 (never below 1), and a known word goes back to learning.
- A known word comes back for review after 7 days without exposure.
- Quiz grading: "Knew it" adds 2 (capped at the known threshold). "Not yet" drops the count to at most 2.

## Captions on YouTube

- The extension turns on YouTube's captions automatically, because the player only downloads captions while they are on. A popup toggle pauses the extension for the current video.
- **Capture:** a script running in the page's own JavaScript context wraps `fetch` and `XMLHttpRequest`, copies the player's `/api/timedtext` responses (which already carry YouTube's proof-of-origin token), and posts them to the content script. Only the English source track is used, not auto-translated tracks.
- **Format:** the player requests `json3`: `{ events: [{ tStartMs, dDurationMs, segs: [{ utf8 }] }] }`. Auto-generated tracks contain one segment per word and "append" events that hold only a newline.
- **Rendering:** Sprinkle draws its own caption overlay synced to the video's current time and hides YouTube's captions only after a track has loaded, so a failure never leaves the user without captions.
- **Fallback:** reading caption text from the page's DOM is built only if the spike shows that capture fails on any captioned test video.
- The popup shows capture status: captured, no track, or pending.

## Popup

- First-run screen: choose the language pack and density.
- Settings: on/off, pack, density, new words per day, include unverified words, pause for this video.
- Quiz: up to 10 words seen today or due for review. Card shows the romanised word, click to reveal the English, then "Knew it" or "Not yet".
- Habit counters, stored locally and never sent anywhere: days active, swaps shown per day, times paused or disabled, quizzes completed.
- Export and import of all data as JSON.

## Extensibility

### Concepts and packs

- Every word is a **concept** with an ID of the form `<english-lemma>.<pos>`, for example `water.n`. A sense suffix is added only when two meanings collide: `bank.n.river`, `bank.n.money`.
- **Source-language data** (`packs/en/concepts.json`) is shared by all packs: concept ID → English forms, part of speech, `needsDet`.
- **Target packs** (`packs/en-kn/`) hold only translations: `pack.json` (metadata) and `entries.json` (concept ID → romanised form, native script, confidence, sources).
- Learning progress is stored per `packId:conceptId`, so it survives pack updates, and several languages can be learned side by side.

### Adapters

- **SourceAdapter** (one per content language, `en` first): tokenise text, produce lemma candidates for a word ("trees" → "tree"), decide whether a token is swappable in context.
- **TargetAdapter** (one per learned language, `kn` first): format an entry for display (for example `ma·le` for collisions). Later it may add inflection such as plural suffixes.
- **SiteAdapter** (one per website, YouTube first): detect the video, capture captions, report current time, mount the overlay, hide native captions, turn captions on, report capture status.

### Adding words

- **In the repository:** edit `entries.json` (or a CSV converted by a script). The build validates the schema, rejects duplicates and enforces the confidence rules.
- **Personal overlay:** a form in the popup (phase 2) saves corrections to local storage. Runtime merge order: base pack → overlay → `disabled` flags.
- **CSV import/export** (phase 2) with columns `concept, english, roman, native, pos, needsDet, confidence`.

## Word verification

There is no fluent reviewer, so each word needs two independent sources to agree.

1. Take common concrete nouns and adjectives from an English frequency list.
2. An LLM drafts the Kannada and the romanisation.
3. **Check 1:** look the Kannada word up in Alar (`github.com/alar-dict/data`, Kannada → English, ODbL) and confirm its English meanings include the original word.
4. **Check 2:** a Google Cloud Translation round trip (English → Kannada → English) using the developer's own key at build time. Google's output is used only as a pass/fail check and is **never stored** in the pack.
5. Words passing both checks get `confidence: "verified-2-sources"`. Words with one source get `single-source` and are hidden by default, behind an "include unverified words" setting. Failed words go to a rejected list for a human glance.
6. The check writes `validation-report.json`. CI verifies the report without needing an API key.

## Storage

- `chrome.storage.local` for settings, vocabulary progress, habit counters and the personal overlay.
- No sync and no server. JSON export/import is the backup.

## Open source

- **Code:** MIT. **Pack data:** ODbL, declared per pack in `pack.json`, because verification against Alar may make the pack a derived database.
- The repository is public from the first commit, with the README marking it pre-alpha.
- Distribution: GitHub release zips (load unpacked) first. Chrome Web Store once phase 1 is stable.
- Contributions: `CONTRIBUTING.md`, a pack template in `packs/_template/`, GitHub Actions running the schema validator and unit tests on every pull request.
- Built from scratch rather than forking MindTheWord (web-only, older codebase, license not confirmed).

## Stack

- TypeScript, WXT (extension framework, Manifest V3), Vitest for unit tests.
- Unit tests for the engine, caption parser (with saved real caption responses as fixtures) and pack validator.
- Manual testing of the YouTube overlay against 5 spike videos. No end-to-end browser automation.

## Phases

| Phase | Scope | Exit |
|---|---|---|
| 0. Spike | Caption capture on 5 videos: 2 with manual captions, 2 auto-generated, 1 without captions | All 4 captioned videos captured; the uncaptioned one reports "no track" |
| 1. MVP | YouTube overlay, 150 verified words, learning model, popup with quiz and settings, packs and validator, CI | Success criteria above |
| 2. Blogs | Article text swapping with the same engine, overlay form, CSV import/export, plural forms, part-of-speech tagger | Words reach known from both video and text |
| 3. Breadth | Translation provider interface (Google first, results stored as `machine` confidence and never shown until checked), a second language pack, Chrome Web Store | A second pack works without engine changes |

Deferred beyond phase 3: Kannada script, audio, phrases, Anki export, streaming sites, Firefox, mobile.
