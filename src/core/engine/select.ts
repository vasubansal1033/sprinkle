import { CONFIG } from '../config';
import type {
  CompiledPack,
  ConceptId,
  SourceAdapter,
  SwapChoice,
  Token,
  Vocab,
  VocabEntry,
  VocabKey,
  WordState,
} from '../types';

export function buildFormIndex(pack: CompiledPack): Map<string, ConceptId> {
  const index = new Map<string, ConceptId>();
  for (const [conceptId, entry] of Object.entries(pack.entries)) {
    for (const form of entry.forms) {
      index.set(form, conceptId);
    }
  }
  return index;
}

export function stateOf(entry?: VocabEntry): WordState {
  if (!entry || entry.exp < 1) {
    return 'new';
  }
  if (entry.known || entry.exp >= CONFIG.KNOWN_AT) {
    return 'known';
  }
  if (entry.exp >= CONFIG.LEARNING_AT) {
    return 'learning';
  }
  return 'seen';
}

export interface ChooseSwapContext {
  pack: CompiledPack;
  index: Map<string, ConceptId>;
  vocab: Vocab;
  packId: string;
  now: number;
  canIntroduce: boolean;
  source: SourceAdapter;
}

function vocabKey(packId: string, conceptId: ConceptId): VocabKey {
  return `${packId}:${conceptId}`;
}

function resolveConcept(
  word: string,
  index: Map<string, ConceptId>,
  pack: CompiledPack,
  source: SourceAdapter,
): ConceptId | null {
  const candidates = source.lemmaCandidates(word);
  for (let i = 0; i < candidates.length; i++) {
    const form = candidates[i];
    if (!form) {
      continue;
    }
    const conceptId = index.get(form);
    if (!conceptId) {
      continue;
    }
    const entry = pack.entries[conceptId];
    if (!entry || entry.disabled) {
      continue;
    }
    if (i > 0 && entry.pos !== 'n') {
      continue;
    }
    return conceptId;
  }
  return null;
}

function swapPriority(
  state: WordState,
  vocabEntry: VocabEntry | undefined,
  now: number,
  canIntroduce: boolean,
): number {
  const lastExpAt = vocabEntry?.lastExpAt ?? 0;
  const elapsed = now - lastExpAt;

  if (state === 'known') {
    if (elapsed >= CONFIG.REVIEW_AFTER_MS) {
      return 2;
    }
    return 0;
  }
  if (state === 'seen' || state === 'learning') {
    if (elapsed >= CONFIG.SPACING_MS) {
      return 3;
    }
    return 0.5;
  }
  if (state === 'new') {
    return canIntroduce ? 1 : 0;
  }
  return 0;
}

export function chooseSwap(tokens: Token[], ctx: ChooseSwapContext): SwapChoice | null {
  let best: SwapChoice | null = null;
  let bestPriority = 0;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token?.isWord) {
      continue;
    }

    const conceptId = resolveConcept(token.text, ctx.index, ctx.pack, ctx.source);
    if (!conceptId) {
      continue;
    }

    const entry = ctx.pack.entries[conceptId];
    if (!entry || entry.disabled) {
      continue;
    }
    if (!ctx.source.isSwappable(tokens, i, entry)) {
      continue;
    }

    const key = vocabKey(ctx.packId, conceptId);
    const vocabEntry = ctx.vocab[key];
    const state = stateOf(vocabEntry);
    const priority = swapPriority(state, vocabEntry, ctx.now, ctx.canIntroduce);

    if (priority > bestPriority) {
      bestPriority = priority;
      best = { tokenIndex: i, concept: conceptId };
    }
  }

  return best;
}