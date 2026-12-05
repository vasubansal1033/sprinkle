import { CONFIG } from '../config';
import type { Vocab, VocabKey } from '../types';
import { stateOf } from './select';

export function quizQueue(vocab: Vocab, packId: string, now: number): VocabKey[] {
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  const start = midnight.getTime();
  const prefix = `${packId}:`;

  const seenToday: VocabKey[] = [];
  const dueKnown: VocabKey[] = [];

  for (const [key, entry] of Object.entries(vocab)) {
    if (!key.startsWith(prefix)) {
      continue;
    }
    if (entry.firstSeenAt >= start && entry.exp >= 1) {
      seenToday.push(key as VocabKey);
      continue;
    }
    const state = stateOf(entry);
    if (state === 'known' && now - entry.lastExpAt >= CONFIG.REVIEW_AFTER_MS) {
      dueKnown.push(key as VocabKey);
    }
  }

  const queue = [...seenToday, ...dueKnown];
  return queue.slice(0, CONFIG.QUIZ_SIZE);
}