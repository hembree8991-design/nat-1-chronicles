import type { Overlay, Router } from '../app/router.ts';

export interface PauseModalCallbacks {
  onRetryBattle: () => void;
  onReturnTitle: () => void;
}

export class PauseModalOverlay implements Overlay {
  private el: HTMLElement | null = null;

  constructor(
    private readonly uiRoot: HTMLElement,
    private readonly router: Router,
    private readonly cb: PauseModalCallbacks,
  ) {}

  public open(): void {
    if (this.el) return;
    const backdrop = document.createElement('div');
    backdrop.className = 'center-modal-backdrop';

    const panel = document.createElement('div');
    panel.className = 'pause-panel retro-panel';

    const title = document.createElement('h2');
    title.className = 'title-font';
    title.style.margin = '0 0 6px';
    title.style.color = 'var(--gold-bright)';
    title.textContent = 'Paused';

    const mkBtn = (label: string, onClick: () => void, opts?: { disabled?: boolean; tip?: string }) => {
      const b = document.createElement('button');
      b.className = 'retro-btn';
      b.textContent = label;
      if (opts?.disabled) b.disabled = true;
      if (opts?.tip) b.dataset.tip = opts.tip;
      b.addEventListener('click', () => {
        b.blur();
        onClick();
      });
      return b;
    };

    const resumeBtn = mkBtn('Resume', () => this.router.closeOverlay());
    resumeBtn.classList.add('primary');

    const retryBtn = mkBtn('Retry Battle', () => {
      this.router.closeOverlay();
      this.cb.onRetryBattle();
    });

    const settingsBtn = mkBtn('Settings', () => {
      this.router.openOverlay('SETTINGS_MODAL');
    });

    const titleBtn = mkBtn(
      'Save & Return to Title',
      () => {
        this.router.closeOverlay();
        this.cb.onReturnTitle();
      },
      { tip: 'No run to save in Sandbox' },
    );

    const abandonBtn = mkBtn(
      'Abandon Run',
      () => {},
      { disabled: true, tip: 'No active run' },
    );

    panel.append(title, resumeBtn, retryBtn, settingsBtn, titleBtn, abandonBtn);
    backdrop.appendChild(panel);
    this.uiRoot.appendChild(backdrop);
    this.el = backdrop;
  }

  public onKey(e: KeyboardEvent): boolean {
    if (e.key === 'Escape') {
      e.preventDefault();
      this.router.closeOverlay();
      return true;
    }
    return false;
  }

  public close(): void {
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.el?.remove();
    this.el = null;
  }
}
