export interface OverlayLine {
  tokens: string[];
  swap?: {
    index: number;
    display: string;
    english: string;
    hint?: string;
  };
}

export interface RenderLinesOptions {
  onHover?: (tokenIndex: number) => void;
}

export function renderLines(
  root: HTMLElement,
  lines: OverlayLine[],
  options: RenderLinesOptions = {},
): void {
  while (root.firstChild) {
    root.removeChild(root.firstChild);
  }

  const { onHover } = options;

  for (const line of lines) {
    const lineEl = document.createElement('div');
    lineEl.className = 'sprinkle-line';

    line.tokens.forEach((part, index) => {
      if (index > 0) {
        lineEl.appendChild(document.createTextNode(' '));
      }

      const isSwap = line.swap?.index === index;
      if (!isSwap || !line.swap) {
        lineEl.appendChild(document.createTextNode(part));
        return;
      }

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
    });

    root.appendChild(lineEl);
  }
}