import { alignmentLabel } from '../data/alignments.ts';
import { BACKGROUNDS } from '../data/backgrounds.ts';
import type { GearItemDef } from '../data/items.ts';
import { TRAITS } from '../data/traits.ts';
import type { Router, Screen } from '../app/router.ts';
import type { ScreenId } from '../app/stateMachine.ts';
import type { IAudioManager } from '../audio/audioManager.ts';
import type { SceneManager } from '../render/sceneManager.ts';
import { getSpriteSet } from '../render/spriteFactory.ts';
import {
  computeBehaviorBar,
  type HeroCharacter,
} from '../sim/characterGen.ts';
import { SeededRng } from '../sim/dice.ts';
import {
  buyGuildService,
  calculateSeveranceRefund,
  dismissHero,
  generateWaystation,
  getGuildUpgradeCost,
  getRerollCost,
  hireContract,
  rerollWaystation,
  togglePinContract,
  upgradeGuildTier,
  type RunState,
} from '../sim/economy.ts';
import type { ToastUI } from '../ui/toast.ts';
import { TopBarUI } from '../ui/topBar.ts';

export class RecruitmentScreen implements Screen {
  private root: HTMLElement | null = null;
  private topBar: TopBarUI | null = null;
  private rng = new SeededRng(Date.now());
  private pendingContractIdForDismiss: string | null = null;
  private promotionDraft: { hero: HeroCharacter; items: GearItemDef[] } | null = null;

  constructor(
    private readonly uiRoot: HTMLElement,
    private readonly router: Router,
    private readonly sceneManager: SceneManager,
    private readonly audio: IAudioManager,
    private readonly toast: ToastUI,
    private readonly getRunState: () => RunState,
  ) {}

  public enter(_id: ScreenId): void {
    const run = this.getRunState();
    this.rng = new SeededRng(run.seed + run.encountersWon * 131 + 77);

    this.sceneManager.setDiorama('waystation');
    this.audio.startAmbient('fire');
    this.audio.playMusic('waystation');

    if (!run.waystation) {
      generateWaystation(run, this.rng);
    }

    this.topBar = new TopBarUI(this.uiRoot, this.toast, {
      onOpenRoster: () => this.router.openOverlay('ROSTER_DRAWER'),
      onMenu: () => this.router.openOverlay('PAUSE_MODAL'),
    });

    this.root = document.createElement('div');
    this.root.className = 'recruitment-screen';
    this.uiRoot.appendChild(this.root);

    this.syncSprites();
    this.render();
  }

  private syncSprites(): void {
    const run = this.getRunState();
    const heroes = run.waystation?.contracts.map((c) => c.hero) ?? [];
    this.sceneManager.getWaystationDiorama()?.setMercenaries(heroes);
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
    this.audio.play('confirm');

    if (res.promotedHero && res.promotionDraftItems) {
      this.promotionDraft = { hero: res.promotedHero, items: res.promotionDraftItems };
      const tierLabel = res.promotedHero.promotionTier === 1 ? 'SILVER' : 'GOLD';
      this.toast.show(`${res.promotedHero.name} promoted to ${tierLabel}! Choose a Magic Item.`);
    } else if (res.hiredHero) {
      this.toast.show(`Recruited ${res.hiredHero.name} (${res.hiredHero.classId.toUpperCase()})!`);
    }

    this.syncSprites();
    this.render();
  }

