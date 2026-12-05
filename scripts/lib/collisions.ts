import { createRequire } from 'node:module';

let englishWords: Set<string> | undefined;

function wordSet(): Set<string> {
  if (!englishWords) {
    const require = createRequire(import.meta.url);
    const list = require('an-array-of-english-words') as string[];
    englishWords = new Set(list);
  }
  return englishWords;
}

/** True when the romanization (without syllable dots) is an English dictionary word. */
export function collides(roman: string): boolean {
  const key = roman.replace(/·/g, '').toLowerCase();
  return wordSet().has(key);
}