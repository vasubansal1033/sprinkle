/**
 * Verifies the en-kn candidate words and writes the pack files.
 * Run with `npm run words:check`. Alar data is cached in `.cache/alar/`.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { CANDIDATES, type Candidate } from './candidates';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const ALAR_URL = 'https://raw.githubusercontent.com/alar-dict/data/master/alar.yml';
const ALAR_PATH = resolve(ROOT, '.cache/alar/alar.yml');
const PACK_DIR = resolve(ROOT, 'packs/en-kn');
const CONCEPTS_PATH = resolve(ROOT, 'packs/en/concepts.json');

interface AlarEntry {
  entry: string;
  defs?: { entry: string }[];
}

interface Check {
  name: string;
  pass: boolean;
  detail: string;
}

async function loadAlar(): Promise<Map<string, string[][]>> {
  if (!existsSync(ALAR_PATH)) {
    console.log(`Downloading Alar data to ${ALAR_PATH}`);
    const res = await fetch(ALAR_URL);
    if (!res.ok) throw new Error(`Alar download failed: HTTP ${res.status}`);
    mkdirSync(dirname(ALAR_PATH), { recursive: true });
    writeFileSync(ALAR_PATH, await res.text());
  }
  const data = parse(readFileSync(ALAR_PATH, 'utf8')) as AlarEntry[];
  // Headword → definition texts for every entry with that headword.
  const index = new Map<string, string[][]>();
  for (const item of data) {
    const key = item.entry.trim();
    const defs = (item.defs ?? []).map((d) => d.entry);
    index.set(key, [...(index.get(key) ?? []), defs]);
  }
  return index;
}

function alarCheck(index: Map<string, string[][]>, c: Candidate): Check {
  const lemma = c.concept.split('.')[0];
  const word = new RegExp(`\\b${lemma}\\b`, 'i');
  const senses = index.get(c.native) ?? [];
  const pass = senses.some((defs) => defs.some((d) => word.test(d)));
  const detail = senses.length === 0
    ? `Alar has no headword ${c.native}`
    : pass
      ? `Alar definition contains "${lemma}"`
      : `Alar definitions of ${c.native} do not contain "${lemma}"`;
  return { name: 'alar', pass, detail };
}

/** Back-translates the Kannada word with Google. Returns the English text only, never stored. */
async function googleBackTranslate(native: string, key: string): Promise<string> {
  const res = await fetch('https://translation.googleapis.com/language/translate/v2', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'X-Goog-Api-Key': key },
    body: JSON.stringify({ q: native, source: 'kn', target: 'en', format: 'text' }),
  });
  if (!res.ok) throw new Error(`Google Translate failed: HTTP ${res.status}`);
  const json = (await res.json()) as { data: { translations: { translatedText: string }[] } };
  return json.data.translations[0]?.translatedText ?? '';
}

async function googleCheck(c: Candidate, key: string): Promise<Check> {
  const english = (await googleBackTranslate(c.native, key)).trim().toLowerCase();
  const lemma = c.concept.split('.')[0];
  const accepted = [lemma, ...(c.forms ?? [])];
  const pass = accepted.includes(english);
  return {
    name: 'google-roundtrip',
    pass,
    detail: pass ? `Google round trip matches "${lemma}"` : 'Google round trip did not match the lemma',
  };
}

async function main(): Promise<void> {
  const index = await loadAlar();
  const googleKey = process.env.GOOGLE_TRANSLATE_API_KEY;
  if (!googleKey) {
    console.warn('GOOGLE_TRANSLATE_API_KEY is not set: skipping the Google round trip. Alar only.');
  }

  const report: Record<string, { checks: Check[] }> = {};
  const entries: Record<string, Record<string, unknown>> = {};
  const concepts: Record<string, Record<string, unknown>> = {};
  const rejected: { concept: string; roman: string; native: string; reasons: string[] }[] = [];

  for (const c of CANDIDATES) {
    const checks: Check[] = [alarCheck(index, c)];
    if (googleKey) checks.push(await googleCheck(c, googleKey));
    report[c.concept] = { checks };

    const passing = checks.filter((k) => k.pass).map((k) => k.name);
    if (passing.length === 0) {
      rejected.push({
        concept: c.concept,
        roman: c.roman,
        native: c.native,
        reasons: checks.map((k) => k.detail),
      });
      continue;
    }

    const lemma = c.concept.split('.')[0];
    const pos = c.concept.split('.')[1];
    entries[c.concept] = {
      roman: c.roman,
      native: c.native,
      confidence: passing.length >= 2 ? 'verified-2-sources' : 'single-source',
      sources: passing,
      ...(c.collidesWithEnglish ? { collidesWithEnglish: true } : {}),
      ...(c.pronHint ? { pronHint: c.pronHint } : {}),
    };
    concepts[c.concept] = {
      forms: c.forms ?? [lemma],
      pos,
      ...(c.needsDet ? { needsDet: true } : {}),
    };
  }

  const generatedAt = new Date().toISOString();
  const write = (path: string, data: unknown): void => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
  };
  write(CONCEPTS_PATH, concepts);
  write(resolve(PACK_DIR, 'entries.json'), entries);
  write(resolve(PACK_DIR, 'rejected.json'), rejected);
  write(resolve(PACK_DIR, 'validation-report.json'), { generatedAt, entries: report });

  const values = Object.values(entries) as { confidence: string }[];
  const verified = values.filter((e) => e.confidence === 'verified-2-sources').length;
  const single = values.length - verified;
  console.log(`Entries: ${values.length} (verified-2-sources ${verified}, single-source ${single}); rejected: ${rejected.length}`);
}

main();
