import { createStore } from '../core/storage/store';

/** Built bundle path once `web.content` entrypoint lands (T22). */
export const WEB_TEXT_CONTENT_SCRIPT = 'content-scripts/web.js';

export function originPatternFromUrl(url: string): string | null {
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

export function contentScriptIdForOrigin(originPattern: string): string {
  const host = originPattern.replace(/^https?:\/\//, '').replace(/\/\*$/, '');
  const safe = host.replace(/[^a-zA-Z0-9.-]/g, '_');
  return `sprinkle-web-${safe}`;
}

export interface RegisteredWebContentScript {
  id: string;
  matches: string[];
  js: string[];
  runAt: 'document_idle';
  persistAcrossSessions: boolean;
}

export interface ScriptingRegistration {
  registerContentScripts(scripts: RegisteredWebContentScript[]): Promise<void>;
  unregisterContentScripts(filter: { ids: string[] }): Promise<void>;
}

export async function registerWebContentScriptForOrigin(
  originPattern: string,
  scripting: ScriptingRegistration,
  scriptFile: string = WEB_TEXT_CONTENT_SCRIPT,
): Promise<void> {
  const id = contentScriptIdForOrigin(originPattern);
  try {
    await scripting.unregisterContentScripts({ ids: [id] });
  } catch {
    // Not registered yet.
  }
  await scripting.registerContentScripts([
    {
      id,
      matches: [originPattern],
      js: [scriptFile],
      runAt: 'document_idle',
      persistAcrossSessions: true,
    },
  ]);
}

export async function unregisterWebContentScriptForOrigin(
  originPattern: string,
  scripting: Pick<ScriptingRegistration, 'unregisterContentScripts'>,
): Promise<void> {
  const id = contentScriptIdForOrigin(originPattern);
  await scripting.unregisterContentScripts({ ids: [id] });
}

export type BackgroundRequest =
  | { type: 'sprinkle:bg-grant-text-site'; originPattern: string }
  | { type: 'sprinkle:bg-revoke-text-site'; originPattern: string }
  | { type: 'sprinkle:bg-try-text-page'; tabId: number }
  | { type: 'sprinkle:bg-show-original'; tabId: number; showOriginal: boolean };

interface ScriptInjection {
  target: { tabId: number };
  func?: () => void;
  files?: string[];
}

type ChromeBackground = {
  storage: { local: import('../core/storage/store').StorageArea };
  runtime: {
    onInstalled: { addListener: (cb: () => void) => void };
    onStartup: { addListener: (cb: () => void) => void };
    onMessage: {
      addListener: (
        cb: (
          message: BackgroundRequest,
          sender: unknown,
          sendResponse: (response?: unknown) => void,
        ) => boolean | void,
      ) => void;
    };
  };
  permissions: {
    request(details: { origins: string[] }): Promise<boolean>;
    remove(details: { origins: string[] }): Promise<boolean>;
    contains(details: { origins: string[] }): Promise<boolean>;
  };
  scripting: ScriptingRegistration & {
    executeScript(details: ScriptInjection): Promise<unknown[]>;
  };
  tabs: {
    sendMessage: (tabId: number, message: unknown) => Promise<unknown>;
  };
};

function getChrome(): ChromeBackground | undefined {
  return (globalThis as { chrome?: ChromeBackground }).chrome;
}

async function syncGrantedTextSites(
  store: ReturnType<typeof createStore>,
  chromeApi: ChromeBackground,
): Promise<void> {
  const settings = await store.getSettings();
  for (const originPattern of settings.textSites) {
    const has = await chromeApi.permissions.contains({ origins: [originPattern] });
    if (!has) {
      continue;
    }
    try {
      await registerWebContentScriptForOrigin(originPattern, chromeApi.scripting);
    } catch {
      // Web bundle may not exist until T22.
    }
  }
}

async function grantTextSite(
  originPattern: string,
  store: ReturnType<typeof createStore>,
  chromeApi: ChromeBackground,
): Promise<boolean> {
  const granted = await chromeApi.permissions.request({ origins: [originPattern] });
  if (!granted) {
    return false;
  }
  try {
    await registerWebContentScriptForOrigin(originPattern, chromeApi.scripting);
  } catch {
    // TODO(T22): registration succeeds once web.content entrypoint is built.
  }
  const settings = await store.getSettings();
  if (!settings.textSites.includes(originPattern)) {
    await store.setSettings({ textSites: [...settings.textSites, originPattern] });
  }
  return true;
}

async function revokeTextSite(
  originPattern: string,
  store: ReturnType<typeof createStore>,
  chromeApi: ChromeBackground,
): Promise<void> {
  await chromeApi.permissions.remove({ origins: [originPattern] });
  try {
    await unregisterWebContentScriptForOrigin(originPattern, chromeApi.scripting);
  } catch {
    // Already unregistered.
  }
  const settings = await store.getSettings();
  await store.setSettings({
    textSites: settings.textSites.filter((o) => o !== originPattern),
  });
}

async function tryTextOnPage(tabId: number, chromeApi: ChromeBackground): Promise<void> {
  // TODO(T22): inject built web content script via files: [WEB_TEXT_CONTENT_SCRIPT].
  await chromeApi.scripting.executeScript({
    target: { tabId },
    func: () => {
      // Placeholder until web controller lands in T22.
    },
  });
}

async function forwardShowOriginal(
  tabId: number,
  showOriginal: boolean,
  chromeApi: ChromeBackground,
): Promise<void> {
  await chromeApi.tabs.sendMessage(tabId, {
    type: 'sprinkle:show-original',
    showOriginal,
  });
}

function initBackground(chromeApi: ChromeBackground): void {
  const store = createStore(chromeApi.storage.local);

  const sync = () => {
    void syncGrantedTextSites(store, chromeApi);
  };
  chromeApi.runtime.onInstalled.addListener(sync);
  chromeApi.runtime.onStartup.addListener(sync);
  sync();

  chromeApi.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message !== 'object' || !('type' in message)) {
      return;
    }
    const handle = async (): Promise<unknown> => {
      switch (message.type) {
        case 'sprinkle:bg-grant-text-site':
          return { ok: await grantTextSite(message.originPattern, store, chromeApi) };
        case 'sprinkle:bg-revoke-text-site':
          await revokeTextSite(message.originPattern, store, chromeApi);
          return { ok: true };
        case 'sprinkle:bg-try-text-page':
          await tryTextOnPage(message.tabId, chromeApi);
          return { ok: true };
        case 'sprinkle:bg-show-original':
          await forwardShowOriginal(message.tabId, message.showOriginal, chromeApi);
          return { ok: true };
        default:
          return undefined;
      }
    };
    void handle().then((result) => sendResponse(result));
    return true;
  });
}

function startBackground(): void {
  const chromeApi = getChrome();
  if (!chromeApi?.storage?.local || !chromeApi.runtime?.onMessage) {
    return;
  }
  initBackground(chromeApi);
}

export default defineBackground(startBackground);