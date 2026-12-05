# Pack template

Copy this folder to `packs/en-<target>/` when starting a new English → target-language pack.

## `pack.json`

| Field | Description |
|-------|-------------|
| `id` | Pack ID, usually `en-<target>` (for example `en-kn`). Must match the folder name. |
| `name` | Human-readable title shown in the popup. |
| `source` | Source language code. Use `en` for English captions. |
| `target` | Target language code (for example `kn` for Kannada). |
| `version` | Semver string for this pack release. |
| `schemaVersion` | Always `1` for the current JSON schema. |
| `license` | SPDX license for the pack data (for example `ODbL-1.0`). |
| `romanization` | Label for how `roman` is written (for example `informal-v1`). |
| `sourceAdapter` | Source adapter key; use `en` with `src/adapters/source/en.ts`. |
| `targetAdapter` | Target adapter key; must match `src/adapters/target/<code>.ts` (for example `kn`). |

## `entries.json`

Top-level keys are **concept IDs**: `<lemma>.<pos>` or `<lemma>.<pos>.<sense>` when senses collide (for example `bank.n.river`). IDs must exist in `packs/en/concepts.json`.

Each entry object:

| Field | Required | Description |
|-------|----------|-------------|
| `roman` | yes | Romanised form shown on screen (lowercase letters and `·` only). |
| `native` | yes | Native script for reference and future UI. |
| `confidence` | yes | `verified-2-sources`, `single-source`, or `machine` (see CONTRIBUTING). |
| `sources` | yes | URLs or citation strings backing the translation (at least one). |
| `collidesWithEnglish` | no | If true, the target adapter may syllabify `roman` so it does not look like English. |
| `pronHint` | no | Pronunciation hint in the caption tooltip (for example `NEE-roo`). |
| `disabled` | no | If true, the word is omitted at runtime (user overlay can also disable). |

Example:

```json
{
  "water.n": {
    "roman": "neeru",
    "native": "ನೀರು",
    "confidence": "machine",
    "sources": ["https://example.com/lexicon"]
  }
}
```

After editing, run `npm run validate:packs` and `npm run build:packs`.