import { alignmentLabel } from '../data/alignments.ts';
import { BACKGROUNDS } from '../data/backgrounds.ts';
import { TRAITS } from '../data/traits.ts';
import type { Router, Screen } from '../app/router.ts';
import type { ScreenId } from '../app/stateMachine.ts';
import type { IAudioManager } from '../audio/audioManager.ts';
import type { SceneManager } from '../render/sceneManager.ts';
import { getSpriteSet } from '../render/spriteFactory.ts';
import {
  buildHeroAbilities,
  CAMP_FEAT_POOL,
  computeBehaviorBar,
  computeEffectiveSheet,
  getNextLevelXp,
  getPendingLevelUps,
  pruneHeroAbility,
  spendLevelUpFeat,
  spendLevelUpStat,
  type HeroCharacter,
} from '../sim/characterGen.ts';
import { SeededRng } from '../sim/dice.ts';
import {
  buyGuildService,
  calculateSeveranceRefund,
  completeMapNode,
  dismissHero,
  generateWaystation,
  getGuildUpgradeCost,
  getRerollCost,
  hireContract,
  performCampAction,
  performCampfireLongRest,
  rerollWaystation,
  swapActiveBench,
  togglePinContract,
  upgradeGuildTier,
  type CampfireRestReport,
  type RunState,
} from '../sim/economy.ts';
import type { AbilityScore } from '../sim/types.ts';
import type { ToastUI } from '../ui/toast.ts';
import { TopBarUI } from '../ui/topBar.ts';

type CampTownTab = 'rest' | 'tavern' | 'outfitter';

export class CampfireScreen implements Screen {
  private root: HTMLElement | null = null;
  private topBar: TopBarUI | null = null;
  private nodeId: string | null = null;
  private tab: CampTownTab = 'rest';
  private rested = false;
  private campActionDone = false;
  private campActionLog = '';
  private restReports: CampfireRestReport[] = [];
  private selectedHeroId: string | null = null;
  private pendingContractIdForDismiss: string | null = null;
  private rng = new SeededRng(Date.now());

  constructor(
    private readonly uiRoot: HTMLElement,
    private readonly router: Router,
    private readonly sceneManager: SceneManager,
    private readonly audio: IAudioManager,
    private readonly toast: ToastUI,
    private readonly getRunState: () => RunState,
  ) {}

  public enter(_id: ScreenId, params?: Record<string, unknown>): void {
    const run = this.getRunState();
    this.nodeId = typeof params?.nodeId === 'string' ? params.nodeId : run.activeNodeId;
    this.tab = 'rest';
    this.rested = false;
    this.campActionDone = false;
    this.campActionLog = '';
    this.restReports = [];
    this.pendingContractIdForDismiss = null;
    this.selectedHeroId = run.activeParty[0]?.id ?? null;
    this.rng = new SeededRng(run.seed + run.campfiresUsed * 557 + 91);

    // Ensure unified Town Waystation contracts & outfitter stock are ready for this rest rank
    if (!run.waystation) {
      generateWaystation(run, this.rng);
    }

    this.sceneManager.setDiorama('courtyard');
    this.audio.startAmbient('fire');
    this.audio.playMusic('music:camp_town');
    this.audio.play('campfire');

    this.topBar = new TopBarUI(this.uiRoot, this.toast, {
      onMenu: () => this.router.openOverlay('PAUSE_MODAL'),
      onOpenRoster: () => this.router.openOverlay('ROSTER_DRAWER'),
    });

    this.root = document.createElement('div');
    this.root.className = 'fantasy-scene-screen';
    this.uiRoot.appendChild(this.root);
    this.render();
  }

  private statBadge(label: string, val: number): string {
    const cls = val >= 16 ? 'stat-high' : val <= 8 ? 'stat-low' : '';
    return `<span class="${cls}">${label}:${val}</span>`;
  }

