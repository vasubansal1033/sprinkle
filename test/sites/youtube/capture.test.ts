import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { TimedTextMessage } from '../../../src/core/types';
import {
  isUsableTrack,
  listenForCaptions,
  parseJson3,
  parseTrackUrl,
} from '../../../src/sites/youtube/capture';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

function loadFixture(name: string): string {
  return readFileSync(join(root, 'test/fixtures/captions', name), 'utf8');
}

describe('parseTrackUrl', () => {
  test('reads video id, language, and ASR kind', () => {
    const info = parseTrackUrl(
      'https://www.youtube.com/api/timedtext?v=abc123&lang=en&kind=asr',
    );
    expect(info).toEqual({ videoId: 'abc123', lang: 'en', kind: 'asr' });
  });

  test('includes tlang when auto-translated', () => {
    const info = parseTrackUrl(
      'https://www.youtube.com/api/timedtext?v=v1&lang=en&tlang=es',
    );
    expect(info.tlang).toBe('es');
  });
});

describe('isUsableTrack', () => {
  test('accepts English without translation', () => {
    expect(isUsableTrack({ videoId: 'v', lang: 'en' })).toBe(true);
    expect(isUsableTrack({ videoId: 'v', lang: 'en-US' })).toBe(true);
  });

  test('rejects non-English and auto-translated tracks', () => {
    expect(isUsableTrack({ videoId: 'v', lang: 'es' })).toBe(false);
    expect(isUsableTrack({ videoId: 'v', lang: 'en', tlang: 'es' })).toBe(false);
  });
});

describe('parseJson3', () => {
  test('parses manual captions with joined segs and collapsed whitespace', () => {
    const cues = parseJson3(loadFixture('manual.json3.json'));
    expect(cues).toEqual([
      { start: 0, end: 2400, text: 'Hello, world.' },
      { start: 2500, end: 5700, text: 'How are you?' },
      { start: 6000, end: 7800, text: 'Fine.' },
    ]);
  });

  test('parses ASR word events and drops newline append-only events', () => {
    const cues = parseJson3(loadFixture('asr.json3.json'));
    expect(cues).toEqual([
      { start: 1000, end: 1500, text: 'hello' },
      { start: 1500, end: 1900, text: 'world' },
      { start: 2100, end: 2700, text: 'again' },
    ]);
  });

  test('returns null for invalid JSON', () => {
    expect(parseJson3('not json')).toBeNull();
  });

  test('returns null when events are missing', () => {
    expect(parseJson3('{}')).toBeNull();
    expect(parseJson3('{"events":null}')).toBeNull();
  });
});

describe('listenForCaptions', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('delivers usable English tracks', () => {
    const cb = vi.fn();
    const unsubscribe = listenForCaptions(cb);

    const message: TimedTextMessage = {
      type: 'sprinkle:timedtext',
      url: 'https://www.youtube.com/api/timedtext?v=vid9&lang=en',
      body: loadFixture('manual.json3.json'),
    };
    window.dispatchEvent(
      new MessageEvent('message', { data: message, source: window }),
    );

    expect(cb).toHaveBeenCalledOnce();
    expect(cb).toHaveBeenCalledWith('vid9', expect.any(Array));

    unsubscribe();
  });

  test('ignores messages from other sources', () => {
    const cb = vi.fn();
    const unsubscribe = listenForCaptions(cb);

    const message: TimedTextMessage = {
      type: 'sprinkle:timedtext',
      url: 'https://www.youtube.com/api/timedtext?v=vid9&lang=en',
      body: loadFixture('manual.json3.json'),
    };
    const foreign = new MessageEvent('message', { data: message });
    Object.defineProperty(foreign, 'source', { value: null });

    window.dispatchEvent(foreign);
    expect(cb).not.toHaveBeenCalled();

    unsubscribe();
  });

  test('ignores auto-translated tracks', () => {
    const cb = vi.fn();
    const unsubscribe = listenForCaptions(cb);

    const message: TimedTextMessage = {
      type: 'sprinkle:timedtext',
      url: 'https://www.youtube.com/api/timedtext?v=vid9&lang=en&tlang=hi',
      body: loadFixture('manual.json3.json'),
    };
    window.dispatchEvent(
      new MessageEvent('message', { data: message, source: window }),
    );

    expect(cb).not.toHaveBeenCalled();
    unsubscribe();
  });
});