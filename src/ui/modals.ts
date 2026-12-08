import { GAME_TITLE, GAME_VERSION, SPEED_PRESETS, type SpeedPreset } from '../app/config';
import type { CombatStateSnapshot, ScreenId, SettingsState } from '../sim/types';

export type ActiveModalId = 'none' | 'settings' | 'pause' | 'credits';

export interface ModalCallbacks {
  onUpdateSettings: (patch: Partial<SettingsState>) => void;
  onResumeGame: () => void;
  onRetryBattle: () => void;
  onReturnMainMenu: () => void;
  onUiClick: () => void;
}

export class ModalManager {
  private modalLayer: HTMLElement;
  private hudLayer: HTMLElement;
  private backdrop: HTMLElement;
  private debugOverlay: HTMLElement;
  private activeModal: ActiveModalId = 'none';
  private settingsTab: 'audio' | 'display' | 'gameplay' = 'display';
  private debugVisible = false;
  private callbacks: ModalCallbacks;
  private inRunContext = false;
  private latestSettings: SettingsState | null = null;

  constructor(modalLayer: HTMLElement, hudLayer: HTMLElement, callbacks: ModalCallbacks) {
    this.modalLayer = modalLayer;
    this.hudLayer = hudLayer;
    this.callbacks = callbacks;

    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.style.display = 'none';
    this.backdrop.addEventListener('click', (ev) => {
      if (ev.target === this.backdrop) {
        this.callbacks.onUiClick();
        this.close();
      }
    });

    this.debugOverlay = document.createElement('div');
    this.debugOverlay.className = 'rpg-panel debug-overlay';
    this.debugOverlay.style.display = 'none';

    this.modalLayer.appendChild(this.backdrop);
    this.hudLayer.appendChild(this.debugOverlay);
  }

  getActiveModal(): ActiveModalId {
    return this.activeModal;
  }

  isOpen(): boolean {
    return this.activeModal !== 'none';
  }

  openSettings(settings: SettingsState, inRunContext: boolean): void {
    this.inRunContext = inRunContext;
    this.latestSettings = { ...settings };
    this.activeModal = 'settings';
    this.renderSettings(this.latestSettings);
    this.backdrop.style.display = 'flex';
  }

  openPause(inCombat: boolean): void {
    this.inRunContext = true;
    this.activeModal = 'pause';
    this.renderPause(inCombat);
    this.backdrop.style.display = 'flex';
  }

  openCredits(): void {
    this.activeModal = 'credits';
    this.renderCredits();
    this.backdrop.style.display = 'flex';
  }

  close(): void {
    const wasPause = this.activeModal === 'pause';
    this.activeModal = 'none';
    this.backdrop.style.display = 'none';
    if (wasPause) {
      this.callbacks.onResumeGame();
    }
  }

  toggleDebug(): boolean {
    this.debugVisible = !this.debugVisible;
    this.debugOverlay.style.display = this.debugVisible ? 'block' : 'none';
    return this.debugVisible;
  }

  isDebugVisible(): boolean {
    return this.debugVisible;
  }

  updateDebugOverlay(info: {
    fps: number;
    screen: ScreenId;
    snapshot: CombatStateSnapshot;
    uiScale: number;
    logOpen: boolean;
  }): void {
    if (!this.debugVisible) return;
    const units = info.snapshot.units
      .map(
        (u) =>
          `${u.name.padEnd(16, ' ').slice(0, 16)} (${u.pos.x.toFixed(2)}, ${u.pos.z.toFixed(2)}) HP ${u.hp}/${u.maxHp}`,
      )
      .join('\n');

    this.debugOverlay.innerHTML = `
      <div style="color:#ffd97d;font-weight:700;margin-bottom:4px;">[F9] QA / Debug Overlay</div>
      <div>FPS: ${Math.round(info.fps)} | Scale: ${Math.round(info.uiScale * 100)}%</div>
      <div>Screen: ${info.screen} | Phase: ${info.snapshot.phase}</div>
      <div>Encounter: ${info.snapshot.encounterId} | Log: ${info.logOpen ? 'OPEN' : 'collapsed'}</div>
      <div>Windups: ${info.snapshot.activeWindups.length} | Zones: ${info.snapshot.activeZones.length}</div>
      <pre style="margin:6px 0 0;white-space:pre-wrap;color:#bae6fd;font-size:10px;">${units}</pre>
    `;
  }

