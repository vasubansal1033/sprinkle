import type { Level, PackId, PackMeta } from '../../../core/types';
import { appendBrandHeader, mountScreen } from './chrome';

export interface OnboardingDeps {
  packs: PackMeta[];
  selectedPackId: PackId;
  selectedLevel: Level;
  onStart: (packId: PackId, level: Level) => Promise<void>;
}

const LEVELS: { id: Level; label: string; hint: string }[] = [
  { id: 'light', label: 'Light', hint: '~3 swaps per minute' },
  { id: 'medium', label: 'Medium', hint: '~7 swaps per minute' },
  { id: 'heavy', label: 'Heavy', hint: 'As often as captions allow' },
];

export function renderOnboarding(root: HTMLElement, deps: OnboardingDeps): void {
  const screen = mountScreen(root);
  appendBrandHeader(
    screen,
    'Welcome',
    'Pick a pack and how often words appear in captions.',
  );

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
  screen.appendChild(packField);

  const levelField = document.createElement('div');
  levelField.className = 'field';
  const levelLabel = document.createElement('label');
  levelLabel.textContent = 'Density';
  levelField.appendChild(levelLabel);

  const densityList = document.createElement('div');
  densityList.className = 'density-list';

  let level = deps.selectedLevel;
  for (const option of LEVELS) {
    const card = document.createElement('label');
    card.className = 'density-card';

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

    const title = document.createElement('div');
    title.className = 'density-card-title';
    title.textContent = option.label;

    const hint = document.createElement('div');
    hint.className = 'muted';
    hint.textContent = option.hint;

    card.appendChild(input);
    card.appendChild(title);
    card.appendChild(hint);
    densityList.appendChild(card);
  }
  levelField.appendChild(densityList);
  screen.appendChild(levelField);

  const start = document.createElement('button');
  start.type = 'button';
  start.className = 'primary';
  start.textContent = 'Start learning';
  start.addEventListener('click', () => {
    const packId = packSelect.value as PackId;
    void deps.onStart(packId, level);
  });
  screen.appendChild(start);
}