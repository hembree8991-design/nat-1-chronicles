import { BACKGROUNDS } from '../data/backgrounds.ts';
import type { BlessingId } from '../data/blessings.ts';
import {
  CONSUMABLES,
  CONSUMABLES_BY_ID,
  ITEMS,
  ITEMS_BY_ID,
  pickRandomGear,
  type ConsumableDef,
  type GearItemDef,
} from '../data/items.ts';
import { ALL_HERO_SPELL_IDS, SPELLS } from '../data/spells.ts';
import {
  computeEffectiveSheet,
  createLevel12EndlessParty,
  generateHero,
  getMaxCastableSlotLevel,
  isHeroCaster,
  rerollPartyTymora,
  type HeroCharacter,
} from './characterGen.ts';
import { SeededRng } from './dice.ts';
import {
  DEFAULT_DIFFICULTY,
  getDifficultyConfig,
  type DifficultyId,
} from './difficulty.ts';
import { generateActMap, type ActMapState } from './mapGen.ts';
import type { EncounterId, Unit } from './types.ts';

export interface MercenaryContract {
  id: string;
  hero: HeroCharacter;
  level: number;
  costGold: number;
  pinned: boolean;
}

export interface GuildServiceOffer {
  id: string;
  kind: 'consumable' | 'gear_crate' | 'ai_reeducate' | 'inn_rest' | 'temple_revive';
  name: string;
  description: string;
  costGold: number;
  purchased: boolean;
  consumableId?: string;
  itemId?: string;
}

export interface WaystationState {
  contracts: MercenaryContract[];
  services: GuildServiceOffer[];
  rerollCount: number;
}

export interface EndlessState {
  wave: number;
  hazardName: string;
  hazardDesc: string;
  pitStopReady: boolean;
}

export interface RunState {
  mode: 'run' | 'sandbox' | 'endless';
  difficulty: DifficultyId;
  seed: number;
  act: 1 | 2 | 3;
  nodeIndex: number;
  encountersWon: number;
  gold: number;
  guildTier: 1 | 2 | 3 | 4 | 5;
  inspiration: { cur: number; max: number };
  blessings: BlessingId[];
  actMap: ActMapState;
  activeNodeId: string | null;
  campfiresUsed: number;
  act1Cleared: boolean;
  act2Cleared: boolean;
  act3Cleared: boolean;
  firstCombatStarted: boolean;
  endless?: EndlessState;
  activeParty: HeroCharacter[];
  bench: HeroCharacter[];
  partyPack: GearItemDef[];
  consumableBelt: Array<ConsumableDef | null>;
  waystation: WaystationState | null;
  pinnedContracts: MercenaryContract[];
}

export interface HireOutcome {
  ok: boolean;
  error?: string;
  needsDismiss?: boolean;
  hiredHero?: HeroCharacter;
}

export const ENDLESS_HAZARDS: Array<{ name: string; desc: string }> = [
  { name: 'Scorching Brazier Arena', desc: 'All combatants take 2 Fire sear every cycle unless resistant.' },
  { name: 'Miasma of the Catacombs', desc: 'Healing received is reduced by 20% across the arena.' },
  { name: 'Arcane Overcharge', desc: 'All spell damage deals +25% volatile surge damage.' },
  { name: 'Bloodmoon Frenzy', desc: 'All attacks crit on 19–20 across both teams.' },
];

let nextEconId = 1;

/**
 * Pricing scales strictly by Level (with Noble discount if active),
 * NEVER by stat rolls, spell cleanliness, or trait synergy.
 */
export function calculateHireCost(
  level: number,
  _guildTier = 1,
  hasNoble = false,
): number {
  const base = 6 + level * 3;
  return Math.max(4, Math.round(base * (hasNoble ? 0.85 : 1)));
}

export function calculateSeveranceRefund(hero: HeroCharacter): number {
  return Math.max(2, Math.floor(hero.hireCostBasis * 0.5));
}

export function getPartyLevel(party: HeroCharacter[]): number {
  const living = party.filter((h) => h.alive);
  if (living.length === 0) return 3;
  return Math.max(3, Math.min(12, Math.round(living.reduce((s, h) => s + h.level, 0) / living.length)));
}