  private attemptHire(contractId: string, dismissId?: string): void {
    const run = this.getRunState();
    const res = hireContract(run, contractId, this.rng, dismissId);
    if (!res.ok) {
      if (res.needsDismiss) {
        this.pendingContractIdForDismiss = contractId;
        this.render();
        return;
      }
      this.toast.show(res.error ?? 'Cannot hire mercenary.');
      return;
    }
    this.pendingContractIdForDismiss = null;
    this.audio.play('loot');
    if (res.hiredHero) {
      this.toast.show(`Recruited ${res.hiredHero.name} (${res.hiredHero.classId.toUpperCase()})!`);
    }
    this.render();
  }

  private render(): void {
    if (!this.root) return;
    const run = this.getRunState();
    this.topBar?.syncRun(run, false, true, 'Borderland Town');

    const livingRoster = [...run.activeParty, ...run.bench].filter((h) => h.alive);
    const hero =
      livingRoster.find((h) => h.id === this.selectedHeroId) ?? livingRoster[0];
    if (hero) this.selectedHeroId = hero.id;

    const totalPendingLvls = livingRoster.reduce((sum, h) => sum + getPendingLevelUps(h), 0);
    const totalUnspentPts = livingRoster.reduce((sum, h) => sum + h.levelUpPoints, 0);

    this.root.innerHTML = '';

    const shell = document.createElement('div');
    shell.className = 'campfire-shell fantasy-wood-frame';

    // Top Town Courtyard Art Banner (camp_town_bg.png)
    const heroBanner = document.createElement('div');
    heroBanner.className = 'scene-art-hero campfire-art';
    heroBanner.style.backgroundImage = `linear-gradient(180deg, rgba(10,12,24,0.12) 0%, rgba(12,10,16,0.9) 100%), url('./assets/art/ui/camp_town_bg.png'), url('./assets/art/campfire_scene.png')`;
    heroBanner.innerHTML = `
      <div class="scene-art-caption" style="display:flex; justify-content:space-between; align-items:flex-end; gap:12px; width:100%; flex-wrap:wrap;">
        <div>
          <span class="wax-seal gold">TOWN SANCTUARY ${run.campfiresUsed + (this.rested ? 0 : 1)}/2 · ACT 1</span>
          <h1 class="title-font" style="margin:4px 0 2px; font-size:22px; color:var(--gold-bright);">Borderland Town</h1>
          <div style="font-size:11px; color:var(--ivory);">
            Take a Long Rest &amp; Level Up, recruit mercenaries, visit Outpost Services, or manage your Roster &amp; Items.
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          ${
            !this.rested
              ? `<button type="button" id="cf-rest-btn" class="plaque-btn plaque-primary">🔥 Take Long Rest${totalPendingLvls > 0 ? ` (+${totalPendingLvls} Level-Ups!)` : ''}</button>`
              : `<button type="button" id="cf-leave-btn" class="plaque-btn plaque-primary">Leave Town &amp; Return to Map ▶</button>`
          }
        </div>
      </div>
    `;
    heroBanner.querySelector('#cf-rest-btn')?.addEventListener('click', () => {
      this.restReports = performCampfireLongRest(run);
      this.rested = true;
      this.audio.play('heal');
      const lvls = this.restReports.reduce((s, r) => s + r.levelsGained, 0);
      this.toast.show(
        lvls > 0
          ? `Long Rest complete! Party gained ${lvls} level(s) & Level-Up Points!`
          : 'Long Rest complete! All living heroes restored to 100% HP.',
      );
      this.render();
    });
    heroBanner.querySelector('#cf-leave-btn')?.addEventListener('click', () => {
      if (totalUnspentPts > 0) {
        this.toast.show(`Reminder: ${totalUnspentPts} unspent Level-Up Point(s) remain — spendable in Town.`);
      }
      run.waystation = null;
      completeMapNode(run, this.nodeId);
      this.audio.play('confirm');
      this.router.goTo('ACT_MAP');
    });

    // Cohesive Parchment Ribbon Tab Strip
    const tabBar = document.createElement('div');
    tabBar.className = 'camp-town-tabs parchment';
    const wsCount = run.waystation?.contracts.length ?? 0;
    const svcCount = run.waystation?.services.filter((s) => !s.purchased).length ?? 0;
    tabBar.innerHTML = `
      <div style="display:flex; gap:7px; flex-wrap:wrap; align-items:center;">
        <button type="button" data-ctab="rest" class="plaque-btn ${this.tab === 'rest' ? 'selected' : ''}">
          🔥 Long Rest &amp; Level-Up ${totalUnspentPts > 0 ? `<span class="wax-seal emerald" style="margin-left:4px;">${totalUnspentPts} PT</span>` : ''}
        </button>
        <button type="button" data-ctab="tavern" class="plaque-btn ${this.tab === 'tavern' ? 'selected' : ''}">
          🍺 Recruiting (${wsCount})
        </button>
        <button type="button" data-ctab="outfitter" class="plaque-btn ${this.tab === 'outfitter' ? 'selected' : ''}">
          ⚖ Outpost Services (${svcCount})
        </button>
        <button type="button" id="ct-roster" class="plaque-btn">
          🎒 Roster &amp; Items [I]
        </button>
      </div>
      <div style="display:flex; gap:8px; align-items:center;">
        <span class="wax-seal gold">${run.gold} GOLD</span>
        <span class="wax-seal">GUILD TIER ${run.guildTier}/5</span>
      </div>
    `;
    tabBar.querySelectorAll<HTMLButtonElement>('[data-ctab]').forEach((b) => {
      b.addEventListener('click', () => {
        this.tab = b.dataset.ctab as CampTownTab;
        this.audio.play('blip');
        this.render();
      });
    });
    tabBar.querySelector('#ct-roster')?.addEventListener('click', () => {
      this.audio.play('blip');
      this.router.openOverlay('ROSTER_DRAWER');
    });

    const bodyHost = document.createElement('div');
    if (this.tab === 'rest') {
      this.renderRestTab(bodyHost, run, livingRoster, hero, totalUnspentPts);
    } else if (this.tab === 'tavern') {
      this.renderTavernTab(bodyHost, run);
    } else {
      this.renderOutfitterTab(bodyHost, run);
    }

    shell.append(heroBanner, tabBar, bodyHost);

    // Full-roster dismissal prompt modal if hiring when 4 Active + 2 Bench are full
    if (this.pendingContractIdForDismiss) {
      const backdrop = document.createElement('div');
      backdrop.className = 'center-modal-backdrop';
      const card = document.createElement('div');
      card.className = 'parchment-card parchment';
      card.innerHTML = `
        <h2 class="title-font" style="margin:0 0 6px;">Roster Full (4 Active + 2 Bench)</h2>
        <p style="font-size:11px; margin:0 0 8px;">Pick a hero to dismiss (all gear returns to Party Pack + 50% Gold Severance Refund):</p>
        <div id="cf-dis-list" style="display:flex; flex-direction:column; gap:6px;"></div>
        <div style="display:flex; justify-content:flex-end; margin-top:10px;">
          <button type="button" id="cf-dis-cancel" class="retro-btn parchment-btn">Cancel</button>
        </div>
      `;
      const list = card.querySelector('#cf-dis-list')!;
      [...run.activeParty, ...run.bench].forEach((rh) => {
        const refund = calculateSeveranceRefund(rh);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'retro-btn parchment-btn';
        btn.textContent = `Dismiss ${rh.name} (Lvl ${rh.level} ${rh.classId.toUpperCase()}) · +${refund}G & Return Gear`;
        btn.addEventListener('click', () => this.attemptHire(this.pendingContractIdForDismiss!, rh.id));
        list.appendChild(btn);
      });
      card.querySelector('#cf-dis-cancel')?.addEventListener('click', () => {
        this.pendingContractIdForDismiss = null;
        this.render();
      });
      backdrop.appendChild(card);
      this.root.appendChild(backdrop);
    }

    this.root.appendChild(shell);
  }

