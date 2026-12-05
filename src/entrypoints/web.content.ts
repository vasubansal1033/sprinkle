import {
  createWebController,
} from '../sites/web/controller';
import {
  defaultConceptsLoader,
  defaultPackLoader,
} from '../sites/youtube/controller';
import { createStore } from '../core/storage/store';

const chromeRef = (globalThis as {
  chrome?: { storage: { local: import('../core/storage/store').StorageArea } };
}).chrome;

function isYouTubePage(hostname: string): boolean {
  return hostname === 'youtube.com' || hostname.endsWith('.youtube.com');
}

export default defineContentScript({
  registration: 'runtime',
  runAt: 'document_idle',
  main() {
    if (isYouTubePage(location.hostname)) {
      return;
    }
    if (!chromeRef?.storage?.local) {
      return;
    }
    const store = createStore(chromeRef.storage.local);
    createWebController({
      store,
      loadPack: defaultPackLoader,
      loadConcepts: defaultConceptsLoader,
    });
  },
});