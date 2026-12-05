# T03: Engine, English source adapter, Kannada target adapter

Wave 1, own worktree. Model: Sonnet. Pure functions only: no DOM, no `chrome.*`.

## You own

`src/core/engine/select.ts`, `src/core/engine/learning.ts`, `src/core/engine/quiz.ts`, `src/adapters/source/en.ts`, `src/adapters/target/kn.ts`, `test/core/engine/*.test.ts`, `test/adapters/*.test.ts`.

All thresholds come from `CONFIG` in `src/core/config.ts`. All types come from `src/core/types.ts`.

## English source adapter (`en.ts`, exports `enAdapter: SourceAdapter`)

- `tokenize`: split into word tokens (`/[A-Za-z]+(?:'[A-Za-z]+)?/g`) and the non-word text between them, preserving the original string exactly when joined.
- `lemmaCandidates(word)`: lowercase, strip trailing `'s`, then return `[w, w minus "ies" + "y", w minus "es", w minus "s"]`, deduplicated, only those that differ and are non-empty.
- `isSwappable(tokens, i, entry)`:
  - false if the token is capitalised and is not the first word token of the line (likely a proper noun);
  - if `entry.needsDet`, true only when the previous word token (lowercased) is in: a, an, the, my, your, his, her, its, our, their, this, that, these, those, some, any, every, each, no, what, which, one, two, three, many, much, more, most, few;
  - a plural-stripped match only counts for `pos === 'n'` (enforce in the selector, see below).

## Kannada target adapter (`kn.ts`, exports `knAdapter: TargetAdapter`)

- `display(entry)`: `entry.roman`, but if `collidesWithEnglish`, insert `·` between syllables. Syllable split rule: break after each vowel group when followed by a consonant (`male` → `ma·le`, `hana` → `ha·na`, `kai` → `kai`). Keep it to this simple rule.

## Selector (`select.ts`)

- `buildFormIndex(pack: CompiledPack): Map<string, ConceptId>`: every form → concept.
- `stateOf(entry?: VocabEntry): WordState` per the thresholds (`known` flag or `exp >= KNOWN_AT` → known; `>= LEARNING_AT` → learning; `>= 1` → seen; else new).
- `chooseSwap(tokens, ctx): SwapChoice | null` where ctx = `{ pack, index, vocab, packId, now, canIntroduce, source }`.
  - For each word token: find the first lemma candidate in the index (plural candidates only if the concept's `pos === 'n'`); skip disabled entries; skip if `!source.isSwappable`.
  - Priority: known and `now - lastExpAt >= REVIEW_AFTER_MS` → 2; seen/learning and `now - lastExpAt >= SPACING_MS` → 3; seen/learning within spacing → 0.5; new → 1 if `canIntroduce` else 0; known not due → 0.
  - Return the highest priority > 0 (first wins ties), else null.

## Learning (`learning.ts`), all mutate the passed `Vocab` and use `VocabKey` = `${packId}:${conceptId}`

- `recordExposure(vocab, key, now): boolean` (true if first ever). Counts only if first exposure or `now - lastExpAt >= SPACING_MS`.
- `recordHover(vocab, key)`: `hovers++`, `known = false`, `exp = max(1, min(exp, KNOWN_AT - 1) - 1)`.
- `gradeQuiz(vocab, key, knewIt)`: knew → `exp = min(exp + QUIZ_KNEW_BONUS, KNOWN_AT)`; not → `known = false`, `exp = min(exp, QUIZ_MISS_CAP)`.
- `countNewToday(vocab, packId, now)`: entries of that pack with `firstSeenAt` since local midnight.
- `stats(vocab, packId)`: counts of seen/learning/known.

## Quiz (`quiz.ts`)

- `quizQueue(vocab, packId, now): VocabKey[]`: words seen today first, then known words due for review, max `QUIZ_SIZE`.

## Tests

Cover: tokenizer round trip, lemma candidates, needsDet rule, proper-noun skip, priority order, daily cap via `canIntroduce`, spacing (repeat within 2 min not counted), hover and quiz math, review due after 7 days, collision display. Use a small inline `CompiledPack` fixture (5 entries).

## Done when

Tests and typecheck pass. Commit: `T03: selection engine and en/kn adapters`.