  private renderRestTab(
    host: HTMLElement,
    run: RunState,
    livingRoster: HeroCharacter[],
    hero: HeroCharacter | undefined,
    totalUnspentPts: number,
  ): void {
    const main = document.createElement('div');
    main.className = 'campfire-main-split';

    // Left Desk
    const desk = document.createElement('div');
    desk.className = 'campfire-desk parchment';

    const tabsHtml = livingRoster
      .map((h) => {
        const pend = getPendingLevelUps(h);
        const badge =
          h.levelUpPoints > 0
            ? ` [+${h.levelUpPoints} PT]`
            : pend > 0
              ? ' [LVL READY]'
              : '';
        return `<button type="button" class="retro-btn ${h.id === hero?.id ? 'active' : 'parchment-btn'}" data-hid="${h.id}">${h.name} L${h.level}${badge}</button>`;
      })
      .join('');

    desk.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; border-bottom:2px solid #5a3c24; padding-bottom:6px; margin-bottom:8px;">
        <div style="display:flex; flex-wrap:wrap; gap:5px;" id="cf-tabs">${tabsHtml}</div>
        <span style="font-size:10.5px; font-weight:700; color:#5a3c24;">Unspent Party Points: ${totalUnspentPts}</span>
      </div>
      <div id="cf-hero-panel"></div>
    `;

    desk.querySelectorAll<HTMLButtonElement>('[data-hid]').forEach((b) => {
      b.addEventListener('click', () => {
        this.selectedHeroId = b.dataset.hid ?? null;
        this.audio.play('blip');
        this.render();
      });
    });

    if (hero) {
      this.renderHeroDesk(desk.querySelector('#cf-hero-panel')!, hero, run);
    }

    // Right Column: Rest Summary + 1 Camp Action
    const rightCol = document.createElement('div');
    rightCol.className = 'campfire-side parchment';

    const restSummaryHtml = this.rested
      ? this.restReports
          .map(
            (r) =>
              `<div style="font-size:10.5px; padding:3px 0; border-bottom:1px dashed rgba(90,60,36,0.3);">
                <strong>${r.heroName}</strong>: Full HP${r.levelsGained > 0 ? ` · <span style="color:#1e6b38; font-weight:700;">LEVEL ${r.newLevel}! (+${r.hpGained} HP, +${r.levelsGained} Pt)</span>` : ''}${r.unlockedSubclass ? ' · <strong>Subclass Unlocked!</strong>' : ''}${r.newSpells.length ? ` · Learned ${r.newSpells.join(', ')}` : ''}
              </div>`,
          )
          .join('')
      : `<div style="font-size:11px; color:var(--ink-muted);">Press <strong>Take Long Rest</strong> above to recover 100% HP and cash in banked XP into new Levels &amp; Level-Up Points!</div>`;

    rightCol.innerHTML = `
      <h3 class="title-font" style="margin:0 0 6px; font-size:15px;">Long Rest Chronicle</h3>
      <div style="margin-bottom:10px;">${restSummaryHtml}</div>
      <h3 class="title-font" style="margin:6px 0 4px; font-size:15px; border-top:2px solid #5a3c24; padding-top:8px;">Camp Action (1 / Sanctuary)</h3>
      <div id="cf-actions" style="display:flex; flex-direction:column; gap:6px;"></div>
    `;

    const actBox = rightCol.querySelector('#cf-actions')!;
    if (this.campActionDone) {
      actBox.innerHTML = `<div class="event-result-box passed" style="font-size:11px;"><strong>Camp Action Complete:</strong> ${this.campActionLog}</div>`;
    } else {
      const actions: Array<{ id: 'sharpen' | 'briefing' | 'forage'; label: string; desc: string }> = [
        {
          id: 'sharpen',
          label: 'Sharpen Blades',
          desc: 'Apply Oil of Sharpness (+2 Atk/Dmg) to all active heroes for next battle.',
        },
        {
          id: 'briefing',
          label: 'Tactical Briefing',
          desc: `Refill DM Inspiration Auto-Safety Net to ${run.inspiration.max}/${run.inspiration.max}.`,
        },
        {
          id: 'forage',
          label: 'Forage & Brew',
          desc: 'Brew +1 Potion of Healing into belt and gather +8 Gold.',
        },
      ];
      for (const a of actions) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'event-choice-btn';
        b.innerHTML = `<strong style="font-size:11.5px;">${a.label}</strong><div style="font-size:10px; color:var(--ink-muted);">${a.desc}</div>`;
        b.addEventListener('click', () => {
          this.campActionLog = performCampAction(run, a.id, this.rng);
          this.campActionDone = true;
          this.audio.play('confirm');
          this.toast.show(this.campActionLog);
          this.render();
        });
        actBox.appendChild(b);
      }
    }

    main.append(desk, rightCol);
    host.appendChild(main);
  }

  private renderTavernTab(host: HTMLElement, run: RunState): void {
    const ws = run.waystation;
    if (!ws) return;

    const wrap = document.createElement('div');
    wrap.className = 'parchment';
    wrap.style.padding = '12px 14px';

    const upCost = getGuildUpgradeCost(run.guildTier);
    const rerollCost = getRerollCost(run);

    wrap.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; border-bottom:2px solid #5a3c24; padding-bottom:8px; margin-bottom:10px;">
        <div>
          <div class="title-font" style="font-size:16px;">Tavern Mercenary Corkboard</div>
          <div style="font-size:10.5px; color:var(--ink-muted);">Hire new recruits directly into your 4 Active + 2 Bench roster. All leveling happens at Campfires.</div>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <button type="button" id="ct-upgrade" class="retro-btn parchment-btn" ${run.guildTier >= 5 || run.gold < upCost ? 'disabled' : ''}>
            ${run.guildTier >= 5 ? 'Max Guild Tier' : `Upgrade Guild (${upCost}G)`}
          </button>
          <button type="button" id="ct-reroll" class="retro-btn parchment-btn" ${run.gold < rerollCost ? 'disabled' : ''}>
            Reroll Board (${rerollCost}G)
          </button>
        </div>
      </div>
      <div class="camp-tavern-grid" id="ct-contracts"></div>
      <div style="margin-top:10px; padding-top:8px; border-top:2px solid #5a3c24;">
        <div style="font-size:10.5px; font-weight:700; text-transform:uppercase; margin-bottom:5px;">Active Party (${run.activeParty.length}/4) &amp; Camp Bench (${run.bench.length}/2)</div>
        <div class="camp-roster-row" id="ct-roster-row"></div>
      </div>
    `;

    wrap.querySelector('#ct-upgrade')?.addEventListener('click', () => {
      if (upgradeGuildTier(run)) {
        this.audio.play('nat20');
        this.toast.show(`Guild Tier upgraded to Tier ${run.guildTier}!`);
        this.render();
      }
    });
    wrap.querySelector('#ct-reroll')?.addEventListener('click', () => {
      if (rerollWaystation(run, this.rng)) {
        this.audio.play('dice');
        this.render();
      }
    });

    const cGrid = wrap.querySelector('#ct-contracts')!;
    ws.contracts.forEach((c) => {
      const h = c.hero;
      const beh = computeBehaviorBar(h);
      const bg = BACKGROUNDS[h.background];
      const trait = TRAITS[h.trait];
      const card = document.createElement('div');
      card.className = 'candidate-card parchment';
      card.innerHTML = `
        <div class="cand-head">
          <div class="cand-portrait"></div>
          <div style="flex:1; min-width:0;">
            <div class="title-font" style="font-size:12.5px;">${h.name} · Lvl ${h.level} ${h.classId.toUpperCase()}</div>
            <div style="font-size:9.5px; color:var(--ink-muted);">${h.raceName} · ${alignmentLabel(h.alignment)}</div>
          </div>
          <span class="wax-seal gold">${c.costGold}G</span>
        </div>
        <div style="font-size:10px;"><strong>HP:</strong> ${h.maxHp} · <strong>AC:</strong> ${h.baseAc} · <strong>Trait:</strong> <span data-kw="${h.trait}">${trait.name}</span></div>
        <div style="font-size:9.5px;"><strong>Bg:</strong> ${bg.name} (${bg.perkLabel})</div>
        <div class="stat-grid-6">
          ${this.statBadge('STR', h.stats.str)}
          ${this.statBadge('DEX', h.stats.dex)}
          ${this.statBadge('CON', h.stats.con)}
          ${this.statBadge('INT', h.stats.int)}
          ${this.statBadge('WIS', h.stats.wis)}
          ${this.statBadge('CHA', h.stats.cha)}
        </div>
        <div class="behavior-bar">
          <div class="seg-offense" style="width:${beh.offensePct}%"></div>
          <div class="seg-support" style="width:${beh.supportPct}%"></div>
          <div class="seg-defense" style="width:${beh.defensePct}%"></div>
        </div>
        <div style="display:flex; gap:5px; margin-top:4px;">
          <button type="button" class="retro-btn ${c.pinned ? 'active' : 'parchment-btn'}" data-pin style="flex:1;">${c.pinned ? 'Pinned' : 'Pin'}</button>
          <button type="button" class="retro-btn primary" data-hire style="flex:2;" ${run.gold < c.costGold ? 'disabled' : ''}>Hire (${c.costGold}G)</button>
        </div>
      `;
      const set = getSpriteSet(h.visualKind);
      const pCanvas = document.createElement('canvas');
      pCanvas.width = 32;
      pCanvas.height = 32;
      pCanvas.className = 'pixelated';
      pCanvas.style.width = '100%';
      pCanvas.style.height = '100%';
      pCanvas.getContext('2d')!.drawImage(set.portrait, 0, 0);
      card.querySelector('.cand-portrait')?.appendChild(pCanvas);

      card.querySelector('[data-pin]')?.addEventListener('click', () => {
        togglePinContract(run, c.id);
        this.audio.play('blip');
        this.render();
      });
      card.querySelector('[data-hire]')?.addEventListener('click', () => this.attemptHire(c.id));
      cGrid.appendChild(card);
    });

    const rRow = wrap.querySelector('#ct-roster-row')!;
    const allRoster: Array<{ hero: HeroCharacter; zone: 'ACTIVE' | 'BENCH'; idx: number }> = [
      ...run.activeParty.map((hero, idx) => ({ hero, zone: 'ACTIVE' as const, idx })),
      ...run.bench.map((hero, idx) => ({ hero, zone: 'BENCH' as const, idx })),
    ];
    for (const item of allRoster) {
      const rh = item.hero;
      const refund = calculateSeveranceRefund(rh);
      const chip = document.createElement('div');
      chip.className = 'camp-roster-chip';
      chip.innerHTML = `
        <div><strong>[${item.zone === 'ACTIVE' ? `A${item.idx + 1}` : `B${item.idx + 1}`}] ${rh.name}</strong> · L${rh.level} ${rh.classId.toUpperCase()} (${rh.currentHp}/${rh.maxHp})</div>
        <div style="display:flex; gap:4px;">
          ${item.zone === 'BENCH' && run.activeParty.length > 0 ? `<button type="button" class="retro-btn parchment-btn" data-swap style="font-size:9px; padding:2px 6px;">Move Active</button>` : ''}
          ${allRoster.length > 1 ? `<button type="button" class="retro-btn parchment-btn" data-dis style="font-size:9px; padding:2px 6px;">Dismiss (+${refund}G)</button>` : ''}
        </div>
      `;
      chip.querySelector('[data-swap]')?.addEventListener('click', () => {
        swapActiveBench(run, run.activeParty.length - 1, item.idx);
        this.audio.play('equip');
        this.toast.show(`${rh.name} moved to Active Party!`);
        this.render();
      });
      chip.querySelector('[data-dis]')?.addEventListener('click', () => {
        const res = dismissHero(run, rh.id);
        if (res.ok) {
          this.audio.play('loot');
          this.toast.show(`Dismissed ${rh.name} (+${res.refund}G, ${res.strippedCount} gear returned to Pack).`);
          this.render();
        }
      });
      rRow.appendChild(chip);
    }

    host.appendChild(wrap);
  }

