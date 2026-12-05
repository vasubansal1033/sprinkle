import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AnySchema } from 'ajv';
import Ajv from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { expect, test } from 'vitest';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function loadJson(relativePath: string): unknown {
  return JSON.parse(readFileSync(join(root, relativePath), 'utf8'));
}

function createValidator(schemaPath: string) {
  const ajv = new Ajv({ allErrors: true });
  addFormats(ajv);
  return ajv.compile(loadJson(schemaPath) as AnySchema);
}

test('template pack.json validates against pack.schema.json', () => {
  const validate = createValidator('packs/schema/pack.schema.json');
  const valid = validate(loadJson('packs/_template/pack.json'));
  expect(valid, JSON.stringify(validate.errors)).toBe(true);
});

test('template entries.json validates against entries.schema.json', () => {
  const validate = createValidator('packs/schema/entries.schema.json');
  const valid = validate(loadJson('packs/_template/entries.json'));
  expect(valid, JSON.stringify(validate.errors)).toBe(true);
});