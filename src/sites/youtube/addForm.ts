import { validatePos, validateRoman } from '../../core/packs/rules';
import type { Pos } from '../../core/types';

export interface AddFormValues {
  english: string;
  roman: string;
  native: string;
  pos: Pos;
}

export interface AddFormPrefill {
  english: string;
  pos: Pos;
}

export function validateAddForm(values: AddFormValues): string[] {
  const errors: string[] = [];
  if (!values.english.trim()) {
    errors.push('English word is required');
  }
  const romanError = validateRoman(values.roman);
  if (romanError) {
    errors.push(romanError);
  }
  const posError = validatePos(values.pos);
  if (posError) {
    errors.push(posError);
  }
  return errors;
}

export interface MountCaptionAddFormOptions {
  prefill: AddFormPrefill;
  onSubmit: (values: AddFormValues) => Promise<{ ok: true } | { ok: false; errors: string[] }>;
  onDismiss: () => void;
}

export interface CaptionAddFormHandle {
  dismiss: () => void;
}

export function mountCaptionAddForm(
  parent: HTMLElement,
  options: MountCaptionAddFormOptions,
): CaptionAddFormHandle {
  const { prefill, onSubmit, onDismiss } = options;

  const form = document.createElement('div');
  form.className = 'sprinkle-add-form';
  form.setAttribute('role', 'dialog');
  form.setAttribute('aria-label', 'Add word');

  const title = document.createElement('div');
  title.className = 'sprinkle-add-form-title';
  title.textContent = 'Add word';
  form.appendChild(title);

  const errorBox = document.createElement('div');
  errorBox.className = 'sprinkle-add-form-errors';
  errorBox.hidden = true;
  form.appendChild(errorBox);

  const field = (labelText: string, input: HTMLElement) => {
    const wrap = document.createElement('label');
    wrap.className = 'sprinkle-add-form-field';
    const label = document.createElement('span');
    label.textContent = labelText;
    wrap.appendChild(label);
    wrap.appendChild(input);
    return wrap;
  };

  const englishInput = document.createElement('input');
  englishInput.type = 'text';
  englishInput.className = 'sprinkle-add-form-input';
  englishInput.value = prefill.english;
  englishInput.autocomplete = 'off';
  form.appendChild(field('English', englishInput));

  const romanInput = document.createElement('input');
  romanInput.type = 'text';
  romanInput.className = 'sprinkle-add-form-input';
  romanInput.required = true;
  romanInput.autocomplete = 'off';
  form.appendChild(field('Romanised (required)', romanInput));

  const nativeInput = document.createElement('input');
  nativeInput.type = 'text';
  nativeInput.className = 'sprinkle-add-form-input';
  nativeInput.autocomplete = 'off';
  form.appendChild(field('Native script (optional)', nativeInput));

  const posSelect = document.createElement('select');
  posSelect.className = 'sprinkle-add-form-input';
  for (const pos of ['n', 'adj', 'adv'] as const) {
    const opt = document.createElement('option');
    opt.value = pos;
    opt.textContent = pos;
    posSelect.appendChild(opt);
  }
  posSelect.value = prefill.pos;
  form.appendChild(field('Part of speech', posSelect));

  const actions = document.createElement('div');
  actions.className = 'sprinkle-add-form-actions';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'sprinkle-add-form-btn sprinkle-add-form-btn-secondary';
  cancelBtn.textContent = 'Cancel';

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'sprinkle-add-form-btn sprinkle-add-form-btn-primary';
  saveBtn.textContent = 'Save';

  actions.appendChild(cancelBtn);
  actions.appendChild(saveBtn);
  form.appendChild(actions);

  parent.appendChild(form);

  let dismissed = false;
  const dismiss = () => {
    if (dismissed) {
      return;
    }
    dismissed = true;
    document.removeEventListener('keydown', onKeyDown, true);
    form.remove();
    onDismiss();
  };

  const showErrors = (messages: string[]) => {
    if (messages.length === 0) {
      errorBox.hidden = true;
      errorBox.textContent = '';
      return;
    }
    errorBox.hidden = false;
    errorBox.textContent = messages.join(' ');
  };

  const collectValues = (): AddFormValues => ({
    english: englishInput.value,
    roman: romanInput.value,
    native: nativeInput.value,
    pos: posSelect.value as Pos,
  });

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dismiss();
    }
  };
  document.addEventListener('keydown', onKeyDown, true);

  cancelBtn.addEventListener('click', () => dismiss());

  saveBtn.addEventListener('click', () => {
    const values = collectValues();
    const localErrors = validateAddForm(values);
    if (localErrors.length > 0) {
      showErrors(localErrors);
      return;
    }
    showErrors([]);
    void (async () => {
      saveBtn.disabled = true;
      const result = await onSubmit(values);
      saveBtn.disabled = false;
      if (result.ok) {
        dismiss();
        return;
      }
      showErrors(result.errors);
    })();
  });

  romanInput.focus();

  return { dismiss };
}