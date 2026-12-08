import { alignmentLabel, alignmentSummary } from '../data/alignments.ts';
import { BACKGROUNDS } from '../data/backgrounds.ts';
import { BLESSINGS } from '../data/blessings.ts';
import type { ConsumableDef, GearItemDef } from '../data/items.ts';
import { SPELLS } from '../data/spells.ts';
import { TRAITS } from '../data/traits.ts';
import type { Overlay, Router } from '../app/router.ts';
import type { IAudioManager } from '../audio/audioManager.ts';
import { getSpriteSet } from '../render/spriteFactory.ts';
import { previewActionOdds } from '../sim/ai.ts';
import {
  ALL_SUBCLASSES,
  CAMP_FEAT_POOL,
  CLASS_SPECS,
  computeBehaviorBar,
  computeEffectiveSheet,
  FIGHTING_STYLES,
  getClassChargeTooltip,
  getHeroSubclassLabel,
  getNextLevelXp,
  getPendingLevelUps,
  getSubclassTooltip,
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
import { mod } from '../sim/rules5e.ts';
import type { AbilityDef } from '../sim/types.ts';
import type { ToastUI } from '../ui/toast.ts';

type DrawerTab = 'roster' | 'items';

const ALL_CLASS_IDS: CoreClassId[] = Object.keys(CLASS_SPECS) as CoreClassId[];

const STAT_HELP: Record<string, string> = {
  STR: 'Strength — governs melee weapon attack rolls, melee damage, heavy armor, and Athletics checks.',
  DEX: 'Dexterity — governs AC, Initiative order, ranged & finesse weapons, Acrobatics, and DEX saving throws.',
  CON: 'Constitution — governs Max HP per level and Concentration saving throws when struck while maintaining spells.',
  INT: 'Intelligence — governs Wizard/Eldritch Knight/Arcane Trickster Spell Attack & Save DC, and Investigation/Arcana checks.',
  WIS: 'Wisdom — governs Cleric/Druid/Ranger/Monk Spell Attack & Save DC, Perception, and WIS saving throws.',
  CHA: 'Charisma — governs Bard/Paladin/Sorcerer/Warlock/Hexblade Spell Attack & Save DC, and Persuasion/Intimidation checks.',
};

const AI_BIAS_HELP: Record<string, string> = {
  aggressive: 'Aggressive AI Bias — favors high-damage strikes, AoE spells, and finishing wounded foes.',
  balanced: 'Balanced AI Bias — weighs offense, healing, crowd control, and survival evenly.',
  protective: 'Protective AI Bias — prioritizes healing wounded allies, buffs, defensive wards, and peeling threats.',
};

const PROFICIENCY_HELP: Record<string, string> = {
  simple_weapons: 'Proficient with Simple Weapons (daggers, clubs, spears, javelins, light crossbows).',
  martial_weapons: 'Proficient with Martial Weapons (longswords, greatswords, warhammers, longbows, rapiers).',
  light_armor: 'Proficient with Light Armor (Leather, Studded Leather) with full DEX bonus to AC.',
  medium_armor: 'Proficient with Medium Armor (Hide, Chain Shirt, Breastplate, Half Plate) with up to +2 DEX bonus.',
  heavy_armor: 'Proficient with Heavy Armor (Ring Mail, Chain Mail, Splint, Plate) for high flat AC without penalty.',
  shields: 'Proficient with Shields (+2 AC and special shield relics without penalty).',
};

function escAttr(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatAbilityTooltip(ab: AbilityDef): string {
  const parts: string[] = [];
  parts.push(ab.economy === 'bonus' ? 'Bonus Action' : ab.economy === 'reaction' ? 'Reaction' : 'Action');
  if (ab.slotLevel > 0) parts.push(`Level ${ab.slotLevel} Spell Slot`);
  else if (ab.kind === 'spell') parts.push('Cantrip (Free)');
  if (ab.rangeFt > 0) parts.push(`Range ${ab.rangeFt} ft`);
  if (ab.aoe) parts.push(`${ab.aoe.radius} ft ${ab.aoe.shape === 'cone' ? 'Cone' : 'AoE'}`);
  if (ab.damageDice) parts.push(`${ab.damageDice}${ab.damageType ? ` ${ab.damageType}` : ''} dmg`);
  if (ab.healDice) parts.push(`Heals ${ab.healDice}${ab.healFlat ? `+${ab.healFlat}` : ''}`);
  if (ab.saveAbility) parts.push(`${ab.saveAbility.toUpperCase()} Save`);
  if (ab.concentration) parts.push('Concentration');
  if (ab.perFightLimit) parts.push(`${ab.perFightLimit}/fight`);
  return ab.description ? `${parts.join(' · ')} — ${ab.description}` : parts.join(' · ');
}

function subclassBadgeHtml(h: HeroCharacter): string {
  const tip = escAttr(getSubclassTooltip(h));
  if (!h.subclassName || h.subclassOrigin === 'unbound') {
    return `<span class="sub-badge sub-badge-none" data-tip-title="No Subclass" data-tip="${tip}">No Subclass</span>`;
  }
  return `<span class="sub-badge sub-badge-clean" data-tip-title="${escAttr(h.subclassName)}" data-tip="${tip}">${h.subclassName}</span>`;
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
    const m = mod(val);
    const modStr = m >= 0 ? `+${m}` : `${m}`;
    const tip = escAttr(`${label} ${val} (${modStr}): ${STAT_HELP[label] ?? ''}`);
    return `<span class="${cls} has-tip" data-tip-title="${label} (${modStr})" data-tip="${tip}">${label}: ${val}</span>`;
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
              return `<span class="sheet-blessing-chip has-tip" style="border-color:${b.accent};" data-tip-title="${escAttr(`${b.sigil} ${b.name}`)}" data-tip="${escAttr(b.boonText + (b.priceText ? ` Price: ${b.priceText}` : ''))}"><strong>${b.sigil} ${b.name}:</strong> ${b.summary}</span>`;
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

    const panes = document.createElement('div');
    panes.className = 'roster-panes';
    const left = document.createElement('div');
    left.className = 'roster-pane';
    const right = document.createElement('div');
    right.className = 'roster-pane';

    const oddsRows = odds.action
      .slice(0, 4)
      .map((o) => {
        const ab = unitPreview.abilities.find((a) => a.name === o.abilityName);
        const tip = ab ? escAttr(formatAbilityTooltip(ab)) : 'Primary combat action chosen automatically by hero AI.';
        return `
        <div class="odds-row has-tip" data-tip-title="${escAttr(o.abilityName)}" data-tip="${tip}">
          <span style="min-width:105px;">${o.abilityName}</span>
          <div class="odds-bar-track"><div class="odds-bar-fill" style="width:${o.pct}%"></div></div>
          <span style="min-width:30px; text-align:right; font-weight:700;">${o.pct}%</span>
        </div>`;
      })
      .join('');

    // Free Pre-Fight-1 Class/Subclass swap is unlocked ONLY when the player selected Tymora's Wild Re-Roll starting boon!
    const canSwapPreFight1 =
      !inCombat &&
      !run.firstCombatStarted &&
      !h.subclassSwapUsed &&
      run.blessings.includes('tymora_wild_reroll');

    // Persistent Spell Slots & Class Charges summary with rich hover tooltips
    const isPactCaster = CLASS_SPECS[h.classId].casterType === 'pact';
    const slotBadges: string[] = [];
    for (const lvl of [1, 2, 3, 4, 5, 6] as const) {
      const pool = unitPreview.slots[lvl];
      if (pool && pool.max > 0) {
        const restInfo = isPactCaster
          ? 'Warlock Pact Slots recover on every Short Rest or Town Long Rest.'
          : 'Spell Slots persist across battles and fully recover on a Town Long Rest.';
        const tip = escAttr(`Level ${lvl} Spell Slots (${pool.cur}/${pool.max} remaining). Used to cast Level ${lvl} spells. ${restInfo}`);
        slotBadges.push(
          `<span class="resource-chip" data-tip-title="Level ${lvl} Spell Slots" data-tip="${tip}">L${lvl}: ${pool.cur}/${pool.max}</span>`,
        );
      }
    }
    const chargeBadges: string[] = [];
    if (h.classCharges) {
      for (const [key, pool] of Object.entries(h.classCharges)) {
        const label = pool.label ?? key;
        const tip = escAttr(getClassChargeTooltip(key, pool));
        chargeBadges.push(
          `<span class="resource-chip charge" data-tip-title="${escAttr(label)}" data-tip="${tip}">${label}: ${pool.cur}/${pool.max} (${pool.restType === 'short' ? 'SR' : 'LR'})</span>`,
        );
      }
    }

    // Fighting style chip with hover tooltip
    const styleDef = h.fightingStyle
      ? FIGHTING_STYLES.find((s) => s.id === h.fightingStyle || s.label === h.fightingStyle)
      : undefined;
    const styleChipHtml = h.fightingStyle
      ? `<span class="sheet-chip style" data-tip-title="Fighting Style: ${escAttr(h.fightingStyle)}" data-tip="${escAttr(styleDef?.summary ?? 'Specialized martial combat training.')}">${h.fightingStyle}</span>`
      : '';

    // Prepared Spells & Cantrips chips with full spell hover tooltips
    const spellChipsHtml = h.preparedSpellIds
      .map((sid) => {
        const sp = SPELLS[sid];
        if (!sp) return '';
        const tip = escAttr(formatAbilityTooltip(sp));
        return `<span class="sheet-chip" data-tip-title="${escAttr(sp.name)}" data-tip="${tip}">${sp.name}${sp.slotLevel > 0 ? ` (L${sp.slotLevel})` : ''}</span>`;
      })
      .filter(Boolean)
      .join(' ');

    // Feats chips with hover tooltips
    const allFeatNames = [...new Set([...(h.campFeats ?? []), ...(h.bonusFeat ? [h.bonusFeat] : [])])];
    const featChipsHtml = allFeatNames
      .map((fname) => {
        const fd = CAMP_FEAT_POOL.find((f) => f.id === fname || f.label === fname);
        const tip = escAttr(fd?.summary ?? 'Permanent heroic feat enhancing combat performance.');
        return `<span class="sheet-chip feat" data-tip-title="Feat: ${escAttr(fname)}" data-tip="${tip}">${fname}</span>`;
      })
      .join(' ');

    // Proficiencies chips with hover tooltips
    const profsHtml = h.proficiencies
      .map((p) => {
        const label = p.replace(/_/g, ' ');
        const tip = escAttr(PROFICIENCY_HELP[p] ?? `Proficient with ${label}.`);
        return `<span class="has-tip" data-tip-title="${escAttr(label.toUpperCase())}" data-tip="${tip}">${label}</span>`;
      })
      .join(', ');

    const bonusFeatDef = h.bonusFeat ? CAMP_FEAT_POOL.find((f) => f.id === h.bonusFeat || f.label === h.bonusFeat) : undefined;
    const legBannerHtml = h.isLegendary
      ? `<div class="legendary-card-glow" style="padding:6px 8px; border-radius:4px; margin-bottom:4px;">
           <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
             <span class="wax-seal gold">👑 LEGENDARY CHAMPION</span>
             <strong style="font-size:11px; color:#5a3300;">${h.epithet ?? ''}</strong>
           </div>
           ${h.signatureQuirk ? `<div style="font-size:10px; color:#3d2400; margin-top:2px;"><em>Quirk:</em> ${h.signatureQuirk}</div>` : ''}
           ${
             h.bonusFeat
               ? `<div style="font-size:10px; font-weight:700; color:#6d4400; margin-top:2px;"><span class="has-tip" data-tip-title="Bonus Legendary Feat: ${escAttr(h.bonusFeat)}" data-tip="${escAttr(bonusFeatDef?.summary ?? 'Signature bonus feat granted above standard level progression.')}">★ Bonus Legendary Feat: ${h.bonusFeat}</span></div>`
               : ''
           }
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
            ${styleChipHtml}
          </div>
          <div style="font-size:10px; color:var(--ink-muted); margin-top:2px;">
            XP ${h.xp}/${nextXp}${pendLvls > 0 ? ' · <strong style="color:#1e6b38;">READY TO LEVEL IN TOWN!</strong>' : ''}
          </div>
        </div>
      </div>
      ${
        canSwapPreFight1
          ? `<div class="subclass-swap-box">
              <div style="font-size:10px; font-weight:700; color:#8b1e1e; margin-bottom:4px;">❂ Tymora's Wild Re-Roll — One-Time Free Pre-Fight-1 Class &amp; Subclass Swap:</div>
              <div style="display:flex; flex-wrap:wrap; gap:5px; align-items:center;">
                <select id="rd-swap-class" class="retro-select" style="font-size:10.5px;">
                  ${ALL_CLASS_IDS.map((cid) => `<option value="${cid}" ${cid === h.classId ? 'selected' : ''}>${cid.toUpperCase()}</option>`).join('')}
                </select>
                <select id="rd-swap-sub" class="retro-select" style="font-size:10.5px; max-width:200px;">
                  <option value="__UNBOUND__" ${h.subclassName === null ? 'selected' : ''}>No Subclass</option>
                  ${ALL_SUBCLASSES.map(
                    (sc) =>
                      `<option value="${sc.name}" ${sc.name === h.subclassName ? 'selected' : ''}>${sc.name}</option>`,
                  ).join('')}
                </select>
                <button type="button" id="rd-apply-swap" class="retro-btn primary" style="font-size:10px; padding:3px 8px;">Apply Free Swap</button>
              </div>
            </div>`
          : ''
      }
      <div style="font-size:11px;">
        <span class="has-tip" data-tip-title="Hit Points" data-tip="Current / Maximum Hit Points. Drops to 0 to fall Unconscious; recovers on Short/Long Rests or healing."><strong>HP:</strong> ${h.currentHp}/${sheet.maxHp}</span> ·
        <span class="has-tip" data-tip-title="Armor Class" data-tip="Enemy attack rolls must meet or exceed AC ${sheet.ac} to hit ${escAttr(h.name)}."><strong>AC:</strong> ${sheet.ac}</span> ·
        <span class="has-tip" data-tip-title="Movement Speed" data-tip="How fast ${escAttr(h.name)} traverses the battlefield (${unitPreview.speedFt} ft per cycle)."><strong>SPD:</strong> ${unitPreview.speedFt} ft</span> ·
        <span class="has-tip" data-tip-title="Proficiency Bonus" data-tip="Added to proficient weapon attacks, spell attacks, saving throws, and Spell Save DC (+${sheet.profBonus} at Level ${h.level})."><strong>Prof:</strong> +${sheet.profBonus}</span> ·
        <span class="has-tip" data-tip-title="Spell Save DC" data-tip="Enemies must roll ${sheet.spellSaveDc} or higher on saving throws to resist ${escAttr(h.name)}'s spells and maneuvers."><strong>DC:</strong> ${sheet.spellSaveDc}</span>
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
      <div style="font-size:10.5px; line-height:1.45;">
        <strong>Alignment:</strong> <span class="has-tip" data-tip-title="${escAttr(alignmentLabel(h.alignment))}" data-tip="${escAttr(alignmentSummary(h.alignment))}">${alignmentLabel(h.alignment)}</span> ·
        <strong>AI Bias:</strong> <span class="has-tip" data-tip-title="AI Bias: ${h.aiBias.toUpperCase()}" data-tip="${escAttr(AI_BIAS_HELP[h.aiBias] ?? '')}">${h.aiBias.toUpperCase()}</span><br/>
        <strong>Background:</strong> <span class="has-tip" data-tip-title="${escAttr(bg.name)}" data-tip="${escAttr(bg.summary)}">${bg.name}</span> — ${bg.summary}<br/>
        <strong>Trait:</strong> <span data-kw="${h.trait}" class="has-tip">${trait.name}</span> — ${trait.summary}<br/>
        <strong>Proficiencies:</strong> ${profsHtml}
        ${featChipsHtml ? `<div style="margin-top:4px; display:flex; flex-wrap:wrap; gap:4px; align-items:center;"><strong>Feats:</strong> ${featChipsHtml}</div>` : ''}
        ${spellChipsHtml ? `<div style="margin-top:4px; display:flex; flex-wrap:wrap; gap:4px; align-items:center;"><strong>Spells:</strong> ${spellChipsHtml}</div>` : ''}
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

    right.appendChild(this.buildEquipRow(run, h, sheet.maxAttunementSlots, inCombat));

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
      slotBtn.dataset.tipTitle = cons ? `Quick-Belt ${sIdx + 1}: ${cons.name}` : `Quick-Belt Slot ${sIdx + 1}`;
      slotBtn.dataset.tip = cons
        ? `${cons.summary} (Auto-triggered by hero AI in combat. Click to return to Party Pouch.)`
        : 'Empty Quick-Belt slot — load Potions, Antitoxins, Oils, or Scrolls from the Items & Quick-Belts tab.';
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
        box.dataset.tipTitle = c.name;
        box.dataset.tip = `${c.summary} (Auto-used by ${hero.name}'s AI during combat.)`;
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

    const sheet = computeEffectiveSheet(hero, run.blessings);
    const packSec = document.createElement('div');
    packSec.className = 'inv-section-box';
    packSec.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <div>
          <div class="folio-section-label">${hero.name}'s Equipped Gear &amp; Shared Party Pack (${run.partyPack.length} Items)</div>
          <div style="font-size:10px; color:var(--ink-muted);">Click or drag any item below onto <strong>${hero.name}</strong>'s gear slots to equip immediately.</div>
        </div>
      </div>
    `;
    packSec.appendChild(this.buildEquipRow(run, hero, sheet.maxAttunementSlots, inCombat));
    const divider = document.createElement('div');
    divider.style.cssText = 'height:1px; background:rgba(90,60,36,0.22); margin:8px 0;';
    packSec.appendChild(divider);
    packSec.appendChild(this.buildPackSquareGrid(run, hero, inCombat));

    wrap.append(heroBeltSec, beltSec, packSec);
    host.appendChild(wrap);
  }

  private clearDropHighlights(): void {
    this.el?.querySelectorAll('.equip-slot.drop-valid, .equip-slot.drag-over').forEach((el) => {
      el.classList.remove('drop-valid', 'drag-over');
    });
  }

  private tryEquipItem(
    run: RunState,
    h: HeroCharacter,
    packIdx: number,
    inCombat: boolean,
    preferredAttuneIdx?: number,
  ): void {
    if (inCombat) {
      this.audio.play('blip');
      this.toast.show('Cannot swap gear during live combat!');
      return;
    }
    const item = run.partyPack[packIdx];
    if (!item) return;

    const res = equipFromPack(run, h.id, packIdx, preferredAttuneIdx);
    this.draggedPackIdx = null;
    this.clearDropHighlights();

    if (!res.ok) {
      this.audio.play('blip');
      this.toast.show(res.warning ?? `Could not equip ${item.name} on ${h.name}.`);
      return;
    }

    this.audio.play('equip');
    if (res.warning) {
      this.toast.show(`Equipped ${item.name} on ${h.name} (⚠ ${res.warning})`);
    } else {
      this.toast.show(`Equipped ${item.name} on ${h.name}!`);
    }
    this.onRosterChanged();
    this.render();
  }

  private buildEquipRow(
    run: RunState,
    h: HeroCharacter,
    maxAttunementSlots: number,
    inCombat: boolean,
  ): HTMLElement {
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
      box.dataset.slotType = slotType;
      box.dataset.tipTitle = item ? `${item.name} (${label})` : `${label} Slot (Empty)`;
      box.dataset.tip = item
        ? `${item.rarity.toUpperCase()} ${slotType.toUpperCase()}: ${item.summary} — Click to unequip.`
        : `Click or drag any ${slotType === 'attunement' ? 'attunement relic, shield, cloak, ring, wand, or boots' : slotType} from the Party Pack to equip.`;
      box.innerHTML = `
        <div class="inv-square-icon">${itemIconSvg(item, slotType)}</div>
        <div class="inv-square-tag">${label}</div>
        ${item ? `<div class="inv-square-name">${item.name}</div>` : `<div class="inv-square-empty">Empty</div>`}
      `;
      box.addEventListener('click', () => {
        if (inCombat || !item) return;
        if (unequipToPack(run, h.id, slotType, attuneIdx)) {
          this.audio.play('equip');
          this.toast.show(`Unequipped ${item.name} to Party Pack.`);
          this.onRosterChanged();
          this.render();
        }
      });
      box.addEventListener('dragover', (e) => {
        if (inCombat) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        box.classList.add('drag-over');
      });
      box.addEventListener('dragleave', () => box.classList.remove('drag-over'));
      box.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        box.classList.remove('drag-over');
        if (inCombat) return;
        const raw = e.dataTransfer?.getData('text/plain');
        const idx =
          this.draggedPackIdx !== null
            ? this.draggedPackIdx
            : raw !== undefined && raw !== '' && !Number.isNaN(Number(raw))
              ? Number(raw)
              : null;
        if (idx === null) return;
        const pItem = run.partyPack[idx];
        if (!pItem) return;
        // Smart-route to the item's matching slot (respect exact attunement slot if dropped on one!)
        const targetAttune = pItem.slot === 'attunement' && slotType === 'attunement' ? attuneIdx : undefined;
        this.tryEquipItem(run, h, idx, inCombat, targetAttune);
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
    if (maxAttunementSlots >= 4) {
      equipSquares.append(
        makeEquipSquare('ATT 4', 'attunement', h.equipment.attunement[3] ?? null, 3),
      );
    }

    // Also accept drops in the gaps between slots inside the equip row
    equipSquares.addEventListener('dragover', (e) => {
      if (inCombat) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    });
    equipSquares.addEventListener('drop', (e) => {
      e.preventDefault();
      if (inCombat) return;
      const raw = e.dataTransfer?.getData('text/plain');
      const idx =
        this.draggedPackIdx !== null
          ? this.draggedPackIdx
          : raw !== undefined && raw !== '' && !Number.isNaN(Number(raw))
            ? Number(raw)
            : null;
      if (idx === null) return;
      this.tryEquipItem(run, h, idx, inCombat);
    });

    return equipSquares;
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
      const slotLabel =
        item.slot === 'weapon' ? 'WEAPON' : item.slot === 'armor' ? 'ARMOR' : 'ATTUNEMENT';
      const tile = document.createElement('div');
      tile.className = `inv-square-tile filled rarity-${item.rarity} ${!profOk ? 'no-prof' : ''}`;
      tile.draggable = !inCombat;
      tile.dataset.tipTitle = `${item.name} (${item.rarity.toUpperCase()} ${slotLabel})`;
      tile.dataset.tip = `${item.summary}${!profOk ? ' · ⚠ Not proficient (can still equip with penalty)' : ' · ✓ Proficient'} — Click or drag onto ${h.name}'s gear slots to equip.`;
      tile.innerHTML = `
        <div class="inv-square-icon">${itemIconSvg(item)}</div>
        <div class="inv-square-tag">${item.rarity === 'legendary' ? '★ LEG' : item.slot.slice(0, 3).toUpperCase()}</div>
        <div class="inv-square-name">${item.name}</div>
        ${!profOk ? `<span class="inv-warn-dot">!</span>` : ''}
      `;
      tile.addEventListener('dragstart', (e) => {
        if (inCombat) {
          e.preventDefault();
          return;
        }
        this.draggedPackIdx = pIdx;
        if (e.dataTransfer) {
          e.dataTransfer.setData('text/plain', String(pIdx));
          e.dataTransfer.effectAllowed = 'move';
        }
        this.el?.querySelectorAll<HTMLElement>(`.equip-slot[data-slot-type="${item.slot}"]`).forEach((s) => {
          s.classList.add('drop-valid');
        });
      });
      tile.addEventListener('dragend', () => {
        this.draggedPackIdx = null;
        this.clearDropHighlights();
      });
      tile.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.tryEquipItem(run, h, pIdx, inCombat);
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
