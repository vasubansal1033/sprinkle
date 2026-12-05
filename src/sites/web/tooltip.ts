import {
  mountCaptionAddForm,
  type AddFormValues,
  type CaptionAddFormHandle,
  type MountCaptionAddFormOptions,
} from '../youtube/addForm';
import webTextCss from './web-text.css?raw';

export const SPRINKLE_ROOT_ID = 'sprinkle-root';

export interface WebTooltipContent {
  english: string;
  pronHint?: string;
}

export interface WebTooltipActions {
  onAdd?: () => void;
  onKnew?: () => void;
  onFirstHover?: () => void;
}

export interface WebTooltipHost {
  root: HTMLElement;
  shadow: ShadowRoot;
  bindSwapSpan: (span: HTMLElement, content: WebTooltipContent, actions?: WebTooltipActions) => void;
  showSelectionAddChip: (rect: DOMRect, onAdd: () => void) => void;
  dismissSelectionChip: () => void;
  mountAddForm: (options: MountCaptionAddFormOptions) => CaptionAddFormHandle;
  hideTooltip: () => void;
}

const hoverOnce = new WeakSet<HTMLElement>();

function ensureShadowHost(doc: Document): { root: HTMLElement; shadow: ShadowRoot } {
  let root = doc.getElementById(SPRINKLE_ROOT_ID);
  if (!root) {
    root = doc.createElement('div');
    root.id = SPRINKLE_ROOT_ID;
    doc.body.appendChild(root);
  }
  let shadow = root.shadowRoot;
  if (!shadow) {
    shadow = root.attachShadow({ mode: 'open' });
    const style = doc.createElement('style');
    style.textContent = webTextCss;
    shadow.appendChild(style);
    const layer = doc.createElement('div');
    layer.className = 'sprinkle-web-layer';
    shadow.appendChild(layer);
  }
  return { root, shadow };
}

function layerElement(shadow: ShadowRoot): HTMLElement {
  return shadow.querySelector('.sprinkle-web-layer') as HTMLElement;
}

export function createWebTooltipHost(doc: Document = document): WebTooltipHost {
  const { root, shadow } = ensureShadowHost(doc);
  const layer = layerElement(shadow);

  let tooltipEl: HTMLElement | null = null;
  let chipEl: HTMLButtonElement | null = null;
  let dismissChipOnPointer: ((event: PointerEvent) => void) | null = null;

  const hideTooltip = (): void => {
    tooltipEl?.remove();
    tooltipEl = null;
  };

  const positionFixed = (el: HTMLElement, anchor: HTMLElement): void => {
    const rect = anchor.getBoundingClientRect();
    el.style.left = `${Math.max(8, rect.left)}px`;
    el.style.top = `${rect.bottom + 6}px`;
  };

  const showTooltip = (
    anchor: HTMLElement,
    content: WebTooltipContent,
    actions: WebTooltipActions = {},
  ): void => {
    hideTooltip();
    tooltipEl = doc.createElement('div');
    tooltipEl.className = 'sprinkle-web-tooltip';
    tooltipEl.setAttribute('role', 'tooltip');

    const englishLine = doc.createElement('div');
    englishLine.className = 'sprinkle-web-tooltip-english';
    englishLine.textContent = content.english;
    tooltipEl.appendChild(englishLine);

    if (content.pronHint) {
      const hintLine = doc.createElement('div');
      hintLine.className = 'sprinkle-web-tooltip-hint';
      hintLine.textContent = content.pronHint;
      tooltipEl.appendChild(hintLine);
    }

    if (actions.onAdd || actions.onKnew) {
      const actionsRow = doc.createElement('div');
      actionsRow.className = 'sprinkle-web-tooltip-actions';

      if (actions.onAdd) {
        const addBtn = doc.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'sprinkle-web-tooltip-btn sprinkle-web-tooltip-btn-primary';
        addBtn.textContent = '+ add';
        addBtn.addEventListener('click', (event) => {
          event.stopPropagation();
          actions.onAdd?.();
        });
        actionsRow.appendChild(addBtn);
      }

      if (actions.onKnew) {
        const knewBtn = doc.createElement('button');
        knewBtn.type = 'button';
        knewBtn.className = 'sprinkle-web-tooltip-btn';
        knewBtn.textContent = 'I knew this';
        knewBtn.addEventListener('click', (event) => {
          event.stopPropagation();
          actions.onKnew?.();
        });
        actionsRow.appendChild(knewBtn);
      }

      tooltipEl.appendChild(actionsRow);
    }

    layer.appendChild(tooltipEl);
    positionFixed(tooltipEl, anchor);
  };

  const dismissSelectionChip = (): void => {
    if (dismissChipOnPointer) {
      doc.removeEventListener('pointerdown', dismissChipOnPointer, true);
      dismissChipOnPointer = null;
    }
    chipEl?.remove();
    chipEl = null;
  };

  const showSelectionAddChip = (rect: DOMRect, onAdd: () => void): void => {
    dismissSelectionChip();
    chipEl = doc.createElement('button');
    chipEl.type = 'button';
    chipEl.className = 'sprinkle-add-chip';
    chipEl.setAttribute('aria-label', 'Add word');
    chipEl.textContent = '+';
    chipEl.style.left = `${rect.left + rect.width / 2 - 13}px`;
    chipEl.style.top = `${rect.top - 32}px`;
    chipEl.addEventListener('click', (event) => {
      event.stopPropagation();
      dismissSelectionChip();
      onAdd();
    });
    layer.appendChild(chipEl);

    dismissChipOnPointer = (event: PointerEvent) => {
      if (chipEl && event.target instanceof Node && chipEl.contains(event.target)) {
        return;
      }
      dismissSelectionChip();
    };
    doc.addEventListener('pointerdown', dismissChipOnPointer, true);
  };

  const bindSwapSpan = (
    span: HTMLElement,
    content: WebTooltipContent,
    actions: WebTooltipActions = {},
  ): void => {
    span.addEventListener('mouseenter', () => {
      if (!hoverOnce.has(span)) {
        hoverOnce.add(span);
        actions.onFirstHover?.();
      }
      showTooltip(span, content, actions);
    });
    span.addEventListener('mouseleave', () => {
      hideTooltip();
    });
  };

  const mountAddForm = (options: MountCaptionAddFormOptions): CaptionAddFormHandle => {
    hideTooltip();
    return mountCaptionAddForm(layer, options);
  };

  return {
    root,
    shadow,
    bindSwapSpan,
    showSelectionAddChip,
    dismissSelectionChip,
    mountAddForm,
    hideTooltip,
  };
}

export type { AddFormValues };