  private renderSettings(settings: SettingsState): void {
    const tabs: Array<{ id: 'audio' | 'display' | 'gameplay'; label: string }> = [
      { id: 'audio', label: 'Audio' },
      { id: 'display', label: 'Display' },
      { id: 'gameplay', label: 'Gameplay' },
    ];

    const tabButtons = tabs
      .map(
        (t) =>
          `<button type="button" class="parchment-btn ${this.settingsTab === t.id ? 'primary' : ''}" data-stab="${t.id}">${t.label}</button>`,
      )
      .join('');

    let bodyHtml = '';
    if (this.settingsTab === 'audio') {
      bodyHtml = `
        ${this.sliderRow('Master Volume', 'masterVolume', settings.masterVolume)}
        ${this.sliderRow('SFX Volume', 'sfxVolume', settings.sfxVolume)}
        ${this.sliderRow('Music Volume', 'musicVolume', settings.musicVolume)}
        ${this.sliderRow('Ambient Volume', 'ambientVolume', settings.ambientVolume)}
        ${this.checkRow('Mute All Audio', 'muted', settings.muted)}
      `;
    } else if (this.settingsTab === 'display') {
      const pct = Math.round(settings.uiScale * 100);
      bodyHtml = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;">
          <label for="cfg-uiScale" style="font-weight:700;">UI Scale (<span class="font-mono" data-scale-val="1">${pct}%</span>)</label>
          <input id="cfg-uiScale" type="range" min="80" max="140" step="5" value="${pct}" style="width:210px;accent-color:#1b2d56;" />
        </div>
        ${this.checkRow('Screen Shake on Crits & Hits', 'screenShake', settings.screenShake)}
        ${this.checkRow('Damage Vignette Flash', 'damageFlash', settings.damageFlash)}
      `;
    } else {
      const speedBtns = SPEED_PRESETS.map(
        (sp) =>
          `<button type="button" class="parchment-btn ${settings.defaultSpeed === sp ? 'primary' : ''}" data-def-speed="${sp}">${sp}x</button>`,
      ).join('');
      bodyHtml = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;">
          <span style="font-weight:700;">Default Combat Speed</span>
          <div style="display:flex;gap:4px;">${speedBtns}</div>
        </div>
        ${this.checkRow('Auto-Pause on Hero Downed (0 HP)', 'autoPauseOnDowned', settings.autoPauseOnDowned)}
        ${this.checkRow('Auto-Pause on Boss Phase 2', 'autoPauseOnBossPhase2', settings.autoPauseOnBossPhase2)}
        ${this.checkRow('Auto-Pause on Nat 1 Fumble', 'autoPauseOnNat1', settings.autoPauseOnNat1)}
        ${this.checkRow('Show Floating Damage Numbers', 'showFloatingNumbers', settings.showFloatingNumbers)}
        ${this.checkRow('Show Exact d20 Roll Popups [D]', 'showDiceMath', settings.showDiceMath)}
        <div style="margin-top:8px;">
          <button type="button" class="parchment-btn" data-reset-hints="1">Reset Staging Control Hint</button>
        </div>
      `;
    }

    this.backdrop.innerHTML = `
      <div class="parchment-card modal-dialog">
        <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid rgba(110,78,37,0.35);padding-bottom:8px;margin-bottom:10px;">
          <h2 class="font-display" style="margin:0;font-size:20px;">⚙ Settings</h2>
          <button type="button" class="parchment-btn" data-close-modal="1">Close</button>
        </div>
        <div style="display:flex;gap:6px;margin-bottom:12px;">${tabButtons}</div>
        <div>${bodyHtml}</div>
      </div>
    `;

    this.backdrop.querySelector('[data-close-modal]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      if (this.inRunContext) {
        this.openPause(true);
      } else {
        this.close();
      }
    });

    this.backdrop.querySelectorAll<HTMLButtonElement>('[data-stab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.settingsTab = btn.dataset.stab as 'audio' | 'display' | 'gameplay';
        this.renderSettings(this.latestSettings ?? settings);
      });
    });

    const applyPatch = (patch: Partial<SettingsState>): void => {
      if (this.latestSettings) {
        this.latestSettings = { ...this.latestSettings, ...patch };
      }
      this.callbacks.onUpdateSettings(patch);
    };

    // Wire UI scale slider live
    const scaleInput = this.backdrop.querySelector('#cfg-uiScale') as HTMLInputElement | null;
    if (scaleInput) {
      scaleInput.addEventListener('input', () => {
        const val = Number(scaleInput.value) / 100;
        const label = this.backdrop.querySelector('[data-scale-val]');
        if (label) label.textContent = `${scaleInput.value}%`;
        applyPatch({ uiScale: val });
      });
    }

    // Wire audio sliders
    (['masterVolume', 'sfxVolume', 'musicVolume', 'ambientVolume'] as const).forEach((key) => {
      const el = this.backdrop.querySelector(`#cfg-${key}`) as HTMLInputElement | null;
      if (el) {
        el.addEventListener('input', () => {
          const val = Number(el.value) / 100;
          const label = this.backdrop.querySelector(`[data-vol-val="${key}"]`);
          if (label) label.textContent = `${el.value}%`;
          applyPatch({ [key]: val });
        });
      }
    });

    // Wire checkboxes
    this.backdrop.querySelectorAll<HTMLInputElement>('[data-chk-key]').forEach((chk) => {
      chk.addEventListener('change', () => {
        this.callbacks.onUiClick();
        const key = chk.dataset.chkKey as keyof SettingsState;
        applyPatch({ [key]: chk.checked } as Partial<SettingsState>);
      });
    });

    // Wire default speed buttons
    this.backdrop.querySelectorAll<HTMLButtonElement>('[data-def-speed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        const speed = Number(btn.dataset.defSpeed) as SpeedPreset;
        applyPatch({ defaultSpeed: speed });
        this.backdrop
          .querySelectorAll('[data-def-speed]')
          .forEach((b) => b.classList.toggle('primary', b === btn));
      });
    });

    this.backdrop.querySelector('[data-reset-hints]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      applyPatch({ hintDismissed: false });
    });
  }

  private renderPause(inCombat: boolean): void {
    this.backdrop.innerHTML = `
      <div class="parchment-card modal-dialog" style="width:min(360px,92vw);text-align:center;">
        <h2 class="font-display" style="margin:0 0 12px;font-size:22px;">⏸ Game Paused</h2>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button type="button" class="parchment-btn primary" data-p-resume="1">Resume</button>
          ${inCombat ? `<button type="button" class="parchment-btn" data-p-retry="1">Retry Battle (Reset to Staging)</button>` : ''}
          <button type="button" class="parchment-btn" data-p-settings="1">Settings</button>
          <button type="button" class="parchment-btn" data-p-menu="1">Return to Main Menu</button>
        </div>
      </div>
    `;

    this.backdrop.querySelector('[data-p-resume]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.close();
    });
    this.backdrop.querySelector('[data-p-retry]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.activeModal = 'none';
      this.backdrop.style.display = 'none';
      this.callbacks.onRetryBattle();
    });
    this.backdrop.querySelector('[data-p-settings]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.activeModal = 'settings';
      // Caller will pass latest settings via openSettings, or trigger via custom event
      this.backdrop.dispatchEvent(new CustomEvent('request-settings'));
    });
    this.backdrop.querySelector('[data-p-menu]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.activeModal = 'none';
      this.backdrop.style.display = 'none';
      this.callbacks.onReturnMainMenu();
    });
  }

  onRequestSettings(handler: () => void): void {
    this.backdrop.addEventListener('request-settings', handler);
  }

  private renderCredits(): void {
    this.backdrop.innerHTML = `
      <div class="parchment-card modal-dialog" style="width:min(460px,92vw);">
        <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid rgba(110,78,37,0.35);padding-bottom:8px;margin-bottom:10px;">
          <h2 class="font-display" style="margin:0;font-size:20px;">📜 Credits</h2>
          <button type="button" class="parchment-btn" data-close-credits="1">Close</button>
        </div>
        <p style="margin:0 0 8px;font-size:13px;line-height:1.45;">
          <strong>${GAME_TITLE}</strong> (v${GAME_VERSION}) — An offline HD-2D tactical autobattler adapted from D&amp;D 5e rules.
        </p>
        <ul style="margin:0 0 10px;padding-left:18px;font-size:12px;line-height:1.5;color:var(--sepia-muted);">
          <li>Headless 5e Combat &amp; Weighted Tabletop Brain AI (100% deterministic offline simulation)</li>
          <li>Procedural 16-bit Pixel Art Sprites &amp; Real-Time Three.js HD-2D Diorama</li>
          <li>Web Audio API Retro Synth Sound Effects</li>
        </ul>
        <div style="font-size:11px;color:var(--sepia-muted);">
          Hotkeys: Space (Roll Init / Pause) • 1–4 (DM Inspiration Veto) • Q/E (Speed) • R/T/D (Overlays) • L (Combat Log) • Esc (Menu) • F9 (Debug)
        </div>
      </div>
    `;
    this.backdrop.querySelector('[data-close-credits]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.close();
    });
  }

  private sliderRow(label: string, key: string, value: number): string {
    const pct = Math.round(value * 100);
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:9px;">
        <label for="cfg-${key}" style="font-weight:700;">${label} (<span class="font-mono" data-vol-val="${key}">${pct}%</span>)</label>
        <input id="cfg-${key}" type="range" min="0" max="100" step="5" value="${pct}" style="width:200px;accent-color:#1b2d56;" />
      </div>
    `;
  }

  private checkRow(label: string, key: keyof SettingsState, checked: boolean): string {
    return `
      <label style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px;cursor:pointer;">
        <span>${label}</span>
        <input type="checkbox" data-chk-key="${key}" ${checked ? 'checked' : ''} style="width:16px;height:16px;accent-color:#1b2d56;" />
      </label>
    `;
  }
}
