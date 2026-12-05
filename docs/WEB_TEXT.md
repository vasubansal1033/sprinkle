# Web text: design proposal

Status: proposal, not built. This is DESIGN.md phase 2 ("Blogs: article text swapping with the same engine").

## Goal

A learner reading an English article sees a few words in romanised Kannada, in the same spacing as captions, without the page breaking or the reading slowing down. Those words feed the same vocabulary, quiz and suggestions as YouTube, so a word can reach "known" from video and text together.

**Success test:** read a long article on three real sites (a news site, a Medium-style blog, Wikipedia). Swaps appear only in the body text. Layout, links, copy and paste and the site's own scripts keep working, and the "Show original" toggle restores the page exactly.

## Non-goals

- Inputs, editors and anything the user is typing into: never touched.
- PDFs, iframes, Google Docs (canvas-rendered), email bodies.
- Non-English pages. The source adapter is English only.
- Headings, navigation, buttons, code.

## Key decisions

### 1. Where it runs: per-site opt-in (recommended)

Running on every site needs `<all_urls>`, which shows the scariest install warning ("read and change all your data on all websites") and slows Web Store review. Options:

| Option | Install warning | Friction | Verdict |
|---|---|---|---|
| `<all_urls>` always on | Severe | None | No. Trust cost too high for an open-source side project, and surprising on banking or work sites. |
| **Per-site opt-in** via `optional_host_permissions` | None at install | One click per site, then automatic | **Recommended.** Popup shows "Sprinkle on medium.com"; clicking it calls `chrome.permissions.request({ origins: ['https://medium.com/*'] })`, and the background registers the content script for that origin with `chrome.scripting.registerContentScripts`. |
| `activeTab` "this page only" | None | Click every page | Keep as a secondary button: "Try on this page" injects once via `chrome.scripting.executeScript`, with no stored grant. Good for first try. |

New manifest fields: `permissions: [..., 'scripting']`, `optional_host_permissions: ['https://*/*']`. New setting: `textSites: string[]` (granted origins). Removing a site revokes the permission and unregisters the script.

YouTube is excluded from the web text script. Its comments are tempting, but they're a different layout and a later idea.

### 2. Which text: reading blocks only

`extract.ts` finds the reading area, then the blocks inside it:

1. **Root:** first match of `article`, `main`, `[role="main"]`. If none, the element with the most `<p>` text (a small Readability-style score), else `body`.
2. **Blocks:** `p`, `li`, `blockquote`, `dd`, `figcaption` with at least 8 words.
3. **Skipped subtrees:** `nav, header, footer, aside, form, button, label, code, pre, kbd, samp, script, style, textarea, input, select, [contenteditable], [aria-hidden="true"], [hidden]`, and anything already inside `.sprinkle-*`.
4. **English check:** `<html lang>` starts with `en` or is missing, and a 300-word sample has at least 15% common English stop words. Otherwise do nothing and report `not-english` to the popup.

### 3. Spacing: words instead of milliseconds

Captions space swaps by time (`LEVEL_GAP_MS`). Text has no clock, so it uses a word gap with a separate config table:

| Level | Captions | Text (`TEXT_GAP_WORDS`) | Feel |
|---|---|---|---|
| Light | 20 s | 250 words | about 1 per screen |
| Medium | 8 s | 80 words | about 1 per paragraph |
| Heavy | 0 | 25 words | several per paragraph |

Rules carried over unchanged: at most 1 swap per sentence (a sentence plays the role of a caption line), `needsDet`, skip capitalised mid-sentence words, 10 new words a day. New for text: the same concept is swapped at most 3 times per page, so a long article about rivers doesn't become a wall of *nadi*.

### 4. Reusing the engine as is

`chooseSwap(tokens, ctx)` already picks one swap from a token array, and `isSwappable` treats the first word of the array as the sentence start. So the planner splits each block into **sentences** and calls `chooseSwap` once per sentence, exactly like a caption cue. No engine changes needed.

A block's text is spread across several text nodes (`<a>`, `<em>` inside a `<p>`). The planner works on the block's joined text and keeps an offset map back to the text nodes, so a word inside a link or split by formatting is still found, and the sentence-start rule sees real sentence boundaries.

