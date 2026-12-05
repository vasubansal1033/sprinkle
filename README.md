# Sprinkle

Sprinkle is a Chrome extension that helps you pick up a new language while you watch English YouTube videos. Language packs: **English → Kannada** (224 words) and **English → Japanese** (105 words, growing). It keeps most of each caption in English and swaps a few words into your target language on screen, so reading stays easy while you see real vocabulary in context.

**Example:** `Thanks for watching — see you in the next video.` might show as `Thanks for watching — see you in the next **bīdi**.` with a tooltip for the English word when you hover.

**Status:** pre-alpha. Expect rough edges; APIs and packs may change.

## Install from a release

1. Download `sprinkle-0.1.0-chrome.zip` from the project’s GitHub Releases page (built with `npm run zip` after tag `v0.1.0`).
2. Unzip it to a folder you will keep (Chrome loads the unpacked build from disk).
3. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and select the unzipped folder (the one that contains `manifest.json`).

Reload the extension after each update. Open a YouTube **watch** page, turn captions on if needed, and click the Sprinkle icon for status and settings.

**No Kannada swaps but captions look different?** Open **Settings** and ensure **Include unverified words** is on (the current en-kn pack is single-source). Finish onboarding with **Start learning** if you have not already.

## Build from source

```bash
npm ci
npm run build
```

Load the `.output/chrome-mv3` folder as an unpacked extension (same steps as above).

Useful commands:

| Command | Purpose |
|---------|---------|
| `npm run dev` | WXT dev build with reload |
| `npm test` | Unit tests |
| `npm run typecheck` | TypeScript |
| `npm run validate:packs` | Validate pack JSON |
| `npm run build:packs` | Compile packs into `src/generated/packs/` |
| `npm run zip` | Production zip for release |

## How learning works

Sprinkle tracks each word you see in captions. Exposure counts increase only when enough time has passed between swaps for the same word (so one long video does not mark everything “known” at once).

| State | Rule |
|-------|------|
| **new** | Never swapped yet |
| **seen** | 1–3 counted exposures |
| **learning** | 4–9 counted exposures |
| **known** | 10+ counted exposures, or marked known by the user |

Hovering a swapped word means you did not recall it: the count drops by 1 (never below 1), and a known word goes back toward learning. Known words can return for review after about 7 days without exposure. The popup quiz lets you grade words seen today or due for review.

Density (**Light** / **Medium** / **Heavy**) controls the minimum time between swaps anywhere in the video.

## Privacy

Sprinkle stores settings, vocabulary progress, and habit counters in **local extension storage only**. Caption text is processed in your browser from YouTube’s own timed-text responses. Nothing is sent to Sprinkle servers (there are none).

## Licenses

- **Extension code:** [MIT](LICENSE)
- **Language packs** (for example `packs/en-kn/`): [ODbL-1.0](https://opendatacommons.org/licenses/odbl/)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for dev setup, packs, and pull requests.