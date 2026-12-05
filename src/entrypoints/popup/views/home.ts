import { countNewToday, stats } from '../../../core/engine/learning';
import type { CaptureStatus, HabitStats, Settings, StatusReply, Vocab } from '../../../core/types';
import { appendBrandHeader, appendSectionTitle, mountScreen } from './chrome';

export interface HomeDeps {
  settings: Settings;
  vocab: Vocab;
  habit: HabitStats;
  now: () => number;
  quizCount: number;
  fetchVideoStatus: () => Promise<StatusReply | 'no-tab'>;
  onTogglePause: (videoId: string, pause: boolean) => Promise<void>;
  onOpenQuiz: () => void;
  onOpenWords?: () => void;
  onOpenSettings: () => void;
}

export function formatStatusMessage(status: StatusReply | 'no-tab'): string {
  if (status === 'no-tab') {
    return 'Open a YouTube watch page to start sprinkling.';
  }
  if (status.captureStatus === 'captured') {
    const n = status.swapsThisVideo;
    const word = n === 1 ? 'word' : 'words';
    return `Captions captured · ${n} ${word} this video`;
  }
  if (status.captureStatus === 'no-track') {
    return 'No English captions on this video';
  }
  return 'Waiting for captions…';
}

export function statusClassName(status: StatusReply | 'no-tab'): string {
  if (status === 'no-tab') {
    return 'status status--idle';
  }
  if (status.captureStatus === 'captured') {
    return 'status status--ok';
  }
  if (status.captureStatus === 'no-track') {
    return 'status status--bad';
  }
  return 'status status--wait';
}

export function renderHome(root: HTMLElement, deps: HomeDeps): void {
  const screen = mountScreen(root);
  appendBrandHeader(screen, 'Sprinkle', 'Learn from captions, one word at a time.');

  const statusEl = document.createElement('p');
  statusEl.className = 'status status--wait';
  statusEl.textContent = 'Checking this tab…';
  screen.appendChild(statusEl);

  const pauseRow = document.createElement('div');
  pauseRow.className = 'toggle-row';
  const pauseLabel = document.createElement('span');
  pauseLabel.textContent = 'Pause on this video';
  const pauseInput = document.createElement('input');
  pauseInput.type = 'checkbox';
  pauseRow.appendChild(pauseLabel);
  pauseRow.appendChild(pauseInput);
  screen.appendChild(pauseRow);

  appendSectionTitle(screen, 'Progress');

  const now = deps.now();
  const packId = deps.settings.packId;
  const wordStats = stats(deps.vocab, packId);
  const newToday = countNewToday(deps.vocab, packId, now);

  const grid = document.createElement('div');
  grid.className = 'stats-grid';
  const items: [string, number][] = [
    ['New today', newToday],
    ['Seen', wordStats.seen],
    ['Learning', wordStats.learning],
    ['Known', wordStats.known],
    ['Days active', deps.habit.activeDays.length],
    ['Quizzes done', deps.habit.quizzesDone],
  ];
  for (const [label, value] of items) {
    const box = document.createElement('div');
    box.className = 'stat';
    const strong = document.createElement('strong');
    strong.textContent = String(value);
    box.appendChild(strong);
    box.appendChild(document.createTextNode(label));
    grid.appendChild(box);
  }
  screen.appendChild(grid);

  const actions = document.createElement('div');
  actions.className = 'actions-stack';

  const quizBtn = document.createElement('button');
  quizBtn.type = 'button';
  quizBtn.className = 'row row-accent';
  quizBtn.textContent = `Quiz (${deps.quizCount})`;
  quizBtn.hidden = deps.quizCount === 0;
  quizBtn.addEventListener('click', deps.onOpenQuiz);
  actions.appendChild(quizBtn);

  if (deps.onOpenWords) {
    const wordsBtn = document.createElement('button');
    wordsBtn.type = 'button';
    wordsBtn.className = 'row';
    wordsBtn.textContent = 'My words';
    wordsBtn.addEventListener('click', deps.onOpenWords);
    actions.appendChild(wordsBtn);
  }

  const settingsBtn = document.createElement('button');
  settingsBtn.type = 'button';
  settingsBtn.className = 'row';
  settingsBtn.textContent = 'Settings';
  settingsBtn.addEventListener('click', deps.onOpenSettings);
  actions.appendChild(settingsBtn);

  screen.appendChild(actions);

  let currentVideoId: string | null = null;

  void deps.fetchVideoStatus().then((status) => {
    statusEl.className = statusClassName(status);
    statusEl.textContent = formatStatusMessage(status);
    if (status !== 'no-tab' && status.videoId) {
      currentVideoId = status.videoId;
      pauseInput.checked = deps.settings.pausedVideoIds.includes(status.videoId);
      pauseRow.hidden = false;
    } else {
      pauseRow.hidden = true;
    }
  });

  pauseInput.addEventListener('change', () => {
    if (!currentVideoId) {
      return;
    }
    void deps.onTogglePause(currentVideoId, pauseInput.checked);
  });
}

export function statusMessageForCapture(status: CaptureStatus, swaps: number): string {
  if (status === 'captured') {
    const word = swaps === 1 ? 'word' : 'words';
    return `Captions captured · ${swaps} ${word} this video`;
  }
  if (status === 'no-track') {
    return 'No English captions on this video';
  }
  return 'Waiting for captions…';
}