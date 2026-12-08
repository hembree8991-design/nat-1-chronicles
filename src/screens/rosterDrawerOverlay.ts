import { alignmentLabel, alignmentSummary } from '../data/alignments.ts';
import { BACKGROUNDS } from '../data/backgrounds.ts';
import { BLESSINGS } from '../data/blessings.ts';
import { TRAITS } from '../data/traits.ts';
import type { Overlay, Router } from '../app/router.ts';
import type { IAudioManager } from '../audio/audioManager.ts';
import { getSpriteSet } from '../render/spriteFactory.ts';
import { previewActionOdds } from '../sim/ai.ts';
import {
  computeBehaviorBar,
  computeEffectiveSheet,
  getNextLevelXp,
  getPendingLevelUps,
  heroToCombatUnit,
  type HeroCharacter,
} from '../sim/characterGen.ts';
import {
  equipFromPack,
  stripAllGear,
  swapActiveBench,
  unequipToPack,
  type RunState,
} from '../sim/economy.ts';
import type { ToastUI } from '../ui/toast.ts';

export class RosterDrawerOverlay implements Overlay {
  private el: HTMLElement | null = null;
  private selectedHeroId: string | null = null;
  private draggedPackIdx: number | null = null;

  constructor(
    private readonly uiRoot: HTMLElement,
    private readonly router: Router,
    private readonly audio: IAudioManager,
    private readonly toast: ToastUI,
    private readonly getRunState: () => RunState,
    private readonly onRosterChanged: () => void,
  ) {}