export function getPartyBackgroundFlags(party: HeroCharacter[]): {
  hasNoble: boolean;
  hasCriminal: boolean;
  hasCharlatan: boolean;
  hasAcolyte: boolean;
  partyInitBonus: number;
} {
  let hasNoble = false;
  let hasCriminal = false;
  let hasCharlatan = false;
  let hasAcolyte = false;
  let partyInitBonus = 0;

  for (const h of party) {
    if (!h.alive) continue;
    const bg = BACKGROUNDS[h.background];
    if (h.background === 'noble') hasNoble = true;
    if (h.background === 'criminal') hasCriminal = true;
    if (h.background === 'charlatan') hasCharlatan = true;
    if (h.background === 'acolyte') hasAcolyte = true;
    if (bg.partyInitBonus) partyInitBonus += bg.partyInitBonus;
  }
  return { hasNoble, hasCriminal, hasCharlatan, hasAcolyte, partyInitBonus };
}

export function createRunFromDraft(
  seed: number,
  draftedHeroes: HeroCharacter[],
  rng: SeededRng,
  mode: 'run' | 'sandbox' | 'endless' = 'run',
  difficulty: DifficultyId = DEFAULT_DIFFICULTY,
): RunState {
  const starterGear = pickRandomGear(rng, ['common', 'uncommon'], 3);
  return {
    mode,
    difficulty,
    seed,
    act: 1,
    nodeIndex: 1,
    encountersWon: 0,
    gold: 35,
    guildTier: 1,
    inspiration: { cur: 2, max: 2 },
    blessings: [],
    actMap: generateActMap(1, seed),
    activeNodeId: null,
    campfiresUsed: 0,
    act1Cleared: false,
    act2Cleared: false,
    act3Cleared: false,
    firstCombatStarted: false,
    activeParty: draftedHeroes.slice(0, 4),
    bench: [],
    partyPack: starterGear,
    consumableBelt: [
      { ...CONSUMABLES_BY_ID.potion_healing },
      { ...CONSUMABLES_BY_ID.potion_healing },
      { ...CONSUMABLES_BY_ID.oil_sharpness },
      null,
    ],
    waystation: null,
    pinnedContracts: [],
  };
}

export function createEndlessRun(
  seed: number,
  rng: SeededRng,
  difficulty: DifficultyId,
  existingRun?: RunState,
): RunState {
  const party = existingRun
    ? existingRun.activeParty.map((h) => ({ ...h, currentHp: h.maxHp, alive: true }))
    : createLevel12EndlessParty(rng);
  const base = existingRun
    ? {
        ...existingRun,
        mode: 'endless' as const,
        difficulty,
        activeParty: party,
        firstCombatStarted: true,
        waystation: null,
      }
    : createRunFromDraft(seed, party, rng, 'endless', difficulty);

  if (!existingRun) {
    base.gold = 90;
    base.partyPack = pickRandomGear(rng, ['uncommon', 'rare'], 4);
    base.firstCombatStarted = true;
  }
  base.endless = {
    wave: 1,
    hazardName: '',
    hazardDesc: '',
    pitStopReady: false,
  };
  return base;
}

export function getEndlessWaveMeta(wave: number, seed: number): {
  isElite: boolean;
  isBoss: boolean;
  encounterId: EncounterId;
  hazardName: string;
  hazardDesc: string;
} {
  const isBoss = wave % 5 === 0;
  const isElite = !isBoss && wave % 3 === 0;
  const encounterId: EncounterId = isBoss
    ? 'act3_boss'
    : isElite
      ? 'act3_elite'
      : 'endless_wave';
  if (isBoss) {
    const hz = ENDLESS_HAZARDS[(wave / 5 + seed) % ENDLESS_HAZARDS.length];
    return { isElite, isBoss, encounterId, hazardName: hz.name, hazardDesc: hz.desc };
  }
  return { isElite, isBoss, encounterId, hazardName: '', hazardDesc: '' };
}

