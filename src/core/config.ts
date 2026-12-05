import type { Settings } from './types';

/**
 * chrome.storage.local key for {@link UserEntries} (`Record<PackId, Record<ConceptId, UserEntry>>`).
 */
export const USER_ENTRIES_STORAGE_KEY = 'userEntries' as const;

export const CONFIG = {
  /** Learner-added words are exempt from {@link Settings.newPerDay}; the controller checks this. */
  USER_WORDS_BYPASS_NEW_PER_DAY: true,
  LEVEL_GAP_MS: { light: 20000, medium: 8000, heavy: 0 },
  TEXT_GAP_WORDS: { light: 250, medium: 80, heavy: 25 },
  TEXT_MAX_PER_CONCEPT: 3,
  MAX_SWAPS_PER_LINE: 1,
  SPACING_MS: 120000,
  LEARNING_AT: 4,
  KNOWN_AT: 10,
  REVIEW_AFTER_MS: 7 * 24 * 3600 * 1000,
  QUIZ_KNEW_BONUS: 2,
  QUIZ_MISS_CAP: 2,
  QUIZ_SIZE: 10,
  DEFAULT_SETTINGS: {
    enabled: true,
    packId: 'en-kn',
    level: 'medium',
    newPerDay: 10,
    includeUnverified: true,
    pausedVideoIds: [],
    textSites: [],
    onboarded: false,
  } satisfies Settings,
} as const;