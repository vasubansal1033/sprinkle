import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadPacks, type EntryRecord } from '../lib/load';

/** Pack-format entries keyed by concept ID, as exported by the popup. */
export type Patch = Record<string, EntryRecord>;

/**
 * Merge `patch` into packs/<packId>/entries.json under `root`, then validate the whole pack set.
 * On any error the original file is restored. Returns error messages; empty means success.
 */
export function applyPatch(root: string, packId: string, patch: Patch): string[] {
  const entriesPath = join(root, 'packs', packId, 'entries.json');
  if (!existsSync(entriesPath)) {
    return [`${entriesPath}: pack not found`];
  }

  const unrenamed = Object.keys(patch).filter((id) => id.startsWith('u.'));
  if (unrenamed.length > 0) {
    return unrenamed.map((id) => `${id}: rename user concept (u.) to a real concept ID first`);
  }

  const original = readFileSync(entriesPath, 'utf8');
  const existing = JSON.parse(original) as Record<string, EntryRecord>;
  writeFileSync(entriesPath, `${JSON.stringify({ ...existing, ...patch }, null, 2)}\n`);

  const { packs, errors } = loadPacks(root);
  const pack = packs.find((p) => p.packId === packId);
  const messages = errors.map((e) => `${e.file}${e.path}: ${e.message}`);
  if (!pack) {
    messages.push(`${packId}: pack did not load`);
  } else {
    for (const id of Object.keys(patch)) {
      if (!(id in pack.concepts)) {
        messages.push(`${id}: not a concept in pack source ${pack.meta.source}`);
      }
    }
  }

  if (messages.length > 0) {
    writeFileSync(entriesPath, original);
  }
  return messages;
}

function main(argv: string[]): number {
  const [patchFile, packId] = argv;
  if (!patchFile || !packId) {
    console.error('usage: packs:apply-patch <entries.patch.json> <pack-id>');
    return 2;
  }
  const patch = JSON.parse(readFileSync(patchFile, 'utf8')) as Patch;
  const errors = applyPatch(process.cwd(), packId, patch);
  if (errors.length > 0) {
    for (const message of errors) {
      console.error(message);
    }
    return 1;
  }
  console.log(`applied ${Object.keys(patch).length} entries to packs/${packId}/entries.json`);
  return 0;
}

if (process.argv[1] && /apply-patch\.ts$/.test(process.argv[1])) {
  process.exit(main(process.argv.slice(2)));
}
