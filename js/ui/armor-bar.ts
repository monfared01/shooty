// Progress bar shown while the armor-use action runs (centred, just below the crosshair).
// The DOM is created here and appended to #hud; styles live in assets/styles.css.

const hudEl = document.getElementById('hud') as HTMLElement;

const barEl = document.createElement('div');
barEl.id = 'armorBar';
barEl.innerHTML =
  '<div class="armorBarLabel">APPLYING ARMOR</div>' +
  '<div class="armorBarTrack"><div class="armorBarFill"></div></div>';
hudEl.appendChild(barEl);

const fillEl = barEl.querySelector('.armorBarFill') as HTMLElement;

// progress 0..1
export function setArmorBar(progress: number): void {
  barEl.classList.add('show');
  fillEl.style.width = (Math.min(1, Math.max(0, progress)) * 100).toFixed(1) + '%';
}

export function hideArmorBar(): void {
  barEl.classList.remove('show');
}
