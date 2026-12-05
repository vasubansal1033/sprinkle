import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  manifest: {
    name: 'Sprinkle',
    description: 'Learn a language passively from YouTube captions.',
    permissions: ['storage'],
    host_permissions: ['https://www.youtube.com/*'],
  },
});