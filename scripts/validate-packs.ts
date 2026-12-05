import { validatePacks } from './lib/validate.js';

const root = process.cwd();
const result = validatePacks(root);

if (result.noPacks) {
  console.log('no packs');
  process.exit(0);
}

for (const line of result.errors) {
  console.log(line);
}

for (const { packId, count } of result.ok) {
  console.log(`OK ${packId}: ${count} entries`);
}

process.exit(result.errors.length > 0 ? 1 : 0);