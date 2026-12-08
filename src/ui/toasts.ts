export type ToastTone = 'info' | 'gold' | 'warn' | 'danger';

export class ToastManager {
  private container: HTMLElement;

  constructor(toastLayer: HTMLElement) {
    this.container = toastLayer;
  }

  show(message: string, tone: ToastTone = 'info', durationMs = 2500): void {
    while (this.container.childElementCount >= 3) {
      this.container.firstElementChild?.remove();
    }

    const banner = document.createElement('div');
    banner.className = 'rpg-panel toast-banner';
    if (tone === 'gold') {
      banner.style.borderColor = '#ffd97d';
      banner.style.color = '#fef08a';
    } else if (tone === 'warn') {
      banner.style.borderColor = '#f59e0b';
      banner.style.color = '#fde68a';
    } else if (tone === 'danger') {
      banner.style.borderColor = '#ef4444';
      banner.style.color = '#fecaca';
    }
    banner.textContent = message;
    this.container.appendChild(banner);

    window.setTimeout(() => {
      banner.style.transition = 'opacity 0.2s ease';
      banner.style.opacity = '0';
      window.setTimeout(() => banner.remove(), 210);
    }, Math.max(600, durationMs - 200));
  }
}