export function grantBlessing(
  run: RunState,
  blessingId: BlessingId,
  rng: SeededRng = new SeededRng(run.seed + run.blessings.length * 73 + 19),
): void {
  if (run.blessings.includes(blessingId)) return;
  run.blessings.push(blessingId);

  if (blessingId === 'blessing_fortune' || blessingId === 'tymora_wild_reroll') {
    run.inspiration.max += 1;
    run.inspiration.cur = Math.min(run.inspiration.max, run.inspiration.cur + 1);
  }
  if (blessingId === 'tymora_wild_reroll') {
    rerollPartyTymora([...run.activeParty, ...run.bench], rng);
  }
  if (blessingId === 'asmodeus_infernal_ledger') {
    run.gold += 120;
    for (const h of [...run.activeParty, ...run.bench]) {
      while (h.equipment.attunement.length < 4) {
        h.equipment.attunement.push(null);
      }
    }
  }
  if (blessingId === 'oghma_forbidden_grimoire' || blessingId === 'vecna_severed_eye') {
    const highTierOnly = blessingId === 'vecna_severed_eye';
    for (const h of [...run.activeParty, ...run.bench]) {
      if (!isHeroCaster(h)) continue;
      const maxSlot = Math.min(6, getMaxCastableSlotLevel(h.classId, h.level, h.subclassName) + (highTierOnly ? 1 : 0));
      const pool = ALL_HERO_SPELL_IDS.filter((sid) => {
        const sp = SPELLS[sid];
        if (!sp || h.preparedSpellIds.includes(sid)) return false;
        return highTierOnly ? sp.slotLevel >= Math.min(3, maxSlot) && sp.slotLevel <= maxSlot : sp.slotLevel <= maxSlot;
      });
      for (let i = 0; i < 2 && pool.length > 0; i++) {
        const idx = Math.floor(rng.chance() * pool.length);
        h.preparedSpellIds.push(pool.splice(idx, 1)[0]);
      }
    }
  }
  if (blessingId === 'ilmater_martyrdom') {
    // Strip any magic weapons automatically back to Party Pack
    for (const h of [...run.activeParty, ...run.bench]) {
      if (h.equipment.weapon?.isMagicWeapon) {
        run.partyPack.push(h.equipment.weapon);
        h.equipment.weapon = null;
      }
    }
  }

  for (const h of [...run.activeParty, ...run.bench]) {
    const sheet = computeEffectiveSheet(h, run.blessings);
    h.maxHp = sheet.maxHp;
    h.currentHp = Math.min(h.currentHp, h.maxHp);
  }
}

export function advanceToNextAct(run: RunState): boolean {
  if (run.act >= 3) return false;
  run.act = (run.act + 1) as 1 | 2 | 3;
  run.actMap = generateActMap(run.act, run.seed + run.act * 991);
  run.activeNodeId = null;
  run.waystation = null;
  return true;
}

export function completeMapNode(run: RunState, nodeId: string | null): void {
  if (!nodeId) return;
  run.actMap.currentNodeId = nodeId;
  if (!run.actMap.visitedNodeIds.includes(nodeId)) {
    run.actMap.visitedNodeIds.push(nodeId);
  }
  const node = run.actMap.nodes.find((n) => n.id === nodeId);
  if (node?.type === 'boss') {
    run.actMap.bossDefeated = true;
    if (run.act === 1) run.act1Cleared = true;
    else if (run.act === 2) run.act2Cleared = true;
    else if (run.act === 3) run.act3Cleared = true;
  }
  run.activeNodeId = null;
}

export interface CampfireRestReport {
  heroId: string;
  heroName: string;
  healedHp: number;
  levelsGained: number;
  newLevel: number;
  hpGained: number;
  unlockedSubclass: boolean;
  newSpells: string[];
  earnedInteractiveLevel: boolean;
}

/**
 * Unified Long Rest inside Camp/Town Waystation:
 * - Heals all living heroes to 100% HP and clears staged debuffs/Wounded stacks.
 * - Active heroes earn +1 interactive Level-Up (Level 3 -> 12 across 9 Rest/Town stops!).
 * - Bench heroes receive 80% passive XP catch-up (and earn a level when crossing threshold).
 */
export function performCampfireLongRest(run: RunState): CampfireRestReport[] {
  const reports: CampfireRestReport[] = [];
  for (const h of run.activeParty) {
    if (!h.alive) continue;
    const prevHp = h.currentHp;
    const earned = h.level + h.pendingRestLevels < 12;
    if (earned) {
      h.pendingRestLevels += 1;
    }
    const sheet = computeEffectiveSheet(h, run.blessings);
    h.maxHp = sheet.maxHp;
    h.currentHp = h.maxHp;
    h.stagedBuffs = [];
    reports.push({
      heroId: h.id,
      heroName: h.name,
      healedHp: Math.max(0, h.currentHp - prevHp),
      levelsGained: 0,
      newLevel: h.level,
      hpGained: 0,
      unlockedSubclass: false,
      newSpells: [],
      earnedInteractiveLevel: earned,
    });
  }

  for (const h of run.bench) {
    if (!h.alive) continue;
    const prevHp = h.currentHp;
    const activeTargetLvl = getPartyLevel(run.activeParty);
    const earned = h.level + h.pendingRestLevels < Math.min(12, activeTargetLvl);
    if (earned) {
      h.pendingRestLevels += 1;
    }
    const sheet = computeEffectiveSheet(h, run.blessings);
    h.maxHp = sheet.maxHp;
    h.currentHp = h.maxHp;
    h.stagedBuffs = [];
    reports.push({
      heroId: h.id,
      heroName: h.name,
      healedHp: Math.max(0, h.currentHp - prevHp),
      levelsGained: 0,
      newLevel: h.level,
      hpGained: 0,
      unlockedSubclass: false,
      newSpells: [],
      earnedInteractiveLevel: earned,
    });
  }

  run.campfiresUsed += 1;
  return reports;
}

