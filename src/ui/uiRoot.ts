export interface UiLayers {
  root: HTMLElement;
  screenLayer: HTMLElement;
  calloutLayer: HTMLElement;
  hudLayer: HTMLElement;
  modalLayer: HTMLElement;
  toastLayer: HTMLElement;
  tooltipLayer: HTMLElement;
}

export class UiRoot {
  readonly layers: UiLayers;

  constructor(rootElement: HTMLElement) {
    rootElement.innerHTML = '';

    const makeLayer = (className: string): HTMLElement => {
      const el = document.createElement('div');
      el.className = className;
      rootElement.appendChild(el);
      return el;
    };

    this.layers = {
      root: rootElement,
      screenLayer: makeLayer('screen-layer'),
      calloutLayer: makeLayer('callout-layer'),
      hudLayer: makeLayer('hud-layer'),
      modalLayer: makeLayer('modal-layer'),
      toastLayer: makeLayer('toast-layer'),
      tooltipLayer: makeLayer('tooltip-layer'),
    };
  }

  setUiScale(scale: number): void {
    const clamped = Math.min(1.4, Math.max(0.8, scale));
    document.documentElement.style.setProperty('--ui-scale', String(clamped));
  }

  triggerDamageFlash(): void {
    const flash = document.createElement('div');
    flash.className = 'damage-flash-overlay';
    document.body.appendChild(flash);
    window.setTimeout(() => {
      flash.remove();
    }, 270);
  }
}