  private renderOutfitterTab(host: HTMLElement, run: RunState): void {
    const ws = run.waystation;
    if (!ws) return;

    const beltUsed = run.consumableBelt.filter(Boolean).length;
    const wrap = document.createElement('div');
    wrap.className = 'parchment';
    wrap.style.padding = '12px 14px';
    wrap.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; border-bottom:2px solid #5a3c24; padding-bottom:8px; margin-bottom:10px;">
        <div>
          <div class="title-font" style="font-size:16px;">Outpost Services &amp; Supplies</div>
          <div style="font-size:10.5px; color:var(--ink-muted);">Purchase Magic Gear (sent to Items [I]), Potions/Consumables (Belt: <strong>${beltUsed}/4</strong>), and Field Medic services.</div>
        </div>
        <button type="button" id="ct-open-items" class="retro-btn parchment-btn">Manage Belt &amp; Items [I] (${beltUsed}/4)</button>
      </div>
      <div class="camp-outfitter-grid" id="ct-services"></div>
    `;
    wrap.querySelector('#ct-open-items')?.addEventListener('click', () => {
      this.audio.play('blip');
      this.router.openOverlay('ROSTER_DRAWER');
    });

    const sHost = wrap.querySelector('#ct-services')!;
    for (const svc of ws.services) {
      const row = document.createElement('div');
      row.className = 'event-choice-btn';
      row.style.cursor = 'default';
      row.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <strong style="font-size:12px;">${svc.name}</strong>
          <span class="wax-seal gold">${svc.costGold}G</span>
        </div>
        <div style="font-size:10.5px; color:var(--ink-muted); margin:4px 0 8px;">${svc.description}</div>
        <button type="button" class="retro-btn ${svc.purchased ? 'parchment-btn' : 'primary'}" ${svc.purchased || run.gold < svc.costGold ? 'disabled' : ''}>
          ${svc.purchased ? 'Purchased ✓' : `Buy (${svc.costGold}G)`}
        </button>
      `;
      row.querySelector('button')?.addEventListener('click', () => {
        const res = buyGuildService(run, svc.id);
        this.audio.play(res.ok ? 'loot' : 'blip');
        this.toast.show(res.msg);
        this.render();
      });
      sHost.appendChild(row);
    }