export function applyEndlessPitStopHeal(run: RunState): void {
  for (const h of [...run.activeParty, ...run.bench]) {
    if (!h.alive) continue;
    h.currentHp = Math.min(h.maxHp, h.currentHp + Math.ceil(h.maxHp * 0.35));
  }
}

export function performCampAction(
  run: RunState,
  action: 'sharpen' | 'briefing' | 'forage',
  _rng: SeededRng,
): string {
  if (action === 'briefing') {
    run.inspiration.cur = run.inspiration.max;
    return `Tactical Briefing complete! DM Inspiration refilled (${run.inspiration.cur}/${run.inspiration.max}).`;
  }
  if (action === 'sharpen') {
    for (const h of run.activeParty) {
      if (h.alive && !h.stagedBuffs.includes('oil_sharpness')) {
        h.stagedBuffs.push('oil_sharpness');
      }
    }
    return 'Honed blades by firelight! Active party gains Oil of Sharpness (+2 Atk/Dmg) for the next battle.';
  }
  run.gold += 10;
  const emptyIdx = run.consumableBelt.findIndex((c) => c === null);
  if (emptyIdx >= 0) {
    run.consumableBelt[emptyIdx] = { ...CONSUMABLES_BY_ID.potion_healing };
    return 'Foraged healing herbs (+1 Potion of Healing in belt) and salvaged +10 Gold!';
  }
  run.gold += 6;
  return 'Belt full — traded foraged herbs at camp for +16 Gold!';
}

export function findHeroInRun(
  run: RunState,
  heroId: string,
): { hero: HeroCharacter; zone: 'active' | 'bench'; index: number } | null {
  const aIdx = run.activeParty.findIndex((h) => h.id === heroId);
  if (aIdx >= 0) return { hero: run.activeParty[aIdx], zone: 'active', index: aIdx };
  const bIdx = run.bench.findIndex((h) => h.id === heroId);
  if (bIdx >= 0) return { hero: run.bench[bIdx], zone: 'bench', index: bIdx };
  return null;
}

export function stripAllGear(hero: HeroCharacter, pack: GearItemDef[]): number {
  let count = 0;
  if (hero.equipment.weapon) {
    pack.push(hero.equipment.weapon);
    hero.equipment.weapon = null;
    count++;
  }
  if (hero.equipment.armor) {
    pack.push(hero.equipment.armor);
    hero.equipment.armor = null;
    count++;
  }
  for (let i = 0; i < hero.equipment.attunement.length; i++) {
    const att = hero.equipment.attunement[i];
    if (att) {
      pack.push(att);
      hero.equipment.attunement[i] = null;
      count++;
    }
  }
  return count;
}

export function equipFromPack(
  run: RunState,
  heroId: string,
  packIdx: number,
  attuneSlotIdx?: number,
): { ok: boolean; warning?: string } {
  const found = findHeroInRun(run, heroId);
  const item = run.partyPack[packIdx];
  if (!found || !item) return { ok: false };

  if (run.blessings.includes('ilmater_martyrdom') && item.isMagicWeapon) {
    return { ok: false, warning: "Ilmater's Martyrdom forbids equipping Magic Weapons!" };
  }

  const { hero } = found;
  const maxAttune = run.blessings.includes('asmodeus_infernal_ledger') ? 4 : 3;
  while (hero.equipment.attunement.length < maxAttune) {
    hero.equipment.attunement.push(null);
  }

  run.partyPack.splice(packIdx, 1);

  if (item.slot === 'weapon') {
    if (hero.equipment.weapon) run.partyPack.push(hero.equipment.weapon);
    hero.equipment.weapon = item;
  } else if (item.slot === 'armor') {
    if (hero.equipment.armor) run.partyPack.push(hero.equipment.armor);
    hero.equipment.armor = item;
  } else {
    const emptyIdx = hero.equipment.attunement.findIndex((a) => a === null);
    const targetIdx =
      attuneSlotIdx !== undefined && attuneSlotIdx < maxAttune
        ? attuneSlotIdx
        : emptyIdx >= 0
          ? emptyIdx
          : 0;
    const prev = hero.equipment.attunement[targetIdx];
    if (prev) run.partyPack.push(prev);
    hero.equipment.attunement[targetIdx] = item;
  }

  const sheet = computeEffectiveSheet(hero, run.blessings);
  hero.maxHp = sheet.maxHp;
  hero.currentHp = Math.min(hero.currentHp, hero.maxHp);

  return {
    ok: true,
    warning: sheet.proficiencyWarnings[0],
  };
}

