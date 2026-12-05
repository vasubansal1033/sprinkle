import type { TimedTextMessage } from '../core/types';

declare global {
  interface Window {
    __sprinkleCaptured?: { url: string; body: string }[];
  }
}

const MAX_CAPTURED = 20;

function timedTextUrl(url: string): boolean {
  return url.includes('/api/timedtext');
}

function pushCaptured(url: string, body: string): void {
  if (!window.__sprinkleCaptured) {
    window.__sprinkleCaptured = [];
  }
  window.__sprinkleCaptured.push({ url, body });
  while (window.__sprinkleCaptured.length > MAX_CAPTURED) {
    window.__sprinkleCaptured.shift();
  }
}

function postTimedText(url: string, body: string): void {
  const message: TimedTextMessage = {
    type: 'sprinkle:timedtext',
    url,
    body,
  };
  window.postMessage(message, location.origin);
  pushCaptured(url, body);
}

function readXhrBody(xhr: XMLHttpRequest): string | null {
  try {
    const responseType = xhr.responseType;
    if (responseType === '' || responseType === 'text') {
      return xhr.responseText;
    }
    if (responseType === 'json') {
      return JSON.stringify(xhr.response);
    }
    if (responseType === 'arraybuffer') {
      const buffer = xhr.response as ArrayBuffer;
      return new TextDecoder().decode(buffer);
    }
    return null;
  } catch {
    return null;
  }
}

function installHooks(): void {
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (...args: Parameters<typeof fetch>): Promise<Response> => {
    const response = await originalFetch(...args);
    try {
      const input = args[0];
      const url =
        typeof input === 'string'
          ? input
          : input instanceof Request
            ? input.url
            : String(input);
      if (timedTextUrl(url)) {
        const body = await response.clone().text();
        postTimedText(url, body);
      }
    } catch {
      // Never throw into the page.
    }
    return response;
  };

  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (
    method: string,
    url: string | URL,
    async: boolean = true,
    username?: string | null,
    password?: string | null,
  ): void {
    (this as XMLHttpRequest & { __sprinkleUrl?: string }).__sprinkleUrl =
      typeof url === 'string' ? url : url.href;
    originalOpen.call(this, method, url, async, username ?? null, password ?? null);
  };

  XMLHttpRequest.prototype.send = function (
    body?: Document | XMLHttpRequestBodyInit | null,
  ): void {
    const xhr = this as XMLHttpRequest & { __sprinkleUrl?: string };
    const url = xhr.__sprinkleUrl;
    if (url && timedTextUrl(url)) {
      xhr.addEventListener('load', () => {
        try {
          const text = readXhrBody(xhr);
          if (text != null) {
            postTimedText(url, text);
          }
        } catch {
          // Never throw into the page.
        }
      });
    }
    originalSend.call(xhr, body);
  };
}

export default defineContentScript({
  matches: ['https://www.youtube.com/*'],
  world: 'MAIN',
  runAt: 'document_start',
  main() {
    try {
      installHooks();
    } catch {
      // Never throw into the page.
    }
  },
});