import type { Level, PackId, PackMeta, Settings } from '../../../core/types';

export interface SettingsDeps {
  settings: Settings;
  packs: PackMeta[];
  onSave: (patch: Partial<Settings>) => Promise<void>;
  onExport: () => Promise<void>;
  onImport: (file: File) => Promise<void>;
  onBack: () => void;
}

const LEVELS: { id: Level; label: string; hint: string }[] = [
  { id: 'light', label: 'Light', hint: '~3 swaps per minute' },
  { id: 'medium', label: 'Medium', hint: '~7 swaps per minute' },
  { id: 'heavy', label: 'Heavy', hint: 'as often as captions allow' },
];

export function renderSettings(root: HTMLElement, deps: SettingsDeps): void {
  root.replaceChildren();

  const title = document.createElement('h1');
  title.textContent = 'Settings';
  root.appendChild(title);

  const enabledRow = document.createElement('div');
  enabledRow.className = 'toggle-row';
  const enabledLabel = document.createElement('span');
  enabledLabel.textContent = 'Sprinkle enabled';
  const enabledInput = document.createElement('input');
  enabledInput.type = 'checkbox';
  enabledInput.checked = deps.settings.enabled;
  enabledRow.appendChild(enabledLabel);
  enabledRow.appendChild(enabledInput);
  root.appendChild(enabledRow);

  const packField = document.createElement('div');
  packField.className = 'field';
  packField.appendChild(Object.assign(document.createElement('label'), { textContent: 'Pack' }));
  const packSelect = document.createElement('select');
  for (const pack of deps.packs) {
    const opt = document.createElement('option');
    opt.value = pack.id;
    opt.textContent = pack.name;
    opt.selected = pack.id === deps.settings.packId;
    packSelect.appendChild(opt);
  }
  packField.appendChild(packSelect);
  root.appendChild(packField);

  const levelField = document.createElement('div');
  levelField.className = 'field';
  const levelTitle = document.createElement('label');
  levelTitle.textContent = 'Density';
  levelField.appendChild(levelTitle);

  let level = deps.settings.level;
  for (const option of LEVELS) {
    const row = document.createElement('div');
    row.className = 'level-option';
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'settings-level';
    input.value = option.id;
    input.checked = option.id === level;
    input.addEventListener('change', () => {
      if (input.checked) {
        level = option.id;
      }
    });
    label.appendChild(input);
    label.appendChild(document.createTextNode(` ${option.label} `));
    const hint = document.createElement('span');
    hint.className = 'muted';
    hint.textContent = `(${option.hint})`;
    label.appendChild(hint);
    row.appendChild(label);
    levelField.appendChild(row);
  }
  root.appendChild(levelField);

  const perDayField = document.createElement('div');
  perDayField.className = 'field';
  const perDayLabel = document.createElement('label');
  perDayLabel.textContent = 'New words per day';
  perDayField.appendChild(perDayLabel);
  const perDayInput = document.createElement('input');
  perDayInput.type = 'number';
  perDayInput.min = '1';
  perDayInput.max = '50';
  perDayInput.value = String(deps.settings.newPerDay);
  perDayField.appendChild(perDayInput);
  root.appendChild(perDayField);

  const unverifiedRow = document.createElement('div');
  unverifiedRow.className = 'toggle-row';
  const unverifiedLabel = document.createElement('span');
  unverifiedLabel.textContent = 'Include unverified words';
  const unverifiedInput = document.createElement('input');
  unverifiedInput.type = 'checkbox';
  unverifiedInput.checked = deps.settings.includeUnverified;
  unverifiedRow.appendChild(unverifiedLabel);
  unverifiedRow.appendChild(unverifiedInput);
  root.appendChild(unverifiedRow);

  const exportBtn = document.createElement('button');
  exportBtn.type = 'button';
  exportBtn.className = 'row';
  exportBtn.textContent = 'Export backup';
  exportBtn.addEventListener('click', () => {
    void deps.onExport();
  });
  root.appendChild(exportBtn);

  const importField = document.createElement('div');
  importField.className = 'field';
  const importLabel = document.createElement('label');
  importLabel.textContent = 'Import backup';
  importField.appendChild(importLabel);
  const importInput = document.createElement('input');
  importInput.type = 'file';
  importInput.accept = 'application/json,.json';
  importField.appendChild(importInput);
  const importError = document.createElement('p');
  importError.className = 'error';
  importError.hidden = true;
  importField.appendChild(importError);
  root.appendChild(importField);

  importInput.addEventListener('change', () => {
    const file = importInput.files?.[0];
    importError.hidden = true;
    if (!file) {
      return;
    }
    void deps.onImport(file).catch((err: unknown) => {
      importError.hidden = false;
      importError.textContent = err instanceof Error ? err.message : 'Import failed.';
    });
  });

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'primary';
  saveBtn.textContent = 'Save';
  saveBtn.addEventListener('click', () => {
    const newPerDay = Math.min(50, Math.max(1, Number(perDayInput.value) || 1));
    void deps.onSave({
      enabled: enabledInput.checked,
      packId: packSelect.value as PackId,
      level,
      newPerDay,
      includeUnverified: unverifiedInput.checked,
    });
  });
  root.appendChild(saveBtn);

  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.textContent = 'Back';
  backBtn.addEventListener('click', deps.onBack);
  root.appendChild(backBtn);
}