export function unequipToPack(
  run: RunState,
  heroId: string,
  slot: 'weapon' | 'armor' | 'attunement',
  attuneIdx?: number,
): boolean {
  const found = findHeroInRun(run, heroId);
  if (!found) return false;
  const { hero } = found;

  if (slot === 'weapon' && hero.equipment.weapon) {
    run.partyPack.push(hero.equipment.weapon);
    hero.equipment.weapon = null;
    return true;
  }
  if (slot === 'armor' && hero.equipment.armor) {
    run.partyPack.push(hero.equipment.armor);
    hero.equipment.armor = null;
    return true;
  }
  if (slot === 'attunement' && attuneIdx !== undefined) {
    const it = hero.equipment.attunement[attuneIdx];
    if (it) {
      run.partyPack.push(it);
      hero.equipment.attunement[attuneIdx] = null;
      const sheet = computeEffectiveSheet(hero, run.blessings);
      hero.maxHp = sheet.maxHp;
      hero.currentHp = Math.min(hero.currentHp, hero.maxHp);
      return true;
    }
  }
  return false;
}

export function swapActiveBench(run: RunState, activeIdx: number, benchIdx: number): boolean {
  const a = run.activeParty[activeIdx];
  const b = run.bench[benchIdx];
  if (!a || !b) return false;
  run.activeParty[activeIdx] = b;
  run.bench[benchIdx] = a;
  return true;
}

export function useConsumable(
  run: RunState,
  beltIdx: number,
  heroId: string,
  rng: SeededRng,
): { ok: boolean; message: string } {
  const item = run.consumableBelt[beltIdx];
  const found = findHeroInRun(run, heroId);
  if (!item || !found) return { ok: false, message: 'No consumable or hero.' };
  const { hero } = found;

  if (!hero.alive) return { ok: false, message: `${hero.name} is fallen and needs Temple Revival.` };
  if (item.effect === 'diamond') {
    return { ok: false, message: '300gp Diamond is reserved for Revivify/Temple Revival.' };
  }

  run.consumableBelt[beltIdx] = null;

  if (item.effect === 'heal') {
    const amt = rng.roll('2d4+2').total;
    hero.currentHp = Math.min(hero.maxHp, hero.currentHp + amt);
    return { ok: true, message: `${hero.name} drank Potion of Healing (+${amt} HP).` };
  }
  if (item.effect === 'greater_heal') {
    const amt = rng.roll('4d4+4').total;
    hero.currentHp = Math.min(hero.maxHp, hero.currentHp + amt);
    return { ok: true, message: `${hero.name} drank Greater Healing Potion (+${amt} HP).` };
  }
  if (!hero.stagedBuffs.includes(item.effect)) {
    hero.stagedBuffs.push(item.effect);
  }
  return { ok: true, message: `${hero.name} applied ${item.name} for next combat!` };
}

/**
 * Generates unified Town Tavern (4-5 mercenaries across ALL 12 classes rolled at current party level)
 * and Town Outfitter & Armory (weapons, shields, armor, foci, trinkets & consumables).
 */
