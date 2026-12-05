import type { Level, PackId, PackMeta } from '../../../core/types';

export interface OnboardingDeps {
  packs: PackMeta[];
  selectedPackId: PackId;
  selectedLevel: Level;
  onStart: (packId: PackId, level: Level) => Promise<void>;
}

const LEVELS: { id: Level; label: string; hint: string }[] = [
  { id: 'light', label: 'Light', hint: '~3 swaps per minute' },
  { id: 'medium', label: 'Medium', hint: '~7 swaps per minute' },
  { id: 'heavy', label: 'Heavy', hint: 'as often as captions allow' },
];

export function renderOnboarding(root: HTMLElement, deps: OnboardingDeps): void {
  root.replaceChildren();

  const title = document.createElement('h1');
  title.textContent = 'Welcome to Sprinkle';
  root.appendChild(title);

  const intro = document.createElement('p');
  intro.className = 'muted';
  intro.textContent = 'Pick a language pack and how often words should appear in captions.';
  root.appendChild(intro);

  const packField = document.createElement('div');
  packField.className = 'field';
  const packLabel = document.createElement('label');
  packLabel.textContent = 'Language pack';
  packField.appendChild(packLabel);

  const packSelect = document.createElement('select');
  for (const pack of deps.packs) {
    const opt = document.createElement('option');
    opt.value = pack.id;
    opt.textContent = pack.name;
    opt.selected = pack.id === deps.selectedPackId;
    packSelect.appendChild(opt);
  }
  packField.appendChild(packSelect);
  root.appendChild(packField);

  const levelField = document.createElement('div');
  levelField.className = 'field';
  const levelLabel = document.createElement('label');
  levelLabel.textContent = 'Density';
  levelField.appendChild(levelLabel);

  let level = deps.selectedLevel;
  for (const option of LEVELS) {
    const row = document.createElement('div');
    row.className = 'level-option';

    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'level';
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

  const start = document.createElement('button');
  start.type = 'button';
  start.className = 'primary';
  start.textContent = 'Start';
  start.addEventListener('click', () => {
    const packId = packSelect.value as PackId;
    void deps.onStart(packId, level);
  });
  root.appendChild(start);
}