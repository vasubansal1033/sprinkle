import '../sites/youtube/overlay.css';
import { youtubeAdapter } from '../sites/youtube/adapter';
import { createSprinkleController, defaultPackLoader } from '../sites/youtube/controller';
import { createStore } from '../core/storage/store';

const chromeRef = (globalThis as { chrome?: { storage: { local: import('../core/storage/store').StorageArea } } })
  .chrome;

export default defineContentScript({
  matches: ['https://www.youtube.com/*'],
  runAt: 'document_idle',
  main() {
    if (!chromeRef?.storage?.local) {
      return;
    }
    const store = createStore(chromeRef.storage.local);
    createSprinkleController({
      adapter: youtubeAdapter,
      store,
      loadPack: defaultPackLoader,
    });
  },
});