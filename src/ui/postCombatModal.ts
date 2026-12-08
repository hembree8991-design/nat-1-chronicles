import type { BattleStatsTracker, UnitBattleStats } from '../sim/battleStats.ts';
import { DIFFICULTIES, type DifficultyId } from '../sim/difficulty.ts';

export interface PostCombatCallbacks {
  onFightAgain: () => void;
  onRetrySeed: () => void;
  onWaystation?: () => void;
  onMainMenu: () => void;
}

function buildTableHtml(title: string, rows: UnitBattleStats[]): string {
  const tr = rows
    .map(
      (r) => `
      <tr>
        <td>${r.name}</td>
        <td>${r.damageDealt}</td>
        <td>${r.healingDone}</td>
        <td>${r.mitigated}</td>
        <td>${r.spellsCast}</td>
        <td>${r.kills}</td>
      </tr>`,
    )
    .join('');

  return `
    <div style="font-size:10px; font-weight:700; text-transform:uppercase; margin-top:8px;">${title}</div>
    <table class="stats-table">
      <thead>
        <tr>
          <th>Unit</th>
          <th>Dmg</th>
          <th>Heal</th>
          <th>Mit</th>
          <th>Spells</th>
          <th>Kills</th>
        </tr>
      </thead>
      <tbody>${tr}</tbody>
    </table>
  `;
}

export class PostCombatModalUI {
  private readonly backdrop: HTMLElement;
  private readonly card: HTMLElement;
  private statsOpen = true;

  constructor(parent: HTMLElement, private readonly cb: PostCombatCallbacks) {
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'center-modal-backdrop';
    this.backdrop.style.display = 'none';

    this.card = document.createElement('div');
    this.card.className = 'parchment-card parchment';
    this.backdrop.appendChild(this.card);
    parent.appendChild(this.backdrop);
  }

  public show(
    result: 'victory' | 'defeat',
    duration: number,
    tracker: BattleStatsTracker,
    lootSummary?: {
      goldEarned: number;
      xpEarned: number;
      strippedFallenCount: number;
      droppedItemName?: string;
    } | null,
    difficulty: DifficultyId = 'story',
  ): void {
    const mvp = tracker.mvp();
    const blunder = tracker.worstBlunder();
    const heroRows = tracker.rows('hero');
    const enemyRows = tracker.rows('enemy');
    const diffCfg = DIFFICULTIES[difficulty];

    const titleText = result === 'victory' ? 'VICTORY!' : 'PARTY WIPED';
    const titleColor = result === 'victory' ? '#3a1f0d' : 'var(--crimson)';

    const lootLine = lootSummary
      ? `<strong>Spoils (${diffCfg.label}):</strong> +${lootSummary.goldEarned} Gold · +${lootSummary.xpEarned} XP${lootSummary.droppedItemName ? ` · Found ${lootSummary.droppedItemName}` : ''}${lootSummary.strippedFallenCount > 0 ? ` · ${lootSummary.strippedFallenCount} gear item(s) recovered to Party Pack` : ''}`
      : 'Roster synced to Party Pack.';

    this.card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <h2 class="title-font" style="color:${titleColor};">${titleText}</h2>
        <div style="display:flex; align-items:center; gap:6px;">
          <span class="badge-pill diff-pill diff-${difficulty}">${diffCfg.shortLabel}</span>
          <span class="wax-seal">${duration.toFixed(1)}s</span>
        </div>
      </div>
      <div style="font-size:12px; margin-bottom:8px;">
        <strong>Run MVP:</strong> ${mvp ? `${mvp.name} (${mvp.damageDealt} Dmg · ${mvp.healingDone} Heal · ${mvp.mitigated} Mit)` : '—'}
      </div>
      <div style="padding:6px 8px; border:1px dashed #6b4e33; background:rgba(36,25,17,0.06); color:var(--ink); font-size:11px; margin-bottom:10px;">
        ${lootLine}
      </div>
      <button type="button" id="pc-stats-toggle" class="retro-btn parchment-btn" style="margin-bottom:4px;">
        ${this.statsOpen ? 'Battle Stats ▾' : 'Battle Stats ▸'}
      </button>
      <div id="pc-stats-body" style="display:${this.statsOpen ? 'block' : 'none'};">
        ${buildTableHtml('Party Heroes', heroRows)}
        ${buildTableHtml('Defeated / Active Foes', enemyRows)}
      </div>
      <div class="blunder-box">
        <span class="wax-seal">BLUNDER</span>
        <div style="font-size:11px;">
          ${
            blunder
              ? `<strong>[${blunder.t.toFixed(1)}s]</strong> ${blunder.text}`
              : 'Flawless tactics — no AI blunders recorded!'
          }
        </div>
      </div>
      <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:14px;">
        <button type="button" id="pc-retry" class="retro-btn parchment-btn">Retry Seed</button>
        <button type="button" id="pc-waystation" class="retro-btn parchment-btn">Waystation</button>
        <button type="button" id="pc-main" class="retro-btn parchment-btn">Main Menu</button>
        <button type="button" id="pc-again" class="retro-btn primary">Fight Again</button>
      </div>
    `;

    this.card.querySelector('#pc-stats-toggle')?.addEventListener('click', () => {
      this.statsOpen = !this.statsOpen;
      const body = this.card.querySelector<HTMLElement>('#pc-stats-body');
      const btn = this.card.querySelector<HTMLButtonElement>('#pc-stats-toggle');
      if (body) body.style.display = this.statsOpen ? 'block' : 'none';
      if (btn) btn.textContent = this.statsOpen ? 'Battle Stats ▾' : 'Battle Stats ▸';
    });
    this.card.querySelector('#pc-again')?.addEventListener('click', () => this.cb.onFightAgain());
    this.card.querySelector('#pc-retry')?.addEventListener('click', () => this.cb.onRetrySeed());
    this.card.querySelector('#pc-waystation')?.addEventListener('click', () => this.cb.onWaystation?.());
    this.card.querySelector('#pc-main')?.addEventListener('click', () => this.cb.onMainMenu());

    this.backdrop.style.display = 'flex';
  }

  public hide(): void {
    this.backdrop.style.display = 'none';
  }

  public dispose(): void {
    this.backdrop.remove();
  }
}
