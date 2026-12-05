import type { CompiledEntry, SourceAdapter, Token } from '../../core/types';

const WORD_RE = /[A-Za-z]+(?:'[A-Za-z]+)?/g;

const DETERMINERS = new Set([
  'a',
  'an',
  'the',
  'my',
  'your',
  'his',
  'her',
  'its',
  'our',
  'their',
  'this',
  'that',
  'these',
  'those',
  'some',
  'any',
  'every',
  'each',
  'no',
  'what',
  'which',
  'one',
  'two',
  'three',
  'many',
  'much',
  'more',
  'most',
  'few',
]);

function firstWordTokenIndex(tokens: Token[]): number {
  return tokens.findIndex((t) => t.isWord);
}

function previousWordToken(tokens: Token[], index: number): string | null {
  for (let i = index - 1; i >= 0; i--) {
    const prev = tokens[i];
    if (prev?.isWord) {
      return prev.text;
    }
  }
  return null;
}

function isCapitalisedWord(text: string): boolean {
  const first = text[0];
  return first !== undefined && first >= 'A' && first <= 'Z';
}

export const enAdapter: SourceAdapter = {
  tokenize(text: string): Token[] {
    const tokens: Token[] = [];
    let lastIndex = 0;
    for (const match of text.matchAll(WORD_RE)) {
      const start = match.index ?? 0;
      if (start > lastIndex) {
        tokens.push({ text: text.slice(lastIndex, start), isWord: false });
      }
      tokens.push({ text: match[0], isWord: true });
      lastIndex = start + match[0].length;
    }
    if (lastIndex < text.length) {
      tokens.push({ text: text.slice(lastIndex), isWord: false });
    }
    return tokens;
  },

  lemmaCandidates(word: string): string[] {
    let w = word.toLowerCase();
    if (w.endsWith("'s")) {
      w = w.slice(0, -2);
    }
    const raw: string[] = [w];
    if (w.endsWith('ies') && w.length > 3) {
      const stem = w.slice(0, -3) + 'y';
      if (stem !== w) {
        raw.push(stem);
      }
    } else if (w.endsWith('es') && w.length > 2) {
      const stem = w.slice(0, -2);
      if (stem !== w) {
        raw.push(stem);
      }
    } else if (w.endsWith('s') && w.length > 1) {
      const stem = w.slice(0, -1);
      if (stem !== w) {
        raw.push(stem);
      }
    }
    const seen = new Set<string>();
    const out: string[] = [];
    for (const c of raw) {
      if (!c || seen.has(c)) {
        continue;
      }
      seen.add(c);
      out.push(c);
    }
    return out;
  },

  isSwappable(tokens: Token[], index: number, entry: CompiledEntry): boolean {
    const token = tokens[index];
    if (!token?.isWord) {
      return false;
    }

    const firstWord = firstWordTokenIndex(tokens);
    if (isCapitalisedWord(token.text) && index !== firstWord) {
      return false;
    }

    if (entry.needsDet) {
      const prev = previousWordToken(tokens, index);
      if (!prev || !DETERMINERS.has(prev.toLowerCase())) {
        return false;
      }
    }

    return true;
  },
};