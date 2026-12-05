import type { ConceptId, PackId, UserEntry } from '../../../core/types';
import { appendBrandHeader, appendSectionTitle, mountScreen } from './chrome';

export interface WordsDeps {
  packId: PackId;
  entries: Record<ConceptId, UserEntry>;
  onSave: (conceptId: ConceptId, entry: UserEntry) => Promise<void>;
  onToggleDisabled: (conceptId: ConceptId, disabled: boolean) => Promise<void>;
  onDelete: (conceptId: ConceptId) => Promise<void>;
  onBack: () => void;
}

function sortedEntries(entries: Record<ConceptId, UserEntry>): [ConceptId, UserEntry][] {
  return Object.entries(entries).sort(([, a], [, b]) => {
    if (b.addedAt !== a.addedAt) {
      return b.addedAt - a.addedAt;
    }
    return a.english.localeCompare(b.english);
  });
}

export function renderWords(root: HTMLElement, deps: WordsDeps): void {
  const screen = mountScreen(root);
  appendBrandHeader(screen, 'My words', 'Words you added while watching.');

  const items = sortedEntries(deps.entries);

  if (items.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'No words yet. Select a caption word on YouTube and tap + to add one.';
    screen.appendChild(empty);
  } else {
    appendSectionTitle(screen, `${items.length} word${items.length === 1 ? '' : 's'}`);
    const list = document.createElement('div');
    list.className = 'word-list';

    for (const [conceptId, entry] of items) {
      const card = document.createElement('article');
      card.className = entry.disabled ? 'word-card word-card--disabled' : 'word-card';

      const titleRow = document.createElement('div');
      titleRow.className = 'word-card-head';
      const title = document.createElement('strong');
      title.textContent = entry.english;
      titleRow.appendChild(title);
      card.appendChild(titleRow);

      const romanField = document.createElement('div');
      romanField.className = 'field';
      const romanLabel = document.createElement('label');
      romanLabel.textContent = 'Romanised';
      romanField.appendChild(romanLabel);
      const romanInput = document.createElement('input');
      romanInput.type = 'text';
      romanInput.value = entry.roman;
      romanField.appendChild(romanInput);
      card.appendChild(romanField);

      const nativeField = document.createElement('div');
      nativeField.className = 'field';
      const nativeLabel = document.createElement('label');
      nativeLabel.textContent = 'Native script (optional)';
      nativeField.appendChild(nativeLabel);
      const nativeInput = document.createElement('input');
      nativeInput.type = 'text';
      nativeInput.value = entry.native ?? '';
      nativeField.appendChild(nativeInput);
      card.appendChild(nativeField);

      const actions = document.createElement('div');
      actions.className = 'word-card-actions';

      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'row';
      saveBtn.textContent = 'Save';
      saveBtn.addEventListener('click', () => {
        const roman = romanInput.value.trim();
        if (!roman) {
          return;
        }
        const native = nativeInput.value.trim();
        const next: UserEntry = {
          ...entry,
          roman,
          native: native.length > 0 ? native : undefined,
        };
        void deps.onSave(conceptId, next);
      });
      actions.appendChild(saveBtn);

      const disableRow = document.createElement('div');
      disableRow.className = 'toggle-row';
      const disableLabel = document.createElement('span');
      disableLabel.textContent = 'Disabled';
      const disableInput = document.createElement('input');
      disableInput.type = 'checkbox';
      disableInput.checked = entry.disabled === true;
      disableInput.addEventListener('change', () => {
        void deps.onToggleDisabled(conceptId, disableInput.checked);
      });
      disableRow.appendChild(disableLabel);
      disableRow.appendChild(disableInput);
      actions.appendChild(disableRow);

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'ghost';
      deleteBtn.textContent = 'Delete';
      deleteBtn.addEventListener('click', () => {
        void deps.onDelete(conceptId);
      });
      actions.appendChild(deleteBtn);

      card.appendChild(actions);
      list.appendChild(card);
    }

    screen.appendChild(list);
  }

  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'ghost';
  backBtn.textContent = 'Back';
  backBtn.addEventListener('click', deps.onBack);
  screen.appendChild(backBtn);
}