export function generateWaystation(run: RunState, rng: SeededRng): WaystationState {
  const flags = getPartyBackgroundFlags(run.activeParty);
  const partyLvl = getPartyLevel(run.activeParty);
  const targetCount = flags.hasCharlatan ? 5 : 4;
  const contracts: MercenaryContract[] = run.pinnedContracts.map((c) => ({ ...c, pinned: true }));

  while (contracts.length < targetCount) {
    const costGold = calculateHireCost(partyLvl, run.guildTier, flags.hasNoble);
    const hero = generateHero(rng, { level: partyLvl, idPrefix: 'merc', hireCostBasis: costGold });
    if (run.blessings.includes('asmodeus_infernal_ledger')) {
      while (hero.equipment.attunement.length < 4) hero.equipment.attunement.push(null);
    }
    contracts.push({
      id: `ctr_${nextEconId++}`,
      hero,
      level: partyLvl,
      costGold,
      pinned: false,
    });
  }
  run.pinnedContracts = [];

  // Outfitter & Armory stock: 2 Weapons, 2 Armors, 2 Shields/Foci/Trinkets, 2 Consumables + Services
  const rarities: Array<'common' | 'uncommon' | 'rare'> =
    run.act >= 3 || run.mode === 'endless'
      ? ['uncommon', 'rare']
      : run.act === 2
        ? ['common', 'uncommon', 'rare']
        : ['common', 'uncommon'];

  const pickBySlot = (slot: 'weapon' | 'armor' | 'attunement', n: number): GearItemDef[] => {
    const pool = ITEMS.filter((it) => it.slot === slot && rarities.includes(it.rarity as 'common' | 'uncommon' | 'rare'));
    const copy = [...pool];
    const out: GearItemDef[] = [];
    while (out.length < n && copy.length > 0) {
      const idx = Math.floor(rng.chance() * copy.length);
      out.push(copy.splice(idx, 1)[0]);
    }
    return out;
  };

  const armoryItems = [
    ...pickBySlot('weapon', 2),
    ...pickBySlot('armor', 2),
    ...pickBySlot('attunement', 2),
  ];

  const services: GuildServiceOffer[] = [];
  for (const gear of armoryItems) {
    services.push({
      id: `srv_gear_${nextEconId++}`,
      kind: 'gear_crate',
      name: gear.name,
      description: `${gear.rarity.toUpperCase()} ${gear.slot.toUpperCase()}: ${gear.summary}`,
      costGold: gear.costGold,
      purchased: false,
      itemId: gear.id,
    });
  }

  const consPool = CONSUMABLES.slice(0, 5);
  for (let i = 0; i < 2; i++) {
    const potOffer = consPool[(Math.floor(rng.chance() * consPool.length) + i) % consPool.length];
    services.push({
      id: `srv_cons_${nextEconId++}`,
      kind: 'consumable',
      name: potOffer.name,
      description: potOffer.summary,
      costGold: potOffer.costGold,
      purchased: false,
      consumableId: potOffer.id,
    });
  }

  const hasDead = [...run.activeParty, ...run.bench].some((h) => !h.alive);
  if (hasDead) {
    const reviveCost = flags.hasAcolyte ? 15 : 20;
    services.push({
      id: `srv_revive_${nextEconId++}`,
      kind: 'temple_revive',
      name: 'Temple Resurrection',
      description: 'Restores a fallen hero to life at full HP.',
      costGold: reviveCost,
      purchased: false,
    });
  }

  const ws: WaystationState = {
    contracts,
    services,
    rerollCount: 0,
  };
  run.waystation = ws;
  return ws;
}

export function getRerollCost(run: RunState): number {
  if (run.blessings.includes('asmodeus_infernal_ledger')) return 0;
  const flags = getPartyBackgroundFlags(run.activeParty);
  return flags.hasNoble ? 2 : 3;
}

export function rerollWaystation(run: RunState, rng: SeededRng): boolean {
  if (!run.waystation) return false;
  const cost = getRerollCost(run);
  if (run.gold < cost) return false;
  run.gold -= cost;

  const flags = getPartyBackgroundFlags(run.activeParty);
  const partyLvl = getPartyLevel(run.activeParty);
  const targetCount = flags.hasCharlatan ? 5 : 4;
  const pinned = run.waystation.contracts.filter((c) => c.pinned);
  const next: MercenaryContract[] = [...pinned];

  while (next.length < targetCount) {
    const hireCost = calculateHireCost(partyLvl, run.guildTier, flags.hasNoble);
    const hero = generateHero(rng, { level: partyLvl, idPrefix: 'merc', hireCostBasis: hireCost });
    next.push({
      id: `ctr_${nextEconId++}`,
      hero,
      level: partyLvl,
      costGold: hireCost,
      pinned: false,
    });
  }

  run.waystation.contracts = next;
  run.waystation.rerollCount += 1;
  return true;
}

export function togglePinContract(run: RunState, contractId: string): boolean {
  if (!run.waystation) return false;
  const c = run.waystation.contracts.find((x) => x.id === contractId);
  if (!c) return false;
  c.pinned = !c.pinned;
  run.pinnedContracts = run.waystation.contracts.filter((x) => x.pinned);
  return c.pinned;
}

export function getGuildUpgradeCost(guildTier: number): number {
  return 12 + (guildTier - 1) * 6;
}