  public open(): void {
    if (this.el) return;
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
    const sheet = computeEffectiveSheet(h, run.blessings);
    const beh = computeBehaviorBar(h);
    const unitPreview = heroToCombatUnit(h, { x: 20, y: 0 }, 0, run.blessings);
    const odds = previewActionOdds(unitPreview, [unitPreview], []);
    const bg = BACKGROUNDS[h.background];
    const trait = TRAITS[h.trait];
    const inCombat = this.router.machine.current === 'COMBAT';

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
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <h2 class="title-font" style="margin:0; font-size:20px;">Roster &amp; Party Pack (I)</h2>
        <div style="display:flex; gap:8px; align-items:center;">
          <span style="font-size:11px; font-weight:700;">GOLD: ${run.gold}G</span>
          <button type="button" id="rd-close" class="retro-btn parchment-btn">Close (Esc / I)</button>
        </div>
      </div>
      ${blessBarHtml}
      <div class="roster-tabs" id="rd-tabs"></div>
      <div class="roster-panes">
        <div class="roster-pane" id="rd-left"></div>
        <div class="roster-pane" id="rd-right"></div>
      </div>
    `;

    book.querySelector('#rd-close')?.addEventListener('click', () => this.router.closeOverlay());

    // Top Hero Tabs
    const tabsEl = book.querySelector('#rd-tabs')!;
    for (const item of all) {
      const b = document.createElement('button');
      b.className = `retro-btn ${item.hero.id === h.id ? 'active' : 'parchment-btn'}`;
      const pend = getPendingLevelUps(item.hero);
      b.textContent = `[${item.zone === 'ACTIVE' ? `A${item.index + 1}` : `B${item.index + 1}`}] ${item.hero.name} L${item.hero.level}${pend > 0 ? ' ★' : ''}`;
      b.addEventListener('click', () => {
        this.selectedHeroId = item.hero.id;
        this.audio.play('blip');
        this.render();
      });
      tabsEl.appendChild(b);
    }

    // Left Pane: Full Character Sheet + XP + Proficiencies + Behavior Bar + AI Odds
    const left = book.querySelector('#rd-left')!;
    const nextXp = getNextLevelXp(h.level);
    const pendLvls = getPendingLevelUps(h);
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

    left.innerHTML = `
      <div class="cand-head">
        <div class="cand-portrait" id="rd-portrait"></div>
        <div>
          <div class="title-font" style="font-size:16px; color:#3a1f0d;">${h.name} — Lvl ${h.level} ${h.classId.toUpperCase()}</div>
          <div style="font-size:10.5px; color:var(--ink-muted);">
            ${h.raceName} · ${h.subclassName} · XP ${h.xp}/${nextXp}
            ${pendLvls > 0 ? '<strong style="color:#1e6b38;"> · READY TO LEVEL AT CAMPFIRE!</strong>' : ''}
          </div>
        </div>
      </div>
      <div style="font-size:11px;">
        <strong>HP:</strong> ${h.currentHp}/${sheet.maxHp} · <strong>AC:</strong> ${sheet.ac} · <strong>SPD:</strong> ${unitPreview.speedFt} ft · <strong>DC:</strong> ${sheet.spellSaveDc}
      </div>
      <div class="stat-grid-6" style="font-size:11px;">
        ${this.statHtml('STR', sheet.stats.str)}
        ${this.statHtml('DEX', sheet.stats.dex)}
        ${this.statHtml('CON', sheet.stats.con)}
        ${this.statHtml('INT', sheet.stats.int)}
        ${this.statHtml('WIS', sheet.stats.wis)}
        ${this.statHtml('CHA', sheet.stats.cha)}
      </div>
      <div style="font-size:10.5px;">
        <strong>Alignment:</strong> <span title="${alignmentSummary(h.alignment)}">${alignmentLabel(h.alignment)}</span><br/>
        <strong>Background:</strong> ${bg.name} — ${bg.summary}<br/>
        <strong>Trait:</strong> <span data-kw="${h.trait}" style="text-decoration:underline dotted; cursor:help;">${trait.name}</span> — ${trait.summary}<br/>
        <strong>Proficiencies:</strong> ${h.proficiencies.map((p) => p.replace('_', ' ')).join(', ')}
        ${h.campFeats.length ? `<br/><strong>Campfire Feats:</strong> ${h.campFeats.join(', ')}` : ''}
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
        <div style="font-size:10px; font-weight:700; text-transform:uppercase;">Live AI Action Weights</div>
        ${oddsRows || '<div style="font-size:10px;">Weapon Attack 100%</div>'}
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
    left.querySelector('#rd-portrait')?.appendChild(pCanvas);

    // Swap Active <-> Bench control when applicable
    if (!inCombat && run.bench.length > 0) {
      const swapWrap = document.createElement('div');
      swapWrap.style.marginTop = '4px';
      if (selected.zone === 'ACTIVE') {
        run.bench.forEach((bHero, bIdx) => {
          const sb = document.createElement('button');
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

    // Right Pane: Equipment Slots + Proficiency Warnings + Strip All + Shared Party Pack
    const right = book.querySelector('#rd-right')!;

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
    eqHdr.innerHTML = `<span style="font-size:11px; font-weight:700; text-transform:uppercase;">Equipped Gear (Click slot to unequip)</span>`;

    const stripBtn = document.createElement('button');
    stripBtn.className = 'retro-btn parchment-btn';
    stripBtn.textContent = 'Strip All Gear';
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

    const slotsGrid = document.createElement('div');
    slotsGrid.className = 'gear-slots-grid';

    const makeSlotBox = (
      label: string,
      slotType: 'weapon' | 'armor' | 'attunement',
      item: HeroCharacter['equipment']['weapon'],
      attuneIdx?: 0 | 1 | 2,
    ) => {
      const box = document.createElement('div');
      box.className = `gear-slot-box engraved-slot ${item ? 'filled' : ''}`;
      box.innerHTML = item
        ? `<div class="slot-engraving-lbl">${label}</div><div style="font-weight:700; font-size:10.5px;">${item.name}</div><div style="font-size:9px;">${item.summary}</div>`
        : `<div class="slot-engraving-lbl">${label}</div><div style="font-size:10px; opacity:0.58; font-style:italic;">Empty Engraved Slot</div>`;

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

    slotsGrid.append(
      makeSlotBox('WEAPON', 'weapon', h.equipment.weapon),
      makeSlotBox('ARMOR', 'armor', h.equipment.armor),
      makeSlotBox('ATTUNEMENT 1', 'attunement', h.equipment.attunement[0], 0),
      makeSlotBox('ATTUNEMENT 2', 'attunement', h.equipment.attunement[1], 1),
      makeSlotBox('ATTUNEMENT 3', 'attunement', h.equipment.attunement[2], 2),
    );
    right.appendChild(slotsGrid);

    const packTitle = document.createElement('div');
    packTitle.style.fontSize = '11px';
    packTitle.style.fontWeight = '700';
    packTitle.style.marginTop = '4px';
    packTitle.textContent = `Shared Party Pack (${run.partyPack.length} items) — Click or Drag to Equip`;
    right.appendChild(packTitle);

    const packGrid = document.createElement('div');
    packGrid.className = 'pack-grid';

    if (run.partyPack.length === 0) {
      packGrid.innerHTML = `<div style="font-size:10px; color:var(--ink-muted); padding:8px;">Party Pack is empty. Buy gear at Waystations or strip unused items!</div>`;
    } else {
      run.partyPack.forEach((item, pIdx) => {
        const profOk = !item.proficiencyReq || h.proficiencies.includes(item.proficiencyReq);
        const card = document.createElement('div');
        card.className = 'pack-item-card';
        card.draggable = !inCombat;
        card.innerHTML = `
          <div style="display:flex; justify-content:space-between; font-weight:700;">
            <span>${item.name}</span>
            <span style="text-transform:uppercase; font-size:8.5px; color:var(--stat-gold);">${item.slot}</span>
          </div>
          <div style="font-size:9px; color:var(--ink-muted);">${item.summary}</div>
          ${!profOk ? `<div style="font-size:9px; color:var(--crimson); font-weight:700;">⚠ Not proficient</div>` : ''}
        `;
        card.addEventListener('dragstart', () => {
          this.draggedPackIdx = pIdx;
        });
        card.addEventListener('click', () => {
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
        packGrid.appendChild(card);
      });
    }
    right.appendChild(packGrid);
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