### 5. Exposure counts only when seen

Swapping a word at the bottom of a page the learner never scrolls to shouldn't count. Each swapped span is watched by an `IntersectionObserver`. `recordExposure` fires once the span is at least 50% visible for 1 s. The existing 2-minute spacing rule still applies inside `recordExposure`.

Planning is also lazy for performance: a block is planned when it comes within 1,000 px of the viewport (a second observer). A `MutationObserver` (debounced 300 ms) picks up infinite scroll and single-page app navigation, and plans only new blocks.

Planning runs in document order as blocks approach, so the word gap holds for normal top-to-bottom reading. Content inserted above the viewport is planned with the gap reset, which is acceptable.

### 6. DOM changes: small, reversible, never `innerHTML`

- A swap splits one text node into `text` + `span.sprinkle-word` + `text`. The span keeps the original word in `data-sprinkle-en` and gets `lang="kn-Latn"`.
- **Show original** (popup toggle and `Alt+Shift+S`): every span becomes a text node again, and adjacent text nodes are merged with `normalize()` on the parent block.
- **Memoised per block** in a `WeakMap<Element, Plan>`, so re-scans never double-swap or double-count.
- **Framework pages** (React and others) may re-render a block and silently drop the span. The mutation observer sees the block change, clears its plan, and plans again. Content the framework owns is never "fixed" back by force.
- **Copy and paste:** a `copy` listener replaces swapped words with their English originals in the clipboard. Otherwise quoting an article would paste Kannada into an email.
- **Screen readers:** the visible Kannada is `aria-hidden`, and a visually hidden copy of the English word sits next to it, so assistive tech reads the page unchanged.

### 7. Look: blend into the page

The caption overlay uses bold warm yellow on a dark box. On a white article page that's unreadable and shouty. Text swaps instead keep the page's font and colour and add:

- a 2 px dotted underline in an accent colour (`#d97706` light / `#fbbf24` dark, picked from the computed background luminance of the block),
- the middle-dot spelling (`ma·le`) for collisions, as in captions.

The **tooltip** (English, pronunciation hint, "+ add" and "I knew this") renders inside a shadow root attached to one `div#sprinkle-root` at the end of `body`, so the page's CSS can't restyle it and Sprinkle's CSS can't leak out. The first hover per span calls `recordHover`, as in captions.

### 8. Ingestion on web pages

- **Select one word** in body text → small "+" chip → the same add form as captions, mounted in the shadow root. The capture context becomes `{ url, text: sentence }` instead of `{ videoId, cueText }`.
- **Sightings:** the planner already tokenises every sentence, so unmatched nouns and adjectives go to `recordSightings` with source `web`. "Suggested" in the popup then mixes video and reading.

### 9. Popup changes

Home view gains a page section when the active tab isn't YouTube:

- "Sprinkle on *medium.com*" toggle (permission request or revoke),
- "Try on this page" (one-shot),
- status: "6 words on this page", "Not an English page", "No article text found",
- "Show original" toggle for the current page.

`StatusRequest`/`StatusReply` gain a `surface: 'video' | 'text'` field and text statuses `active | not-english | no-content | off`.

## Architecture

The YouTube controller (545 lines) holds the logic both surfaces need: loading settings, vocab, pack and user entries, rebuilding on `storage.onChanged`, the debounced vocab save, add-word ingestion and sightings. Copying it would make the two drift, so the first task extracts it.

```
src/core/session.ts          NEW  shared: load/merge pack + user entries, vocab, save scheduler,
                                   onChanged rebuild, ingest, sightings, daily-new count
src/sites/youtube/controller.ts    uses session; keeps cue timing, seek, overlay
src/sites/web/extract.ts     NEW  find root, blocks, skip rules, English check
src/sites/web/planner.ts     NEW  pure: block text → sentences → swaps (word gap, per-page cap)
src/sites/web/render.ts      NEW  split/restore text nodes, copy handler, a11y twin
src/sites/web/tooltip.ts     NEW  shadow-root tooltip and add chip
src/sites/web/controller.ts  NEW  observers (near-viewport, visible, mutation), status replies
src/entrypoints/web.content.ts NEW  registration: 'runtime'; started by background
src/entrypoints/background.ts       permission grant → register/unregister scripts; one-shot inject
```

