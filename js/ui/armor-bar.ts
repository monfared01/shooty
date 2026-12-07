// Progress bar shown while the armor-use action runs (centred, just below the crosshair).
// The DOM is created here and appended to #hud; styles live in assets/styles.css.

class ArmorProgressElement extends HTMLElement {
  connectedCallback(): void {
    if (this.firstChild) return;
    this.id = 'armorBar';
    this.innerHTML =
      '<div class="armorBarLabel">APPLYING ARMOR</div>' +
      '<div class="armorBarTrack"><div class="armorBarFill"></div></div>';
  }
}

if (!customElements.get('armor-progress'))
  customElements.define('armor-progress', ArmorProgressElement);

function getBar(): HTMLElement {
  const bar = document.querySelector<HTMLElement>('armor-progress');
  if (!bar) throw new Error('Armor progress component is missing');
  return bar;
}

// progress 0..1
export function setArmorBar(progress: number): void {
  const bar = getBar();
  bar.classList.add('show');
  const fill = bar.querySelector<HTMLElement>('.armorBarFill');
  if (fill) fill.style.width = (Math.min(1, Math.max(0, progress)) * 100).toFixed(1) + '%';
}

export function hideArmorBar(): void {
  getBar().classList.remove('show');
}
