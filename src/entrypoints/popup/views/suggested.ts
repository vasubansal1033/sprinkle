import { enAdapter } from '../../../adapters/source/en';
import { ingestWord, type IngestCapture } from '../../../core/ingest/ingest';
import { normaliseEnglish } from '../../../core/ingest/normalise';
import { resolveConcept, type EnglishConcepts } from '../../../core/ingest/resolve';
import type { SightingSuggestion } from '../../../core/sightings';
import type { Store } from '../../../core/storage/store';
import type { CompiledPack, PackId, SourceAdapter } from '../../../core/types';
import {
  mountCaptionAddForm,
  type CaptionAddFormHandle,
} from '../../../sites/youtube/addForm';
import { appendBrandHeader, appendSectionTitle, mountScreen } from './chrome';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function formatSightingLine(lemma: string, count: number, lastSeen: number, now: number): string {
  const times = count === 1 ? 'time' : 'times';
  if (now - lastSeen <= WEEK_MS) {
    return `You heard ${lemma} ${count} ${times} this week`;
  }
  return `You heard ${lemma} ${count} ${times}`;
}

export interface SuggestedDeps {
  suggestions: SightingSuggestion[];
  now: () => number;
  onBack: () => void;
  onAdd: (lemma: string, sample: string, parent: HTMLElement) => void;
}

export interface SuggestedIngestDeps {
  store: Store;
  packId: PackId;
  pack: CompiledPack;
  englishConcepts: EnglishConcepts;
  source?: SourceAdapter;
  ingestWordFn?: typeof ingestWord;
}

export function mountSuggestedAddForm(
  parent: HTMLElement,
  deps: SuggestedIngestDeps,
  lemma: string,
  sample: string,
): CaptionAddFormHandle {
  const source = deps.source ?? enAdapter;
  const ingestWordFn = deps.ingestWordFn ?? ingestWord;
  const normalised = normaliseEnglish(lemma, source);
  const resolved = resolveConcept(
    normalised.lemma,
    normalised.candidates,
    deps.englishConcepts,
  );

  return mountCaptionAddForm(parent, {
    prefill: { english: normalised.lemma, pos: resolved.pos },
    onDismiss: () => {},
    onSubmit: async (values) => {
      const capture: IngestCapture = {
        englishText: values.english,
        roman: values.roman,
        native: values.native.trim() || undefined,
        pos: values.pos,
        origin: 'user',
        context: { videoId: '', cueText: sample },
      };
      const result = await ingestWordFn(
        deps.store,
        deps.packId,
        deps.pack,
        deps.englishConcepts,
        capture,
      );
      if (!result.ok) {
        return { ok: false, errors: result.errors };
      }
      return { ok: true };
    },
  });
}

export function renderSuggested(root: HTMLElement, deps: SuggestedDeps): void {
  const screen = mountScreen(root);
  appendBrandHeader(
    screen,
    'Suggested',
    'Words you hear often but have not added yet.',
  );

  const now = deps.now();
  const items = deps.suggestions;

  if (items.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'No suggestions yet. Watch more captioned videos.';
    screen.appendChild(empty);
  } else {
    appendSectionTitle(screen, `${items.length} suggestion${items.length === 1 ? '' : 's'}`);
    const list = document.createElement('div');
    list.className = 'word-list';

    for (const item of items) {
      const card = document.createElement('article');
      card.className = 'word-card';

      const title = document.createElement('strong');
      title.textContent = formatSightingLine(item.lemma, item.count, item.lastSeen, now);
      card.appendChild(title);

      const sample = document.createElement('p');
      sample.className = 'muted';
      sample.textContent = item.sample;
      card.appendChild(sample);

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'row';
      addBtn.textContent = 'Add';
      addBtn.addEventListener('click', () => {
        deps.onAdd(item.lemma, item.sample, screen);
      });
      card.appendChild(addBtn);

      list.appendChild(card);
    }

    screen.appendChild(list);
  }

  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'ghost';
  backBtn.textContent = 'Back';
  backBtn.addEventListener('click', deps.onBack);
  screen.appendChild(backBtn);
}