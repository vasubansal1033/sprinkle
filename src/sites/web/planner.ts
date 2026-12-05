import { CONFIG } from '../../core/config';
import { chooseSwap, type ChooseSwapContext } from '../../core/engine/select';
import type { ConceptId, Level, Token } from '../../core/types';

export interface TextSwapTarget {
  start: number;
  end: number;
  concept: ConceptId;
  english: string;
}

export interface BlockSwapPlan {
  swaps: TextSwapTarget[];
}

export interface PlanBlockOptions {
  level: Level;
  wordsSinceLastSwap: number;
  conceptSwapCount: Record<ConceptId, number>;
  ctx: ChooseSwapContext;
}

export interface PlanBlockResult {
  plan: BlockSwapPlan;
  wordsSinceLastSwap: number;
  conceptSwapCount: Record<ConceptId, number>;
}

export interface SentenceSpan {
  text: string;
  start: number;
}

export function splitSentences(text: string): SentenceSpan[] {
  const spans: SentenceSpan[] = [];
  const re = /[^.!?]+(?:[.!?]+|$)/g;
  for (const match of text.matchAll(re)) {
    const raw = match[0];
    const trimmed = raw.trim();
    if (!trimmed) {
      continue;
    }
    const lead = raw.length - raw.trimStart().length;
    const start = (match.index ?? 0) + lead;
    spans.push({ text: trimmed, start });
  }
  if (spans.length === 0 && text.trim()) {
    spans.push({ text: text.trim(), start: text.indexOf(text.trim()) });
  }
  return spans;
}

function countWordTokens(tokens: Token[]): number {
  let n = 0;
  for (const t of tokens) {
    if (t.isWord) {
      n++;
    }
  }
  return n;
}

function tokenCharOffset(tokens: Token[], tokenIndex: number): number {
  let offset = 0;
  for (let i = 0; i < tokenIndex; i++) {
    offset += tokens[i]?.text.length ?? 0;
  }
  return offset;
}

function conceptCount(map: Record<ConceptId, number>, concept: ConceptId): number {
  return map[concept] ?? 0;
}

export function planBlockText(text: string, options: PlanBlockOptions): PlanBlockResult {
  const gap = CONFIG.TEXT_GAP_WORDS[options.level];
  let wordsSinceLastSwap = options.wordsSinceLastSwap;
  const conceptSwapCount = { ...options.conceptSwapCount };
  const swaps: TextSwapTarget[] = [];

  for (const sentence of splitSentences(text)) {
    const tokens = options.ctx.source.tokenize(sentence.text);
    const sentenceWords = countWordTokens(tokens);

    if (wordsSinceLastSwap >= gap) {
      const choice = chooseSwap(tokens, options.ctx);
      if (choice) {
        const atCap =
          conceptCount(conceptSwapCount, choice.concept) >= CONFIG.TEXT_MAX_PER_CONCEPT;
        if (!atCap) {
          const token = tokens[choice.tokenIndex];
          if (token?.isWord) {
            const relStart = tokenCharOffset(tokens, choice.tokenIndex);
            const relEnd = relStart + token.text.length;
            const entry = options.ctx.pack.entries[choice.concept];
            swaps.push({
              start: sentence.start + relStart,
              end: sentence.start + relEnd,
              concept: choice.concept,
              english: entry?.english ?? token.text,
            });
            conceptSwapCount[choice.concept] = conceptCount(conceptSwapCount, choice.concept) + 1;
            wordsSinceLastSwap = sentenceWords;
            continue;
          }
        }
      }
    }

    wordsSinceLastSwap += sentenceWords;
  }

  return {
    plan: { swaps },
    wordsSinceLastSwap,
    conceptSwapCount,
  };
}