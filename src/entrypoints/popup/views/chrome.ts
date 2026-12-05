export function mountScreen(root: HTMLElement): HTMLElement {
  const screen = document.createElement('div');
  screen.className = 'screen';
  root.replaceChildren(screen);
  return screen;
}

export function appendBrandHeader(parent: HTMLElement, title: string, subtitle?: string): void {
  const header = document.createElement('header');
  header.className = 'app-header';

  const mark = document.createElement('div');
  mark.className = 'brand-mark';
  mark.setAttribute('aria-hidden', 'true');

  const text = document.createElement('div');
  text.className = 'brand-text';
  const h1 = document.createElement('h1');
  h1.textContent = title;
  text.appendChild(h1);

  if (subtitle) {
    const p = document.createElement('p');
    p.className = 'brand-sub';
    p.textContent = subtitle;
    text.appendChild(p);
  }

  header.appendChild(mark);
  header.appendChild(text);
  parent.appendChild(header);
}

export function appendSectionTitle(parent: HTMLElement, text: string): void {
  const h2 = document.createElement('h2');
  h2.className = 'section-title';
  h2.textContent = text;
  parent.appendChild(h2);
}