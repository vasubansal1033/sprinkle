import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Cue, TimedTextMessage } from '../../../src/core/types';

function loadAdapter() {
  return import('../../../src/sites/youtube/adapter');
}

describe('youtubeAdapter videoId', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  test('reads v on /watch', async () => {
    const { youtubeAdapter } = await loadAdapter();
    window.history.pushState({}, '', '/watch?v=abc123');
    expect(youtubeAdapter.videoId()).toBe('abc123');
  });

  test('returns null off watch page', async () => {
    const { youtubeAdapter } = await loadAdapter();
    window.history.pushState({}, '', '/feed/subscriptions');
    expect(youtubeAdapter.videoId()).toBeNull();
  });
});

describe('youtubeAdapter captureStatus', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    window.history.pushState({}, '', '/watch?v=vid1');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('pending then no-track after 5s from ensureCaptionsOn', async () => {
    const { youtubeAdapter } = await loadAdapter();
    expect(youtubeAdapter.captureStatus()).toBe('pending');
    youtubeAdapter.ensureCaptionsOn();
    vi.advanceTimersByTime(4999);
    expect(youtubeAdapter.captureStatus()).toBe('pending');
    vi.advanceTimersByTime(1);
    expect(youtubeAdapter.captureStatus()).toBe('no-track');
  });

  test('captured when captions arrive for current video', async () => {
    const { youtubeAdapter } = await loadAdapter();
    const cues: Cue[] = [{ start: 0, end: 1000, text: 'hi' }];
    youtubeAdapter.onCaptions(() => {});
    const message: TimedTextMessage = {
      type: 'sprinkle:timedtext',
      url: 'https://www.youtube.com/api/timedtext?v=vid1&lang=en',
      body: JSON.stringify({
        events: [{ tStartMs: 0, dDurationMs: 1000, segs: [{ utf8: 'hi' }] }],
      }),
    };
    window.dispatchEvent(
      new MessageEvent('message', { data: message, source: window }),
    );
    expect(youtubeAdapter.captureStatus()).toBe('captured');
  });
});

describe('youtubeAdapter ensureCaptionsOn', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  test('clicks subtitles button when aria-pressed is false', async () => {
    const { youtubeAdapter } = await loadAdapter();
    const button = document.createElement('button');
    button.className = 'ytp-subtitles-button';
    button.setAttribute('aria-pressed', 'false');
    const click = vi.fn();
    button.addEventListener('click', click);
    document.body.appendChild(button);

    youtubeAdapter.ensureCaptionsOn();
    expect(click).toHaveBeenCalledTimes(1);

    button.setAttribute('aria-pressed', 'true');
    youtubeAdapter.ensureCaptionsOn();
    expect(click).toHaveBeenCalledTimes(1);
  });
});