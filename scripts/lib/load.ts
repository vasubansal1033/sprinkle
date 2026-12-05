import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { AnySchema, ErrorObject } from 'ajv';
import Ajv from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import type { Concept, PackMeta } from '../../src/core/types.js';

export interface LoadError {
  file: string;
  path: string;
  message: string;
}

export type EntryRecord = {
  roman: string;
  native: string;
  confidence: 'verified-2-sources' | 'single-source' | 'machine';
  sources: string[];
  collidesWithEnglish?: boolean;
  pronHint?: string;
  disabled?: boolean;
};

export type ValidationReport = {
  generatedAt: string;
  entries: Record<
    string,
    {
      checks: { name: string; pass: boolean; detail?: string }[];
    }
  >;
};

export interface LoadedPack {
  packId: string;
  packDir: string;
  meta: PackMeta;
  entries: Record<string, EntryRecord>;
  report: ValidationReport;
  concepts: Record<string, Concept>;
}

function createAjv() {
  const ajv = new Ajv({ allErrors: true });
  addFormats(ajv);
  return ajv;
}

function readJsonFile(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function schemaValidate(
  ajv: Ajv,
  root: string,
  schemaFile: string,
  data: unknown,
  file: string,
): LoadError[] {
  const schema = readJsonFile(join(root, 'packs', 'schema', schemaFile)) as AnySchema;
  const validate = ajv.compile(schema);
  if (validate(data)) return [];
  return formatAjvErrors(file, validate.errors ?? []);
}

function formatAjvErrors(file: string, errors: ErrorObject[]): LoadError[] {
  return errors.map((e) => ({
    file,
    path: e.instancePath || '/',
    message: e.message ?? 'invalid',
  }));
}

export function formatLoadError(err: LoadError): string {
  return `${err.file}${err.path}: ${err.message}`;
}

/** Pack folders under packsRoot that contain pack.json (excludes _template). */
export function discoverPackDirs(packsRoot: string): string[] {
  if (!existsSync(packsRoot)) return [];
  return readdirSync(packsRoot, { withFileTypes: true })
    .filter(
      (d) =>
        d.isDirectory() &&
        d.name !== '_template' &&
        existsSync(join(packsRoot, d.name, 'pack.json')),
    )
    .map((d) => d.name)
    .sort();
}

/**
 * Load all packs under root/packs. Schema validation errors are returned, not thrown.
 */
export function loadPacks(root: string): { packs: LoadedPack[]; errors: LoadError[] } {
  const packsRoot = join(root, 'packs');
  const packDirs = discoverPackDirs(packsRoot);
  const errors: LoadError[] = [];
  const packs: LoadedPack[] = [];
  const ajv = createAjv();
  const conceptsCache = new Map<string, Record<string, Concept>>();

  for (const dirName of packDirs) {
    const packDir = join(packsRoot, dirName);
    const packJsonPath = join(packDir, 'pack.json');
    const entriesPath = join(packDir, 'entries.json');
    const reportPath = join(packDir, 'validation-report.json');

    let meta: PackMeta;
    try {
      meta = readJsonFile(packJsonPath) as PackMeta;
    } catch {
      errors.push({ file: packJsonPath, path: '/', message: 'cannot read or parse JSON' });
      continue;
    }
    errors.push(...schemaValidate(ajv, root, 'pack.schema.json', meta, packJsonPath));

    let entries: Record<string, EntryRecord>;
    try {
      entries = readJsonFile(entriesPath) as Record<string, EntryRecord>;
    } catch {
      errors.push({ file: entriesPath, path: '/', message: 'cannot read or parse JSON' });
      continue;
    }
    errors.push(...schemaValidate(ajv, root, 'entries.schema.json', entries, entriesPath));

    let report: ValidationReport;
    try {
      report = readJsonFile(reportPath) as ValidationReport;
    } catch {
      errors.push({ file: reportPath, path: '/', message: 'cannot read or parse JSON' });
      continue;
    }
    errors.push(
      ...schemaValidate(ajv, root, 'validation-report.schema.json', report, reportPath),
    );

    const conceptsPath = join(packsRoot, meta.source, 'concepts.json');
    let concepts = conceptsCache.get(meta.source);
    if (!concepts) {
      try {
        const raw = readJsonFile(conceptsPath);
        errors.push(...schemaValidate(ajv, root, 'concepts.schema.json', raw, conceptsPath));
        concepts = raw as Record<string, Concept>;
        conceptsCache.set(meta.source, concepts);
      } catch {
        errors.push({ file: conceptsPath, path: '/', message: 'cannot read or parse JSON' });
        concepts = {};
        conceptsCache.set(meta.source, concepts);
      }
    }

    packs.push({
      packId: meta.id,
      packDir,
      meta,
      entries,
      report,
      concepts,
    });
  }

  return { packs, errors };
}