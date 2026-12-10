import type { Overlay, Router } from '../app/router.ts';

export interface PauseModalCallbacks {
  onRetryBattle: () => void;
  onReturnTitle: () => void;
  onSaveRun?: () => boolean;
  onSaveAndTitle?: () => void;
  isSandbox?: () => boolean;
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
    panel.className = 'pause-panel parchment';

    const ribbon = document.createElement('div');
    ribbon.className = 'ribbon-banner';
    ribbon.style.alignSelf = 'center';
    ribbon.textContent = 'EXPEDITION PAUSED';

    const title = document.createElement('h2');
    title.className = 'title-font';
    title.style.margin = '2px 0 8px';
    title.style.fontSize = '21px';
    title.textContent = 'Chronicle Ledger';

    const mkBtn = (label: string, onClick: () => void, opts?: { disabled?: boolean; tip?: string; primary?: boolean }) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `plaque-btn ${opts?.primary ? 'plaque-primary' : ''}`;
      b.style.justifyContent = 'center';
      b.textContent = label;
      if (opts?.disabled) b.disabled = true;
      if (opts?.tip) b.dataset.tip = opts.tip;
      b.addEventListener('click', () => {
        b.blur();
        onClick();
      });
      return b;
    };

    const resumeBtn = mkBtn('Resume Adventure', () => this.router.closeOverlay(), { primary: true });

    const sandboxMode = Boolean(this.cb.isSandbox?.());
    const extraSaveBtns: HTMLElement[] = [];
    if (!sandboxMode && this.cb.onSaveRun) {
      const saveBtn = mkBtn(
        'Save Run',
        () => {
          const ok = this.cb.onSaveRun?.();
          saveBtn.textContent = ok ? 'Run Saved ✓' : 'Save Failed';
        },
        { tip: 'Save your party, gear, map position, and blessings to resume later from the Title Screen.' },
      );
      extraSaveBtns.push(saveBtn);
    }

    const retryBtn = mkBtn('Retry Battle', () => {
      this.router.closeOverlay();
      this.cb.onRetryBattle();
    });

    const settingsBtn = mkBtn('Settings', () => {
      this.router.openOverlay('SETTINGS_MODAL');
    });

    if (!sandboxMode && this.cb.onSaveAndTitle) {
      extraSaveBtns.push(
        mkBtn(
          'Save & Return to Title',
          () => {
            this.router.closeOverlay();
            this.cb.onSaveAndTitle?.();
          },
          { tip: 'Save current expedition progress and return to the Title Screen.' },
        ),
      );
    }

    const titleBtn = mkBtn('Return to Title Screen', () => {
      this.router.closeOverlay();
      this.cb.onReturnTitle();
    });

    panel.append(ribbon, title, resumeBtn, ...extraSaveBtns, retryBtn, settingsBtn, titleBtn);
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
