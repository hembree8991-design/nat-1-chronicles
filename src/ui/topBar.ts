import { ENCOUNTERS } from '../data/encounters.ts';
import type { CombatEngine } from '../sim/combatEngine.ts';
import { DIFFICULTIES, formatDifficultySummary } from '../sim/difficulty.ts';
import type { RunState } from '../sim/economy.ts';
import type { ToastUI } from './toast.ts';

export interface TopBarCallbacks {
  onMenu: () => void;
  onOpenRoster?: () => void;
  onUseConsumable?: (beltIdx: number) => void;
}

const CONSUMABLE_BADGE: Record<string, string> = {
  heal: 'H',
  greater_heal: 'H+',
  oil_sharpness: 'O',
  resist_fire: 'R',
  speed: 'S',
  diamond: 'D',
};

export class TopBarUI {
  public readonly el: HTMLElement;
  private readonly locEl: HTMLElement;
  private readonly tierBadge: HTMLElement;
  private readonly goldBadge: HTMLElement;
  private readonly guildBadge: HTMLElement;
  private readonly pipsEl: HTMLElement;
  private readonly beltSlots: HTMLButtonElement[] = [];
  private allowConsumables = false;

  constructor(
    parent: HTMLElement,
    private readonly toast: ToastUI,
    private readonly cb: TopBarCallbacks,
  ) {
    this.el = document.createElement('header');
    this.el.className = 'top-bar retro-panel';

    // Left: Location, DM Tier, Gold
    const left = document.createElement('div');
    left.className = 'top-bar-sec';
    this.locEl = document.createElement('span');
    this.locEl.className = 'top-loc title-font';
    this.tierBadge = document.createElement('span');
    this.tierBadge.className = 'badge-pill';
    this.tierBadge.textContent = 'DM TIER 0';
    this.tierBadge.dataset.tip = 'DM Challenge Tier 0. Ascension Tiers unlock in Milestone 4.';
    this.goldBadge = document.createElement('span');
    this.goldBadge.className = 'badge-pill';
    this.goldBadge.style.color = 'var(--gold-bright)';
    this.goldBadge.textContent = '25 G';
    this.goldBadge.dataset.tip = 'Party Gold — spend on contracts, guild tiers & services at the Waystation.';
    left.append(this.locEl, this.tierBadge, this.goldBadge);

    // Center-Left: Guild Tier & DM Inspiration pips
    const centerL = document.createElement('div');
    centerL.className = 'top-bar-sec';
    this.guildBadge = document.createElement('span');
    this.guildBadge.className = 'badge-pill';
    this.guildBadge.textContent = 'GUILD T1';
    this.guildBadge.dataset.tip = 'Guild Reputation Tier — governs Mercenary Contract level & gear odds.';

    const inspLabel = document.createElement('span');
    inspLabel.style.fontSize = '10px';
    inspLabel.dataset.kw = 'dm_inspiration';
    inspLabel.textContent = 'INSP:';
    this.pipsEl = document.createElement('span');
    this.pipsEl.className = 'inspire-pips';
    this.pipsEl.dataset.kw = 'dm_inspiration';
    centerL.append(this.guildBadge, inspLabel, this.pipsEl);

    // Center-Right: Boss Relic sockets + 4-Slot Consumable Belt
    const centerR = document.createElement('div');
    centerR.className = 'top-bar-sec';
    const relicRow = document.createElement('div');
    relicRow.className = 'socket-row';
    relicRow.dataset.tip = 'Boss Relics — Milestone 4.';
    for (let i = 0; i < 3; i++) {
      const s = document.createElement('span');
      s.className = 'empty-socket';
      s.textContent = 'R';
      relicRow.appendChild(s);
    }

    const sep = document.createElement('span');
    sep.textContent = '|';
    sep.style.opacity = '0.4';

    const beltRow = document.createElement('div');
    beltRow.className = 'socket-row';
    for (let i = 0; i < 4; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'empty-socket belt-slot-btn';
      btn.textContent = 'P';
      btn.dataset.tip = `Consumable Belt Slot ${i + 1} (Empty)`;
      btn.addEventListener('click', () => {
        btn.blur();
        if (!this.allowConsumables) {
          this.toast.show('Consumables can only be used during Staging.');
          return;
        }
        this.cb.onUseConsumable?.(i);
      });
      this.beltSlots.push(btn);
      beltRow.appendChild(btn);
    }
    centerR.append(relicRow, sep, beltRow);

    // Right: Quick Buttons [I] Party, [M] Map, [B] Bestiary, [Esc] Menu
    const right = document.createElement('div');
    right.className = 'top-bar-sec';

    const mkBtn = (label: string, onClick: () => void) => {
      const b = document.createElement('button');
      b.className = 'retro-btn';
      b.textContent = label;
      b.addEventListener('click', () => {
        b.blur();
        onClick();
      });
      return b;
    };

    right.append(
      mkBtn('[I] Party', () => {
        if (this.cb.onOpenRoster) {
          this.cb.onOpenRoster();
        } else {
          this.toast.show('Roster & Pack not available on this screen.');
        }
      }),
      mkBtn('[M] Map', () => this.toast.show('Act Map — Milestone 4')),
      mkBtn('[B] Bestiary', () => this.toast.show('Bestiary — Milestone 4 (Viewable from Main Menu)')),
      mkBtn('[Esc] Menu', () => this.cb.onMenu()),
    );

    this.el.append(left, centerL, centerR, right);
    parent.appendChild(this.el);
  }

