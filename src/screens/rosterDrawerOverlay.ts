import { alignmentLabel, alignmentSummary } from '../data/alignments.ts';
import { BACKGROUNDS } from '../data/backgrounds.ts';
import { BLESSINGS } from '../data/blessings.ts';
import type { ConsumableDef, GearItemDef } from '../data/items.ts';
import { TRAITS } from '../data/traits.ts';
import type { Overlay, Router } from '../app/router.ts';
import type { IAudioManager } from '../audio/audioManager.ts';
import { getSpriteSet } from '../render/spriteFactory.ts';
import { previewActionOdds } from '../sim/ai.ts';
import {
  ALL_SUBCLASSES,
  CLASS_SPECS,
  computeBehaviorBar,
  computeEffectiveSheet,
  getHeroSubclassLabel,
  getNextLevelXp,
  getPendingLevelUps,
  getSubclassAnomalyNote,
  heroToCombatUnit,
  swapStarterClassAndSubclass,
  type CoreClassId,
  type HeroCharacter,
} from '../sim/characterGen.ts';
import { SeededRng } from '../sim/dice.ts';
import {
  assignConsumableToHeroBelt,
  equipFromPack,
  stripAllGear,
  swapActiveBench,
  unequipHeroBeltConsumable,
  unequipToPack,
  useConsumable,
  type RunState,
} from '../sim/economy.ts';
import type { ToastUI } from '../ui/toast.ts';

type DrawerTab = 'roster' | 'items';

const ALL_CLASS_IDS: CoreClassId[] = Object.keys(CLASS_SPECS) as CoreClassId[];

function subclassBadgeHtml(h: HeroCharacter): string {
  if (h.subclassOrigin === 'unbound' || !h.subclassName) {
    return `<span class="sub-badge sub-badge-unbound" title="Pure base class with no subclass features.">UNBOUND (NO SUBCLASS)</span>`;
  }
  if (h.subclassOrigin === 'cross_class') {
    const src = h.subclassSourceClass ? h.subclassSourceClass.toUpperCase() : 'ANOMALY';
    return `<span class="sub-badge sub-badge-anomaly" title="${getSubclassAnomalyNote(h) ?? 'Cross-class wildcard subclass anomaly.'}">⚡ ANOMALY: ${h.subclassName} (${src})</span>`;
  }
  return `<span class="sub-badge sub-badge-matching">${h.subclassName}</span>`;
}

