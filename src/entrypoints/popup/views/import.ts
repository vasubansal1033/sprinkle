import { validateRoman } from '../../../core/packs/rules';
import { ingestWord, type IngestResult } from '../../../core/ingest/ingest';
import type { EnglishConcepts } from '../../../core/ingest/resolve';
import { normaliseRoman } from '../../../core/ingest/normalise';
import type { Store } from '../../../core/storage/store';
import type { CompiledPack, ConceptId, PackEntry, PackId, Pos, UserEntry } from '../../../core/types';
import { appendBrandHeader, appendSectionTitle, mountScreen } from './chrome';

export interface ImportDeps {
  store: Store;
  packId: PackId;
  pack: CompiledPack;
  concepts: EnglishConcepts;
  userEntries: Record<ConceptId, UserEntry>;
  /** GitHub new-issue URL for the pack repo, e.g. https://github.com/owner/repo/issues/new */
  issueUrl: string;
  onBack: () => void;
}

export interface ImportRow {
  line: number;
  english: string;
  roman: string;
  native?: string;
  pos: Pos;
  error?: string;
}

const POS_VALUES: readonly string[] = ['n', 'adj', 'adv'];

function rowError(english: string, roman: string, pos: string): string | undefined {
  if (!english) {
    return 'missing english';
  }
  if (!roman) {
    return 'missing roman';
  }
  const romanError = validateRoman(normaliseRoman(roman));
  if (romanError) {
    return romanError;
  }
  if (!POS_VALUES.includes(pos)) {
    return `unsupported pos "${pos}"`;
  }
  return undefined;
}

/** Parse CSV or TSV text: `english, roman[, native, pos]`. A first line starting with "english" is a header. */
export function parseImportText(text: string): ImportRow[] {
  const rows: ImportRow[] = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    if (raw.trim() === '') {
      return;
    }
    const delimiter = raw.includes('\t') ? '\t' : ',';
    const cells = raw.split(delimiter).map((cell) => cell.trim());
    if (index === 0 && (cells[0] ?? '').toLowerCase() === 'english') {
      return;
    }

    const english = cells[0] ?? '';
    const roman = cells[1] ?? '';
    const native = cells[2] ? cells[2] : undefined;
    const posText = (cells[3] || 'n').toLowerCase();

    const error = rowError(english, roman, posText);

    rows.push({
      line: index + 1,
      english,
      roman,
      native,
      pos: posText as Pos,
      error,
    });
  });
  return rows;
}

/** Pack-format patch: every non-disabled user entry, keyed by concept ID. Confidence is 'single-source' until a maintainer checks it. */
export function buildPatch(entries: Record<ConceptId, UserEntry>): Record<ConceptId, Omit<PackEntry, 'concept'>> {
  const patch: Record<ConceptId, Omit<PackEntry, 'concept'>> = {};
  for (const [conceptId, entry] of Object.entries(entries)) {
    if (entry.disabled) {
      continue;
    }
    patch[conceptId] = {
      roman: entry.roman,
      native: entry.native ?? '',
      confidence: 'single-source',
      sources: ['learner'],
      collidesWithEnglish: entry.collidesWithEnglish,
      pronHint: entry.pronHint,
    };
  }
  return patch;
}

function issueLink(issueUrl: string, userConceptIds: string[]): string {
  const body = [
    'I would like to add these words to the pack.',
    '',
    'Patch file: entries.patch.json (attach it to this issue).',
    `User concepts to rename: ${userConceptIds.length > 0 ? userConceptIds.join(', ') : 'none'}`,
    '',
    'Run `npm run packs:apply-patch <file> <pack-id>` to check it.',
  ].join('\n');
  const params = new URLSearchParams({ title: 'Pack contribution', body });
  return `${issueUrl}?${params.toString()}`;
}

function paragraph(parent: HTMLElement, text: string, className = 'muted'): HTMLElement {
  const p = document.createElement('p');
  p.className = className;
  p.textContent = text;
  parent.appendChild(p);
  return p;
}

