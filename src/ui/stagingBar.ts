import { ENCOUNTERS } from '../data/encounters.ts';
import { FORMATIONS, type FormationId } from '../data/formations.ts';
import type { EncounterId } from '../sim/types.ts';

export interface StagingBarCallbacks {
  onEncounterChange: (id: EncounterId) => void;
  onFormation: (id: FormationId) => void;
  onReset: () => void;
  onWaystation?: () => void;
  onBackToMap?: () => void;
  onRollInitiative: () => void;
}

export class StagingBarUI {
  private readonly topEl: HTMLElement;
  private readonly ctaBtn: HTMLButtonElement;
  private readonly selectEl: HTMLSelectElement;
  private readonly runTitleEl: HTMLElement;
  private readonly hintEl: HTMLElement;
  private readonly resetBtn: HTMLButtonElement;
  private readonly shopBtn: HTMLButtonElement;
  private readonly mapBtn: HTMLButtonElement;

  constructor(parent: HTMLElement, private readonly cb: StagingBarCallbacks) {
    this.topEl = document.createElement('div');
    this.topEl.className = 'staging-top-bar retro-panel';

    this.hintEl = document.createElement('span');
    this.hintEl.className = 'staging-hint';
    this.hintEl.textContent = 'STAGING — Drag heroes on right half';

    this.runTitleEl = document.createElement('span');
    this.runTitleEl.className = 'badge-pill';
    this.runTitleEl.style.color = 'var(--gold-bright)';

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

    this.resetBtn = document.createElement('button');
    this.resetBtn.className = 'retro-btn';
    this.resetBtn.textContent = 'New Seed';
    this.resetBtn.addEventListener('click', () => {
      this.resetBtn.blur();
      this.cb.onReset();
    });

    this.shopBtn = document.createElement('button');
    this.shopBtn.className = 'retro-btn';
    this.shopBtn.style.borderColor = 'var(--gold-bright)';
    this.shopBtn.style.color = 'var(--gold-bright)';
    this.shopBtn.textContent = 'Outpost';
    this.shopBtn.dataset.tip = 'Visit Guild Recruitment & Outpost Shop.';
    this.shopBtn.addEventListener('click', () => {
      this.shopBtn.blur();
      this.cb.onWaystation?.();
    });

    this.mapBtn = document.createElement('button');
    this.mapBtn.className = 'retro-btn';
    this.mapBtn.textContent = 'Act 1 Map';
    this.mapBtn.addEventListener('click', () => {
      this.mapBtn.blur();
      this.cb.onBackToMap?.();
    });

    this.topEl.append(
      this.hintEl,
      this.runTitleEl,
      this.selectEl,
      formWrap,
      this.resetBtn,
      this.shopBtn,
      this.mapBtn,
    );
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

  public sync(
    visible: boolean,
    encounterId: EncounterId,
    showHint: boolean,
    mode: 'run' | 'sandbox' = 'run',
  ): void {
    this.topEl.style.display = visible ? 'flex' : 'none';
    this.ctaBtn.style.display = visible ? 'block' : 'none';
    this.selectEl.value = encounterId;
    this.selectEl.style.display = mode === 'sandbox' ? 'inline-block' : 'none';
    this.resetBtn.style.display = mode === 'sandbox' ? 'inline-block' : 'none';
    this.shopBtn.style.display = mode === 'sandbox' ? 'inline-block' : 'none';
    this.runTitleEl.style.display = mode === 'run' ? 'inline-flex' : 'none';
    this.runTitleEl.textContent = ENCOUNTERS[encounterId].name;
    this.mapBtn.style.display = mode === 'run' ? 'inline-block' : 'none';
    this.hintEl.style.display = showHint ? 'inline' : 'none';
  }

  public dispose(): void {
    this.topEl.remove();
    this.ctaBtn.remove();
  }
}
