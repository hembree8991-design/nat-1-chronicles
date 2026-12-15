import { alignmentLabel } from '../data/alignments.ts';
import { BACKGROUNDS } from '../data/backgrounds.ts';
import type { BlessingId } from '../data/blessings.ts';
import { isShieldItem } from '../data/items.ts';
import { SKILLS } from '../data/skills.ts';
import { SPELLS } from '../data/spells.ts';
import { TRAITS } from '../data/traits.ts';
import {
  computeEffectiveSheet,
  getHeroSpellSource,
  getHeroSubclassLabel,
  type HeroCharacter,
} from '../sim/characterGen.ts';
import { hasHeroSpriteSheet } from '../render/spriteSheetLoader.ts';
import { mod } from '../sim/rules5e.ts';
import type { AbilityScore } from '../sim/types.ts';
import { escapeHtml, formatHeroClassLabel, getHeroPortraitUrl } from './heroIdentity.ts';
import { applyPaperSurface } from './paperTheme.ts';

let popoverEl: HTMLElement | null = null;
let showTimer: number | null = null;
let hideTimer: number | null = null;
let activeTarget: HTMLElement | null = null;

function ensurePopover(): HTMLElement {
  if (popoverEl && popoverEl.isConnected) return popoverEl;
  const el = document.createElement('div');
  el.className = 'shop-hero-sheet-popover parchment';
  el.style.display = 'none';
  applyPaperSurface(el);

  el.addEventListener('mouseenter', () => {
    if (hideTimer !== null) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
  });
  el.addEventListener('mouseleave', () => {
    scheduleHide();
  });

  const host = document.getElementById('ui') ?? document.body;
  host.appendChild(el);
  popoverEl = el;
  return el;
}

function clearTimers(): void {
  if (showTimer !== null) {
    window.clearTimeout(showTimer);
    showTimer = null;
  }
  if (hideTimer !== null) {
    window.clearTimeout(hideTimer);
    hideTimer = null;
  }
}

function scheduleHide(): void {
  if (hideTimer !== null) window.clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => {
    hideShopHeroSheetPopover();
  }, 90);
}

export function hideShopHeroSheetPopover(): void {
  clearTimers();
  activeTarget = null;
  if (popoverEl) {
    popoverEl.style.display = 'none';
  }
}

