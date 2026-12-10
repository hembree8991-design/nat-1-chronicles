export interface CombatControlsCallbacks {
  onSpeedChange: (speed: number) => void;
  onTogglePause: () => void;
  onDivineIntervention?: () => void;
}

export interface DivineControlInfo {
  sigil: string;
  miracleName: string;
  summary: string;
  cur: number;
  max: number;
  canUse: boolean;
}

export class CombatControlsUI {
  private readonly el: HTMLElement;
  private readonly speedBtns = new Map<number, HTMLButtonElement>();
  private readonly pauseBtn: HTMLButtonElement;
  private readonly divineBtn: HTMLButtonElement;

  constructor(parent: HTMLElement, private readonly cb: CombatControlsCallbacks) {
    this.el = document.createElement('div');
    this.el.className = 'combat-controls retro-panel';

    for (const s of [0.5, 1, 2]) {
      const btn = document.createElement('button');
      btn.className = 'retro-btn';
      btn.textContent = `${s}x`;
      btn.title = `Lock battle speed to ${s}x across all fights`;
      btn.addEventListener('click', () => {
        btn.blur();
        this.cb.onSpeedChange(s);
      });
      this.speedBtns.set(s, btn);
      this.el.appendChild(btn);
    }

    this.pauseBtn = document.createElement('button');
    this.pauseBtn.className = 'retro-btn';
    this.pauseBtn.textContent = 'RUNNING (Space)';
    this.pauseBtn.addEventListener('click', () => {
      this.pauseBtn.blur();
      this.cb.onTogglePause();
    });
    this.el.appendChild(this.pauseBtn);

    this.divineBtn = document.createElement('button');
    this.divineBtn.type = 'button';
    this.divineBtn.className = 'retro-btn divine-intervention-btn';
    this.divineBtn.textContent = 'Divine Miracle (1/1) [G]';
    this.divineBtn.addEventListener('click', () => {
      this.divineBtn.blur();
      this.cb.onDivineIntervention?.();
    });
    this.el.appendChild(this.divineBtn);

    parent.appendChild(this.el);
  }

  public sync(
    visible: boolean,
    speed: number,
    paused: boolean,
    divineInfo?: DivineControlInfo,
  ): void {
    this.el.style.display = visible ? 'flex' : 'none';
    for (const [s, btn] of this.speedBtns) {
      const isActive = s === speed;
      btn.classList.toggle('active', isActive);
      btn.textContent = isActive ? `🔒 ${s}x` : `${s}x`;
    }
    this.pauseBtn.textContent = paused ? 'PAUSED (Space)' : 'RUNNING (Space)';
    this.pauseBtn.classList.toggle('active', paused);

    if (divineInfo) {
      this.divineBtn.style.display = 'inline-flex';
      this.divineBtn.textContent = `${divineInfo.sigil} ${divineInfo.miracleName} (${divineInfo.cur}/${divineInfo.max}) [G]`;
      this.divineBtn.dataset.tip = divineInfo.summary;
      this.divineBtn.disabled = !divineInfo.canUse;
      this.divineBtn.classList.toggle('is-spent', divineInfo.cur <= 0);
    } else {
      this.divineBtn.style.display = 'none';
    }
  }

  public dispose(): void {
    this.el.remove();
  }
}
