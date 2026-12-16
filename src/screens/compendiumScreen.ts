import type { Router, Screen } from '../app/router.ts';
import type { SaveManager } from '../app/saveManager.ts';
import type { ScreenId } from '../app/stateMachine.ts';
import type { IAudioManager } from '../audio/audioManager.ts';
import { ENEMY_TEMPLATES, ENEMY_TRAIT_META, type EnemyTemplate } from '../data/enemies.ts';
import {
  BASIC_STARTER_ITEMS,
  CONSUMABLES,
  ITEMS,
  isShieldItem,
  resolveWeaponProfile,
  type ConsumableDef,
  type GearItemDef,
  type ItemRarity,
} from '../data/items.ts';
import type { SceneManager } from '../render/sceneManager.ts';
import { hasHeroSpriteSheet } from '../render/spriteSheetLoader.ts';
import { getHeroPortraitUrl } from '../ui/heroIdentity.ts';
import { applyPaperSurface } from '../ui/paperTheme.ts';

type CompendiumTab = 'bestiary' | 'items';
type BestiaryFilter = 'all' | 'act1' | 'act2' | 'act3' | 'boss' | 'monster' | 'rival';
type ItemSlotFilter = 'all' | 'weapon' | 'offhand' | 'armor' | 'attunement' | 'consumable';
type ItemRarityFilter = 'all' | ItemRarity;

const TIER_ORDER: Record<EnemyTemplate['tier'], number> = {
  boss: 0,
  elite: 1,
  standard: 2,
  minion: 3,
};

const RARITY_ORDER: Record<ItemRarity, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  'very-rare': 3,
  legendary: 4,
  cursed: 5,
};

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function summarizeBonuses(it: GearItemDef): string[] {
  const b = it.bonuses;
  const tags: string[] = [];
  if (b.attackBonus) tags.push(`${b.attackBonus >= 0 ? '+' : ''}${b.attackBonus} Atk`);
  if (b.damageBonus) tags.push(`${b.damageBonus >= 0 ? '+' : ''}${b.damageBonus} Dmg`);
  if (b.spellAttackBonus) tags.push(`+${b.spellAttackBonus} Spell Atk`);
  if (b.spellDcBonus) tags.push(`+${b.spellDcBonus} Spell DC`);
  if (b.acBonus) tags.push(`+${b.acBonus} AC`);
  if (b.baseAc) tags.push(`Base AC ${b.baseAc}`);
  if (b.maxHpBonus) tags.push(`+${b.maxHpBonus} Max HP`);
  if (b.saveBonus) tags.push(`+${b.saveBonus} Saves`);
  if (b.initBonus) tags.push(`+${b.initBonus} Init`);
  if (b.speedBonusFt) tags.push(`+${b.speedBonusFt} ft Spd`);
  if (b.healingBonus) tags.push(`+${b.healingBonus} Heal`);
  if (b.critMin && b.critMin < 20) tags.push(`Crit ${b.critMin}-20`);
  if (b.extraDamageDice && b.extraDamageType) {
    tags.push(`+${b.extraDamageDice} ${b.extraDamageType.toUpperCase()}`);
  }
  if (b.physicalDmgReduction) tags.push(`-${b.physicalDmgReduction} Phys Dmg`);
  if (b.resistances?.length) {
    tags.push(`Res ${b.resistances.map((r) => r.toUpperCase()).join('/')}`);
  }
  if (b.setStat) tags.push(`Sets ${b.setStat.stat.toUpperCase()} ${b.setStat.value}`);
  return tags;
}

export class CompendiumScreen implements Screen {
  private root: HTMLElement | null = null;
  private activeTab: CompendiumTab = 'bestiary';
  private bestiaryFilter: BestiaryFilter = 'all';
  private bestiaryQuery = '';
  private bestiaryPage = 0;
  private itemSlotFilter: ItemSlotFilter = 'all';
  private itemRarityFilter: ItemRarityFilter = 'all';
  private itemQuery = '';
  private itemsPage = 0;

  constructor(
    private readonly uiRoot: HTMLElement,
    private readonly router: Router,
    private readonly sceneManager: SceneManager,
    private readonly audio: IAudioManager,
    private readonly saveManager: SaveManager,
  ) {}

