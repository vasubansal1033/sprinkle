import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AnySchema } from 'ajv';
import Ajv from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { expect, test } from 'vitest';
import { CONFIG, USER_ENTRIES_STORAGE_KEY } from '../../src/core/config';
import type {
  BackupPayload,
  BackupPayloadV2,
  UserEntry,
  UserEntries,
} from '../../src/core/types';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function loadJson(relativePath: string): unknown {
  return JSON.parse(readFileSync(join(root, relativePath), 'utf8'));
}

test('sample UserEntry objects satisfy the contract', () => {
  const fromCaption: UserEntry = {
    concept: 'river.n',
    english: 'river',
    forms: ['river', 'rivers'],
    pos: 'n',
    needsDet: false,
    roman: 'nadi',
    confidence: 'user',
    sources: ['learner'],
    origin: 'user',
    addedAt: 1_700_000_000_000,
    context: { videoId: 'abc123', cueText: 'the river was cold' },
  };

  const fromImport: UserEntry = {
    concept: 'u.ghee.n',
    english: 'ghee',
    forms: ['ghee'],
    pos: 'n',
    needsDet: false,
    roman: 'nei',
    native: 'ನೈ',
    confidence: 'single-source',
    sources: ['class-list'],
    origin: 'import',
    addedAt: 1_700_000_100_000,
  };

  const store: UserEntries = {
    'en-kn': {
      'river.n': fromCaption,
      'u.ghee.n': fromImport,
    },
  };

  expect(fromCaption.origin).toBe('user');
  expect(fromImport.native).toBe('ನೈ');
  expect(store['en-kn']?.['river.n']?.roman).toBe('nadi');
});

test('BackupPayload v2 sample includes userEntries', () => {
  const payload: BackupPayloadV2 = {
    format: 'sprinkle-backup',
    version: 2,
    exportedAt: '2026-12-05T00:00:00.000Z',
    settings: CONFIG.DEFAULT_SETTINGS,
    vocab: {},
    habit: { activeDays: [], swapsByDay: {}, pauses: 0, quizzesDone: 0 },
    overlay: {},
    userEntries: {
      'en-kn': {
        'water.n': {
          concept: 'water.n',
          english: 'water',
          forms: ['water'],
          pos: 'n',
          needsDet: false,
          roman: 'neeru',
          confidence: 'user',
          sources: ['learner'],
          origin: 'user',
          addedAt: 1,
        },
      },
    },
  };

  const asUnion: BackupPayload = payload;
  expect(asUnion.version).toBe(2);
  if (asUnion.version === 2) {
    expect(asUnion.userEntries['en-kn']?.['water.n']?.roman).toBe('neeru');
  }
});

test('entries.schema.json accepts confidence user', () => {
  const ajv = new Ajv({ allErrors: true });
  addFormats(ajv);
  const validate = ajv.compile(loadJson('packs/schema/entries.schema.json') as AnySchema);
  const valid = validate({
    'water.n': {
      roman: 'neeru',
      native: 'ನೀರು',
      confidence: 'user',
      sources: ['learner'],
    },
  });
  expect(valid, JSON.stringify(validate.errors)).toBe(true);
});

test('USER_ENTRIES_STORAGE_KEY matches documented storage key name', () => {
  expect(USER_ENTRIES_STORAGE_KEY).toBe('userEntries');
  expect(CONFIG.USER_WORDS_BYPASS_NEW_PER_DAY).toBe(true);
});