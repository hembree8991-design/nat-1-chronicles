import type { GearItemDef } from '../data/items.ts';
import type { BattleStatsTracker, UnitBattleStats } from '../sim/battleStats.ts';
import { DIFFICULTIES, type DifficultyId } from '../sim/difficulty.ts';

export interface PostCombatCallbacks {
  onFightAgain: () => void;
  onRetrySeed: () => void;
  onReturnMap?: () => void;
  onClaimBossBlessing?: () => void;
  onNextEndlessWave?: () => void;
  onEndlessPitStop?: () => void;
  onRunSummary?: () => void;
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
      combatBonusGold?: number;
      xpEarned: number;
      strippedFallenCount: number;
      droppedItemName?: string;
      droppedItem?: GearItemDef;
      silvanusForaged?: { itemName: string; destination: string };
      autoEquippedPotions?: string[];
      bossFullHealed?: boolean;
      goldForfeitedByAvatar?: boolean;
      goldForfeitRemaining?: number;
    } | null,
    difficulty: DifficultyId = 'story',
    ctx?: {
      mode: 'run' | 'sandbox' | 'endless';
      bossCleared: boolean;
      act?: 1 | 2 | 3;
      endlessWave?: number;
      endlessPitStop?: boolean;
    },
  ): void {
    const mvp = tracker.mvp();
    const blunder = tracker.worstBlunder();
    const heroRows = tracker.rows('hero');
    const enemyRows = tracker.rows('enemy');
    const diffCfg = DIFFICULTIES[difficulty];
    const mode = ctx?.mode ?? 'sandbox';
    const actNum = ctx?.act ?? 1;
    const bossCleared = Boolean(ctx?.bossCleared && result === 'victory');
    const endlessWave = ctx?.endlessWave ?? 1;
    const endlessPitStop = Boolean(ctx?.endlessPitStop);

    const titleText =
      mode === 'endless'
        ? result === 'victory'
          ? `ENDLESS WAVE ${endlessWave} CLEARED!`
          : `FALLEN ON WAVE ${endlessWave}`
        : bossCleared
          ? `ACT ${actNum} BOSS SLAIN!`
          : result === 'victory'
            ? 'VICTORY!'
            : 'PARTY WIPED';
    const titleColor = result === 'victory' ? '#3a1f0d' : 'var(--crimson)';

    const isLegDrop = lootSummary?.droppedItem?.rarity === 'legendary';
    const droppedStr = lootSummary?.droppedItemName
      ? isLegDrop
        ? ` · <span class="legendary-loot-pill">✦ LEGENDARY: ${lootSummary.droppedItemName}</span>`
        : ` · Found ${lootSummary.droppedItemName}`
      : '';

    const bountySuffix =
      (lootSummary?.combatBonusGold ?? 0) > 0
        ? ` <em>(incl. +${lootSummary!.combatBonusGold}G Boon/Combo Bounty)</em>`
        : '';
    const goldPart = lootSummary?.goldForfeitedByAvatar
      ? `${(lootSummary?.combatBonusGold ?? 0) > 0 ? `+${lootSummary!.combatBonusGold} Gold (Combo Bounty) · ` : ''}0 Base Gold <em>(Avatar Tithe${(lootSummary.goldForfeitRemaining ?? 0) > 0 ? ` — ${lootSummary.goldForfeitRemaining} fight left` : ' — fulfilled!'})</em>`
      : `+${lootSummary?.goldEarned ?? 0} Gold${bountySuffix}`;

    const bossHealStr = lootSummary?.bossFullHealed
      ? `<div style="margin-top:4px; font-size:11.5px; color:#1c5f32; font-weight:700;">✨ Boss Defeated — Party &amp; Bench Full Healed (100% HP)!</div>`
      : '';
    const silvanusStr = lootSummary?.silvanusForaged
      ? `<div style="margin-top:4px; font-size:11.5px; color:#1c5f32; font-weight:700;">🌿 Silvanus's Forager Pouch: +${lootSummary.silvanusForaged.itemName} → ${lootSummary.silvanusForaged.destination}</div>`
      : '';
    const autoPotionStr =
      lootSummary?.autoEquippedPotions && lootSummary.autoEquippedPotions.length > 0
        ? `<div style="margin-top:3px; font-size:11px; color:#6b3b09;">🧪 Auto-Equipped Potions: ${lootSummary.autoEquippedPotions.join(' · ')}</div>`
        : '';

    const lootLine = lootSummary
      ? `<strong>Spoils (${diffCfg.label}):</strong> ${goldPart} · +${lootSummary.xpEarned} Roster XP${droppedStr}${lootSummary.strippedFallenCount > 0 ? ` · ${lootSummary.strippedFallenCount} gear item(s) recovered to Party Pack` : ''}${bossHealStr}${silvanusStr}${autoPotionStr}`
      : 'Roster synced to Party Pack.';

    const legCalloutHtml =
      isLegDrop && lootSummary?.droppedItem
        ? `<div class="legendary-card-glow" style="margin:6px 0 8px; padding:7px 10px; border-radius:4px;">
             <div style="font-size:11.5px; font-weight:800; color:#6d4400;">✦ LEGENDARY RELIC DROPPED: ${lootSummary.droppedItem.name}</div>
             <div style="font-size:10.5px; color:#3d2400;">${lootSummary.droppedItem.summary}</div>
           </div>`
        : '';

    const bossBannerHtml =
      bossCleared && mode === 'run'
        ? `<div class="post-boss-banner" style="background-image: linear-gradient(180deg, rgba(14,10,12,0.18), rgba(14,10,12,0.86)), url('./assets/art/boss_banner.png');">
             <span class="title-font" style="font-size:15px; color:var(--gold-bright);">Act ${actNum} Conquered — Claim a Static Act Boon or Pivot Your Starting Blessing!</span>
           </div>`
        : '';

    const actionsHtml =
      mode === 'endless'
        ? result === 'victory'
          ? endlessPitStop
            ? `<button type="button" id="pc-endless-pit" class="retro-btn primary">Enter Caravan Pit Stop (+35% Heal &amp; Boon) ▶</button>`
            : `<button type="button" id="pc-endless-next" class="retro-btn primary">Advance to Wave ${endlessWave + 1} ▶</button>`
          : `<button type="button" id="pc-summary" class="retro-btn primary">View Endless Chronicle</button>
             <button type="button" id="pc-main" class="retro-btn parchment-btn">Main Menu</button>`
        : mode === 'run'
          ? result === 'victory'
            ? bossCleared
              ? `<button type="button" id="pc-boss-blessing" class="retro-btn primary">Patron Ascension Visitation ▶</button>`
              : `<button type="button" id="pc-map" class="retro-btn primary">Continue on Act ${actNum} Map ▶</button>`
            : `<button type="button" id="pc-retry" class="retro-btn parchment-btn">Retry Battle</button>
               <button type="button" id="pc-summary" class="retro-btn parchment-btn">Chronicle Summary</button>
               <button type="button" id="pc-main" class="retro-btn primary">Main Menu</button>`
          : `<button type="button" id="pc-retry" class="retro-btn parchment-btn">Retry Seed</button>
             <button type="button" id="pc-waystation" class="retro-btn parchment-btn">Outpost</button>
             <button type="button" id="pc-main" class="retro-btn parchment-btn">Main Menu</button>
             <button type="button" id="pc-again" class="retro-btn primary">Fight Again</button>`;

    this.card.innerHTML = `
      ${bossBannerHtml}
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-bottom:8px; margin-bottom:8px;">
        <div>
          <div class="ribbon-banner">${mode === 'endless' ? `Endless Arena · Wave ${endlessWave}` : bossCleared ? `Act ${actNum} Conquered` : result === 'victory' ? 'Battle Ledger · Victory' : 'Battle Ledger · Defeat'}</div>
          <h2 class="title-font" style="color:${titleColor}; margin:3px 0 0; font-size:26px;">${titleText}</h2>
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          <span class="wax-seal ${difficulty === 'story' ? 'emerald' : difficulty === 'normal' ? 'gold' : 'crimson'}">${diffCfg.shortLabel}</span>
          <span class="wax-seal gold">${duration.toFixed(1)}s</span>
        </div>
      </div>
      <div style="font-size:12px; margin:4px 0 8px;">
        <strong>Run MVP:</strong> ${mvp ? `${mvp.name} (${mvp.damageDealt} Dmg · ${mvp.healingDone} Heal · ${mvp.mitigated} Mit)` : '—'}
      </div>
      <div class="ledger-tally-box">
        ${lootLine}
      </div>
      ${legCalloutHtml}
      <button type="button" id="pc-stats-toggle" class="retro-btn parchment-btn" style="margin-bottom:4px;">
        ${this.statsOpen ? 'Battle Stats ▾' : 'Battle Stats ▸'}
      </button>
      <div id="pc-stats-body" style="display:${this.statsOpen ? 'block' : 'none'};">
        ${buildTableHtml('Party Heroes', heroRows)}
        ${buildTableHtml('Defeated / Active Foes', enemyRows)}
      </div>
      <div class="blunder-box">
        <span class="wax-seal crimson">BLUNDER</span>
        <div style="font-size:11px;">
          ${
            blunder
              ? `<strong>[${blunder.t.toFixed(1)}s]</strong> ${blunder.text}`
              : 'Flawless tactics — no AI blunders recorded!'
          }
        </div>
      </div>
      <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:14px; flex-wrap:wrap;">
        ${actionsHtml}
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
    this.card.querySelector('#pc-map')?.addEventListener('click', () => this.cb.onReturnMap?.());
    this.card.querySelector('#pc-boss-blessing')?.addEventListener('click', () => this.cb.onClaimBossBlessing?.());
    this.card.querySelector('#pc-endless-next')?.addEventListener('click', () => this.cb.onNextEndlessWave?.());
    this.card.querySelector('#pc-endless-pit')?.addEventListener('click', () => this.cb.onEndlessPitStop?.());
    this.card.querySelector('#pc-summary')?.addEventListener('click', () => this.cb.onRunSummary?.());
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
