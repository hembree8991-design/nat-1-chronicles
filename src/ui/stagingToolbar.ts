import { SPEED_PRESETS, type SpeedPreset } from '../app/config';
import type {
  CombatStateSnapshot,
  EncounterId,
  FormationPresetId,
  SettingsState,
} from '../sim/types';

export interface ToolbarCallbacks {
  onApplyFormation: (preset: FormationPresetId) => void;
  onToggleOverlay: (key: 'showRangeRings' | 'showIntentTethers' | 'showDiceMath') => void;
  onSwitchEncounter: (encounterId: EncounterId) => void;
  onResetFight: () => void;
  onTogglePause: () => void;
  onSelectSpeed: (speed: SpeedPreset) => void;
  onToggleMute: () => void;
  onUiClick: () => void;
}

export class StagingAndCombatToolbars {
  private layer: HTMLElement;
  private stagingEl: HTMLElement;
  private combatEl: HTMLElement;
  private bossStripEl: HTMLElement;
  private benchTabBtn: HTMLButtonElement;
  private benchDrawerEl: HTMLElement;
  private benchOpen = false;
  private callbacks: ToolbarCallbacks;

  constructor(hudLayer: HTMLElement, callbacks: ToolbarCallbacks) {
    this.layer = hudLayer;
    this.callbacks = callbacks;

    this.stagingEl = document.createElement('div');
    this.stagingEl.className = 'rpg-panel staging-toolbar';
    this.stagingEl.style.display = 'none';

    this.combatEl = document.createElement('div');
    this.combatEl.className = 'rpg-panel combat-toolbar';
    this.combatEl.style.display = 'none';

    this.bossStripEl = document.createElement('div');
    this.bossStripEl.className = 'rpg-panel boss-strip';
    this.bossStripEl.style.display = 'none';

    this.benchTabBtn = document.createElement('button');
    this.benchTabBtn.type = 'button';
    this.benchTabBtn.className = 'rpg-panel rpg-btn bench-tab';
    this.benchTabBtn.textContent = 'Bench 0/2';
    this.benchTabBtn.style.display = 'none';
    this.benchTabBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.callbacks.onUiClick();
      this.setBenchOpen(!this.benchOpen);
    });

    this.benchDrawerEl = document.createElement('div');
    this.benchDrawerEl.className = 'rpg-panel bench-drawer';
    this.benchDrawerEl.style.display = 'none';
    this.benchDrawerEl.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(216,180,106,0.35);padding-bottom:5px;">
        <strong style="color:#ffd97d;font-size:13px;">Party Bench (0 / 2)</strong>
        <button type="button" class="rpg-btn bench-close-btn" style="padding:1px 7px;">×</button>
      </div>
      <div style="font-size:11.5px;color:#cbd5e1;line-height:1.4;">
        Reserve slots hold up to 2 extra mercenaries hired from Waystations in Milestone 2 &amp; 3 roguelike runs.
      </div>
      <div style="padding:8px;border:1px dashed rgba(216,180,106,0.4);border-radius:3px;font-size:11px;color:#94a3b8;text-align:center;">
        Sandbox Mode: Fixed 4-Hero Core Party
      </div>
    `;
    this.benchDrawerEl.querySelector('.bench-close-btn')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.setBenchOpen(false);
    });

    // Auto-close bench drawer on outside click
    document.addEventListener('pointerdown', (ev) => {
      if (!this.benchOpen) return;
      const target = ev.target as Node | null;
      if (target && (this.benchDrawerEl.contains(target) || this.benchTabBtn.contains(target))) {
        return;
      }
      this.setBenchOpen(false);
    });

    this.layer.append(
      this.stagingEl,
      this.combatEl,
      this.bossStripEl,
      this.benchTabBtn,
      this.benchDrawerEl,
    );
  }

  setBenchOpen(open: boolean): void {
    this.benchOpen = open;
    this.benchDrawerEl.style.display = open ? 'flex' : 'none';
  }

  render(
    mode: 'hidden' | 'staging' | 'combat',
    snapshot: CombatStateSnapshot,
    settings: SettingsState,
    paused: boolean,
    speed: SpeedPreset,
  ): void {
    if (mode === 'hidden') {
      this.stagingEl.style.display = 'none';
      this.combatEl.style.display = 'none';
      this.bossStripEl.style.display = 'none';
      this.benchTabBtn.style.display = 'none';
      this.setBenchOpen(false);
      return;
    }

    if (mode === 'staging') {
      this.combatEl.style.display = 'none';
      this.bossStripEl.style.display = 'none';
      this.stagingEl.style.display = 'flex';
      this.benchTabBtn.style.display = 'inline-flex';
      this.renderStaging(snapshot, settings);
      return;
    }

    // Combat mode
    this.stagingEl.style.display = 'none';
    this.benchTabBtn.style.display = 'none';
    this.setBenchOpen(false);
    this.combatEl.style.display = 'flex';
    this.renderCombat(settings, paused, speed);
    this.renderBossStrip(snapshot);
  }

  private renderStaging(snapshot: CombatStateSnapshot, settings: SettingsState): void {
    const isBoss = snapshot.encounterId === 'bugbear_miniboss';
    this.stagingEl.innerHTML = `
      <div class="toolbar-group">
        <strong class="font-display" style="color:#ffd97d;font-size:13px;">${this.escape(snapshot.encounterTitle)}</strong>
        <span class="badge badge-threat">${this.escape(snapshot.threatLabel)}</span>
      </div>
      <div class="toolbar-divider"></div>
      <div class="toolbar-group">
        <span class="toolbar-label">Form</span>
        <button type="button" class="rpg-btn" data-form="2f2b">2F / 2B</button>
        <button type="button" class="rpg-btn" data-form="1t3b">1 Tank / 3 Back</button>
        <button type="button" class="rpg-btn" data-form="spread">Spread</button>
        <button type="button" class="rpg-btn" data-form="reset">Reset</button>
      </div>
      <div class="toolbar-divider"></div>
      <div class="toolbar-group">
        <button type="button" class="rpg-btn ${settings.showRangeRings ? 'active' : ''}" data-ov="showRangeRings">Range [R]</button>
        <button type="button" class="rpg-btn ${settings.showIntentTethers ? 'active' : ''}" data-ov="showIntentTethers">Intent [T]</button>
        <button type="button" class="rpg-btn ${settings.showDiceMath ? 'active' : ''}" data-ov="showDiceMath">Dice Math [D]</button>
      </div>
      <div class="toolbar-divider"></div>
      <div class="toolbar-group">
        <button type="button" class="rpg-btn ${!isBoss ? 'active' : ''}" data-enc="goblin_warband">Goblin Warband</button>
        <button type="button" class="rpg-btn ${isBoss ? 'active' : ''}" data-enc="bugbear_miniboss">Mini-Boss Test</button>
        <button type="button" class="rpg-btn" data-reset="1">Reset Fight</button>
      </div>
    `;

    this.stagingEl.querySelectorAll<HTMLButtonElement>('[data-form]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.callbacks.onApplyFormation(btn.dataset.form as FormationPresetId);
      });
    });

    this.stagingEl.querySelectorAll<HTMLButtonElement>('[data-ov]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.callbacks.onToggleOverlay(
          btn.dataset.ov as 'showRangeRings' | 'showIntentTethers' | 'showDiceMath',
        );
      });
    });

    this.stagingEl.querySelectorAll<HTMLButtonElement>('[data-enc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.callbacks.onSwitchEncounter(btn.dataset.enc as EncounterId);
      });
    });

    this.stagingEl.querySelector('[data-reset]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onResetFight();
    });
  }

  private renderCombat(settings: SettingsState, paused: boolean, speed: SpeedPreset): void {
    const speedBtns = SPEED_PRESETS.map(
      (sp) =>
        `<button type="button" class="rpg-btn ${speed === sp ? 'active' : ''}" data-speed="${sp}">${sp}x</button>`,
    ).join('');

    this.combatEl.innerHTML = `
      <button type="button" class="rpg-btn ${paused ? 'primary-gold' : ''}" data-pause="1">
        ${paused ? '▶ Play' : '⏸ Pause'} [Space]
      </button>
      <span class="pause-badge ${paused ? '' : 'running'}">${paused ? 'PAUSED' : 'LIVE'}</span>
      <div class="toolbar-divider"></div>
      <div class="toolbar-group" title="Speed Hotkeys: Q / E">
        ${speedBtns}
      </div>
      <div class="toolbar-divider"></div>
      <button type="button" class="rpg-btn" data-retry="1" title="Reset to Staging">Retry</button>
      <button type="button" class="rpg-btn" data-mute="1" title="Toggle Mute">${settings.muted ? '🔇' : '🔊'}</button>
    `;

    this.combatEl.querySelector('[data-pause]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onTogglePause();
    });

    this.combatEl.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.callbacks.onSelectSpeed(Number(btn.dataset.speed) as SpeedPreset);
      });
    });

    this.combatEl.querySelector('[data-retry]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onResetFight();
    });

    this.combatEl.querySelector('[data-mute]')?.addEventListener('click', () => {
      this.callbacks.onToggleMute();
    });
  }

  private renderBossStrip(snapshot: CombatStateSnapshot): void {
    const boss = snapshot.units.find((u) => u.isBoss);
    if (!boss) {
      this.bossStripEl.style.display = 'none';
      return;
    }
    this.bossStripEl.style.display = 'flex';

    const hpPct = Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100));
    const legPct = Math.max(
      0,
      Math.min(100, (boss.legendaryTimer / Math.max(0.1, boss.legendaryInterval)) * 100),
    );

    const pips: string[] = [];
    for (let i = 0; i < boss.maxLegendaryResistances; i++) {
      const avail = i < boss.legendaryResistances;
      pips.push(
        `<span class="resist-shield ${avail ? '' : 'spent'} kw-term" data-keyword="legendary_resistance">🛡</span>`,
      );
    }

    this.bossStripEl.innerHTML = `
      <div class="boss-strip-head">
        <span class="boss-name">${this.escape(boss.name)} ${boss.phase2Triggered ? '• PHASE 2 ENRAGED' : ''}</span>
        <span class="font-mono" style="font-size:11px;color:#fecaca;">${boss.hp}/${boss.maxHp} HP • AC ${boss.ac}</span>
      </div>
      <div class="boss-hp-track">
        <div class="boss-hp-fill" style="width:${hpPct.toFixed(1)}%"></div>
        <div class="boss-phase-notch" title="50% Phase 2 Enrage"></div>
      </div>
      <div class="boss-sub-row">
        <span style="color:#fbbf24;">Legendary Action</span>
        <div class="boss-leg-bar"><div class="boss-leg-fill" style="width:${legPct.toFixed(1)}%"></div></div>
        <div class="boss-resist-pips">${pips.join('')}</div>
      </div>
    `;
  }

  private escape(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
}
