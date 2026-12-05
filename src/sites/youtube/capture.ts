import type { Cue, TimedTextMessage } from '../../core/types';

export interface TrackInfo {
  videoId: string;
  lang: string;
  tlang?: string;
  kind?: string;
}

interface Json3Seg {
  utf8?: string;
}

interface Json3Event {
  tStartMs: number;
  dDurationMs: number;
  segs?: Json3Seg[];
}

interface Json3Body {
  events?: Json3Event[];
}

export function parseTrackUrl(url: string): TrackInfo {
  const parsed = new URL(url, 'https://www.youtube.com');
  const videoId = parsed.searchParams.get('v') ?? '';
  const lang = parsed.searchParams.get('lang') ?? '';
  const tlang = parsed.searchParams.get('tlang');
  const kind = parsed.searchParams.get('kind');
  const info: TrackInfo = { videoId, lang };
  if (tlang != null && tlang !== '') {
    info.tlang = tlang;
  }
  if (kind != null && kind !== '') {
    info.kind = kind;
  }
  return info;
}

function collapseText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

export function parseJson3(body: string): Cue[] | null {
  let data: Json3Body;
  try {
    data = JSON.parse(body) as Json3Body;
  } catch {
    return null;
  }
  if (!data.events || !Array.isArray(data.events)) {
    return null;
  }

  const cues: Cue[] = [];
  for (const event of data.events) {
    const joined = (event.segs ?? []).map((seg) => seg.utf8 ?? '').join('');
    const text = collapseText(joined);
    if (!text) {
      continue;
    }
    cues.push({
      start: event.tStartMs,
      end: event.tStartMs + event.dDurationMs,
      text,
    });
  }
  return cues;
}

export function isUsableTrack(info: TrackInfo): boolean {
  return info.lang.startsWith('en') && info.tlang == null;
}

export function listenForCaptions(
  cb: (videoId: string, cues: Cue[]) => void,
): () => void {
  const handler = (event: MessageEvent) => {
    if (event.source !== window) {
      return;
    }
    const data = event.data as Partial<TimedTextMessage>;
    if (data?.type !== 'sprinkle:timedtext' || typeof data.url !== 'string' || typeof data.body !== 'string') {
      return;
    }
    const info = parseTrackUrl(data.url);
    if (!isUsableTrack(info)) {
      return;
    }
    const cues = parseJson3(data.body);
    if (cues == null || cues.length === 0) {
      return;
    }
    cb(info.videoId, cues);
  };

  window.addEventListener('message', handler);
  return () => window.removeEventListener('message', handler);
}