import type { CaptureStatus, Cue, SiteAdapter } from '../../core/types';
import { listenForCaptions } from './capture';

const NO_TRACK_MS = 5000;

const cueCache = new Map<string, Cue[]>();
let trackedVideoId: string | null = null;
let status: CaptureStatus = 'pending';
let noTrackTimer: ReturnType<typeof setTimeout> | undefined;
let ensureStartedAt: number | null = null;

function readVideoId(): string | null {
  if (!location.pathname.startsWith('/watch')) {
    return null;
  }
  return new URLSearchParams(location.search).get('v');
}

function syncTrackedVideo(): void {
  const id = readVideoId();
  if (id === trackedVideoId) {
    return;
  }
  trackedVideoId = id;
  status = 'pending';
  ensureStartedAt = null;
  if (noTrackTimer !== undefined) {
    clearTimeout(noTrackTimer);
    noTrackTimer = undefined;
  }
}

function markCaptured(videoId: string): void {
  if (videoId !== trackedVideoId) {
    return;
  }
  status = 'captured';
  if (noTrackTimer !== undefined) {
    clearTimeout(noTrackTimer);
    noTrackTimer = undefined;
  }
}

function scheduleNoTrackCheck(): void {
  if (noTrackTimer !== undefined) {
    clearTimeout(noTrackTimer);
  }
  const videoId = trackedVideoId;
  const started = ensureStartedAt;
  noTrackTimer = setTimeout(() => {
    noTrackTimer = undefined;
    if (videoId !== trackedVideoId || started !== ensureStartedAt) {
      return;
    }
    if (status === 'pending') {
      status = 'no-track';
    }
  }, NO_TRACK_MS);
}

let overlayRoot: HTMLElement | null = null;

export const youtubeAdapter: SiteAdapter = {
  id: 'youtube',

  videoId(): string | null {
    syncTrackedVideo();
    return trackedVideoId;
  },

  onCaptions(cb: (videoId: string, cues: Cue[]) => void): void {
    const emit = (videoId: string, cues: Cue[]) => {
      syncTrackedVideo();
      cueCache.set(videoId, cues);
      if (videoId === trackedVideoId) {
        markCaptured(videoId);
      }
      cb(videoId, cues);
    };

    listenForCaptions(emit);

    const onNavigate = () => {
      syncTrackedVideo();
      const id = trackedVideoId;
      if (!id) {
        return;
      }
      const cached = cueCache.get(id);
      if (cached) {
        markCaptured(id);
        cb(id, cached);
      }
    };

    window.addEventListener('yt-navigate-finish', onNavigate);
    document.addEventListener('yt-navigate-finish', onNavigate);
  },

  currentTimeMs(): number | null {
    const video = document.querySelector('video.html5-main-video') as HTMLVideoElement | null;
    if (!video) {
      return null;
    }
    return Math.floor(video.currentTime * 1000);
  },

  mountOverlay(): HTMLElement | null {
    const player = document.querySelector('#movie_player');
    if (!player) {
      return null;
    }
    if (!overlayRoot) {
      overlayRoot = document.createElement('div');
      overlayRoot.className = 'sprinkle-overlay';
      player.appendChild(overlayRoot);
    }
    return overlayRoot;
  },

  hideNativeCaptions(hide: boolean): void {
    const player = document.querySelector('#movie_player');
    if (!player) {
      return;
    }
    player.classList.toggle('sprinkle-active', hide);
  },

  ensureCaptionsOn(): void {
    syncTrackedVideo();
    ensureStartedAt = Date.now();
    if (status === 'pending') {
      scheduleNoTrackCheck();
    }

    const button = document.querySelector('.ytp-subtitles-button');
    if (!button || !(button instanceof HTMLElement)) {
      return;
    }
    if (button.getAttribute('aria-pressed') === 'false') {
      button.click();
    }
  },

  captureStatus(): CaptureStatus {
    syncTrackedVideo();
    return status;
  },
};