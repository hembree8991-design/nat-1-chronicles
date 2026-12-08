import { getPortraitDataUrl } from '../render/spriteFactory';
import type { CombatStateSnapshot, EncounterId } from '../sim/types';

export interface PostCombatCallbacks {
  onPlayAgain: () => void;
  onSwitchEncounter: (nextEncounter: EncounterId) => void;
  onMainMenu: () => void;
  onUiClick: () => void;
}

export class PostCombatModal {
  private layer: HTMLElement;
  private backdrop: HTMLElement;
  private statsOpen = false;
  private callbacks: PostCombatCallbacks;

  constructor(modalLayer: HTMLElement, callbacks: PostCombatCallbacks) {
    this.layer = modalLayer;
    this.callbacks = callbacks;

    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.style.display = 'none';
    this.layer.appendChild(this.backdrop);
  }

  setVisible(visible: boolean, snapshot?: CombatStateSnapshot): void {
    if (!visible || !snapshot) {
      this.backdrop.style.display = 'none';
      return;
    }
    this.statsOpen = false;
    this.render(snapshot);
    this.backdrop.style.display = 'flex';
  }

  private render(snapshot: CombatStateSnapshot): void {
    const isVictory = snapshot.phase === 'victory';
    const heroes = snapshot.units
      .filter((u) => u.team === 'hero')
      .sort((a, b) => a.slotIndex - b.slotIndex);

    const goldEarned = isVictory ? snapshot.goldReward : 0;
    const xpEarned = isVictory ? snapshot.xpReward : Math.floor(snapshot.xpReward * 0.25);
    const otherEncounter: EncounterId =
      snapshot.encounterId === 'goblin_warband' ? 'bugbear_miniboss' : 'goblin_warband';
    const otherLabel =
      otherEncounter === 'bugbear_miniboss' ? 'Try Mini-Boss Test' : 'Try Goblin Warband';

    const rosterStrip = heroes
      .map((h) => {
        const portrait = getPortraitDataUrl(h.spriteKey);
        const status = h.isDead
          ? '<span style="color:#991b1b;font-weight:700;">FALLS</span>'
          : h.isDowned
            ? '<span style="color:#b45309;font-weight:700;">DOWNED</span>'
            : `<span class="font-mono">${h.hp}/${h.maxHp} HP</span>`;
        return `
          <div style="flex:1;min-width:110px;background:rgba(110,78,37,0.1);border:1px solid rgba(110,78,37,0.35);border-radius:3px;padding:6px;display:flex;align-items:center;gap:6px;">
            <img src="${portrait}" alt="${this.escape(h.name)}" style="width:32px;height:32px;border:1px solid #6e4e25;border-radius:2px;background:#0f172a;image-rendering:pixelated;" />
            <div style="min-width:0;">
              <div style="font-weight:700;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${this.escape(h.name)}</div>
              <div style="font-size:10px;color:var(--sepia-muted);">${status}</div>
              <div class="font-mono" style="font-size:10px;color:#9a6510;font-weight:700;">+${xpEarned} XP</div>
            </div>
          </div>
        `;
      })
      .join('');

    const statsRows = heroes
      .map(
        (h) => `
        <tr>
          <td style="padding:3px 6px;font-weight:700;">${this.escape(h.name)}</td>
          <td class="font-mono" style="padding:3px 6px;text-align:right;">${h.stats.damageDealt}</td>
          <td class="font-mono" style="padding:3px 6px;text-align:right;">${h.stats.healingDone}</td>
          <td class="font-mono" style="padding:3px 6px;text-align:right;">${h.stats.damageMitigated}</td>
          <td class="font-mono" style="padding:3px 6px;text-align:right;">${h.stats.spellsCast}</td>
        </tr>
      `,
      )
      .join('');

    const blunderHtml = snapshot.worstBlunder
      ? `<div style="margin-top:8px;padding:7px 9px;background:rgba(153,27,27,0.12);border:1px solid rgba(153,27,27,0.45);border-radius:3px;font-size:11.5px;">
          <strong style="color:#991b1b;">Worst AI Blunder:</strong>
          ${this.escape(snapshot.worstBlunder.unitName)} (${this.escape(snapshot.worstBlunder.actionName)}) — ${this.escape(snapshot.worstBlunder.summary)}
        </div>`
      : `<div style="margin-top:8px;font-size:11px;color:var(--sepia-muted);">No major AI blunders recorded this fight.</div>`;

    this.backdrop.innerHTML = `
      <div class="parchment-card post-combat-dialog">
        <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid rgba(110,78,37,0.4);padding-bottom:8px;margin-bottom:10px;">
          <div>
            <h2 class="font-display" style="margin:0;font-size:24px;color:${isVictory ? '#78350f' : '#991b1b'};">
              ${isVictory ? '⚔ Victory!' : '💀 Party Defeated'}
            </h2>
            <div style="font-size:12px;color:var(--sepia-muted);">
              ${this.escape(snapshot.encounterTitle)} • Duration ${snapshot.elapsedSeconds.toFixed(1)}s
            </div>
          </div>
          <div style="text-align:right;">
            <div class="font-mono" style="font-size:16px;font-weight:800;color:#9a6510;">+${goldEarned} Gold</div>
            <div class="font-mono" style="font-size:11px;color:var(--sepia-muted);">+${xpEarned} Roster XP</div>
          </div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
          ${rosterStrip}
        </div>

        <div style="margin-bottom:12px;">
          <button type="button" class="parchment-btn" data-toggle-stats="1" style="width:100%;justify-content:space-between;">
            <span>📊 Battle Stats &amp; AI Blunder Report</span>
            <span data-stats-chevron="1">${this.statsOpen ? '▲' : '▼'}</span>
          </button>
          <div data-stats-drawer="1" style="display:${this.statsOpen ? 'block' : 'none'};margin-top:8px;padding:8px;background:rgba(110,78,37,0.08);border:1px solid rgba(110,78,37,0.3);border-radius:3px;">
            <table style="width:100%;border-collapse:collapse;font-size:11.5px;">
              <thead>
                <tr style="border-bottom:1px solid rgba(110,78,37,0.35);color:var(--sepia-muted);">
                  <th style="text-align:left;padding:3px 6px;">Hero</th>
                  <th style="text-align:right;padding:3px 6px;">Damage</th>
                  <th style="text-align:right;padding:3px 6px;">Healing</th>
                  <th style="text-align:right;padding:3px 6px;">Mitigated</th>
                  <th style="text-align:right;padding:3px 6px;">Spells</th>
                </tr>
              </thead>
              <tbody>${statsRows}</tbody>
            </table>
            ${blunderHtml}
          </div>
        </div>

        <div style="display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;">
          <button type="button" class="parchment-btn" data-main-menu="1">Main Menu</button>
          <button type="button" class="parchment-btn" data-switch-enc="1">${otherLabel}</button>
          <button type="button" class="parchment-btn primary" data-play-again="1">Play Again</button>
        </div>
      </div>
    `;

    this.backdrop.querySelector('[data-toggle-stats]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.statsOpen = !this.statsOpen;
      const drawer = this.backdrop.querySelector('[data-stats-drawer]') as HTMLElement | null;
      const chev = this.backdrop.querySelector('[data-stats-chevron]') as HTMLElement | null;
      if (drawer) drawer.style.display = this.statsOpen ? 'block' : 'none';
      if (chev) chev.textContent = this.statsOpen ? '▲' : '▼';
    });

    this.backdrop.querySelector('[data-play-again]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onPlayAgain();
    });
    this.backdrop.querySelector('[data-switch-enc]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onSwitchEncounter(otherEncounter);
    });
    this.backdrop.querySelector('[data-main-menu]')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onMainMenu();
    });
  }

  private escape(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
}
