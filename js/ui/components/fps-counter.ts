class GameFpsCounterElement extends HTMLElement {
  connectedCallback(): void {
    if (!this.hasAttribute('id')) this.id = 'fpsCounter';
  }
}

if (!customElements.get('game-fps-counter'))
  customElements.define('game-fps-counter', GameFpsCounterElement);
