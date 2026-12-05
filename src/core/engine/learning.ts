import { CONFIG } from '../config';
import type { Vocab, VocabEntry, VocabKey } from '../types';
import { stateOf } from './select';

function emptyEntry(now: number): VocabEntry {
  return { exp: 0, lastExpAt: 0, firstSeenAt: now, hovers: 0 };
}

export function recordExposure(vocab: Vocab, key: VocabKey, now: number): boolean {
  const existing = vocab[key];
  const firstEver = !existing;

  if (!existing) {
    vocab[key] = { ...emptyEntry(now), exp: 1, lastExpAt: now };
    return true;
  }

  if (now - existing.lastExpAt >= CONFIG.SPACING_MS) {
    existing.exp += 1;
    existing.lastExpAt = now;
  }

  return firstEver;
}

export function recordHover(vocab: Vocab, key: VocabKey): void {
  const entry = vocab[key];
  if (!entry) {
    return;
  }
  entry.hovers += 1;
  entry.known = false;
  const capped = Math.min(entry.exp, CONFIG.KNOWN_AT - 1);
  entry.exp = Math.max(1, capped - 1);
}

export function gradeQuiz(vocab: Vocab, key: VocabKey, knewIt: boolean): void {
  const entry = vocab[key];
  if (!entry) {
    return;
  }
  if (knewIt) {
    entry.exp = Math.min(entry.exp + CONFIG.QUIZ_KNEW_BONUS, CONFIG.KNOWN_AT);
  } else {
    entry.known = false;
    entry.exp = Math.min(entry.exp, CONFIG.QUIZ_MISS_CAP);
  }
}

export function countNewToday(vocab: Vocab, packId: string, now: number): number {
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  const start = midnight.getTime();
  const prefix = `${packId}:`;

  let count = 0;
  for (const [key, entry] of Object.entries(vocab)) {
    if (!key.startsWith(prefix)) {
      continue;
    }
    if (entry.firstSeenAt >= start) {
      count += 1;
    }
  }
  return count;
}

export function stats(
  vocab: Vocab,
  packId: string,
): { seen: number; learning: number; known: number } {
  const prefix = `${packId}:`;
  let seen = 0;
  let learning = 0;
  let known = 0;

  for (const [key, entry] of Object.entries(vocab)) {
    if (!key.startsWith(prefix)) {
      continue;
    }
    const state = stateOf(entry);
    if (state === 'known') {
      known += 1;
    } else if (state === 'learning') {
      learning += 1;
    } else if (state === 'seen') {
      seen += 1;
    }
  }

  return { seen, learning, known };
}