function signed(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`;
}

export function renderFullHeroSheetHtml(
  hero: HeroCharacter,
  blessings: BlessingId[] = [],
): string {
  const sheet = computeEffectiveSheet(hero, blessings);
  const portraitUrl = getHeroPortraitUrl(hero.visualKind);
  const clsLabel = formatHeroClassLabel(hero, true);
  const subLabel = getHeroSubclassLabel(hero);
  const traitDef = TRAITS[hero.trait];
  const bgDef = BACKGROUNDS[hero.background];

  const hasPercSkill = (hero.skills ?? []).includes('perception') ||
    blessings.includes('solonor_hunters_quarry') ||
    blessings.includes('finder_weakness_anthem');
  const hasPercExp = (hero.expertise ?? []).includes('perception') ||
    blessings.includes('finder_weakness_anthem');
  const percBonus =
    mod(sheet.stats.wis) +
    (hasPercSkill ? sheet.profBonus : 0) +
    (hasPercExp ? sheet.profBonus : 0) +
    (blessings.includes('solonor_hunters_quarry') ? 3 : 0) +
    (blessings.includes('finder_weakness_anthem') ? 2 : 0);
  const passivePerception = 10 + percBonus;

  const statOrder: AbilityScore[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const statsHtml = statOrder
    .map((k) => {
      const val = sheet.stats[k];
      return `<div class="shs-stat-cell">
        <span class="shs-stat-key">${k.toUpperCase()}</span>
        <span class="shs-stat-val">${val} <small>(${signed(mod(val))})</small></span>
      </div>`;
    })
    .join('');

  // Collect all learned spells & cantrips
  const allSpellIds = Array.from(
    new Set([
      ...(hero.preparedSpellIds ?? []),
      ...(hero.graftedSpellId ? [hero.graftedSpellId] : []),
    ]),
  ).filter((id) => Boolean(SPELLS[id]));
  allSpellIds.sort((a, b) => (SPELLS[a]?.slotLevel ?? 0) - (SPELLS[b]?.slotLevel ?? 0));

  const slotEntries: string[] = [];
  if (hero.currentSlots) {
    ([1, 2, 3, 4, 5, 6] as const).forEach((lvl) => {
      const pool = hero.currentSlots?.[lvl];
      if (pool && pool.max > 0) {
        slotEntries.push(`L${lvl}: ${pool.cur}/${pool.max}`);
      }
    });
  }

  const spellsHtml =
    allSpellIds.length > 0
      ? allSpellIds
          .map((sid) => {
            const sp = SPELLS[sid];
            const lvlTag = sp.slotLevel === 0 ? 'CANTRIP' : `LV ${sp.slotLevel}`;
            const meta: string[] = [];
            if (sp.damageDice && sp.damageType) meta.push(`${sp.damageDice} ${sp.damageType}`);
            else if (sp.healDice) meta.push(`Heal ${sp.healDice}`);
            if (sp.rangeFt > 0) meta.push(`${sp.rangeFt} ft`);
            if (sp.concentration) meta.push('Conc');
            const source = getHeroSpellSource(hero, sid);
            return `<div class="shs-spell-row">
              <div class="shs-spell-top">
                <span class="shs-spell-lvl">${lvlTag}</span>
                <strong>${escapeHtml(sp.name)}</strong>
                ${meta.length > 0 ? `<span class="shs-spell-meta">${escapeHtml(meta.join(' · '))}</span>` : ''}
              </div>
              <div class="shs-spell-desc">${escapeHtml(sp.description)} <span class="shs-spell-src">(${escapeHtml(source)})</span></div>
            </div>`;
          })
          .join('')
      : `<div class="shs-empty-note">Martial Combatant — No Spellcasting</div>`;

  const chargeEntries = Object.entries(hero.classCharges ?? {});
  const chargesHtml =
    chargeEntries.length > 0
      ? `<div class="shs-subline"><strong>Features / Charges:</strong> ${chargeEntries
          .map(([, c]) => `${escapeHtml(c.label ?? 'Charge')} (${c.cur}/${c.max}/${c.restType})`)
          .join(' · ')}</div>`
      : '';

  const skillList = (hero.skills ?? []).map((sid) => {
    const label = SKILLS[sid]?.name ?? sid;
    return (hero.expertise ?? []).includes(sid) ? `${label}★` : label;
  });

  const offhandItem = hero.equipment.offhand;
  const offhandLabel = offhandItem
    ? `${isShieldItem(offhandItem) ? 'Shield' : 'Off-Hand'}: ${offhandItem.name}`
    : 'Off-Hand: —';

  return `
    <div class="shs-header">
      <img class="shs-portrait ${hasHeroSpriteSheet(hero.visualKind) ? 'hd-portrait' : 'pixelated'}" src="${portraitUrl}" width="40" height="40" alt="" />
      <div class="shs-title-wrap">
        <div class="shs-name-row">
          <strong class="shs-name">${escapeHtml(hero.name)}</strong>
          ${hero.isAvatar ? '<span class="shs-badge">AVATAR</span>' : ''}
          ${hero.isLegendary ? '<span class="shs-badge">LEGENDARY</span>' : ''}
        </div>
        <div class="shs-class-line">${escapeHtml(clsLabel)}${subLabel && !clsLabel.includes(subLabel) ? ` · ${escapeHtml(subLabel)}` : ''}</div>
        <div class="shs-meta-line">${escapeHtml(hero.raceName)}${bgDef ? ` · ${escapeHtml(bgDef.name)}` : ''} · ${escapeHtml(alignmentLabel(hero.alignment))}</div>
      </div>
    </div>

    <div class="shs-vitals-grid">
      <div class="shs-vital"><span>HP</span><strong>${hero.currentHp}/${sheet.maxHp}</strong></div>
      <div class="shs-vital"><span>AC</span><strong>${sheet.ac}</strong></div>
      <div class="shs-vital"><span>INIT</span><strong>${signed(sheet.initBonus)}</strong></div>
      <div class="shs-vital"><span>SPD</span><strong>${hero.speedFt} ft</strong></div>
      <div class="shs-vital"><span>PASSIVE PERC</span><strong>${passivePerception} (${signed(percBonus)})</strong></div>
      <div class="shs-vital"><span>RESOURCE</span><strong>${hero.resourceScale ?? 5}/10</strong></div>
    </div>

    <div class="shs-stats-row">${statsHtml}</div>

    <div class="shs-section">
      <div class="shs-section-title">
        <span>Learned Spells &amp; Cantrips (${allSpellIds.length})</span>
        <span class="shs-spell-stats">Atk ${signed(sheet.spellAttackBonus)} · DC ${sheet.spellSaveDc}${slotEntries.length > 0 ? ` · ${slotEntries.join(' ')}` : ''}</span>
      </div>
      <div class="shs-spell-list">${spellsHtml}</div>
    </div>

    <div class="shs-section">
      <div class="shs-section-title"><span>Gear, Feats &amp; Training</span></div>
      <div class="shs-subline"><strong>Gear:</strong> Wpn: ${escapeHtml(hero.equipment.weapon?.name ?? '—')} · ${escapeHtml(offhandLabel)} · Armor: ${escapeHtml(hero.equipment.armor?.name ?? '—')}</div>
      ${hero.equipment.attunement.some(Boolean) ? `<div class="shs-subline"><strong>Attuned:</strong> ${hero.equipment.attunement.filter(Boolean).map((a) => escapeHtml(a!.name)).join(', ')}</div>` : ''}
      ${hero.fightingStyle ? `<div class="shs-subline"><strong>Fighting Style:</strong> ${escapeHtml(hero.fightingStyle)}</div>` : ''}
      ${hero.campFeats.length > 0 ? `<div class="shs-subline"><strong>Feats:</strong> ${hero.campFeats.map((f) => escapeHtml(f)).join(', ')}</div>` : ''}
      ${skillList.length > 0 ? `<div class="shs-subline"><strong>Skills:</strong> ${skillList.map((s) => escapeHtml(s)).join(', ')}</div>` : ''}
      ${traitDef ? `<div class="shs-subline"><strong>Personality:</strong> ${escapeHtml(traitDef.name)} — ${escapeHtml(traitDef.summary)}</div>` : ''}
      ${chargesHtml}
    </div>
  `;
}

function positionPopoverNear(target: HTMLElement, pop: HTMLElement): void {
  const rect = target.getBoundingClientRect();
  pop.style.display = 'block';
  pop.style.visibility = 'hidden';

  const popW = Math.min(440, window.innerWidth - 24);
  pop.style.width = `${popW}px`;
  const popH = pop.offsetHeight || 420;

  let left = rect.right + 12;
  if (left + popW > window.innerWidth - 12) {
    left = rect.left - popW - 12;
  }
  if (left < 12) {
    left = Math.max(12, Math.min(window.innerWidth - popW - 12, rect.left + rect.width * 0.5 - popW * 0.5));
  }

  let top = rect.top - 10;
  if (top + popH > window.innerHeight - 12) {
    top = window.innerHeight - popH - 12;
  }
  if (top < 12) top = 12;

  pop.style.left = `${Math.round(left)}px`;
  pop.style.top = `${Math.round(top)}px`;
  pop.style.visibility = 'visible';
}

export function bindHeroCardHoverSheet(
  cardEl: HTMLElement,
  hero: HeroCharacter,
  blessings: BlessingId[] = [],
): void {
  const showNow = () => {
    if (!cardEl.isConnected) {
      hideShopHeroSheetPopover();
      return;
    }
    const pop = ensurePopover();
    activeTarget = cardEl;
    pop.innerHTML = renderFullHeroSheetHtml(hero, blessings);
    positionPopoverNear(cardEl, pop);
  };

  cardEl.addEventListener('mouseenter', () => {
    if (hideTimer !== null) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
    if (showTimer !== null) window.clearTimeout(showTimer);
    if (activeTarget === cardEl && popoverEl?.style.display === 'block') return;
    showTimer = window.setTimeout(showNow, 95);
  });

  cardEl.addEventListener('focusin', () => {
    clearTimers();
    showNow();
  });

  cardEl.addEventListener('mouseleave', () => {
    if (showTimer !== null) {
      window.clearTimeout(showTimer);
      showTimer = null;
    }
    scheduleHide();
  });

  cardEl.addEventListener('focusout', (e) => {
    const next = e.relatedTarget as Node | null;
    if (next && (cardEl.contains(next) || popoverEl?.contains(next))) return;
    scheduleHide();
  });
}
