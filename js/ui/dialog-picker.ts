export interface DialogPickerOption<K extends string> {
  key: K;
  name: string;
  description: string;
}

export interface DialogPickerConfig<K extends string> {
  label: string;
  getSelected: () => K;
  options: DialogPickerOption<K>[];
  onSelect: (key: K) => void;
}

class ChoicePickerElement<K extends string = string> extends HTMLElement {
  config!: DialogPickerConfig<K>;

  connectedCallback(): void {
    if (!this.config || this.firstChild) return;
    this.render();
  }

  private render(): void {
    const config = this.config;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dialogPickerCurrent';
    button.setAttribute('aria-haspopup', 'dialog');

    const dialog = document.createElement('dialog');
    dialog.className = 'choiceDialog';
    dialog.setAttribute('aria-label', config.label);
    const heading = document.createElement('h2');
    heading.className = 'choiceDialogTitle';
    heading.textContent = config.label;
    const options = document.createElement('div');
    options.className = 'choiceOptions';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'choiceDialogClose';
    close.textContent = 'CLOSE';
    close.addEventListener('click', () => dialog.close());

    const optionButtons = new Map<K, HTMLButtonElement>();
    for (const item of config.options) {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'choiceOption';
      const name = document.createElement('span');
      name.className = 'choiceName';
      name.textContent = item.name;
      const description = document.createElement('span');
      description.className = 'choiceDescription';
      description.textContent = item.description;
      option.append(name, description);
      option.addEventListener('click', () => {
        config.onSelect(item.key);
        renderSelection();
        dialog.close();
      });
      optionButtons.set(item.key, option);
      options.append(option);
    }
    dialog.append(heading, options, close);
    button.addEventListener('click', () => dialog.showModal());
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
    this.className = 'dialogPicker';
    this.append(button, dialog);

    function renderSelection(): void {
      const selected = config.getSelected();
      const item = config.options.find((option) => option.key === selected) ?? config.options[0];
      if (!item) return;
      button.replaceChildren();
      const name = document.createElement('span');
      name.className = 'choiceName';
      name.textContent = item.name;
      const description = document.createElement('span');
      description.className = 'choiceDescription';
      description.textContent = item.description;
      const prompt = document.createElement('span');
      prompt.className = 'choicePrompt';
      prompt.textContent = 'CLICK TO CHANGE';
      button.append(name, description, prompt);
      button.setAttribute('aria-label', `Current selection: ${item.name}. ${config.label}`);
      for (const [key, option] of optionButtons) {
        option.classList.toggle('selected', key === selected);
        if (key === selected) option.setAttribute('aria-current', 'true');
        else option.removeAttribute('aria-current');
      }
    }

    renderSelection();
  }
}

if (!customElements.get('choice-picker'))
  customElements.define('choice-picker', ChoicePickerElement);

/** Create the reusable choice-picker web component with its application-specific options. */
export function buildDialogPicker<K extends string>(config: DialogPickerConfig<K>): HTMLElement {
  const picker = document.createElement('choice-picker') as ChoicePickerElement<K>;
  picker.config = config;
  return picker;
}
