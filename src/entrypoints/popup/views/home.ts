import { countNewToday, stats } from '../../../core/engine/learning';
import type {
  CaptureStatus,
  HabitStats,
  Settings,
  StatusReply,
  TextPageStatus,
  Vocab,
} from '../../../core/types';
import { appendBrandHeader, appendSectionTitle, mountScreen } from './chrome';

export interface ActiveTabInfo {
  tabId: number | null;
  url: string | null;
}

export interface HomeDeps {
  settings: Settings;
  vocab: Vocab;
  habit: HabitStats;
  now: () => number;
  quizCount: number;
  fetchVideoStatus: () => Promise<StatusReply | 'no-tab'>;
  fetchActiveTab?: () => Promise<ActiveTabInfo>;
  fetchTextPageStatus?: (tabId: number) => Promise<StatusReply | 'no-tab'>;
  onGrantTextSite?: (originPattern: string) => Promise<boolean>;
  onRevokeTextSite?: (originPattern: string) => Promise<void>;
  onTryOnPage?: (tabId: number) => Promise<void>;
  onToggleShowOriginal?: (tabId: number, showOriginal: boolean) => Promise<void>;
  onTogglePause: (videoId: string, pause: boolean) => Promise<void>;
  onOpenQuiz: () => void;
  onOpenWords?: () => void;
  onOpenSettings: () => void;
}

export function isYouTubeTabUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return host === 'youtube.com' || host === 'www.youtube.com' || host.endsWith('.youtube.com');
  } catch {
    return false;
  }
}

export function hostLabelFromUrl(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

export function originPatternFromPageUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return `${parsed.protocol}//${parsed.hostname}/*`;
  } catch {
    return null;
  }
}

export function formatTextPageStatusMessage(status: StatusReply | 'no-tab'): string {
  if (status === 'no-tab') {
    return 'Open a page to sprinkle article text.';
  }
  const textStatus: TextPageStatus | undefined = status.textStatus;
  if (textStatus === 'active') {
    const n = status.swapsThisPage ?? 0;
    const word = n === 1 ? 'word' : 'words';
    return `${n} ${word} on this page`;
  }
  if (textStatus === 'not-english') {
    return 'Not an English page';
  }
  if (textStatus === 'no-content') {
    return 'No article text found';
  }
  if (textStatus === 'off') {
    return 'Sprinkle is off on this page';
  }
  return 'Checking this page…';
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

  const pageSection = document.createElement('div');
  pageSection.className = 'page-section';
  pageSection.hidden = true;
  appendSectionTitle(pageSection, 'This page');

  const pageStatusEl = document.createElement('p');
  pageStatusEl.className = 'status status--wait';
  pageStatusEl.textContent = 'Checking this page…';
  pageSection.appendChild(pageStatusEl);

  const siteToggleRow = document.createElement('div');
  siteToggleRow.className = 'toggle-row';
  const siteToggleLabel = document.createElement('span');
  siteToggleLabel.textContent = 'Sprinkle on this site';
  const siteToggleInput = document.createElement('input');
  siteToggleInput.type = 'checkbox';
  siteToggleRow.appendChild(siteToggleLabel);
  siteToggleRow.appendChild(siteToggleInput);
  pageSection.appendChild(siteToggleRow);

  const tryOnPageBtn = document.createElement('button');
  tryOnPageBtn.type = 'button';
  tryOnPageBtn.className = 'row';
  tryOnPageBtn.textContent = 'Try on this page';
  pageSection.appendChild(tryOnPageBtn);

  const showOriginalRow = document.createElement('div');
  showOriginalRow.className = 'toggle-row';
  const showOriginalLabel = document.createElement('span');
  showOriginalLabel.textContent = 'Show original';
  const showOriginalInput = document.createElement('input');
  showOriginalInput.type = 'checkbox';
  showOriginalRow.appendChild(showOriginalLabel);
  showOriginalRow.appendChild(showOriginalInput);
  pageSection.appendChild(showOriginalRow);

  screen.insertBefore(pageSection, actions);

  let currentVideoId: string | null = null;
  let currentOriginPattern: string | null = null;
  let currentTabId: number | null = null;

  const fetchActiveTab = deps.fetchActiveTab ?? defaultFetchActiveTab;
  const fetchTextPageStatus = deps.fetchTextPageStatus ?? defaultFetchTextPageStatus;
  const onGrantTextSite = deps.onGrantTextSite ?? defaultGrantTextSite;
  const onRevokeTextSite = deps.onRevokeTextSite ?? defaultRevokeTextSite;
  const onTryOnPage = deps.onTryOnPage ?? defaultTryOnPage;
  const onToggleShowOriginal = deps.onToggleShowOriginal ?? defaultToggleShowOriginal;

  async function refreshPageSection(): Promise<void> {
    const tab = await fetchActiveTab();
    currentTabId = tab.tabId;
    const url = tab.url;
    if (!url || isYouTubeTabUrl(url)) {
      pageSection.hidden = true;
      statusEl.hidden = false;
      return;
    }

    pageSection.hidden = false;
    pauseRow.hidden = true;
    statusEl.hidden = true;

    const host = hostLabelFromUrl(url);
    const originPattern = originPatternFromPageUrl(url);
    currentOriginPattern = originPattern;
    if (host) {
      siteToggleLabel.textContent = `Sprinkle on ${host}`;
    }
  }

  async function refreshTextPageStatus(): Promise<void> {
    if (pageSection.hidden || currentTabId == null) {
      return;
    }
    const originPattern = currentOriginPattern;
    if (originPattern) {
      siteToggleInput.checked = deps.settings.textSites.includes(originPattern);
    }
    const textStatus = await fetchTextPageStatus(currentTabId);
    pageStatusEl.textContent = formatTextPageStatusMessage(textStatus);
    if (textStatus !== 'no-tab' && textStatus.textStatus === 'active') {
      pageStatusEl.className = 'status status--ok';
    } else if (textStatus !== 'no-tab' && textStatus.textStatus === 'not-english') {
      pageStatusEl.className = 'status status--bad';
    } else {
      pageStatusEl.className = 'status status--wait';
    }
  }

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

  void refreshPageSection().then(() => refreshTextPageStatus());

  siteToggleInput.addEventListener('change', () => {
    if (!currentOriginPattern) {
      siteToggleInput.checked = false;
      return;
    }
    void (async () => {
      if (siteToggleInput.checked) {
        const ok = await onGrantTextSite(currentOriginPattern!);
        if (!ok) {
          siteToggleInput.checked = false;
        }
      } else {
        await onRevokeTextSite(currentOriginPattern!);
      }
      await refreshTextPageStatus();
    })();
  });

  tryOnPageBtn.addEventListener('click', () => {
    if (currentTabId == null) {
      return;
    }
    void onTryOnPage(currentTabId).then(() => refreshTextPageStatus());
  });

  showOriginalInput.addEventListener('change', () => {
    if (currentTabId == null) {
      return;
    }
    void onToggleShowOriginal(currentTabId, showOriginalInput.checked);
  });

  pauseInput.addEventListener('change', () => {
    if (!currentVideoId) {
      return;
    }
    void deps.onTogglePause(currentVideoId, pauseInput.checked);
  });
}

