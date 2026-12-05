import { expect, test } from 'vitest';
import { CONFIG } from '../../src/core/config';
import type {
  Settings,
  StatusReply,
  StatusRequest,
  TextPageStatus,
  UserEntry,
} from '../../src/core/types';

test('TEXT_GAP_WORDS and TEXT_MAX_PER_CONCEPT match web text design', () => {
  expect(CONFIG.TEXT_GAP_WORDS.medium).toBe(80);
  expect(CONFIG.TEXT_GAP_WORDS.light).toBe(250);
  expect(CONFIG.TEXT_GAP_WORDS.heavy).toBe(25);
  expect(CONFIG.TEXT_MAX_PER_CONCEPT).toBe(3);
});

test('DEFAULT_SETTINGS includes textSites default', () => {
  const settings: Settings = CONFIG.DEFAULT_SETTINGS;
  expect(settings.textSites).toEqual([]);
});

test('status messages support video and text surfaces', () => {
  const videoRequest: StatusRequest = { type: 'sprinkle:status', surface: 'video' };
  const textReply: StatusReply = {
    videoId: null,
    captureStatus: 'pending',
    swapsThisVideo: 0,
    surface: 'text',
    textStatus: 'active',
    swapsThisPage: 6,
    wordsOnPage: 1200,
  };

  expect(videoRequest.surface).toBe('video');
  expect(textReply.textStatus).toBe('active');
});

test('TextPageStatus covers popup states', () => {
  const statuses: TextPageStatus[] = ['active', 'not-english', 'no-content', 'off'];
  expect(statuses).toHaveLength(4);
});

test('UserEntry context accepts caption or web capture', () => {
  const fromCaption: UserEntry = {
    concept: 'river.n',
    english: 'river',
    forms: ['river'],
    pos: 'n',
    needsDet: false,
    roman: 'nadi',
    confidence: 'user',
    sources: ['learner'],
    origin: 'user',
    addedAt: 1,
    context: { videoId: 'vid', cueText: 'the river' },
  };

  const fromWeb: UserEntry = {
    concept: 'bank.n.river',
    english: 'bank',
    forms: ['bank'],
    pos: 'n',
    needsDet: false,
    roman: 'teer',
    confidence: 'user',
    sources: ['learner'],
    origin: 'user',
    addedAt: 2,
    context: { url: 'https://medium.com/article', text: 'along the bank' },
  };

  expect(fromCaption.context).toMatchObject({ videoId: 'vid' });
  expect(fromWeb.context).toMatchObject({ url: 'https://medium.com/article' });
});