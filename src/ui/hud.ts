import { getPortraitDataUrl } from '../render/spriteFactory';
import type { CombatStateSnapshot, SettingsState, UnitState } from '../sim/types';

export interface HudCallbacks {
  onToggleMute: () => void;
  onOpenPauseMenu: () => void;
  onRollInitiative: () => void;
  onInspirationButton: () => void;
  onSelectHero: (unitId: string) => void;
  onInspectHero: (unitId: string) => void;
  onDismissHint: () => void;
  onUiClick: () => void;
}

export class HudManager {
  private layer: HTMLElement;
  private topBar: HTMLElement;
  private bottomHud: HTMLElement;
  private hintPill: HTMLElement;
  private callbacks: HudCallbacks;
  private visible = false;

  constructor(hudLayer: HTMLElement, callbacks: HudCallbacks) {
    this.layer = hudLayer;
    this.callbacks = callbacks;

    this.topBar = document.createElement('div');
    this.topBar.className = 'top-bar';
    this.topBar.style.display = 'none';

    this.bottomHud = document.createElement('div');
    this.bottomHud.className = 'bottom-hud';
    this.bottomHud.style.display = 'none';

    this.hintPill = document.createElement('div');
    this.hintPill.className = 'rpg-panel-soft hint-pill';
    this.hintPill.style.display = 'none';
    this.hintPill.innerHTML = `
      <span>Drag heroes or click-to-place • Hover enemies for intent • <strong>Space</strong> to Roll Initiative</span>
      <button type="button" class="hint-close" title="Dismiss hint">×</button>
    `;
    this.hintPill.querySelector('.hint-close')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onDismissHint();
    });

    this.layer.append(this.topBar, this.bottomHud, this.hintPill);
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.topBar.style.display = visible ? 'block' : 'none';
    this.bottomHud.style.display = visible ? 'flex' : 'none';
    if (!visible) {
      this.hintPill.style.display = 'none';
    }
  }

  render(
    snapshot: CombatStateSnapshot,
    settings: SettingsState,
    options: {
      selectedHeroId: string | null;
      highlightingWindups: boolean;
    },
  ): void {
    if (!this.visible) return;
    this.renderTopBar(snapshot, settings);
    this.renderBottomHud(snapshot, options.selectedHeroId, options.highlightingWindups);

    const showHint = snapshot.phase === 'staging' && !settings.hintDismissed;
    this.hintPill.style.display = showHint ? 'inline-flex' : 'none';
  }

  private renderTopBar(snapshot: CombatStateSnapshot, settings: SettingsState): void {
    const inspPips: string[] = [];
    for (let i = 0; i < snapshot.maxInspirationCharges; i++) {
      const active = i < snapshot.inspirationCharges;
      inspPips.push(`<span class="insp-pip ${active ? '' : 'empty'}" title="DM Inspiration Charge">🎲</span>`);
    }

    const suddenDeathBadge =
      snapshot.suddenDeathStacks > 0
        ? `<span class="badge badge-threat kw-term" data-keyword="sudden_death">Sudden Death x${snapshot.suddenDeathStacks}</span>`
        : '';

    this.topBar.innerHTML = `
      <div class="top-bar-inner">
        <div class="top-bar-section">
          <span class="badge badge-sandbox">SANDBOX</span>
          <span class="font-display" style="font-weight:700;color:#ffd97d;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            ${this.escape(snapshot.encounterTitle)}
          </span>
          <span class="font-mono" style="font-size:11px;color:#cbd5e1;">
            ${snapshot.phase === 'combat' ? `${snapshot.elapsedSeconds.toFixed(1)}s` : 'Staging'}
          </span>
          ${suddenDeathBadge}
        </div>

        <div class="top-bar-section">
          <div class="inspiration-pips kw-term" data-keyword="dm_inspiration">
            <span style="font-size:10.5px;color:#ffd97d;font-weight:700;">DM Insp</span>
            ${inspPips.join('')}
          </div>
          <div class="placeholder-slots" title="Boss Relics & Consumable Belt unlock in M2/M3">
            <span class="slot-chip kw-term" data-keyword="boss_relic">🏺</span>
            <span class="slot-chip kw-term" data-keyword="consumable_belt">🧪</span>
            <span class="slot-chip kw-term" data-keyword="consumable_belt">🧪</span>
          </div>
        </div>

        <div class="top-bar-section">
          <button type="button" class="rpg-btn" data-top-mute="1" title="Mute / Unmute Audio">
            ${settings.muted ? '🔇 Muted' : '🔊 Audio'}
          </button>
          <button type="button" class="rpg-btn" data-top-menu="1" title="Pause / Settings (Esc)">
            Menu [Esc]
          </button>
        </div>
      </div>
    `;

    this.topBar.querySelector('[data-top-mute]')?.addEventListener('click', () => {
      this.callbacks.onToggleMute();
    });
    this.topBar.querySelector('[data-top-menu]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onOpenPauseMenu();
    });
  }

  private renderBottomHud(
    snapshot: CombatStateSnapshot,
    selectedHeroId: string | null,
    highlightingWindups: boolean,
  ): void {
    const heroes = snapshot.units
      .filter((u) => u.team === 'hero')
      .sort((a, b) => a.slotIndex - b.slotIndex);

    const windupHeroIds = new Set(
      snapshot.activeWindups.filter((w) => w.team === 'hero').map((w) => w.unitId),
    );

    const cardsHtml = heroes
      .map((hero) =>
        this.renderHeroCard(
          hero,
          hero.id === selectedHeroId,
          highlightingWindups && windupHeroIds.has(hero.id),
        ),
      )
      .join('');

    const isStaging = snapshot.phase === 'staging';
    const inspDisabled = snapshot.phase !== 'combat' || snapshot.inspirationCharges <= 0;

    this.bottomHud.innerHTML = `
      <div class="rpg-panel bottom-hud-inner">
        <div class="party-strip">${cardsHtml}</div>
        <div class="hud-actions-col">
          ${
            isStaging
              ? `<button type="button" class="rpg-btn primary-gold roll-init-btn" data-roll-init="1">
                  🎲 ROLL INITIATIVE [Space]
                </button>`
              : `<button type="button" class="rpg-btn ${highlightingWindups ? 'primary-gold' : ''}" data-dm-insp="1" ${inspDisabled ? 'disabled' : ''}>
                  🎲 DM Inspiration (${snapshot.inspirationCharges})
                </button>
                <div style="font-size:10px;color:#cbd5e1;text-align:center;">
                  Hotkeys <span class="font-mono" style="color:#ffd97d;">[1–4]</span> veto windup
                </div>`
          }
        </div>
      </div>
    `;

    this.bottomHud.querySelectorAll<HTMLElement>('[data-hero-id]').forEach((card) => {
      const uid = card.dataset.heroId!;
      card.addEventListener('click', () => {
        this.callbacks.onUiClick();
        if (snapshot.phase === 'staging') {
          this.callbacks.onSelectHero(uid);
        } else {
          this.callbacks.onInspectHero(uid);
        }
      });
      card.addEventListener('contextmenu', (ev) => {
        ev.preventDefault();
        this.callbacks.onUiClick();
        this.callbacks.onInspectHero(uid);
      });
    });

    this.bottomHud.querySelector('[data-roll-init]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onRollInitiative();
    });

    this.bottomHud.querySelector('[data-dm-insp]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onInspirationButton();
    });
  }

  private renderHeroCard(hero: UnitState, selected: boolean, highlightWindup: boolean): string {
    const portraitUrl = getPortraitDataUrl(hero.spriteKey);
    const hpPct = Math.max(0, Math.min(100, (hero.hp / Math.max(1, hero.maxHp)) * 100));
    const hpColor = hpPct > 50 ? 'var(--col-hp)' : hpPct > 25 ? 'var(--col-hp-mid)' : 'var(--col-hp-low)';
    const timerPct = Math.max(
      0,
      Math.min(100, (hero.actionTimer / Math.max(0.1, hero.actionInterval)) * 100),
    );

    const slotPips: string[] = [];
    for (const [lvlStr, max] of Object.entries(hero.maxSpellSlots)) {
      if (max <= 0) continue;
      const lvl = Number(lvlStr);
      const cur = hero.spellSlots[lvl] ?? 0;
      for (let i = 0; i < max; i++) {
        slotPips.push(`<span class="slot-pip ${i < cur ? '' : 'empty'}" title="Level ${lvl} Spell Slot"></span>`);
      }
    }

    const cardCls = [
      'hero-card',
      selected ? 'selected' : '',
      highlightWindup ? 'winding-highlight' : '',
      hero.isDowned || hero.isDead ? 'downed' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const concBadge = hero.concentratingOn
      ? `<span class="conc-badge kw-term" data-keyword="concentration">${this.escape(hero.concentratingOn)}</span>`
      : '';

    const bottomSub = hero.isDead
      ? `<div class="death-pips" style="color:#fca5a5;"><span>DEAD</span></div>`
      : hero.isDowned
        ? `<div class="death-pips">
            <span style="color:#86efac;">✓ ${hero.deathSaveSuccesses}/3</span>
            <span style="color:#fca5a5;">✗ ${hero.deathSaveFailures}/3</span>
          </div>`
        : `<div class="timer-bar-track" title="Action Timer"><div class="timer-bar-fill" style="width:${timerPct.toFixed(0)}%"></div></div>`;

    return `
      <div class="${cardCls}" data-hero-id="${this.escape(hero.id)}">
        <div class="hero-card-top">
          <img class="hero-portrait" src="${portraitUrl}" alt="${this.escape(hero.name)}" />
          <div class="hero-meta">
            <div class="hero-name-row">
              <span class="hero-name">${this.escape(hero.name)}</span>
              <span class="hero-ac font-mono">AC ${hero.ac}</span>
            </div>
            <div class="hero-subline">
              <span>${this.escape(hero.classId?.toUpperCase() ?? '')} [${hero.slotIndex + 1}]</span>
              ${hero.woundedStacks > 0 ? `<span class="kw-term" data-keyword="wounded" style="color:#fca5a5;">W:${hero.woundedStacks}</span>` : ''}
            </div>
          </div>
        </div>
        <div class="hp-bar-wrap">
          <div class="hp-bar-fill" style="width:${hpPct.toFixed(1)}%;background:${hpColor};"></div>
          <div class="hp-bar-text font-mono">${hero.isDowned ? 'DOWNED 0 HP' : `${hero.hp} / ${hero.maxHp}`}</div>
        </div>
        <div class="hero-slots-row">
          <div class="slot-pips">${slotPips.join('') || '<span style="color:#94a3b8;font-size:9px;">Martial</span>'}</div>
          ${concBadge}
        </div>
        ${bottomSub}
      </div>
    `;
  }

  private escape(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
}
