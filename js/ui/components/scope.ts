class GameScopeElement extends HTMLElement {
  connectedCallback(): void {
    if (this.firstChild) return;
    this.innerHTML = `
      <div id="scopeOverlay" aria-hidden="true">
        <div id="scopeBreathHint">Hold <kbd>SHIFT</kbd> to steady aim</div>
        <div id="scopeWindow">
          <svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet">
            <path d="M0 100H92M108 100H200M100 0V92M100 108V200" stroke="#000" stroke-width="0.5" fill="none" />
            <path d="M0 98.25H26V101.75H0ZM174 98.25H200V101.75H174ZM98.25 0H101.75V26H98.25ZM98.25 174H101.75V200H98.25Z" fill="#000" />
            <g fill="#000">
              <circle cx="84" cy="100" r="1.3" /><circle cx="70" cy="100" r="1.3" />
              <circle cx="56" cy="100" r="1.3" /><circle cx="42" cy="100" r="1.3" />
              <circle cx="116" cy="100" r="1.3" /><circle cx="130" cy="100" r="1.3" />
              <circle cx="144" cy="100" r="1.3" /><circle cx="158" cy="100" r="1.3" />
              <circle cx="100" cy="84" r="1.3" /><circle cx="100" cy="70" r="1.3" />
              <circle cx="100" cy="56" r="1.3" /><circle cx="100" cy="42" r="1.3" />
              <circle cx="100" cy="116" r="1.3" /><circle cx="100" cy="130" r="1.3" />
              <circle cx="100" cy="144" r="1.3" /><circle cx="100" cy="158" r="1.3" />
            </g>
            <circle cx="100" cy="100" r="1.2" fill="#000" />
          </svg>
        </div>
      </div>`;
  }
}

if (!customElements.get('game-scope')) customElements.define('game-scope', GameScopeElement);
