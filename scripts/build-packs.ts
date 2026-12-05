import { join } from 'node:path';
import { buildPacks } from './lib/build.js';

const root = process.cwd();
const outDir = join(root, 'src', 'generated', 'packs');
const result = buildPacks(root, outDir);

for (const line of result.errors) {
  console.log(line);
}

if (!result.success) {
  process.exit(1);
}

if (result.noPacks) {
  console.log('no packs');
}