`planner.ts` is pure (strings in, swap plans out), so most of the logic is unit-tested without a DOM.

### Walk-through

Settings: Medium (80-word gap), medium.com granted. A paragraph reaches 1,000 px from the viewport:

> The river was cold. We walked along the bank for an hour before we found the house.

1. `extract` returns this `<p>` (it's inside `article`, 16 words).
2. `planner` splits it into two sentences. Words since last swap = 95, so sentence 1 may swap. `chooseSwap` picks `river` (state `learning`). Sentence 2 is only 4 words later, under the 80-word gap, so no swap.
3. `render` splits the text node: `The ` + `<span class="sprinkle-word" data-sprinkle-en="river">nadi</span>` + ` was cold. …`
4. The learner scrolls; the span is 50% visible for 1 s → `recordExposure(en-kn:river.n)`, save scheduled.
5. The learner copies the paragraph; the clipboard holds "The river was cold. …".

## Build tasks (herdr waves)

| Wave | Task | Owns | Notes |
|---|---|---|---|
| E | T17 contracts: `TEXT_GAP_WORDS`, `TEXT_MAX_PER_CONCEPT`, `textSites` setting, status fields, capture context union | `types.ts`, `config.ts`, schemas | small |
| F | T18 extract `session.ts` from the YouTube controller | `src/core/session.ts`, `src/sites/youtube/controller.ts` | YouTube tests must pass unchanged |
| F | T19 `extract.ts` + `planner.ts` with tests | `src/sites/web/extract.ts`, `planner.ts`, tests | pure, parallel with T18 |
| G | T20 `render.ts` + `tooltip.ts` (split/restore, copy, a11y, shadow root, add chip) | `src/sites/web/render.ts`, `tooltip.ts`, css | |
| G | T21 manifest + background registration + popup page section | `wxt.config.ts`, `background.ts`, `popup/views/home.ts` | |
| H | T22 web controller and entrypoint, observers, status, sightings | `src/sites/web/controller.ts`, `web.content.ts` | human gate: 3 real sites |

## Risks

| Risk | Mitigation |
|---|---|
| Page breaks (layout shift, broken links, framework errors) | Only text nodes inside reading blocks change; spans are inline with no box styling; mutation observer re-plans instead of fighting the framework |
| Slow on long pages | Plan only near the viewport; memoise per block; one shared observer, not one per span |
| Learner annoyed on a site | Per-site opt-in, "Show original" and a shortcut, per-page concept cap |
| Wrong word in odd context ("bank" of money vs river) | Same risk as captions; hover shows English, and disabling a word is one click |
| Privacy concern about reading pages | Nothing leaves the device; sightings store lemmas only, never URLs (capture context keeps a URL only for words the user adds) |

## Open questions

1. **Per-site opt-in or all sites?** Recommendation: per-site, plus "Try on this page".
2. **One density setting for both, or separate?** Recommendation: one setting, mapped by the table above. Revisit if text feels too dense.
3. **Do text exposures count the same as video exposures?** Recommendation: yes, with the visible-for-1-s rule.
4. **Swap inside links?** Recommendation: yes. The link still works because only its text node changes.

## Symptom and cause (for when it's built)

| Symptom | Likely cause |
|---|---|
| No swaps on an opted-in site | Script not registered after grant (check `chrome.scripting.getRegisteredContentScripts`), or root found is nav-heavy, or English check failed on `lang` attribute |
| Swaps in menus or buttons | Skip list missed the site's custom element; root chosen was `body` |
| Words vanish after a moment | Framework re-rendered the block; mutation observer should re-plan (check debounce) |
| Exposure counts jump on scroll | Visible-span observer not unobserving after first count |
| Pasted text contains Kannada | Copy listener not attached, or selection crossed into a shadow root |
| Page slow on long articles | Planning not lazy; check near-viewport observer and per-block memo |
| Tooltip styled oddly | Rendered outside the shadow root, so page CSS applies |