function button(label: string, onClick: () => void, className = 'row'): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = className;
  btn.textContent = label;
  btn.addEventListener('click', onClick);
  return btn;
}

function renderPreview(container: HTMLElement, rows: ImportRow[]): void {
  container.replaceChildren();
  const table = document.createElement('table');
  const head = table.createTHead().insertRow();
  for (const label of ['Line', 'English', 'Romanised', 'Native', 'POS', 'Status']) {
    const th = document.createElement('th');
    th.textContent = label;
    head.appendChild(th);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    if (row.error) {
      tr.className = 'import-row--error';
    }
    for (const value of [
      String(row.line),
      row.english,
      row.roman,
      row.native ?? '',
      row.pos,
      row.error ?? 'OK',
    ]) {
      tr.insertCell().textContent = value;
    }
  }
  container.appendChild(table);
}

export function renderImport(root: HTMLElement, deps: ImportDeps): void {
  const screen = mountScreen(root);
  appendBrandHeader(screen, 'Import words', 'Paste a list: english, roman[, native, pos].');

  const input = document.createElement('textarea');
  input.rows = 6;
  input.placeholder = 'english,roman,native,pos\nriver,nadi,ನದಿ,n';
  screen.appendChild(input);

  const preview = document.createElement('div');
  const status = paragraph(screen, '');
  let rows: ImportRow[] = [];
  const addBtn = button('Add valid rows', () => {
    const valid = rows.filter((row) => !row.error);
    void commit(valid);
  });
  addBtn.disabled = true;

  async function commit(valid: ImportRow[]): Promise<void> {
    addBtn.disabled = true;
    let added = 0;
    const skipped: string[] = [];
    for (const row of valid) {
      // Sequential on purpose: each ingest reads the stored user entries, so duplicates within the paste are caught.
      const result: IngestResult = await ingestWord(
        deps.store,
        deps.packId,
        deps.pack,
        deps.concepts,
        {
          englishText: row.english,
          roman: row.roman,
          native: row.native,
          pos: row.pos,
          origin: 'import',
        },
      );
      if (result.ok) {
        added += 1;
      } else {
        skipped.push(`line ${row.line}: ${result.errors.join('; ')}`);
      }
    }
    status.textContent = `Added ${added}, skipped ${rows.length - added}.${
      skipped.length > 0 ? ` ${skipped.join(' | ')}` : ''
    }`;
  }

  screen.appendChild(
    button('Preview', () => {
      rows = parseImportText(input.value);
      renderPreview(preview, rows);
      addBtn.disabled = !rows.some((row) => !row.error);
      status.textContent =
        rows.length === 0
          ? 'Nothing to preview.'
          : `${rows.filter((row) => !row.error).length} valid, ${rows.filter((row) => row.error).length} with errors. Errors are skipped.`;
    }),
  );
  screen.appendChild(preview);
  screen.appendChild(addBtn);

  appendSectionTitle(screen, 'Contribute');
  paragraph(
    screen,
    'Export your words as a pack patch to share upstream. Nothing is sent until you open the issue.',
  );
  const userConceptIds = Object.keys(deps.userEntries).filter((id) => id.startsWith('u.'));
  if (userConceptIds.length > 0) {
    paragraph(screen, `New concepts to rename before merge: ${userConceptIds.join(', ')}`);
  }
  screen.appendChild(
    button('Export entries.patch.json', () => {
      const json = `${JSON.stringify(buildPatch(deps.userEntries), null, 2)}\n`;
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'entries.patch.json';
      a.click();
      URL.revokeObjectURL(url);
    }),
  );
  const issue = document.createElement('a');
  issue.href = issueLink(deps.issueUrl, userConceptIds);
  issue.target = '_blank';
  issue.rel = 'noopener noreferrer';
  issue.textContent = 'Open a GitHub issue with instructions';
  screen.appendChild(issue);

  screen.appendChild(button('Back', deps.onBack, 'ghost'));
}