async function defaultFetchActiveTab(): Promise<ActiveTabInfo> {
  const chromeRef = (globalThis as {
    chrome?: {
      tabs?: {
        query: (q: {
          active: boolean;
          currentWindow: boolean;
        }) => Promise<{ id?: number; url?: string }[]>;
      };
    };
  }).chrome;
  if (!chromeRef?.tabs?.query) {
    return { tabId: null, url: null };
  }
  const tabs = await chromeRef.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  return {
    tabId: tab?.id ?? null,
    url: tab?.url ?? null,
  };
}

async function defaultFetchTextPageStatus(tabId: number): Promise<StatusReply | 'no-tab'> {
  const chromeRef = (globalThis as {
    chrome?: {
      tabs?: { sendMessage: (tabId: number, message: { type: string; surface: string }) => Promise<StatusReply> };
    };
  }).chrome;
  if (!chromeRef?.tabs?.sendMessage) {
    return 'no-tab';
  }
  try {
    return await chromeRef.tabs.sendMessage(tabId, {
      type: 'sprinkle:status',
      surface: 'text',
    });
  } catch {
    return 'no-tab';
  }
}

async function defaultGrantTextSite(originPattern: string): Promise<boolean> {
  const chromeRef = (globalThis as {
    chrome?: {
      runtime?: {
        sendMessage: (message: {
          type: string;
          originPattern: string;
        }) => Promise<{ ok?: boolean }>;
      };
    };
  }).chrome;
  if (!chromeRef?.runtime?.sendMessage) {
    return false;
  }
  const res = await chromeRef.runtime.sendMessage({
    type: 'sprinkle:bg-grant-text-site',
    originPattern,
  });
  return Boolean(res?.ok);
}

async function defaultRevokeTextSite(originPattern: string): Promise<void> {
  const chromeRef = (globalThis as {
    chrome?: {
      runtime?: {
        sendMessage: (message: { type: string; originPattern: string }) => Promise<void>;
      };
    };
  }).chrome;
  if (!chromeRef?.runtime?.sendMessage) {
    return;
  }
  await chromeRef.runtime.sendMessage({
    type: 'sprinkle:bg-revoke-text-site',
    originPattern,
  });
}

async function defaultTryOnPage(tabId: number): Promise<void> {
  const chromeRef = (globalThis as {
    chrome?: {
      runtime?: {
        sendMessage: (message: { type: string; tabId: number }) => Promise<void>;
      };
    };
  }).chrome;
  if (!chromeRef?.runtime?.sendMessage) {
    return;
  }
  await chromeRef.runtime.sendMessage({ type: 'sprinkle:bg-try-text-page', tabId });
}

async function defaultToggleShowOriginal(tabId: number, showOriginal: boolean): Promise<void> {
  const chromeRef = (globalThis as {
    chrome?: {
      runtime?: {
        sendMessage: (message: {
          type: string;
          tabId: number;
          showOriginal: boolean;
        }) => Promise<void>;
      };
    };
  }).chrome;
  if (!chromeRef?.runtime?.sendMessage) {
    return;
  }
  await chromeRef.runtime.sendMessage({
    type: 'sprinkle:bg-show-original',
    tabId,
    showOriginal,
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