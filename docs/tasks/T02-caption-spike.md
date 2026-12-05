# T02: YouTube caption capture (Phase 0 spike)

Wave 1, own worktree. Model: Sonnet.

## Goal

Prove that we can get YouTube's English caption track with timings, and ship the capture code later tasks use.

## You own

`src/sites/youtube/capture.ts`, `src/entrypoints/youtube-hook.content.ts`, `test/sites/youtube/capture.test.ts`, `test/fixtures/captions/*`.

## Background (facts, no need to research)

- YouTube's player downloads captions from `/api/timedtext` only while CC is on. The request carries a proof-of-origin token, so we must **copy the player's own response**, not make our own request.
- The player requests `fmt=json3`: `{ "events": [ { "tStartMs": 1200, "dDurationMs": 2500, "segs": [ { "utf8": "hello" }, { "utf8": " world" } ] } ] }`.
- Auto-generated (ASR) tracks have one seg per word (segs may carry `tOffsetMs`), plus events with `"aAppend": 1` whose segs contain only `"\n"`.
- The URL has `v` (video ID), `lang` (e.g. `en`), optional `tlang` (auto-translated, which we ignore), optional `kind=asr`.

## Build

1. `youtube-hook.content.ts`: WXT `defineContentScript({ matches: ['https://www.youtube.com/*'], world: 'MAIN', runAt: 'document_start', main })`. In `main`, wrap `window.fetch` and `XMLHttpRequest.prototype.open/send`. For any URL containing `/api/timedtext`, read the body as text (handle XHR `responseType` `''`, `'text'`, `'json'`, `'arraybuffer'`) and `window.postMessage(<TimedTextMessage>, location.origin)`. Never throw into the page. Also push `{url, body}` onto `window.__sprinkleCaptured` (an array, max 20) for the spike's manual export.
2. `capture.ts` exports:
   - `parseTrackUrl(url): { videoId, lang, tlang, kind }`
   - `parseJson3(body): Cue[] | null`: join seg text, collapse whitespace, trim, drop empty events; `end = start + dDurationMs`; null on bad JSON or no `events`.
   - `isUsableTrack(info): boolean`: `lang` starts with `en` and no `tlang`.
   - `listenForCaptions(cb: (videoId: string, cues: Cue[]) => void): () => void`: listens for `TimedTextMessage` from `window` (check `event.source === window` and `type`), filters with `isUsableTrack`, parses, calls back. Returns an unsubscribe function.

## Tests

Hand-write two fixtures in `test/fixtures/captions/`: `manual.json3.json` (3 events with punctuation) and `asr.json3.json` (word-per-seg events plus an append event). Test parsing, track filtering, bad input, and that `listenForCaptions` ignores messages from other sources.

## Human gate (put this in NOTES)

Ask the human to: run `npm run build`, load `.output/chrome-mv3` unpacked, and play 5 videos: 2 with manual English captions, 2 with only auto-generated English captions, 1 with no captions, each with CC on for 20 seconds. Then in DevTools run `copy(JSON.stringify(window.__sprinkleCaptured))` and paste the result into `test/fixtures/captions/real-captures.json`. Pass = all 4 captioned videos captured and parse to non-empty cues; the uncaptioned one captured nothing.

## Done when

Tests and typecheck pass. Commit: `T02: caption capture hook and json3 parser`.