export function upgradeGuildTier(run: RunState): boolean {
  if (run.guildTier >= 5) return false;
  const cost = getGuildUpgradeCost(run.guildTier);
  if (run.gold < cost) return false;
  run.gold -= cost;
  run.guildTier = (run.guildTier + 1) as 1 | 2 | 3 | 4 | 5;
  return true;
}

export function dismissHero(
  run: RunState,
  heroId: string,
): { ok: boolean; refund: number; strippedCount: number } {
  const total = run.activeParty.length + run.bench.length;
  if (total <= 1) return { ok: false, refund: 0, strippedCount: 0 };

  const found = findHeroInRun(run, heroId);
  if (!found) return { ok: false, refund: 0, strippedCount: 0 };

  const strippedCount = stripAllGear(found.hero, run.partyPack);
  const refund = calculateSeveranceRefund(found.hero);
  run.gold += refund;

  if (found.zone === 'active') {
    run.activeParty.splice(found.index, 1);
    if (run.bench.length > 0 && run.activeParty.length < 4) {
      const promoted = run.bench.shift()!;
      run.activeParty.push(promoted);
    }
  } else {
    run.bench.splice(found.index, 1);
  }

  return { ok: true, refund, strippedCount };
}

export function hireContract(
  run: RunState,
  contractId: string,
  _rng: SeededRng,
  dismissHeroId?: string,
): HireOutcome {
  if (!run.waystation) return { ok: false, error: 'Waystation not active.' };
  const idx = run.waystation.contracts.findIndex((c) => c.id === contractId);
  if (idx < 0) return { ok: false, error: 'Contract not found.' };

  const contract = run.waystation.contracts[idx];
  if (run.gold < contract.costGold) {
    return { ok: false, error: `Need ${contract.costGold}G.` };
  }

  const totalCount = run.activeParty.length + run.bench.length;
  if (totalCount >= 6) {
    if (!dismissHeroId) {
      return { ok: false, needsDismiss: true };
    }
    const dis = dismissHero(run, dismissHeroId);
    if (!dis.ok) return { ok: false, error: 'Could not dismiss selected hero.' };
  }

  run.gold -= contract.costGold;
  run.waystation.contracts.splice(idx, 1);

  if (run.activeParty.length < 4) {
    run.activeParty.push(contract.hero);
  } else {
    run.bench.push(contract.hero);
  }

  return { ok: true, hiredHero: contract.hero };
}

export function buyGuildService(run: RunState, serviceId: string): { ok: boolean; msg: string } {
  if (!run.waystation) return { ok: false, msg: 'No waystation.' };
  const srv = run.waystation.services.find((s) => s.id === serviceId);
  if (!srv || srv.purchased) return { ok: false, msg: 'Unavailable.' };
  if (run.gold < srv.costGold) return { ok: false, msg: `Need ${srv.costGold}G.` };

  if (srv.kind === 'consumable' && srv.consumableId) {
    const emptyIdx = run.consumableBelt.findIndex((c) => c === null);
    if (emptyIdx < 0) return { ok: false, msg: 'Consumable Belt is full (4/4)!' };
    const def = CONSUMABLES_BY_ID[srv.consumableId];
    if (!def) return { ok: false, msg: 'Unknown consumable.' };
    run.gold -= srv.costGold;
    srv.purchased = true;
    run.consumableBelt[emptyIdx] = { ...def };
    return { ok: true, msg: `Bought ${def.name} into Belt slot ${emptyIdx + 1}.` };
  }

  if (srv.kind === 'gear_crate' && srv.itemId) {
    const def = ITEMS_BY_ID[srv.itemId];
    if (!def) return { ok: false, msg: 'Unknown item.' };
    run.gold -= srv.costGold;
    srv.purchased = true;
    run.partyPack.push(def);
    return { ok: true, msg: `Added ${def.name} to Party Pack.` };
  }

  if (srv.kind === 'inn_rest') {
    run.gold -= srv.costGold;
    srv.purchased = true;
    for (const h of [...run.activeParty, ...run.bench]) {
      if (h.alive) h.currentHp = Math.min(h.maxHp, h.currentHp + Math.ceil(h.maxHp * 0.5));
    }
    return { ok: true, msg: 'Field Medic patched the party (+50% HP).' };
  }

  if (srv.kind === 'temple_revive') {
    const fallen = [...run.activeParty, ...run.bench].find((h) => !h.alive);
    if (!fallen) return { ok: false, msg: 'No fallen heroes to revive.' };
    run.gold -= srv.costGold;
    srv.purchased = true;
    fallen.alive = true;
    fallen.currentHp = fallen.maxHp;
    return { ok: true, msg: `${fallen.name} revived at full HP!` };
  }

  return { ok: false, msg: 'Unsupported service.' };
}

