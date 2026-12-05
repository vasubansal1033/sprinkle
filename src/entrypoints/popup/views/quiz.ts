import { getTargetAdapter } from '../../../adapters/target/registry';
import { gradeQuiz } from '../../../core/engine/learning';
import type { CompiledPack, Vocab, VocabKey } from '../../../core/types';
import { appendBrandHeader, mountScreen } from './chrome';

export interface QuizDeps {
  pack: CompiledPack;
  targetAdapter?: string;
  vocab: Vocab;
  queue: VocabKey[];
  onSaveVocab: (vocab: Vocab) => Promise<void>;
  onFinish: () => Promise<void>;
  onCancel: () => void;
}

export function renderQuiz(root: HTMLElement, deps: QuizDeps): void {
  let index = 0;
  const vocab = { ...deps.vocab };
  const screen = mountScreen(root);
  appendBrandHeader(screen, 'Quiz', 'Reveal, then grade yourself.');

  const progressTrack = document.createElement('div');
  progressTrack.className = 'progress-track';
  const progressFill = document.createElement('div');
  progressFill.className = 'progress-fill';
  progressTrack.appendChild(progressFill);

  const progress = document.createElement('p');
  progress.className = 'muted';

  const card = document.createElement('div');
  card.className = 'quiz-card';

  const wordEl = document.createElement('div');
  wordEl.className = 'quiz-word';

  const englishEl = document.createElement('p');
  englishEl.className = 'quiz-english';
  englishEl.hidden = true;

  const actions = document.createElement('div');
  actions.className = 'row-actions';

  const showBtn = document.createElement('button');
  showBtn.type = 'button';
  showBtn.className = 'primary';
  showBtn.textContent = 'Show English';

  const knewBtn = document.createElement('button');
  knewBtn.type = 'button';
  knewBtn.className = 'primary';
  knewBtn.textContent = 'Knew it';
  knewBtn.hidden = true;

  const missBtn = document.createElement('button');
  missBtn.type = 'button';
  missBtn.textContent = 'Not yet';
  missBtn.hidden = true;

  actions.appendChild(showBtn);
  actions.appendChild(knewBtn);
  actions.appendChild(missBtn);

  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'ghost';
  back.textContent = 'Back';
  back.addEventListener('click', deps.onCancel);

  screen.append(progressTrack, progress, card, actions, back);
  card.appendChild(wordEl);
  card.appendChild(englishEl);

  function conceptFromKey(key: VocabKey): string {
    const colon = key.indexOf(':');
    return colon >= 0 ? key.slice(colon + 1) : key;
  }

  function updateProgress(): void {
    const pct = (index / deps.queue.length) * 100;
    progressFill.style.width = `${pct}%`;
    progress.textContent = `Card ${index + 1} of ${deps.queue.length}`;
  }

  function renderCard(): void {
    const key = deps.queue[index];
    if (!key) {
      return;
    }
    const conceptId = conceptFromKey(key);
    const entry = deps.pack.entries[conceptId];
    updateProgress();
    englishEl.hidden = true;
    showBtn.hidden = false;
    knewBtn.hidden = true;
    missBtn.hidden = true;

    if (!entry) {
      wordEl.textContent = '?';
      englishEl.textContent = '';
      return;
    }

    const target = getTargetAdapter(deps.targetAdapter ?? deps.pack.meta.targetAdapter);
    wordEl.textContent = target.display(entry);
    englishEl.textContent = entry.english;
  }

  async function grade(knewIt: boolean): Promise<void> {
    const key = deps.queue[index];
    if (key) {
      gradeQuiz(vocab, key, knewIt);
      await deps.onSaveVocab(vocab);
    }
    index += 1;
    if (index >= deps.queue.length) {
      progressFill.style.width = '100%';
      await deps.onFinish();
      return;
    }
    renderCard();
  }

  showBtn.addEventListener('click', () => {
    englishEl.hidden = false;
    showBtn.hidden = true;
    knewBtn.hidden = false;
    missBtn.hidden = false;
  });

  knewBtn.addEventListener('click', () => {
    void grade(true);
  });

  missBtn.addEventListener('click', () => {
    void grade(false);
  });

  renderCard();
}