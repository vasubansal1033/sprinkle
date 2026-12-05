import { describe, expect, test } from 'vitest';
import {
  duplicateEnglishFormErrors,
  validateConfidenceMatch,
  validateConceptIdPos,
  validateEnglishCollision,
  validateRoman,
} from '../../../src/core/packs/rules';

const isEnglish: (s: string) => boolean = (s) => s.toLowerCase() === 'male';

describe('validateRoman', () => {
  test('accepts dotted lowercase roman', () => {
    expect(validateRoman('neeru')).toBeNull();
    expect(validateRoman('ma·le')).toBeNull();
  });

  test('rejects empty and non-ASCII roman', () => {
    expect(validateRoman('')).toMatch(/non-empty/);
    expect(validateRoman('Neeru')).toMatch(/lowercase/);
    expect(validateRoman('ನೀರು')).toMatch(/lowercase/);
  });
});

describe('validateConceptIdPos', () => {
  test('accepts supported POS in concept ids', () => {
    expect(validateConceptIdPos('water.n')).toBeNull();
    expect(validateConceptIdPos('bank.n.river')).toBeNull();
    expect(validateConceptIdPos('fast.adv')).toBeNull();
  });

  test('rejects invalid concept id shape', () => {
    expect(validateConceptIdPos('run.v')).toMatch(/invalid/);
  });
});

describe('duplicateEnglishFormErrors', () => {
  test('reports shared surface forms across concepts', () => {
    const errors = duplicateEnglishFormErrors(
      {
        'water.n': { forms: ['water'] },
        'lake.n': { forms: ['water'] },
      },
      '/packs/en/concepts.json',
    );
    expect(errors).toEqual([
      '/packs/en/concepts.json: english form "water" used by concepts water.n and lake.n',
    ]);
  });
});

describe('validateConfidenceMatch', () => {
  test('verified-2-sources needs at least two passing checks', () => {
    expect(validateConfidenceMatch(2, 'verified-2-sources')).toBeNull();
    expect(validateConfidenceMatch(1, 'verified-2-sources')).toMatch(/≥2/);
  });

  test('single-source needs exactly one passing check', () => {
    expect(validateConfidenceMatch(1, 'single-source')).toBeNull();
    expect(validateConfidenceMatch(0, 'single-source')).toMatch(/exactly 1/);
  });

  test('machine needs zero passing checks', () => {
    expect(validateConfidenceMatch(0, 'machine')).toBeNull();
    expect(validateConfidenceMatch(1, 'machine')).toMatch(/0 passing/);
  });
});

describe('validateEnglishCollision', () => {
  test('requires flag and pronHint when roman is an English word', () => {
    expect(
      validateEnglishCollision(
        { roman: 'male', confidence: 'machine' },
        isEnglish,
      ),
    ).toMatch(/collides with English/);
  });

  test('passes when collision is documented', () => {
    expect(
      validateEnglishCollision(
        {
          roman: 'male',
          confidence: 'machine',
          collidesWithEnglish: true,
          pronHint: 'MAH-lay',
        },
        isEnglish,
      ),
    ).toBeNull();
  });

  test('forbids collidesWithEnglish when roman is not English', () => {
    expect(
      validateEnglishCollision(
        {
          roman: 'neeru',
          confidence: 'machine',
          collidesWithEnglish: true,
        },
        isEnglish,
      ),
    ).toMatch(/must not be set/);
  });

  test('missing pronHint fails even with flag set', () => {
    expect(
      validateEnglishCollision(
        {
          roman: 'male',
          confidence: 'machine',
          collidesWithEnglish: true,
        },
        isEnglish,
      ),
    ).toMatch(/pronHint/);
  });
});