export interface OverlayLine {
  tokens: string[];
  /** Token indices that are plain (unswapped) words and can be added. */
  addableIndices?: number[];
  swap?: {
    index: number;
    display: string;
    english: string;
    hint?: string;
  };
}

export interface RenderLinesOptions {
  onHover?: (tokenIndex: number) => void;
  onAddWord?: (lineIndex: number, tokenIndex: number, word: string) => void;
}

export function renderLines(
  root: HTMLElement,
  lines: OverlayLine[],
  options: RenderLinesOptions = {},
): void {
  while (root.firstChild) {
    root.removeChild(root.firstChild);
  }

  const { onHover, onAddWord } = options;

  lines.forEach((line, lineIndex) => {
    const lineEl = document.createElement('div');
    lineEl.className = 'sprinkle-line';

    const addable = new Set(line.addableIndices ?? []);

    line.tokens.forEach((part, index) => {
      if (index > 0) {
        lineEl.appendChild(document.createTextNode(' '));
      }

      const isSwap = line.swap?.index === index;
      if (isSwap && line.swap) {
        const word = document.createElement('span');
        word.className = 'sprinkle-word';
        word.appendChild(document.createTextNode(line.swap.display));

        const tip = document.createElement('span');
        tip.className = 'sprinkle-tip';
        let tipText = line.swap.english;
        if (line.swap.hint) {
          tipText += ` (${line.swap.hint})`;
        }
        tip.appendChild(document.createTextNode(tipText));
        word.appendChild(tip);

        if (onHover) {
          let hovered = false;
          word.addEventListener('mouseenter', () => {
            if (hovered) {
              return;
            }
            hovered = true;
            onHover(index);
          });
        }

        lineEl.appendChild(word);
        return;
      }

      if (addable.has(index) && onAddWord) {
        const shell = document.createElement('span');
        shell.className = 'sprinkle-plain-word';

        const token = document.createElement('span');
        token.className = 'sprinkle-plain-word-text';
        token.appendChild(document.createTextNode(part));
        shell.appendChild(token);

        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'sprinkle-add-chip';
        chip.setAttribute('aria-label', 'Add word');
        chip.textContent = '+';
        chip.addEventListener('click', (event) => {
          event.stopPropagation();
          onAddWord(lineIndex, index, part);
        });
        shell.appendChild(chip);

        token.addEventListener('mouseup', () => {
          const selected = document.getSelection()?.toString().trim();
          if (!selected) {
            return;
          }
          if (part.toLowerCase().includes(selected.toLowerCase())) {
            onAddWord(lineIndex, index, selected);
          }
        });

        lineEl.appendChild(shell);
        return;
      }

      lineEl.appendChild(document.createTextNode(part));
    });

    root.appendChild(lineEl);
  });
}