  public sync(engine: CombatEngine, run?: RunState): void {
    const enc = ENCOUNTERS[engine.encounterId];
    const modeLabel = run?.mode === 'run' ? `Act ${run.act} · Fight ${run.nodeIndex}` : 'Combat Sandbox';
    const encShort =
      enc.id === 'wave1' ? 'Wave 1' : enc.id === 'skirmish' ? 'Skirmish' : 'Mini-Boss';
    this.locEl.textContent = `${modeLabel} · ${encShort}`;

    if (run) {
      this.syncRun(run, engine.phase === 'staging', false);
    }

    this.renderPips(engine.inspiration.cur, engine.inspiration.max);
  }

  public syncRun(run: RunState, allowConsumables: boolean, updateLoc = true): void {
    this.allowConsumables = allowConsumables;
    if (updateLoc) {
      this.locEl.textContent = `Waystation · Act ${run.act} · Guild Shop`;
    }
    const diffCfg = DIFFICULTIES[run.difficulty];
    this.tierBadge.textContent =
      run.mode === 'sandbox' ? `${diffCfg.shortLabel} · SANDBOX` : diffCfg.shortLabel;
    this.tierBadge.className = `badge-pill diff-pill diff-${run.difficulty}`;
    this.tierBadge.dataset.tip = `${diffCfg.label} Mode: ${formatDifficultySummary(run.difficulty)}`;
    this.goldBadge.textContent = `${run.gold} G`;
    this.guildBadge.textContent = `GUILD T${run.guildTier}`;

    this.renderPips(run.inspiration.cur, run.inspiration.max);

    for (let i = 0; i < 4; i++) {
      const item = run.consumableBelt[i];
      const btn = this.beltSlots[i];
      if (!btn) continue;
      if (item) {
        btn.classList.add('filled');
        btn.textContent = CONSUMABLE_BADGE[item.effect] ?? 'P';
        btn.style.cursor = allowConsumables ? 'pointer' : 'default';
        btn.dataset.tip = `${item.name}: ${item.summary}${allowConsumables ? ' (Click to apply)' : ''}`;
      } else {
        btn.classList.remove('filled');
        btn.textContent = '·';
        btn.style.cursor = 'default';
        btn.dataset.tip = `Consumable Belt Slot ${i + 1} (Empty)`;
      }
    }
  }

  private renderPips(cur: number, max: number): void {
    this.pipsEl.innerHTML = '';
    for (let i = 0; i < max; i++) {
      const p = document.createElement('span');
      p.className = `inspire-pip ${i < cur ? 'filled' : ''}`;
      this.pipsEl.appendChild(p);
    }
  }

  public setVisible(visible: boolean): void {
    this.el.style.display = visible ? 'flex' : 'none';
  }

  public dispose(): void {
    this.el.remove();
  }
}
