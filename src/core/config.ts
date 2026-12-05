import type { Settings } from './types';

export const CONFIG = {
  LEVEL_GAP_MS: { light: 20000, medium: 8000, heavy: 0 },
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
    includeUnverified: false,
    pausedVideoIds: [],
    onboarded: false,
  } satisfies Settings,
} as const;