  public enter(_id: ScreenId, params?: Record<string, unknown>): void {
    if (params?.tab === 'items') {
      this.activeTab = 'items';
    } else if (params?.tab === 'bestiary') {
      this.activeTab = 'bestiary';
    }

    this.sceneManager.setDiorama('courtyard');
    this.audio.startAmbient('fire');
    this.audio.playMusic('music:camp_town');

    this.root = document.createElement('div');
    this.root.className = 'compendium-backdrop paper-surface';
    applyPaperSurface(this.root);
    this.uiRoot.appendChild(this.root);
    this.render();
  }

  private getSortedEnemies(): EnemyTemplate[] {
    return Object.values(ENEMY_TEMPLATES).sort((a, b) => {
      if (a.actPool !== b.actPool) return a.actPool - b.actPool;
      if (TIER_ORDER[a.tier] !== TIER_ORDER[b.tier]) return TIER_ORDER[a.tier] - TIER_ORDER[b.tier];
      return a.name.localeCompare(b.name);
    });
  }

  private getAllItems(): { gear: GearItemDef[]; consumables: ConsumableDef[] } {
    const seenIds = new Set<string>();
    const gear: GearItemDef[] = [];
    for (const it of [...Object.values(BASIC_STARTER_ITEMS), ...ITEMS]) {
      if (seenIds.has(it.id)) continue;
      seenIds.add(it.id);
      gear.push(it);
    }
    gear.sort((a, b) => {
      if (RARITY_ORDER[a.rarity] !== RARITY_ORDER[b.rarity]) {
        return RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity];
      }
      return a.name.localeCompare(b.name);
    });
    return { gear, consumables: [...CONSUMABLES] };
  }

  private render(): void {
    if (!this.root) return;
    const allEnemies = this.getSortedEnemies();
    const { gear, consumables } = this.getAllItems();
    const totalItems = gear.length + consumables.length;
    const meta = this.saveManager.loadMeta();

    this.root.innerHTML = '';

    const shell = document.createElement('div');
    shell.className = 'compendium-shell';

    // Top Header
    const header = document.createElement('div');
    header.className = 'compendium-header parchment';
    header.innerHTML = `
      <div>
        <div class="pencil-meta-note">Expedition Field Folio · Monsters, Rivals &amp; Relics</div>
        <h1 class="title-font" style="margin:2px 0 0; font-size:32px; line-height:1;">Compendium Folder</h1>
      </div>
      <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
        <span class="wax-seal gold">${allEnemies.length} Enemies</span>
        <span class="wax-seal">${totalItems} Items</span>
        <button type="button" id="comp-back" class="retro-btn parchment-btn">← Return to Title [Esc]</button>
      </div>
    `;
    header.querySelector('#comp-back')?.addEventListener('click', () => {
      this.audio.play('blip');
      this.router.goTo('MAIN_MENU');
    });
    shell.appendChild(header);

    // Physical Folder Tabs
    const tabRow = document.createElement('div');
    tabRow.className = 'compendium-folder-tabs';
    tabRow.innerHTML = `
      <button type="button" class="compendium-folder-tab ${this.activeTab === 'bestiary' ? 'active' : ''}" data-tab="bestiary">
        📖 Bestiary · ${allEnemies.length}
      </button>
      <button type="button" class="compendium-folder-tab ${this.activeTab === 'items' ? 'active' : ''}" data-tab="items">
        🎒 Items &amp; Armory · ${totalItems}
      </button>
    `;
    tabRow.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.tab as CompendiumTab;
        if (next === this.activeTab) return;
        this.audio.play('blip');
        this.activeTab = next;
        this.render();
      });
    });
    shell.appendChild(tabRow);

    // Folder Body
    const body = document.createElement('div');
    body.className = 'compendium-folder-body parchment';

    if (this.activeTab === 'bestiary') {
      const filtersBar = document.createElement('div');
      filtersBar.className = 'compendium-filter-bar';

      const pillsWrap = document.createElement('div');
      pillsWrap.className = 'compendium-pills';
      const bestPills: Array<{ id: BestiaryFilter; label: string }> = [
        { id: 'all', label: `All (${allEnemies.length})` },
        { id: 'act1', label: 'Act 1' },
        { id: 'act2', label: 'Act 2' },
        { id: 'act3', label: 'Act 3' },
        { id: 'boss', label: 'Bosses' },
        { id: 'monster', label: 'Monsters' },
        { id: 'rival', label: 'Rival Classes' },
      ];
      for (const p of bestPills) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `compendium-pill ${this.bestiaryFilter === p.id ? 'active' : ''}`;
        btn.textContent = p.label;
        btn.addEventListener('click', () => {
          this.audio.play('blip');
          this.bestiaryFilter = p.id;
          this.bestiaryPage = 0;
          this.render();
        });
        pillsWrap.appendChild(btn);
      }

      const search = document.createElement('input');
      search.type = 'search';
      search.className = 'compendium-search';
      search.placeholder = 'Search enemy, weakness, trait...';
      search.value = this.bestiaryQuery;

      const gridHost = document.createElement('div');
      gridHost.className = 'compendium-grid bestiary-cols';
      const pagerHost = document.createElement('div');
      pagerHost.className = 'compendium-pager';

      search.addEventListener('input', () => {
        this.bestiaryQuery = search.value;
        this.bestiaryPage = 0;
        this.renderBestiaryGrid(gridHost, pagerHost, allEnemies, meta);
      });

      filtersBar.append(pillsWrap, search);
      body.appendChild(filtersBar);
      this.renderBestiaryGrid(gridHost, pagerHost, allEnemies, meta);
      body.append(gridHost, pagerHost);
    } else {
      const filtersBar = document.createElement('div');
      filtersBar.className = 'compendium-filter-bar';

      const slotPills = document.createElement('div');
      slotPills.className = 'compendium-pills';
      const slotDefs: Array<{ id: ItemSlotFilter; label: string }> = [
        { id: 'all', label: 'All Slots' },
        { id: 'weapon', label: 'Weapons' },
        { id: 'offhand', label: 'Off-Hands & Shields' },
        { id: 'armor', label: 'Armor' },
        { id: 'attunement', label: 'Trinkets & Attunement' },
        { id: 'consumable', label: `Consumables (${consumables.length})` },
      ];
      for (const s of slotDefs) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `compendium-pill ${this.itemSlotFilter === s.id ? 'active' : ''}`;
        btn.textContent = s.label;
        btn.addEventListener('click', () => {
          this.audio.play('blip');
          this.itemSlotFilter = s.id;
          this.itemsPage = 0;
          this.render();
        });
        slotPills.appendChild(btn);
      }

      const rarityPills = document.createElement('div');
      rarityPills.className = 'compendium-pills';
      const rarDefs: Array<{ id: ItemRarityFilter; label: string }> = [
        { id: 'all', label: 'Any Rarity' },
        { id: 'common', label: 'Common' },
        { id: 'uncommon', label: 'Uncommon' },
        { id: 'rare', label: 'Rare' },
        { id: 'very-rare', label: 'Very Rare' },
        { id: 'legendary', label: 'Legendary' },
      ];
      for (const r of rarDefs) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `compendium-pill ${this.itemRarityFilter === r.id ? 'active' : ''}`;
        btn.textContent = r.label;
        btn.addEventListener('click', () => {
          this.audio.play('blip');
          this.itemRarityFilter = r.id;
          this.itemsPage = 0;
          this.render();
        });
        rarityPills.appendChild(btn);
      }

      const search = document.createElement('input');
      search.type = 'search';
      search.className = 'compendium-search';
      search.placeholder = 'Search gear, damage type, stat bonus...';
      search.value = this.itemQuery;

      const gridHost = document.createElement('div');
      gridHost.className = 'compendium-grid items-cols';
      const pagerHost = document.createElement('div');
      pagerHost.className = 'compendium-pager';

      search.addEventListener('input', () => {
        this.itemQuery = search.value;
        this.itemsPage = 0;
        this.renderItemsGrid(gridHost, pagerHost, gear, consumables);
      });

      filtersBar.append(slotPills, rarityPills, search);
      body.appendChild(filtersBar);
      this.renderItemsGrid(gridHost, pagerHost, gear, consumables);
      body.append(gridHost, pagerHost);
    }

    shell.appendChild(body);
    this.root.appendChild(shell);
  }

  private renderPagerControls(
    pagerHost: HTMLElement,
    totalCount: number,
    pageIdx: number,
    pageSize: number,
    onChangePage: (next: number) => void,
  ): number {
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const clampedPage = Math.max(0, Math.min(pageIdx, totalPages - 1));
    const start = totalCount === 0 ? 0 : clampedPage * pageSize + 1;
    const end = Math.min(totalCount, (clampedPage + 1) * pageSize);

    pagerHost.innerHTML = `
      <span class="compendium-pager-info">Showing ${start}–${end} of ${totalCount}</span>
      <div class="compendium-pager-btns">
        <button type="button" class="retro-btn parchment-btn comp-pg-prev" ${clampedPage <= 0 ? 'disabled' : ''}>◀ Prev</button>
        <span class="compendium-pager-page">Page ${clampedPage + 1} / ${totalPages}</span>
        <button type="button" class="retro-btn parchment-btn comp-pg-next" ${clampedPage >= totalPages - 1 ? 'disabled' : ''}>Next ▶</button>
      </div>
    `;
    pagerHost.querySelector('.comp-pg-prev')?.addEventListener('click', () => {
      if (clampedPage > 0) {
        this.audio.play('blip');
        onChangePage(clampedPage - 1);
      }
    });
    pagerHost.querySelector('.comp-pg-next')?.addEventListener('click', () => {
      if (clampedPage < totalPages - 1) {
        this.audio.play('blip');
        onChangePage(clampedPage + 1);
      }
    });
    return clampedPage;
  }

  private renderBestiaryGrid(
    host: HTMLElement,
    pagerHost: HTMLElement,
    sourceList: EnemyTemplate[],
    meta: ReturnType<SaveManager['loadMeta']>,
  ): void {
    const q = this.bestiaryQuery.trim().toLowerCase();
    const list = sourceList.filter((tpl) => {
      if (this.bestiaryFilter === 'act1' && tpl.actPool !== 1) return false;
      if (this.bestiaryFilter === 'act2' && tpl.actPool !== 2) return false;
      if (this.bestiaryFilter === 'act3' && tpl.actPool !== 3) return false;
      if (this.bestiaryFilter === 'boss' && !tpl.isBoss) return false;
      if (this.bestiaryFilter === 'monster' && tpl.isRivalClass) return false;
      if (this.bestiaryFilter === 'rival' && !tpl.isRivalClass) return false;
      if (!q) return true;
      const hay = [
        tpl.name,
        tpl.classOrKind,
        tpl.archetype,
        tpl.tacticalNote ?? '',
        ...(tpl.vulnerabilities ?? []),
        ...(tpl.resistances ?? []),
        ...(tpl.immunities ?? []),
        ...(tpl.enemyTraits ?? []).map((t) => ENEMY_TRAIT_META[t]?.label ?? t),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    const PAGE_SIZE = 6;
    this.bestiaryPage = this.renderPagerControls(pagerHost, list.length, this.bestiaryPage, PAGE_SIZE, (next) => {
      this.bestiaryPage = next;
      this.renderBestiaryGrid(host, pagerHost, sourceList, meta);
    });

    host.innerHTML = '';
    if (list.length === 0) {
      host.innerHTML = `<div class="compendium-empty">No foes match your current filter or search.</div>`;
      return;
    }

    const slice = list.slice(this.bestiaryPage * PAGE_SIZE, (this.bestiaryPage + 1) * PAGE_SIZE);
    for (const tpl of slice) {
      const rec = meta.bestiary[tpl.templateId];
      const portUrl = getHeroPortraitUrl(tpl.visualKind);
      const traitBadges = (tpl.enemyTraits ?? [])
        .map((tid) => {
          const tmeta = ENEMY_TRAIT_META[tid];
          if (!tmeta) return '';
          return `<span class="comp-tag trait" title="${esc(tmeta.desc)}">${esc(tmeta.label)}</span>`;
        })
        .join('');
      const weakHtml = (tpl.vulnerabilities ?? [])
        .map((d) => `<span class="comp-tag weak">Weak: ${esc(d.toUpperCase())}</span>`)
        .join('');
      const resHtml = (tpl.resistances ?? [])
        .map((d) => `<span class="comp-tag res">Res: ${esc(d.toUpperCase())}</span>`)
        .join('');
      const immHtml = (tpl.immunities ?? [])
        .map((d) => `<span class="comp-tag imm">Imm: ${esc(d.toUpperCase())}</span>`)
        .join('');
      const abHtml = tpl.abilities
        .slice(0, 2)
        .map((ab) => `<li><strong>${esc(ab.name)}:</strong> ${esc(ab.description)}</li>`)
        .join('');

      const isEvilPortrait = tpl.isRivalClass || (tpl.isBoss && hasHeroSpriteSheet(tpl.visualKind));
      const card = document.createElement('article');
      card.className = `compendium-card ${tpl.isBoss ? 'is-boss' : ''} ${tpl.isRivalClass ? 'is-rival' : ''}`;
      card.innerHTML = `
        <div class="comp-card-top">
          <img class="comp-portrait${isEvilPortrait ? ' evil-rival-portrait' : ''}" src="${esc(portUrl)}" alt="${esc(tpl.name)}" loading="lazy" />
          <div style="flex:1; min-width:0;">
            <div class="comp-badges-row">
              <span class="comp-tag act">Act ${tpl.actPool}</span>
              <span class="comp-tag tier-${tpl.tier}">${tpl.tier.toUpperCase()}</span>
              ${tpl.isRivalClass ? '<span class="comp-tag rival">RIVAL CLASS</span>' : ''}
              <span class="comp-tag role">${esc(tpl.archetype.toUpperCase())}</span>
            </div>
            <h3 class="title-font comp-card-title">${esc(tpl.name)}</h3>
            <div class="comp-card-sub">${esc(tpl.classOrKind)}</div>
          </div>
        </div>
        <div class="comp-stat-row">
          <span><strong>HP</strong> ${tpl.maxHp}</span>
          <span><strong>AC</strong> ${tpl.ac}</span>
          <span><strong>SPD</strong> ${tpl.speedFt} ft</span>
          <span><strong>Tracker</strong> ${rec?.seen ? `Seen · Slain ${rec.kills}` : 'Unencountered'}</span>
        </div>
        ${weakHtml || resHtml || immHtml || traitBadges ? `<div class="comp-tags-wrap">${weakHtml}${resHtml}${immHtml}${traitBadges}</div>` : ''}
        <ul class="comp-abilities-list">${abHtml}</ul>
        ${tpl.tacticalNote ? `<div class="comp-tactical-note">${esc(tpl.tacticalNote)}</div>` : ''}
      `;
      host.appendChild(card);
    }
  }

  private renderItemsGrid(
    host: HTMLElement,
    pagerHost: HTMLElement,
    gearList: GearItemDef[],
    consList: ConsumableDef[],
  ): void {
    const q = this.itemQuery.trim().toLowerCase();
    const filteredGear =
      this.itemSlotFilter === 'consumable'
        ? []
        : gearList.filter((it) => {
            if (this.itemSlotFilter !== 'all' && it.slot !== this.itemSlotFilter) return false;
            if (this.itemRarityFilter !== 'all' && it.rarity !== this.itemRarityFilter) return false;
            if (!q) return true;
            const hay = `${it.name} ${it.slot} ${it.rarity} ${it.summary} ${summarizeBonuses(it).join(' ')}`.toLowerCase();
            return hay.includes(q);
          });
    const filteredConsumables =
      this.itemSlotFilter === 'all' || this.itemSlotFilter === 'consumable'
        ? consList.filter((c) => {
            if (this.itemRarityFilter !== 'all') return false;
            if (!q) return true;
            return `${c.name} ${c.effect} ${c.summary}`.toLowerCase().includes(q);
          })
        : [];

    const combined: Array<
      | { kind: 'gear'; item: GearItemDef }
      | { kind: 'consumable'; item: ConsumableDef }
    > = [
      ...filteredGear.map((item) => ({ kind: 'gear' as const, item })),
      ...filteredConsumables.map((item) => ({ kind: 'consumable' as const, item })),
    ];

    const PAGE_SIZE = 12;
    this.itemsPage = this.renderPagerControls(pagerHost, combined.length, this.itemsPage, PAGE_SIZE, (next) => {
      this.itemsPage = next;
      this.renderItemsGrid(host, pagerHost, gearList, consList);
    });

    host.innerHTML = '';
    if (combined.length === 0) {
      host.innerHTML = `<div class="compendium-empty">No items match your current slot, rarity, or search filters.</div>`;
      return;
    }

    const slice = combined.slice(this.itemsPage * PAGE_SIZE, (this.itemsPage + 1) * PAGE_SIZE);
    for (const entry of slice) {
      if (entry.kind === 'gear') {
        const it = entry.item;
        const slotLabel = isShieldItem(it)
          ? 'Shield (Off-Hand)'
          : it.slot === 'attunement'
            ? 'Trinket / Attunement'
            : it.slot === 'offhand'
              ? 'Off-Hand'
              : it.slot === 'armor'
                ? 'Armor'
                : 'Weapon';
        const tags = summarizeBonuses(it);
        if (it.slot === 'weapon') {
          const wp = resolveWeaponProfile(it);
          tags.unshift(`${wp.dice} ${wp.damageType}`);
        } else if (it.isOffhandWeapon && it.offhandDamageDice && it.offhandDamageType) {
          tags.unshift(`${it.offhandDamageDice} ${it.offhandDamageType}`);
        }
        const tagsHtml = tags.slice(0, 4).map((t) => `<span class="comp-tag">${esc(t)}</span>`).join('');

        const card = document.createElement('article');
        card.className = `compendium-card item-card rarity-${it.rarity}`;
        card.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
            <div>
              <div class="comp-badges-row">
                <span class="comp-tag rarity-badge-${it.rarity}">${esc(it.rarity.toUpperCase())}</span>
                <span class="comp-tag">${esc(slotLabel)}</span>
                ${it.twoHanded ? '<span class="comp-tag">2H</span>' : ''}
              </div>
              <h3 class="title-font comp-card-title">${esc(it.name)}</h3>
            </div>
            <span class="comp-gold-tag">${it.costGold}G</span>
          </div>
          ${tagsHtml ? `<div class="comp-tags-wrap">${tagsHtml}</div>` : ''}
          <p class="comp-item-desc">${esc(it.summary)}</p>
          ${it.proficiencyReq && !it.universalMastery ? `<div class="comp-tactical-note">Requires: ${esc(it.proficiencyReq.replace('_', ' '))}</div>` : ''}
        `;
        host.appendChild(card);
      } else {
        const c = entry.item;
        const card = document.createElement('article');
        card.className = 'compendium-card item-card rarity-uncommon';
        card.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
            <div>
              <div class="comp-badges-row">
                <span class="comp-tag">CONSUMABLE</span>
                <span class="comp-tag">${esc(c.effect.toUpperCase())}</span>
              </div>
              <h3 class="title-font comp-card-title">${esc(c.name)}</h3>
            </div>
            <span class="comp-gold-tag">${c.costGold}G</span>
          </div>
          <p class="comp-item-desc">${esc(c.summary)}</p>
        `;
        host.appendChild(card);
      }
    }
  }

  public onKey(e: KeyboardEvent): boolean {
    if (e.key === 'Escape') {
      this.audio.play('blip');
      this.router.goTo('MAIN_MENU');
      return true;
    }
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return false;
    if (e.key === 'ArrowRight') {
      const btn = this.root?.querySelector<HTMLButtonElement>('.comp-pg-next');
      if (btn && !btn.disabled) {
        btn.click();
        return true;
      }
    } else if (e.key === 'ArrowLeft') {
      const btn = this.root?.querySelector<HTMLButtonElement>('.comp-pg-prev');
      if (btn && !btn.disabled) {
        btn.click();
        return true;
      }
    }
    return false;
  }

  public update(): void {}

  public exit(): void {
    this.root?.remove();
    this.root = null;
  }
}
