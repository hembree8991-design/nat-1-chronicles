import { ENCOUNTERS } from '../data/encounters.ts';
import { FORMATIONS, type FormationId } from '../data/formations.ts';
import type { EncounterId } from '../sim/types.ts';

export interface StagingBarCallbacks {
  onEncounterChange: (id: EncounterId) => void;
  onFormation: (id: FormationId) => void;
  onReset: () => void;
  onWaystation?: () => void;
  onRollInitiative: () => void;
}

export class StagingBarUI {
  private readonly topEl: HTMLElement;
  private readonly ctaBtn: HTMLButtonElement;
  private readonly selectEl: HTMLSelectElement;
  private readonly hintEl: HTMLElement;

  constructor(parent: HTMLElement, private readonly cb: StagingBarCallbacks) {
    this.topEl = document.createElement('div');
    this.topEl.className = 'staging-top-bar retro-panel';

    this.hintEl = document.createElement('span');
    this.hintEl.className = 'staging-hint';
    this.hintEl.textContent = 'STAGING — Drag heroes on right half';

    this.selectEl = document.createElement('select');
    this.selectEl.className = 'retro-select';
    this.selectEl.setAttribute('aria-label', 'Encounter');
    for (const enc of Object.values(ENCOUNTERS)) {
      const opt = document.createElement('option');
      opt.value = enc.id;
      opt.textContent = enc.name;
      this.selectEl.appendChild(opt);
    }
    this.selectEl.addEventListener('change', () => {
      this.cb.onEncounterChange(this.selectEl.value as EncounterId);
      this.selectEl.blur();
    });

    const formWrap = document.createElement('div');
    formWrap.style.display = 'inline-flex';
    formWrap.style.gap = '4px';
    (Object.keys(FORMATIONS) as FormationId[]).forEach((fid) => {
      const def = FORMATIONS[fid];
      const b = document.createElement('button');
      b.className = 'retro-btn';
      b.textContent = def.label;
      b.dataset.tip = def.description;
      b.addEventListener('click', () => {
        b.blur();
        this.cb.onFormation(fid);
      });
      formWrap.appendChild(b);
    });

    const resetBtn = document.createElement('button');
    resetBtn.className = 'retro-btn';
    resetBtn.textContent = 'New Seed';
    resetBtn.addEventListener('click', () => {
      resetBtn.blur();
      this.cb.onReset();
    });

    const shopBtn = document.createElement('button');
    shopBtn.className = 'retro-btn';
    shopBtn.style.borderColor = 'var(--gold-bright)';
    shopBtn.style.color = 'var(--gold-bright)';
    shopBtn.textContent = 'Waystation';
    shopBtn.dataset.tip = 'Visit Guild Recruitment & Waystation Shop before fighting.';
    shopBtn.addEventListener('click', () => {
      shopBtn.blur();
      this.cb.onWaystation?.();
    });

    this.topEl.append(this.hintEl, this.selectEl, formWrap, resetBtn, shopBtn);
    parent.appendChild(this.topEl);

    this.ctaBtn = document.createElement('button');
    this.ctaBtn.className = 'retro-btn primary roll-init-cta';
    this.ctaBtn.textContent = 'ROLL INITIATIVE (Space)';
    this.ctaBtn.addEventListener('click', () => {
      this.ctaBtn.blur();
      this.cb.onRollInitiative();
    });
    parent.appendChild(this.ctaBtn);
  }

  public sync(visible: boolean, encounterId: EncounterId, showHint: boolean): void {
    this.topEl.style.display = visible ? 'flex' : 'none';
    this.ctaBtn.style.display = visible ? 'block' : 'none';
    this.selectEl.value = encounterId;
    this.hintEl.style.display = showHint ? 'inline' : 'none';
  }

  public dispose(): void {
    this.topEl.remove();
    this.ctaBtn.remove();
  }
}