export function applyPostCombatSync(
  run: RunState,
  combatUnits: Unit[],
  victory: boolean,
  rng: SeededRng,
  encounterId: EncounterId = 'wave1',
): { goldEarned: number; xpEarned: number; strippedFallenCount: number; droppedItemName?: string } {
  run.firstCombatStarted = true;
  let strippedFallenCount = 0;

  for (const unit of combatUnits) {
    if (unit.team !== 'hero' || unit.isShadowDecoy) continue;
    const found = findHeroInRun(run, unit.heroCharacterId ?? unit.id);
    if (!found) continue;
    const { hero } = found;
    hero.stagedBuffs = [];

    if (unit.state === 'dead') {
      hero.alive = false;
      hero.currentHp = 0;
      strippedFallenCount += stripAllGear(hero, run.partyPack);
    } else if (unit.state === 'downed' || unit.state === 'stable') {
      hero.currentHp = 1;
    } else {
      hero.currentHp = Math.max(1, Math.min(hero.maxHp, unit.hp));
    }
  }

  let goldEarned = 0;
  let xpEarned = 0;
  let droppedItemName: string | undefined;

  if (victory) {
    run.encountersWon += 1;
    run.nodeIndex += 1;
    if (run.mode === 'run' && run.activeNodeId) {
      completeMapNode(run, run.activeNodeId);
    }

    const diff = getDifficultyConfig(run.difficulty);
    const flags = getPartyBackgroundFlags(run.activeParty);
    const fortuneMult = run.blessings.includes('blessing_fortune') ? 1.25 : 1;
    const isBoss =
      encounterId === 'miniboss' || encounterId === 'act2_boss' || encounterId === 'act3_boss';
    const isElite =
      encounterId === 'elite_pack' || encounterId === 'act2_elite' || encounterId === 'act3_elite';

    const actGoldMult = 1 + (run.act - 1) * 0.35;
    const baseGold = isBoss
      ? 36 + Math.floor(rng.chance() * 12)
      : isElite
        ? 22 + Math.floor(rng.chance() * 8)
        : encounterId === 'wave1' || encounterId === 'wave2'
          ? 12 + Math.floor(rng.chance() * 5)
          : 16 + Math.floor(rng.chance() * 6);

    goldEarned = Math.round(
      baseGold * actGoldMult * (flags.hasCriminal ? 1.2 : 1) * diff.goldMult * fortuneMult,
    );
    run.gold += goldEarned;

    const baseXp = isBoss ? 220 : isElite ? 160 : 120;
    xpEarned = Math.round(baseXp * diff.xpMult);
    for (const h of run.activeParty) {
      if (h.alive) h.xp += xpEarned;
    }
    // Bench heroes receive 80% passive XP catch-up
    const benchXp = Math.round(xpEarned * 0.8);
    for (const h of run.bench) {
      if (h.alive) h.xp += benchXp;
    }

    if (isElite || isBoss) {
      const rarities: Array<'uncommon' | 'rare'> = isBoss ? ['rare'] : ['uncommon', 'rare'];
      const drop = pickRandomGear(rng, rarities, 1, run.partyPack.map((i) => i.id))[0];
      if (drop) {
        run.partyPack.push(drop);
        droppedItemName = drop.name;
      }
    } else {
      const emptyBelt = run.consumableBelt.findIndex((c) => c === null);
      if (emptyBelt >= 0 && rng.chance() < 0.5) {
        const pot = { ...CONSUMABLES_BY_ID.potion_healing };
        run.consumableBelt[emptyBelt] = pot;
        droppedItemName = pot.name;
      } else {
        const drop = pickRandomGear(rng, ['common', 'uncommon'], 1, run.partyPack.map((i) => i.id))[0];
        if (drop) {
          run.partyPack.push(drop);
          droppedItemName = drop.name;
        }
      }
    }
  }

  // Asmodeus's Infernal Ledger Price: lose 15% of current Gold after every fight
  if (run.blessings.includes('asmodeus_infernal_ledger') && run.gold > 0) {
    const tithe = Math.max(1, Math.floor(run.gold * 0.15));
    run.gold = Math.max(0, run.gold - tithe);
  }

  return { goldEarned, xpEarned, strippedFallenCount, droppedItemName };
}
