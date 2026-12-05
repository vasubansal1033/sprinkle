import { countNewToday, stats } from '../../../core/engine/learning';
import type { CaptureStatus, HabitStats, Settings, StatusReply, Vocab } from '../../../core/types';

export interface HomeDeps {
  settings: Settings;
  vocab: Vocab;
  habit: HabitStats;
  now: () => number;
  quizCount: number;
  fetchVideoStatus: () => Promise<StatusReply | 'no-tab'>;
  onTogglePause: (videoId: string, pause: boolean) => Promise<void>;
  onOpenQuiz: () => void;
  onOpenSettings: () => void;
}

export function formatStatusMessage(status: StatusReply | 'no-tab'): string {
  if (status === 'no-tab') {
    return 'Open a YouTube video';
  }
  if (status.captureStatus === 'captured') {
    const n = status.swapsThisVideo;
    const word = n === 1 ? 'word' : 'words';
    return `Captions captured ✓ · ${n} ${word} this video`;
  }
  if (status.captureStatus === 'no-track') {
    return 'No English captions on this video';
  }
  return 'Waiting for captions…';
}

export function renderHome(root: HTMLElement, deps: HomeDeps): void {
  root.replaceChildren();

  const title = document.createElement('h1');
  title.textContent = 'Sprinkle';
  root.appendChild(title);

  const statusEl = document.createElement('p');
  statusEl.className = 'status';
  statusEl.textContent = '…';
  root.appendChild(statusEl);

  const pauseRow = document.createElement('div');
  pauseRow.className = 'toggle-row';
  const pauseLabel = document.createElement('span');
  pauseLabel.textContent = 'Pause on this video';
  const pauseInput = document.createElement('input');
  pauseInput.type = 'checkbox';
  pauseRow.appendChild(pauseLabel);
  pauseRow.appendChild(pauseInput);
  root.appendChild(pauseRow);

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
  root.appendChild(grid);

  const quizBtn = document.createElement('button');
  quizBtn.type = 'button';
  quizBtn.className = 'row';
  quizBtn.textContent = `Quiz (${deps.quizCount})`;
  quizBtn.hidden = deps.quizCount === 0;
  quizBtn.addEventListener('click', deps.onOpenQuiz);
  root.appendChild(quizBtn);

  const settingsBtn = document.createElement('button');
  settingsBtn.type = 'button';
  settingsBtn.className = 'row';
  settingsBtn.textContent = 'Settings';
  settingsBtn.addEventListener('click', deps.onOpenSettings);
  root.appendChild(settingsBtn);

  let currentVideoId: string | null = null;

  void deps.fetchVideoStatus().then((status) => {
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
    return `Captions captured ✓ · ${swaps} ${word} this video`;
  }
  if (status === 'no-track') {
    return 'No English captions on this video';
  }
  return 'Waiting for captions…';
}