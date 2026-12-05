import { describe, expect, test, vi } from 'vitest';

vi.hoisted(() => {
  vi.stubGlobal('defineBackground', (main: () => void) => main);
});

import {
  contentScriptIdForOrigin,
  originPatternFromUrl,
  registerWebContentScriptForOrigin,
  unregisterWebContentScriptForOrigin,
  WEB_TEXT_CONTENT_SCRIPT,
} from '../../src/entrypoints/background';

describe('web registration helpers', () => {
  test('originPatternFromUrl builds https host pattern', () => {
    expect(originPatternFromUrl('https://medium.com/article')).toBe('https://medium.com/*');
    expect(originPatternFromUrl('http://localhost:3000/')).toBe('http://localhost/*');
    expect(originPatternFromUrl('not-a-url')).toBeNull();
    expect(originPatternFromUrl('chrome://extensions')).toBeNull();
  });

  test('contentScriptIdForOrigin is stable and safe', () => {
    expect(contentScriptIdForOrigin('https://medium.com/*')).toBe('sprinkle-web-medium.com');
  });

  test('registerWebContentScriptForOrigin registers then replaces by id', async () => {
    const registerContentScripts = vi.fn().mockResolvedValue(undefined);
    const unregisterContentScripts = vi.fn().mockResolvedValue(undefined);
    const scripting = { registerContentScripts, unregisterContentScripts };

    await registerWebContentScriptForOrigin('https://example.com/*', scripting);

    expect(unregisterContentScripts).toHaveBeenCalledWith({
      ids: ['sprinkle-web-example.com'],
    });
    expect(registerContentScripts).toHaveBeenCalledWith([
      {
        id: 'sprinkle-web-example.com',
        matches: ['https://example.com/*'],
        js: [WEB_TEXT_CONTENT_SCRIPT],
        runAt: 'document_idle',
        persistAcrossSessions: true,
      },
    ]);
  });

  test('unregisterWebContentScriptForOrigin unregisters by id', async () => {
    const unregisterContentScripts = vi.fn().mockResolvedValue(undefined);
    await unregisterWebContentScriptForOrigin('https://news.site/*', {
      unregisterContentScripts,
    });
    expect(unregisterContentScripts).toHaveBeenCalledWith({
      ids: ['sprinkle-web-news.site'],
    });
  });
});