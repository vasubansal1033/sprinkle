# T05: 150 verified English → Kannada words

Wave 1, own worktree. Model: **Opus** (translation judgement). This is the one task allowed network access and web lookups.

## You own

`packs/en/concepts.json`, `packs/en-kn/pack.json`, `packs/en-kn/entries.json`, `packs/en-kn/validation-report.json`, `packs/en-kn/rejected.json`, `scripts/words/*.ts`, `.cache/` (gitignored).

Read also: `packs/schema/*.json`, `packs/_template/*`.

## Word selection

- About 200 candidates, so that 150 survive verification.
- Only: concrete nouns (home, family, body, nature, animals, food, places, objects, time units), basic colour and size adjectives, and the adverbs today, tomorrow, yesterday.
- No verbs, phrases, numbers, or words Kannada borrowed from English (bus, car, phone).
- Concept IDs are `<lemma>.<pos>`. Forms are lowercase and include regular plurals only if irregular (`children`, `teeth`); the engine strips regular plurals itself.
- Set `needsDet: true` for nouns often used as verbs in English: book, name, work, help, love, rain, fire, water, face, head, hand, table, answer, question, dream, fear, time, train, number, shop, market, fish, star, wind, milk, oil, doctor, voice, minute, man, woman, chair.

## Kannada and romanisation

- Use standard dictionary (written) forms in singular.
- Romanisation: lowercase, long vowels doubled (aa, ee, oo), `e`/`o` for both short and long e/o, retroflex unmarked (ḷ→l, ṇ→n, ṭ→t, ḍ→d), ś/ṣ → `sh`, c → `ch`, no diacritics. Examples: ನೀರು neeru, ಮನೆ mane, ಊಟ oota, ಕಣ್ಣು kannu, ಶಾಲೆ shaale.
- If the roman form is an English word (check with `collides()` from `scripts/lib/collisions.ts` once T04 merges; until then, judge by eye for common words like male, mane, hana, kai, bili, kone, kopa, hosa, aata), set `collidesWithEnglish: true` and write a `pronHint` in caps-stressed syllables, e.g. `MAH-lay`.

## Verification script (`scripts/words/check.ts`, run via `npm run words:check`)

1. **Alar:** download Alar's data (github.com/alar-dict/data; inspect the repo to find the data file format) into `.cache/alar/`. Check passes if Alar has the `native` word and any of its English definitions contains the English lemma as a whole word.
2. **Google round trip:** if `GOOGLE_TRANSLATE_API_KEY` is set, translate `native` kn→en with the Cloud Translation v2 REST API. Check passes if the result, lowercased, equals the lemma or one of its forms. Never write Google's output into any pack file; only the pass/fail goes in the report. If the key is unset, skip this check and print a warning.
3. Write `validation-report.json` (schema in `packs/schema/`). Set each entry's `confidence`: 2 passes → `verified-2-sources`, 1 → `single-source`. Entries with 0 passes are removed from `entries.json` and listed in `rejected.json` with the reasons.
4. `sources` lists the passing check names (`alar`, `google-roundtrip`).

## pack.json

`id en-kn`, name "English → Kannada", source `en`, target `kn`, version `0.1.0`, schemaVersion 1, license `ODbL-1.0`, romanization `informal-v1`, sourceAdapter `en`, targetAdapter `kn`.

## Done when

- ≥150 entries, ≥120 of them `verified-2-sources` (or all `single-source` if the human chose Alar-only).
- `npm run words:check` re-runs cleanly from the cache.
- Commit: `T05: initial en-kn word pack`. NOTES: counts per confidence and number rejected.