    host.appendChild(wrap);
  }

  private renderHeroDesk(host: HTMLElement, h: HeroCharacter, run: RunState): void {
    const sheet = computeEffectiveSheet(h, run.blessings);
    const beh = computeBehaviorBar(h);
    const nextXp = getNextLevelXp(h.level);
    const pend = getPendingLevelUps(h);
    const abilities = buildHeroAbilities(h, sheet);
    const prunable = abilities.filter(
      (a) => a.id === 'mace' || a.id === 'thrown_dagger' || a.id === 'sacred_flame',
    );

    host.innerHTML = `
      <div style="display:flex; gap:10px; align-items:center; margin-bottom:8px;">
        <div class="cand-portrait" id="cf-port"></div>
        <div style="flex:1;">
          <div class="title-font" style="font-size:16px;">${h.name} — Lvl ${h.level} ${h.classId.toUpperCase()} (${h.subclassName})</div>
          <div style="font-size:10.5px; color:var(--ink-muted);">
            HP: <strong>${h.currentHp}/${sheet.maxHp}</strong> · AC: <strong>${sheet.ac}</strong> · DC: <strong>${sheet.spellSaveDc}</strong> · XP: <strong>${h.xp}/${nextXp}</strong>${pend > 0 ? ' <strong style="color:#1e6b38;">(Take Long Rest to Level!)</strong>' : ''}
          </div>
        </div>
        <span class="wax-seal ${h.levelUpPoints > 0 ? 'emerald' : 'gold'}">${h.levelUpPoints} PT${h.levelUpPoints === 1 ? '' : 'S'}</span>
      </div>

      <div style="margin-bottom:8px;">
        <div style="font-size:10px; font-weight:700; text-transform:uppercase;">Behavior Tendency Bar</div>
        <div class="behavior-bar">
          <div class="seg-offense" style="width:${beh.offensePct}%"></div>
          <div class="seg-support" style="width:${beh.supportPct}%"></div>
          <div class="seg-defense" style="width:${beh.defensePct}%"></div>
        </div>
        <div class="behavior-legend">
          <span>OFF ${beh.offensePct}%</span>
          <span>SUP ${beh.supportPct}%</span>
          <span>DEF ${beh.defensePct}%</span>
        </div>
      </div>

      <div style="font-size:10px; font-weight:700; text-transform:uppercase; margin-bottom:4px;">
        Spend Level-Up Point: +2 Ability Score (Max 20)
      </div>
      <div class="cf-stat-btns" id="cf-stats"></div>

      <div style="font-size:10px; font-weight:700; text-transform:uppercase; margin:8px 0 4px;">
        Or Spend Level-Up Point: Campfire Feat
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:6px;" id="cf-feats"></div>

      <div style="font-size:10px; font-weight:700; text-transform:uppercase; margin:8px 0 4px;">
        Prune AI Action Table (Free at Campfire)
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:6px;" id="cf-prune"></div>
    `;

    const set = getSpriteSet(h.visualKind);
    const pc = document.createElement('canvas');
    pc.width = 32;
    pc.height = 32;
    pc.className = 'pixelated';
    pc.style.width = '100%';
    pc.style.height = '100%';
    pc.getContext('2d')!.drawImage(set.portrait, 0, 0);
    host.querySelector('#cf-port')?.appendChild(pc);

    // Stat upgrade buttons
    const statHost = host.querySelector('#cf-stats')!;
    const statKeys: AbilityScore[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
    for (const sk of statKeys) {
      const val = h.stats[sk];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `retro-btn ${h.levelUpPoints > 0 && val < 20 ? 'primary' : 'parchment-btn'}`;
      b.disabled = h.levelUpPoints <= 0 || val >= 20;
      b.textContent = `${sk.toUpperCase()} ${val} (+2)`;
      b.addEventListener('click', () => {
        if (spendLevelUpStat(h, sk, run.blessings)) {
          this.audio.play('confirm');
          this.toast.show(`${h.name}: +2 ${sk.toUpperCase()} (now ${h.stats[sk]})!`);
          this.render();
        }
      });
      statHost.appendChild(b);
    }

    // Feat buttons
    const featHost = host.querySelector('#cf-feats')!;
    for (const f of CAMP_FEAT_POOL) {
      const owned = h.campFeats.includes(f.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `retro-btn ${owned ? 'active' : h.levelUpPoints > 0 ? 'primary' : 'parchment-btn'}`;
      b.disabled = owned || h.levelUpPoints <= 0;
      b.textContent = owned ? `✓ ${f.label}` : `${f.label} (1 Pt)`;
      b.dataset.tip = f.summary;
      b.addEventListener('click', () => {
        if (spendLevelUpFeat(h, f.id, run.blessings)) {
          this.audio.play('nat20');
          this.toast.show(`${h.name} mastered ${f.id}!`);
          this.render();
        }
      });
      featHost.appendChild(b);
    }

    // Prune AI buttons
    const pruneHost = host.querySelector('#cf-prune')!;
    if (prunable.length === 0) {
      pruneHost.innerHTML = `<span style="font-size:10px; color:var(--ink-muted);">AI action table is already lean (${h.trimmedAbilityIds.length > 0 ? `Pruned: ${h.trimmedAbilityIds.join(', ')}` : 'no redundant actions'}).</span>`;
    } else {
      for (const ab of prunable) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'retro-btn parchment-btn';
        b.textContent = `Prune ${ab.name}`;
        b.dataset.tip = `Remove ${ab.name} from ${h.name}'s AI decision table so they prioritize stronger actions.`;
        b.addEventListener('click', () => {
          if (pruneHeroAbility(h, ab.id)) {
            this.audio.play('blip');
            this.toast.show(`Pruned ${ab.name} from ${h.name}'s AI table!`);
            this.render();
          }
        });
        pruneHost.appendChild(b);
      }
    }
  }

  public onKey(): boolean {
    return false;
  }

  public update(): void {}

  public exit(): void {
    this.topBar?.dispose();
    this.topBar = null;
    this.root?.remove();
    this.root = null;
  }
}