/** Custom crisp SVG item icons for square inventory boxes */
function itemIconSvg(item: GearItemDef | null, fallbackSlot?: 'weapon' | 'armor' | 'attunement'): string {
  const id = item?.id.toLowerCase() ?? '';
  const slot = item?.slot ?? fallbackSlot ?? 'attunement';

  if (id.includes('bow') || id.includes('crossbow') || id.includes('quiver')) {
    return `<svg viewBox="0 0 24 24" class="inv-icon-svg"><path d="M6 18C6 10 10 6 18 6M6 18L18 6M15 6h3v3M4 20l4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg>`;
  }
  if (id.includes('staff') || id.includes('wand') || id.includes('grimoire')) {
    return `<svg viewBox="0 0 24 24" class="inv-icon-svg"><path d="M5 19L16 8M15 5l4 4M18 4l2 2" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" fill="none"/><circle cx="17.5" cy="6.5" r="2.2" fill="currentColor"/></svg>`;
  }
  if (slot === 'weapon' || id.includes('sword') || id.includes('blade') || id.includes('scythe') || id.includes('axe') || id.includes('dagger') || id.includes('mace')) {
    return `<svg viewBox="0 0 24 24" class="inv-icon-svg"><path d="M19 5l-9 9m-2-2l4 4m-5 1l-3 3m11-15h4v4" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`;
  }
  if (id.includes('shield') || id.includes('aegis')) {
    return `<svg viewBox="0 0 24 24" class="inv-icon-svg"><path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z" stroke="currentColor" stroke-width="2" fill="none"/></svg>`;
  }
  if (slot === 'armor' || id.includes('mail') || id.includes('plate') || id.includes('leather')) {
    return `<svg viewBox="0 0 24 24" class="inv-icon-svg"><path d="M8 4l4 2 4-2 3 4-2 3v9H7v-9L5 8l3-4z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" fill="none"/></svg>`;
  }
  if (id.includes('cloak') || id.includes('cape') || id.includes('mantle')) {
    return `<svg viewBox="0 0 24 24" class="inv-icon-svg"><path d="M8 5h8l3 15H5L8 5zm4 0v5" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" fill="none"/></svg>`;
  }
  if (id.includes('boots') || id.includes('greaves')) {
    return `<svg viewBox="0 0 24 24" class="inv-icon-svg"><path d="M8 4h5v9l4 2v4H7V4h1z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" fill="none"/></svg>`;
  }
  if (id.includes('ring')) {
    return `<svg viewBox="0 0 24 24" class="inv-icon-svg"><circle cx="12" cy="14" r="5.5" stroke="currentColor" stroke-width="2.1" fill="none"/><path d="M9.5 8.5L12 5l2.5 3.5" stroke="currentColor" stroke-width="1.9" fill="none"/></svg>`;
  }
  if (id.includes('amulet') || id.includes('periapt') || id.includes('talisman') || id.includes('astrolabe')) {
    return `<svg viewBox="0 0 24 24" class="inv-icon-svg"><path d="M7 4c0 4 2.2 6 5 6s5-2 5-6" stroke="currentColor" stroke-width="1.8" fill="none"/><polygon points="12,10 16,15 12,20 8,15" stroke="currentColor" stroke-width="1.9" fill="none"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" class="inv-icon-svg"><polygon points="12,3 19,9 12,21 5,9" stroke="currentColor" stroke-width="1.9" fill="none"/><path d="M5 9h14" stroke="currentColor" stroke-width="1.6"/></svg>`;
}

function consumableIconSvg(item: ConsumableDef): string {
  const id = item.id.toLowerCase();
  if (id.includes('scroll')) {
    return `<svg viewBox="0 0 24 24" class="inv-icon-svg"><rect x="6" y="4" width="12" height="16" rx="2" stroke="currentColor" stroke-width="1.9" fill="none"/><path d="M9 9h6M9 13h6M9 17h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`;
  }
  if (id.includes('oil') || id.includes('flask')) {
    return `<svg viewBox="0 0 24 24" class="inv-icon-svg"><path d="M10 3h4v4l4 5a5.5 5.5 0 01-4.5 9h-3A5.5 5.5 0 016 12l4-5V3z" stroke="currentColor" stroke-width="1.9" fill="none"/><path d="M7.5 14h9" stroke="currentColor" stroke-width="1.8"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" class="inv-icon-svg"><path d="M10 3h4v3.5l4.2 5.2A5 5 0 0114.3 20H9.7a5 5 0 01-3.9-8.3L10 6.5V3z" stroke="currentColor" stroke-width="1.9" fill="none"/><path d="M8.5 14.5h7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
}

export class RosterDrawerOverlay implements Overlay {
  private el: HTMLElement | null = null;
  private selectedHeroId: string | null = null;
  private draggedPackIdx: number | null = null;
  private activeTab: DrawerTab = 'roster';

  constructor(
    private readonly uiRoot: HTMLElement,
    private readonly router: Router,
    private readonly audio: IAudioManager,
    private readonly toast: ToastUI,
    private readonly getRunState: () => RunState,
    private readonly onRosterChanged: () => void,
  ) {}

  public open(initialTab?: DrawerTab): void {
    if (initialTab) this.activeTab = initialTab;
    if (this.el) {
      this.render();
      return;
    }
    const run = this.getRunState();
    const all = [...run.activeParty, ...run.bench];
    if (!this.selectedHeroId || !all.some((h) => h.id === this.selectedHeroId)) {
      this.selectedHeroId = all[0]?.id ?? null;
    }

    const backdrop = document.createElement('div');
    backdrop.className = 'roster-backdrop-wrap';
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) this.router.closeOverlay();
    });

    const book = document.createElement('div');
    book.className = 'roster-book parchment';
    backdrop.appendChild(book);

    this.uiRoot.appendChild(backdrop);
    this.el = backdrop;
    this.render();
  }

  private statHtml(label: string, val: number): string {
    const cls = val >= 16 ? 'stat-high' : val <= 8 ? 'stat-low' : '';
    return `<span class="${cls}">${label}: ${val}</span>`;
  }

  private render(): void {
    if (!this.el) return;
    const book = this.el.querySelector('.roster-book')!;
    const run = this.getRunState();
    const all: Array<{ hero: HeroCharacter; zone: 'ACTIVE' | 'BENCH'; index: number }> = [
      ...run.activeParty.map((hero, index) => ({ hero, zone: 'ACTIVE' as const, index })),
      ...run.bench.map((hero, index) => ({ hero, zone: 'BENCH' as const, index })),
    ];
    const selected = all.find((x) => x.hero.id === this.selectedHeroId) ?? all[0];
    if (!selected) return;
    this.selectedHeroId = selected.hero.id;

    const h = selected.hero;
    const inCombat = this.router.machine.current === 'COMBAT';
    const beltUsed = run.consumableBelt.filter(Boolean).length;

    const blessBarHtml =
      run.blessings.length > 0
        ? `<div class="sheet-blessings-strip">${run.blessings
            .map((bid) => {
              const b = BLESSINGS[bid];
              return `<span class="sheet-blessing-chip" style="border-color:${b.accent};" title="${b.summary}"><strong>${b.sigil} ${b.name}:</strong> ${b.summary}</span>`;
            })
            .join('')}</div>`
        : '';

    book.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; border-bottom:2px solid #5a3c24; padding-bottom:8px; margin-bottom:8px; flex-wrap:wrap;">
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <h2 class="title-font" style="margin:0; font-size:20px;">Roster &amp; Inventory</h2>
          <div class="roster-mode-tabs">
            <button type="button" data-dtab="roster" class="plaque-btn ${this.activeTab === 'roster' ? 'selected' : ''}" style="padding:4px 11px; font-size:11.5px;">
              ⚔ Hero Sheet &amp; Gear
            </button>
            <button type="button" data-dtab="items" class="plaque-btn ${this.activeTab === 'items' ? 'selected' : ''}" style="padding:4px 11px; font-size:11.5px;">
              🎒 Items &amp; Quick-Belts (${beltUsed}/4 Pouch · ${run.partyPack.length} Pack)
            </button>
          </div>
        </div>
        <div style="display:flex; gap:8px; align-items:center;">
          <span class="wax-seal gold">${run.gold} GOLD</span>
          <button type="button" id="rd-close" class="retro-btn parchment-btn">Close (Esc / I)</button>
        </div>
      </div>
      ${blessBarHtml}
      <div class="roster-tabs" id="rd-tabs"></div>
      <div id="rd-content" class="roster-scroll-body"></div>
    `;

    book.querySelector('#rd-close')?.addEventListener('click', () => this.router.closeOverlay());
    book.querySelectorAll<HTMLButtonElement>('[data-dtab]').forEach((b) => {
      b.addEventListener('click', () => {
        this.activeTab = b.dataset.dtab as DrawerTab;
        this.audio.play('blip');
        this.render();
      });
    });

    const tabsEl = book.querySelector('#rd-tabs')!;
    for (const item of all) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `retro-btn ${item.hero.id === h.id ? 'active' : 'parchment-btn'}`;
      const pend = getPendingLevelUps(item.hero);
      const crown = item.hero.isLegendary ? '👑 ' : '';
      b.textContent = `[${item.zone === 'ACTIVE' ? `A${item.index + 1}` : `B${item.index + 1}`}] ${crown}${item.hero.name} L${item.hero.level} (${item.hero.currentHp}/${item.hero.maxHp})${pend > 0 ? ' ★' : ''}`;
      b.addEventListener('click', () => {
        this.selectedHeroId = item.hero.id;
        this.audio.play('blip');
        this.render();
      });
      tabsEl.appendChild(b);
    }

    const contentHost = book.querySelector<HTMLElement>('#rd-content')!;
    if (this.activeTab === 'roster') {
      this.renderHeroSheetTab(contentHost, run, selected, inCombat);
    } else {
      this.renderItemsTab(contentHost, run, h, inCombat);
    }
  }

  private renderHeroSheetTab(
    host: HTMLElement,
    run: RunState,
    selected: { hero: HeroCharacter; zone: 'ACTIVE' | 'BENCH'; index: number },
    inCombat: boolean,
  ): void {
    const h = selected.hero;
    const sheet = computeEffectiveSheet(h, run.blessings);
    const beh = computeBehaviorBar(h);
    const unitPreview = heroToCombatUnit(h, { x: 20, y: 0 }, 0, run.blessings);
    const odds = previewActionOdds(unitPreview, [unitPreview], [], run.resourceStance);
    const bg = BACKGROUNDS[h.background];
    const trait = TRAITS[h.trait];
    const nextXp = getNextLevelXp(h.level);
    const pendLvls = getPendingLevelUps(h);
    const anomalyNote = getSubclassAnomalyNote(h);

    const panes = document.createElement('div');
    panes.className = 'roster-panes';
    const left = document.createElement('div');
    left.className = 'roster-pane';
    const right = document.createElement('div');
    right.className = 'roster-pane';

    const oddsRows = odds.action
      .slice(0, 4)
      .map(
        (o) => `
        <div class="odds-row">
          <span style="min-width:105px;">${o.abilityName}</span>
          <div class="odds-bar-track"><div class="odds-bar-fill" style="width:${o.pct}%"></div></div>
          <span style="min-width:30px; text-align:right; font-weight:700;">${o.pct}%</span>
        </div>`,
      )
      .join('');

    const canSwapPreFight1 = !inCombat && !run.firstCombatStarted && !h.subclassSwapUsed;

    // Persistent Spell Slots & Class Charges summary
    const slotBadges: string[] = [];
    for (const lvl of [1, 2, 3, 4, 5, 6] as const) {
      const pool = unitPreview.slots[lvl];
      if (pool && pool.max > 0) {
        slotBadges.push(`<span class="resource-chip">L${lvl}: ${pool.cur}/${pool.max}</span>`);
      }
    }
    const chargeBadges: string[] = [];
    if (h.classCharges) {
      for (const [key, pool] of Object.entries(h.classCharges)) {
        chargeBadges.push(
          `<span class="resource-chip charge">${pool.label ?? key}: ${pool.cur}/${pool.max} (${pool.restType === 'short' ? 'SR' : 'LR'})</span>`,
        );
      }
    }

    const legBannerHtml = h.isLegendary
      ? `<div class="legendary-card-glow" style="padding:6px 8px; border-radius:4px; margin-bottom:4px;">
           <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
             <span class="wax-seal gold">👑 LEGENDARY CHAMPION</span>
             <strong style="font-size:11px; color:#5a3300;">${h.epithet ?? ''}</strong>
           </div>
           ${h.signatureQuirk ? `<div style="font-size:10px; color:#3d2400; margin-top:2px;"><em>Quirk:</em> ${h.signatureQuirk}</div>` : ''}
           ${h.bonusFeat ? `<div style="font-size:10px; font-weight:700; color:#6d4400; margin-top:2px;">★ Bonus Legendary Feat: ${h.bonusFeat}</div>` : ''}
         </div>`
      : '';

    left.innerHTML = `
      ${legBannerHtml}
      <div class="cand-head">
        <div class="cand-portrait" id="rd-portrait"></div>
        <div style="flex:1; min-width:0;">
          <div class="title-font" style="font-size:16px;">${h.name} — Lvl ${h.level} ${h.classId.toUpperCase()}</div>
          <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap; margin-top:2px;">
            <span style="font-size:10.5px; color:var(--ink-muted);">${h.raceName}</span>
            ${subclassBadgeHtml(h)}
            ${h.fightingStyle ? `<span style="font-size:10px; color:var(--ink-muted);">· ${h.fightingStyle}</span>` : ''}
          </div>
          <div style="font-size:10px; color:var(--ink-muted); margin-top:2px;">
            XP ${h.xp}/${nextXp}${pendLvls > 0 ? ' · <strong style="color:#1e6b38;">READY TO LEVEL IN TOWN!</strong>' : ''}
          </div>
        </div>
      </div>
      ${anomalyNote ? `<div style="font-size:10px; color:#8b2c0b; background:rgba(217,119,6,0.12); border:1px solid rgba(180,83,9,0.4); border-radius:4px; padding:4px 7px;">⚡ ${anomalyNote}</div>` : ''}
      ${
        canSwapPreFight1
          ? `<div class="subclass-swap-box">
              <div style="font-size:10px; font-weight:700; color:#8b1e1e; margin-bottom:4px;">★ One-Time Free Pre-Fight-1 Class &amp; Subclass Swap:</div>
              <div style="display:flex; flex-wrap:wrap; gap:5px; align-items:center;">
                <select id="rd-swap-class" class="retro-select" style="font-size:10.5px;">
                  ${ALL_CLASS_IDS.map((cid) => `<option value="${cid}" ${cid === h.classId ? 'selected' : ''}>${cid.toUpperCase()}</option>`).join('')}
                </select>
                <select id="rd-swap-sub" class="retro-select" style="font-size:10.5px; max-width:200px;">
                  <option value="__UNBOUND__" ${h.subclassName === null ? 'selected' : ''}>Unbound (No Subclass)</option>
                  ${ALL_SUBCLASSES.map(
                    (sc) =>
                      `<option value="${sc.name}" ${sc.name === h.subclassName ? 'selected' : ''}>${sc.name} (${sc.ownerClass.toUpperCase()})</option>`,
                  ).join('')}
                </select>
                <button type="button" id="rd-apply-swap" class="retro-btn primary" style="font-size:10px; padding:3px 8px;">Apply Free Swap</button>
              </div>
            </div>`
          : ''
      }
      <div style="font-size:11px;">
        <strong>HP:</strong> ${h.currentHp}/${sheet.maxHp} · <strong>AC:</strong> ${sheet.ac} · <strong>SPD:</strong> ${unitPreview.speedFt} ft · <strong>Prof:</strong> +${sheet.profBonus} · <strong>DC:</strong> ${sheet.spellSaveDc}
      </div>
      ${
        slotBadges.length > 0 || chargeBadges.length > 0
          ? `<div style="display:flex; flex-wrap:wrap; gap:4px; align-items:center;">
               ${slotBadges.join('')}
               ${chargeBadges.join('')}
             </div>`
          : ''
      }
      <div class="stat-grid-6" style="font-size:11px;">
        ${this.statHtml('STR', sheet.stats.str)}
        ${this.statHtml('DEX', sheet.stats.dex)}
        ${this.statHtml('CON', sheet.stats.con)}
        ${this.statHtml('INT', sheet.stats.int)}
        ${this.statHtml('WIS', sheet.stats.wis)}
        ${this.statHtml('CHA', sheet.stats.cha)}
      </div>
      <div style="font-size:10.5px;">
        <strong>Alignment:</strong> <span title="${alignmentSummary(h.alignment)}">${alignmentLabel(h.alignment)}</span> · <strong>AI Bias:</strong> ${h.aiBias.toUpperCase()}<br/>
        <strong>Background:</strong> ${bg.name} — ${bg.summary}<br/>
        <strong>Trait:</strong> <span data-kw="${h.trait}" style="text-decoration:underline dotted; cursor:help;">${trait.name}</span> — ${trait.summary}<br/>
        <strong>Proficiencies:</strong> ${h.proficiencies.map((p) => p.replace('_', ' ')).join(', ')}
        ${h.campFeats.length ? `<br/><strong>Feats:</strong> ${h.campFeats.join(', ')}` : ''}
      </div>
      <div>
        <div style="font-size:10px; font-weight:700; text-transform:uppercase;">Behavior Tendency Bar</div>
        <div class="behavior-bar">
          <div class="seg-offense" style="width:${beh.offensePct}%"></div>
          <div class="seg-support" style="width:${beh.supportPct}%"></div>
          <div class="seg-defense" style="width:${beh.defensePct}%"></div>
        </div>
        <div class="behavior-legend">
          <span>OFFENSE ${beh.offensePct}%</span>
          <span>SUPPORT ${beh.supportPct}%</span>
          <span>DEFENSE ${beh.defensePct}%</span>
        </div>
      </div>
      <div>
        <div style="font-size:10px; font-weight:700; text-transform:uppercase;">Live AI Action Weights (${run.resourceStance.toUpperCase()})</div>
        ${oddsRows || '<div style="font-size:10px;">Weapon Attack 100%</div>'}
      </div>
    `;

    left.querySelector('#rd-apply-swap')?.addEventListener('click', () => {
      const nextClass = (left.querySelector<HTMLSelectElement>('#rd-swap-class')?.value ?? h.classId) as CoreClassId;
      const rawSub = left.querySelector<HTMLSelectElement>('#rd-swap-sub')?.value ?? '__UNBOUND__';
      const nextSub = rawSub === '__UNBOUND__' ? null : rawSub;
      if (swapStarterClassAndSubclass(h, nextClass, nextSub, run.blessings)) {
        this.audio.play('nat20');
        this.toast.show(`${h.name} swapped to ${nextClass.toUpperCase()} · ${getHeroSubclassLabel(h)}!`);
        this.onRosterChanged();
        this.render();
      }
    });

    const set = getSpriteSet(h.visualKind);
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 32;
    pCanvas.height = 32;
    pCanvas.className = 'pixelated';
    pCanvas.style.width = '100%';
    pCanvas.style.height = '100%';
    pCanvas.getContext('2d')!.drawImage(set.portrait, 0, 0);
    left.querySelector('#rd-portrait')?.appendChild(pCanvas);

    if (!inCombat && run.bench.length > 0) {
      const swapWrap = document.createElement('div');
      swapWrap.style.marginTop = '4px';
      if (selected.zone === 'ACTIVE') {
        run.bench.forEach((bHero, bIdx) => {
          const sb = document.createElement('button');
          sb.type = 'button';
          sb.className = 'retro-btn parchment-btn';
          sb.style.marginRight = '6px';
          sb.textContent = `Swap w/ Bench: ${bHero.name}`;
          sb.addEventListener('click', () => {
            swapActiveBench(run, selected.index, bIdx);
            this.audio.play('confirm');
            this.onRosterChanged();
            this.render();
          });
          swapWrap.appendChild(sb);
        });
      } else {
        run.activeParty.forEach((aHero, aIdx) => {
          const sb = document.createElement('button');
          sb.type = 'button';
          sb.className = 'retro-btn parchment-btn';
          sb.style.marginRight = '4px';
          sb.style.marginBottom = '4px';
          sb.textContent = `Move to Active #${aIdx + 1} (${aHero.name})`;
          sb.addEventListener('click', () => {
            swapActiveBench(run, aIdx, selected.index);
            this.audio.play('confirm');
            this.onRosterChanged();
            this.render();
          });
          swapWrap.appendChild(sb);
        });
      }
      left.appendChild(swapWrap);
    }

    // Right Pane: Equipped Gear + Hero 2-Slot Quick-Belt + Party Pack
    if (sheet.proficiencyWarnings.length > 0) {
      const warn = document.createElement('div');
      warn.className = 'prof-warning';
      warn.textContent = `⚠ ${sheet.proficiencyWarnings.join(' | ')}`;
      right.appendChild(warn);
    }

    const eqHdr = document.createElement('div');
    eqHdr.style.display = 'flex';
    eqHdr.style.justifyContent = 'space-between';
    eqHdr.style.alignItems = 'center';
    eqHdr.innerHTML = `<span class="folio-section-label">Equipped Gear (Click to Unequip)</span>`;

    const stripBtn = document.createElement('button');
    stripBtn.type = 'button';
    stripBtn.className = 'retro-btn parchment-btn';
    stripBtn.textContent = 'Strip All';
    stripBtn.disabled = inCombat;
    stripBtn.addEventListener('click', () => {
      const n = stripAllGear(h, run.partyPack);
      this.audio.play('equip');
      this.toast.show(`Returned ${n} item(s) to Party Pack.`);
      this.onRosterChanged();
      this.render();
    });
    eqHdr.appendChild(stripBtn);
    right.appendChild(eqHdr);

    const equipSquares = document.createElement('div');
    equipSquares.className = 'equip-square-row';

    const makeEquipSquare = (
      label: string,
      slotType: 'weapon' | 'armor' | 'attunement',
      item: HeroCharacter['equipment']['weapon'],
      attuneIdx?: number,
    ) => {
      const box = document.createElement('div');
      box.className = `inv-square-tile equip-slot ${item ? `filled rarity-${item.rarity}` : 'empty'}`;
      box.dataset.tip = item
        ? `${item.name} (${item.rarity.toUpperCase()} ${label}): ${item.summary} — Click to unequip`
        : `${label} Slot (Empty) — Drag or click gear from Items to equip`;
      box.innerHTML = `
        <div class="inv-square-icon">${itemIconSvg(item, slotType)}</div>
        <div class="inv-square-tag">${label}</div>
        ${item ? `<div class="inv-square-name">${item.name}</div>` : `<div class="inv-square-empty">Empty</div>`}
      `;
      box.addEventListener('click', () => {
        if (inCombat || !item) return;
        if (unequipToPack(run, h.id, slotType, attuneIdx)) {
          this.audio.play('equip');
          this.onRosterChanged();
          this.render();
        }
      });
      box.addEventListener('dragover', (e) => {
        if (inCombat) return;
        e.preventDefault();
        box.classList.add('drag-over');
      });
      box.addEventListener('dragleave', () => box.classList.remove('drag-over'));
      box.addEventListener('drop', (e) => {
        e.preventDefault();
        box.classList.remove('drag-over');
        if (inCombat || this.draggedPackIdx === null) return;
        const pItem = run.partyPack[this.draggedPackIdx];
        if (!pItem || pItem.slot !== slotType) {
          this.toast.show(`Item must go in ${pItem?.slot ?? ''} slot.`);
          return;
        }
        const res = equipFromPack(run, h.id, this.draggedPackIdx, attuneIdx);
        this.draggedPackIdx = null;
        if (res.ok) {
          this.audio.play('equip');
          if (res.warning) this.toast.show(`⚠ ${res.warning}`);
          this.onRosterChanged();
          this.render();
        }
      });
      return box;
    };

    equipSquares.append(
      makeEquipSquare('WPN', 'weapon', h.equipment.weapon),
      makeEquipSquare('ARM', 'armor', h.equipment.armor),
      makeEquipSquare('ATT 1', 'attunement', h.equipment.attunement[0] ?? null, 0),
      makeEquipSquare('ATT 2', 'attunement', h.equipment.attunement[1] ?? null, 1),
      makeEquipSquare('ATT 3', 'attunement', h.equipment.attunement[2] ?? null, 2),
    );
    if (sheet.maxAttunementSlots >= 4) {
      equipSquares.append(
        makeEquipSquare('ATT 4', 'attunement', h.equipment.attunement[3] ?? null, 3),
      );
    }
    right.appendChild(equipSquares);

    // Hero 2-Slot Combat Quick-Belt
    if (!h.quickBelt) h.quickBelt = [null, null];
    const qbWrap = document.createElement('div');
    qbWrap.style.cssText = 'margin-top:6px; padding:6px 8px; background:rgba(90,60,36,0.08); border:1px solid rgba(90,60,36,0.28); border-radius:5px;';
    qbWrap.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
        <span class="folio-section-label">Hero Quick-Belt (2 Auto-Use Combat Slots)</span>
        <span style="font-size:9.5px; color:var(--ink-muted);">AI drinks potions / casts scrolls automatically in battle!</span>
      </div>
      <div style="display:flex; gap:6px;" id="rd-quick-belt"></div>
    `;
    const qbRow = qbWrap.querySelector('#rd-quick-belt')!;
    ([0, 1] as const).forEach((sIdx) => {
      const cons = h.quickBelt[sIdx];
      const slotBtn = document.createElement('button');
      slotBtn.type = 'button';
      slotBtn.className = 'event-choice-btn';
      slotBtn.style.cssText = 'flex:1; padding:5px 7px; font-size:10px;';
      slotBtn.disabled = inCombat || !cons;
      slotBtn.innerHTML = cons
        ? `<strong>Belt ${sIdx + 1}: ${cons.name}</strong><div style="font-size:9px; color:var(--ink-muted);">Click to return to Party Pouch</div>`
        : `<strong style="color:var(--ink-muted);">Belt ${sIdx + 1}: Empty</strong><div style="font-size:9px; color:var(--ink-muted);">Load from Items &amp; Quick-Belts tab</div>`;
      slotBtn.addEventListener('click', () => {
        if (inCombat || !cons) return;
        const res = unequipHeroBeltConsumable(run, h.id, sIdx);
        this.audio.play('blip');
        this.toast.show(res.message);
        this.onRosterChanged();
        this.render();
      });
      qbRow.appendChild(slotBtn);
    });
    right.appendChild(qbWrap);

    const packHdr = document.createElement('div');
    packHdr.style.cssText = 'display:flex; justify-content:space-between; align-items:center; margin-top:6px;';
    packHdr.innerHTML = `<span class="folio-section-label">Party Pack (${run.partyPack.length}) — Click or Drag to Equip</span>`;
    const goItemsBtn = document.createElement('button');
    goItemsBtn.type = 'button';
    goItemsBtn.className = 'retro-btn parchment-btn';
    goItemsBtn.textContent = `Manage Quick-Belts (${run.consumableBelt.filter(Boolean).length}/4 Pouch)`;
    goItemsBtn.addEventListener('click', () => {
      this.activeTab = 'items';
      this.audio.play('blip');
      this.render();
    });
    packHdr.appendChild(goItemsBtn);
    right.appendChild(packHdr);

    right.appendChild(this.buildPackSquareGrid(run, h, inCombat));

    panes.append(left, right);
    host.appendChild(panes);
  }

  private renderItemsTab(
    host: HTMLElement,
    run: RunState,
    hero: HeroCharacter,
    inCombat: boolean,
  ): void {
    if (!hero.quickBelt) hero.quickBelt = [null, null];
    const beltUsed = run.consumableBelt.filter(Boolean).length;
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex; flex-direction:column; gap:12px;';

    // Hero's 2-Slot Quick-Belt section
    const heroBeltSec = document.createElement('div');
    heroBeltSec.className = 'inv-section-box';
    heroBeltSec.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <div>
          <div class="folio-section-label">${hero.name}'s Combat Quick-Belt (${hero.quickBelt.filter(Boolean).length}/2 Loaded)</div>
          <div style="font-size:10px; color:var(--ink-muted);">Equipped consumables are triggered automatically by ${hero.name}'s combat AI during Bonus Actions.</div>
        </div>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;" id="inv-hero-qbelt"></div>
    `;
    const hqbGrid = heroBeltSec.querySelector('#inv-hero-qbelt')!;
    ([0, 1] as const).forEach((sIdx) => {
      const c = hero.quickBelt[sIdx];
      const box = document.createElement('div');
      box.className = `belt-square-card ${c ? 'filled' : 'empty'}`;
      if (c) {
        box.innerHTML = `
          <div class="inv-square-tile filled belt-icon-tile">
            <div class="inv-square-icon">${consumableIconSvg(c)}</div>
            <div class="inv-square-tag">QB ${sIdx + 1}</div>
          </div>
          <div style="flex:1; min-width:0;">
            <div style="font-weight:700; font-size:11px; color:#2b180b;">${c.name}</div>
            <div style="font-size:9.5px; color:var(--ink-muted); margin:2px 0 5px;">${c.summary}</div>
            <button type="button" class="retro-btn parchment-btn" data-unequip style="font-size:9.5px; padding:3px 7px;" ${inCombat ? 'disabled' : ''}>Return to Pouch</button>
          </div>
        `;
        box.querySelector('[data-unequip]')?.addEventListener('click', () => {
          if (inCombat) return;
          const res = unequipHeroBeltConsumable(run, hero.id, sIdx);
          this.audio.play('blip');
          this.toast.show(res.message);
          this.onRosterChanged();
          this.render();
        });
      } else {
        box.innerHTML = `
          <div class="inv-square-tile empty belt-icon-tile">
            <div class="inv-square-tag">QB ${sIdx + 1}</div>
            <div class="inv-square-empty">Empty</div>
          </div>
          <div style="font-size:10px; color:var(--ink-muted); font-style:italic;">Click "Equip to Quick-Belt" on any Party Pouch item below.</div>
        `;
      }
      hqbGrid.appendChild(box);
    });

    // Shared Party Consumable Pouch (4 Slots)
    const beltSec = document.createElement('div');
    beltSec.className = 'inv-section-box';
    beltSec.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <div>
          <div class="folio-section-label">Party Consumable Pouch (${beltUsed} / 4 Slots Used)</div>
          <div style="font-size:10px; color:var(--ink-muted);">
            Target Hero: <strong>${hero.name}</strong> (${hero.currentHp}/${hero.maxHp} HP) · Use immediately, load into ${hero.name}'s Quick-Belt, or Discard.
          </div>
        </div>
        <span class="wax-seal ${beltUsed >= 4 ? 'crimson' : 'emerald'}">${beltUsed >= 4 ? 'POUCH FULL (4/4)' : `${4 - beltUsed} OPEN`}</span>
      </div>
      <div class="belt-square-grid" id="inv-belt-grid"></div>
    `;

    const beltGrid = beltSec.querySelector('#inv-belt-grid')!;
    run.consumableBelt.forEach((cons, idx) => {
      const card = document.createElement('div');
      card.className = `belt-square-card ${cons ? 'filled' : 'empty'}`;
      if (cons) {
        card.dataset.tip = `${cons.name}: ${cons.summary}`;
        card.innerHTML = `
          <div class="inv-square-tile filled belt-icon-tile">
            <div class="inv-square-icon">${consumableIconSvg(cons)}</div>
            <div class="inv-square-tag">SLOT ${idx + 1}</div>
          </div>
          <div style="flex:1; min-width:0;">
            <div style="font-weight:700; font-size:11px; color:#2b180b;">${cons.name}</div>
            <div style="font-size:9.5px; color:var(--ink-muted); line-height:1.3; margin:2px 0 6px;">${cons.summary}</div>
            <div style="display:flex; gap:4px; flex-wrap:wrap;">
              <button type="button" class="retro-btn primary" data-qbelt style="font-size:9.5px; padding:3px 6px;" ${inCombat ? 'disabled' : ''}>Equip to Quick-Belt</button>
              <button type="button" class="retro-btn parchment-btn" data-use style="font-size:9.5px; padding:3px 6px;" ${inCombat ? 'disabled' : ''}>Use Now</button>
              <button type="button" class="retro-btn parchment-btn" data-drop style="font-size:9.5px; padding:3px 6px;" ${inCombat ? 'disabled' : ''}>Discard</button>
            </div>
          </div>
        `;
        card.querySelector('[data-qbelt]')?.addEventListener('click', () => {
          if (inCombat) return;
          const res = assignConsumableToHeroBelt(run, idx, hero.id);
          this.audio.play(res.ok ? 'equip' : 'blip');
          this.toast.show(res.message);
          this.onRosterChanged();
          this.render();
        });
        card.querySelector('[data-use]')?.addEventListener('click', () => {
          if (inCombat) return;
          const res = useConsumable(run, idx, hero.id, new SeededRng(Date.now()));
          this.audio.play(res.ok ? 'heal' : 'blip');
          this.toast.show(res.message);
          this.onRosterChanged();
          this.render();
        });
        card.querySelector('[data-drop]')?.addEventListener('click', () => {
          if (inCombat) return;
          const dropped = run.consumableBelt[idx];
          run.consumableBelt[idx] = null;
          this.audio.play('blip');
          this.toast.show(`Discarded ${dropped?.name ?? 'consumable'} (Pouch slot ${idx + 1} is now open).`);
          this.onRosterChanged();
          this.render();
        });
      } else {
        card.innerHTML = `
          <div class="inv-square-tile empty belt-icon-tile">
            <div class="inv-square-tag">SLOT ${idx + 1}</div>
            <div class="inv-square-empty">Empty</div>
          </div>
          <div style="font-size:10px; color:var(--ink-muted); font-style:italic;">Open Pouch Slot — buy Potions, Antitoxins, or Scrolls in Town Outfitter.</div>
        `;
      }
      beltGrid.appendChild(card);
    });

    const packSec = document.createElement('div');
    packSec.className = 'inv-section-box';
    packSec.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <div>
          <div class="folio-section-label">Shared Party Pack — Gear Inventory (${run.partyPack.length} Items)</div>
          <div style="font-size:10px; color:var(--ink-muted);">Click any square item icon to equip it directly onto <strong>${hero.name}</strong> (hover for full stats).</div>
        </div>
      </div>
    `;
    packSec.appendChild(this.buildPackSquareGrid(run, hero, inCombat));

    wrap.append(heroBeltSec, beltSec, packSec);
    host.appendChild(wrap);
  }

  private buildPackSquareGrid(run: RunState, h: HeroCharacter, inCombat: boolean): HTMLElement {
    const packGrid = document.createElement('div');
    packGrid.className = 'inv-square-grid';

    if (run.partyPack.length === 0) {
      packGrid.innerHTML = `<div style="grid-column:1/-1; font-size:10.5px; color:var(--ink-muted); padding:8px;">Party Pack is empty. Loot skirmishes/elites/bosses or buy Magic Gear at Town Outfitter!</div>`;
      return packGrid;
    }

    run.partyPack.forEach((item, pIdx) => {
      const profOk = item.universalMastery || !item.proficiencyReq || h.proficiencies.includes(item.proficiencyReq);
      const tile = document.createElement('div');
      tile.className = `inv-square-tile filled rarity-${item.rarity} ${!profOk ? 'no-prof' : ''}`;
      tile.draggable = !inCombat;
      tile.dataset.tip = `${item.name} (${item.rarity.toUpperCase()} ${item.slot.toUpperCase()}): ${item.summary}${!profOk ? ' · ⚠ Not proficient' : ''} — Click to equip on ${h.name}`;
      tile.innerHTML = `
        <div class="inv-square-icon">${itemIconSvg(item)}</div>
        <div class="inv-square-tag">${item.rarity === 'legendary' ? '★ LEG' : item.slot.slice(0, 3).toUpperCase()}</div>
        <div class="inv-square-name">${item.name}</div>
        ${!profOk ? `<span class="inv-warn-dot" title="Not proficient">!</span>` : ''}
      `;
      tile.addEventListener('dragstart', () => {
        this.draggedPackIdx = pIdx;
      });
      tile.addEventListener('click', () => {
        if (inCombat) {
          this.toast.show('Cannot swap gear during live combat!');
          return;
        }
        const res = equipFromPack(run, h.id, pIdx);
        if (res.ok) {
          this.audio.play('equip');
          if (res.warning) this.toast.show(`⚠ ${res.warning}`);
          this.onRosterChanged();
          this.render();
        }
      });
      packGrid.appendChild(tile);
    });

    return packGrid;
  }

  public onKey(e: KeyboardEvent): boolean {
    if (e.key === 'Escape' || e.key.toLowerCase() === 'i') {
      e.preventDefault();
      this.router.closeOverlay();
      return true;
    }
    return false;
  }

  public close(): void {
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.el?.remove();
    this.el = null;
  }
}