  public render(): void {
    if (!this.root) return;
    const run = this.getRunState();
    this.topBar?.syncRun(run, false);
    const ws = run.waystation;
    if (!ws) return;

    this.root.innerHTML = '';

    // Header
    const header = document.createElement('div');
    header.className = 'recruit-header retro-panel';
    const upCost = getGuildUpgradeCost(run.guildTier);
    const rerollCost = getRerollCost(run);

    header.innerHTML = `
      <div style="display:flex; align-items:center; gap:10px;">
        <span class="title-font" style="font-size:15px; color:var(--gold-bright);">Guild Waystation — Recruitment Office</span>
        <span class="badge-pill">GOLD: ${run.gold}G</span>
        <span class="badge-pill">GUILD TIER ${run.guildTier}/5</span>
      </div>
      <div style="display:flex; align-items:center; gap:7px;">
        <button type="button" id="rec-upgrade" class="retro-btn" ${run.guildTier >= 5 || run.gold < upCost ? 'disabled' : ''}>
          ${run.guildTier >= 5 ? 'Max Guild Tier' : `Upgrade Tier (${upCost}G)`}
        </button>
        <button type="button" id="rec-reroll" class="retro-btn" ${run.gold < rerollCost ? 'disabled' : ''}>
          Reroll Board (${rerollCost}G)
        </button>
        <button type="button" id="rec-leave" class="retro-btn primary">Leave Waystation → Next Fight</button>
      </div>
    `;

    header.querySelector('#rec-upgrade')?.addEventListener('click', () => {
      if (upgradeGuildTier(run)) {
        this.audio.play('confirm');
        this.toast.show(`Guild Tier upgraded to Tier ${run.guildTier}!`);
        this.render();
      }
    });
    header.querySelector('#rec-reroll')?.addEventListener('click', () => {
      if (rerollWaystation(run, this.rng)) {
        this.audio.play('dice');
        this.syncSprites();
        this.render();
      }
    });
    header.querySelector('#rec-leave')?.addEventListener('click', () => {
      run.waystation = null; // refresh next time waystation is visited
      this.audio.play('confirm');
      this.router.goTo('STAGING');
    });
    this.root.appendChild(header);

    // Main Split: Left 70% Contracts | Right 30% Services
    const split = document.createElement('div');
    split.className = 'recruit-main-split';

    const contractsCol = document.createElement('div');
    contractsCol.className = 'recruit-contracts-grid';

    const rosterClasses = new Set(
      [...run.activeParty, ...run.bench]
        .filter((h) => h.promotionTier < 2)
        .map((h) => h.classId),
    );

    ws.contracts.forEach((c, idx) => {
      const h = c.hero;
      const isPromo = rosterClasses.has(h.classId);
      const beh = computeBehaviorBar(h);
      const bg = BACKGROUNDS[h.background];
      const trait = TRAITS[h.trait];

      const card = document.createElement('div');
      card.className = 'candidate-card parchment';
      card.addEventListener('mouseenter', () => {
        this.sceneManager.getWaystationDiorama()?.highlightMercenary(idx);
      });
      card.addEventListener('mouseleave', () => {
        this.sceneManager.getWaystationDiorama()?.highlightMercenary(null);
      });

      card.innerHTML = `
        <div class="cand-head">
          <div class="cand-portrait"></div>
          <div style="flex:1; min-width:0;">
            <div class="title-font" style="font-size:12.5px; color:#3a1f0d;">
              ${h.name} · Lvl ${h.level} ${h.classId.toUpperCase()}
              ${isPromo ? '<span class="promo-badge">PROMOTE!</span>' : ''}
            </div>
            <div style="font-size:9.5px; color:var(--ink-muted);">${h.raceName} · ${alignmentLabel(h.alignment)}</div>
          </div>
          <span class="wax-seal">${c.costGold}G</span>
        </div>
        <div style="font-size:10px;">
          <strong>HP:</strong> ${h.maxHp} · <strong>AC:</strong> ${h.baseAc} · <strong>Trait:</strong> <span data-kw="${h.trait}">${trait.name}</span>
        </div>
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
          <button type="button" class="retro-btn ${c.pinned ? 'active' : 'parchment-btn'}" data-pin style="flex:1;">
            ${c.pinned ? 'Pinned' : 'Pin'}
          </button>
          <button type="button" class="retro-btn primary" data-hire style="flex:2;" ${run.gold < c.costGold ? 'disabled' : ''}>
            ${isPromo ? `Promote (${c.costGold}G)` : `Hire (${c.costGold}G)`}
          </button>
        </div>
      `;

      const pHost = card.querySelector('.cand-portrait')!;
      const set = getSpriteSet(h.visualKind);
      const pc = document.createElement('canvas');
      pc.width = 32;
      pc.height = 32;
      pc.className = 'pixelated';
      pc.style.width = '100%';
      pc.style.height = '100%';
      pc.getContext('2d')!.drawImage(set.portrait, 0, 0);
      pHost.appendChild(pc);

      card.querySelector('[data-pin]')?.addEventListener('click', () => {
        togglePinContract(run, c.id);
        this.audio.play('blip');
        this.render();
      });
      card.querySelector('[data-hire]')?.addEventListener('click', () => this.attemptHire(c.id));
      contractsCol.appendChild(card);
    });

    // Right 30%: Guild Services
    const servicesCol = document.createElement('div');
    servicesCol.className = 'recruit-services-col parchment';
    servicesCol.innerHTML = `<div class="title-font" style="font-size:14px; border-bottom:1px solid #6b4e33; padding-bottom:4px;">Guild Services &amp; Inn</div>`;

    for (const srv of ws.services) {
      const box = document.createElement('div');
      box.className = 'service-card';
      box.innerHTML = `
        <div style="display:flex; justify-content:space-between; font-weight:700; font-size:11px;">
          <span>${srv.name}</span>
          <span>${srv.costGold}G</span>
        </div>
        <div style="font-size:10px; color:var(--ink-muted);">${srv.description}</div>
        <button type="button" class="retro-btn parchment-btn" ${srv.purchased || run.gold < srv.costGold ? 'disabled' : ''}>
          ${srv.purchased ? 'Purchased' : `Buy (${srv.costGold}G)`}
        </button>
      `;
      box.querySelector('button')?.addEventListener('click', () => {
        const res = buyGuildService(run, srv.id);
        this.toast.show(res.msg);
        if (res.ok) this.audio.play('confirm');
        this.render();
      });
      servicesCol.appendChild(box);
    }

    split.append(contractsCol, servicesCol);
    this.root.appendChild(split);

    // Bottom Dock: Active (4) + Bench (2) with Dismiss (+50%G & zero-loss gear strip)
    const bottom = document.createElement('div');
    bottom.className = 'recruit-bottom-dock retro-panel';

    const rosterRow = document.createElement('div');
    rosterRow.className = 'roster-mini-row';
    const allRoster: Array<{ hero: HeroCharacter; zone: string }> = [
      ...run.activeParty.map((hero) => ({ hero, zone: 'ACTIVE' })),
      ...run.bench.map((hero) => ({ hero, zone: 'BENCH' })),
    ];
    const canDismiss = allRoster.length > 1;

    for (const { hero, zone } of allRoster) {
      const tierTag = hero.promotionTier === 2 ? 'GOLD' : hero.promotionTier === 1 ? 'SILVER' : 'BRONZE';
      const refund = calculateSeveranceRefund(hero);
      const card = document.createElement('div');
      card.className = 'roster-mini-card';
      card.innerHTML = `
        <div style="display:flex; justify-content:space-between;">
          <strong>${hero.name} (${hero.classId.toUpperCase()})</strong>
          <span style="color:var(--gold);">${zone}</span>
        </div>
        <div style="font-size:9px; color:#b7c6e6;">Lvl ${hero.level} · ${tierTag} · HP ${hero.currentHp}/${hero.maxHp}</div>
        <button type="button" class="retro-btn" style="padding:2px 5px; font-size:9px;" ${!canDismiss ? 'disabled' : ''}>
          Dismiss (+${refund}G)
        </button>
      `;
      card.querySelector('button')?.addEventListener('click', () => {
        const res = dismissHero(run, hero.id);
        if (res.ok) {
          this.audio.play('confirm');
          this.toast.show(
            `Dismissed ${hero.name} (+${res.refund}G, ${res.strippedCount} gear returned to Pack).`,
          );
          this.render();
        }
      });
      rosterRow.appendChild(card);
    }

    const gearBtn = document.createElement('button');
    gearBtn.className = 'retro-btn';
    gearBtn.textContent = 'Roster & Pack (I)';
    gearBtn.addEventListener('click', () => this.router.openOverlay('ROSTER_DRAWER'));

    bottom.append(rosterRow, gearBtn);
    this.root.appendChild(bottom);

    // Full-Roster 6/6 Dismiss Prompt Modal
    if (this.pendingContractIdForDismiss) {
      const backdrop = document.createElement('div');
      backdrop.className = 'center-modal-backdrop';
      const modal = document.createElement('div');
      modal.className = 'parchment-card parchment';
      modal.innerHTML = `
        <h2 class="title-font">Roster Full (6/6) — Dismiss a Hero?</h2>
        <p style="font-size:11px;">All 4 Active and 2 Bench slots are occupied. Choose a hero to dismiss (all equipped gear returns automatically to Party Pack + 50% Gold refund):</p>
        <div id="dismiss-list" style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin:10px 0;"></div>
        <div style="display:flex; justify-content:flex-end;">
          <button type="button" id="dis-cancel" class="retro-btn parchment-btn">Cancel</button>
        </div>
      `;
      const list = modal.querySelector('#dismiss-list')!;
      for (const { hero, zone } of allRoster) {
        const refund = calculateSeveranceRefund(hero);
        const b = document.createElement('button');
        b.className = 'retro-btn parchment-btn';
        b.textContent = `[${zone}] ${hero.name} Lvl ${hero.level} ${hero.classId.toUpperCase()} (+${refund}G)`;
        b.addEventListener('click', () => {
          this.attemptHire(this.pendingContractIdForDismiss!, hero.id);
        });
        list.appendChild(b);
      }
      modal.querySelector('#dis-cancel')?.addEventListener('click', () => {
        this.pendingContractIdForDismiss = null;
        this.render();
      });
      backdrop.appendChild(modal);
      this.root.appendChild(backdrop);
    }

    // 1-of-3 Guild Promotion Magic Item Draft Modal
    if (this.promotionDraft) {
      const { hero, items } = this.promotionDraft;
      const backdrop = document.createElement('div');
      backdrop.className = 'center-modal-backdrop';
      const modal = document.createElement('div');
      modal.className = 'parchment-card parchment';
      modal.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <h2 class="title-font">${hero.name} Promoted!</h2>
          <span class="wax-seal">${hero.promotionTier === 1 ? 'SILVER TIER' : 'GOLD TIER'}</span>
        </div>
        <p style="font-size:11px;">Gained Feat: <strong>${hero.promotionFeats[hero.promotionFeats.length - 1]}</strong>! Choose 1 of 3 Magic Items for your Party Pack:</p>
        <div id="promo-items" style="display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin-top:10px;"></div>
      `;
      const gridEl = modal.querySelector('#promo-items')!;
      for (const item of items) {
        const profOk = !item.proficiencyReq || hero.proficiencies.includes(item.proficiencyReq);
        const card = document.createElement('div');
        card.className = 'service-card';
        card.innerHTML = `
          <div style="font-weight:700; font-size:11px;">${item.name}</div>
          <div style="font-size:9px; text-transform:uppercase; color:var(--stat-gold);">${item.rarity} · ${item.slot}</div>
          <div style="font-size:10px;">${item.summary}</div>
          <div style="font-size:9.5px; color:${profOk ? '#2b8a3e' : 'var(--crimson)'};">
            ${profOk ? '✓ Proficient' : '⚠ Missing Proficiency'}
          </div>
          <button type="button" class="retro-btn primary">Claim Item</button>
        `;
        card.querySelector('button')?.addEventListener('click', () => {
          run.partyPack.push(item);
          this.promotionDraft = null;
          this.audio.play('confirm');
          this.toast.show(`Added ${item.name} to Party Pack!`);
          this.render();
        });
        gridEl.appendChild(card);
      }
      backdrop.appendChild(modal);
      this.root.appendChild(backdrop);
    }
  }

  public onKey(e: KeyboardEvent): boolean {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (this.pendingContractIdForDismiss) {
        this.pendingContractIdForDismiss = null;
        this.render();
        return true;
      }
      return false;
    }
    return false;
  }

  public update(): void {}

  public exit(): void {
    this.audio.playMusic('none');
    this.topBar?.dispose();
    this.topBar = null;
    this.root?.remove();
    this.root = null;
  }
}
