import { BACKGROUNDS } from '../data/backgrounds.ts';
import type { BlessingId } from '../data/blessings.ts';
import {
  CONSUMABLES,
  CONSUMABLES_BY_ID,
  ITEMS_BY_ID,
  pickRandomGear,
  type ConsumableDef,
  type GearItemDef,
} from '../data/items.ts';
import {
  applyCampfireLevelUp,
  computeEffectiveSheet,
  generateHero,
  type HeroCharacter,
} from './characterGen.ts';
import { SeededRng } from './dice.ts';
import {
  DEFAULT_DIFFICULTY,
  getDifficultyConfig,
  type DifficultyId,
} from './difficulty.ts';
import { generateAct1Map, type ActMapState } from './mapGen.ts';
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

export interface RunState {
  mode: 'run' | 'sandbox';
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

let nextEconId = 1;

/**
 * Pricing scales strictly by Level and Guild Tier (with Noble discount if active),
 * NEVER by stat rolls, spell cleanliness, or trait synergy.
 */
export function calculateHireCost(
  level: number,
  guildTier: number,
  hasNoble = false,
): number {
  const base = 4 + level * 2 + (guildTier - 1) * 2;
  return Math.max(3, Math.round(base * (hasNoble ? 0.85 : 1)));
}

export function calculateSeveranceRefund(hero: HeroCharacter): number {
  return Math.max(2, Math.floor(hero.hireCostBasis * 0.5));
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
  mode: 'run' | 'sandbox' = 'run',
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
    gold: 25,
    guildTier: 1,
    inspiration: { cur: 2, max: 2 },
    blessings: [],
    actMap: generateAct1Map(seed),
    activeNodeId: null,
    campfiresUsed: 0,
    act1Cleared: false,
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

export function grantBlessing(run: RunState, blessingId: BlessingId): void {
  if (run.blessings.includes(blessingId)) return;
  run.blessings.push(blessingId);
  if (blessingId === 'blessing_fortune') {
    run.inspiration.max += 1;
    run.inspiration.cur = Math.min(run.inspiration.max, run.inspiration.cur + 1);
  }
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
    run.act1Cleared = true;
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
}

export function performCampfireLongRest(run: RunState): CampfireRestReport[] {
  const reports: CampfireRestReport[] = [];
  for (const h of [...run.activeParty, ...run.bench]) {
    if (!h.alive) continue;
    const prevHp = h.currentHp;
    const lvlRes = applyCampfireLevelUp(h, run.blessings);
    const sheet = computeEffectiveSheet(h, run.blessings);
    h.maxHp = sheet.maxHp;
    h.currentHp = h.maxHp;
    h.stagedBuffs = [];
    reports.push({
      heroId: h.id,
      heroName: h.name,
      healedHp: Math.max(0, h.currentHp - prevHp),
      levelsGained: lvlRes.levelsGained,
      newLevel: h.level,
      hpGained: lvlRes.hpGained,
      unlockedSubclass: lvlRes.unlockedSubclass,
      newSpells: lvlRes.newSpells,
    });
  }
  run.campfiresUsed += 1;
  return reports;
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
  // forage
  run.gold += 8;
  const emptyIdx = run.consumableBelt.findIndex((c) => c === null);
  if (emptyIdx >= 0) {
    run.consumableBelt[emptyIdx] = { ...CONSUMABLES_BY_ID.potion_healing };
    return 'Foraged healing herbs (+1 Potion of Healing in belt) and salvaged +8 Gold!';
  }
  run.gold += 6;
  return 'Belt full — traded foraged herbs at camp for +14 Gold!';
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
  for (let i = 0; i < 3; i++) {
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
  attuneSlotIdx?: 0 | 1 | 2,
): { ok: boolean; warning?: string } {
  const found = findHeroInRun(run, heroId);
  const item = run.partyPack[packIdx];
  if (!found || !item) return { ok: false };

  const { hero } = found;
  run.partyPack.splice(packIdx, 1);

  if (item.slot === 'weapon') {
    if (hero.equipment.weapon) run.partyPack.push(hero.equipment.weapon);
    hero.equipment.weapon = item;
  } else if (item.slot === 'armor') {
    if (hero.equipment.armor) run.partyPack.push(hero.equipment.armor);
    hero.equipment.armor = item;
  } else {
    const targetIdx =
      attuneSlotIdx ??
      ((hero.equipment.attunement.findIndex((a) => a === null) as 0 | 1 | 2 | -1) === -1
        ? 0
        : (hero.equipment.attunement.findIndex((a) => a === null) as 0 | 1 | 2));
    const prev = hero.equipment.attunement[targetIdx];
    if (prev) run.partyPack.push(prev);
    hero.equipment.attunement[targetIdx] = item;
  }

  const sheet = computeEffectiveSheet(hero);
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
  attuneIdx?: 0 | 1 | 2,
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
      const sheet = computeEffectiveSheet(hero);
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

function rollContractLevel(guildTier: number, rng: SeededRng): number {
  const minLvl = Math.max(1, guildTier - 1);
  const maxLvl = Math.min(4, guildTier + 1);
  return minLvl + Math.floor(rng.chance() * (maxLvl - minLvl + 1));
}

export function generateWaystation(run: RunState, rng: SeededRng): WaystationState {
  const flags = getPartyBackgroundFlags(run.activeParty);
  const targetCount = flags.hasCharlatan ? 5 : 4;
  const contracts: MercenaryContract[] = run.pinnedContracts.map((c) => ({ ...c, pinned: true }));

  while (contracts.length < targetCount) {
    const level = rollContractLevel(run.guildTier, rng);
    const costGold = calculateHireCost(level, run.guildTier, flags.hasNoble);
    const hero = generateHero(rng, { level, idPrefix: 'merc', hireCostBasis: costGold });
    contracts.push({
      id: `ctr_${nextEconId++}`,
      hero,
      level,
      costGold,
      pinned: false,
    });
  }
  run.pinnedContracts = [];

  const potOffer = CONSUMABLES[Math.floor(rng.chance() * 4)];
  const gearOffer = pickRandomGear(
    rng,
    run.guildTier >= 3 ? ['uncommon', 'rare'] : ['common', 'uncommon'],
    1,
  )[0] ?? ITEMS_BY_ID.cloak_of_protection;

  const services: GuildServiceOffer[] = [
    {
      id: `srv_cons_${nextEconId++}`,
      kind: 'consumable',
      name: potOffer.name,
      description: potOffer.summary,
      costGold: potOffer.costGold,
      purchased: false,
      consumableId: potOffer.id,
    },
    {
      id: `srv_gear_${nextEconId++}`,
      kind: 'gear_crate',
      name: gearOffer.name,
      description: `${gearOffer.rarity.toUpperCase()} Gear: ${gearOffer.summary}`,
      costGold: gearOffer.costGold,
      purchased: false,
      itemId: gearOffer.id,
    },
    {
      id: `srv_inn_${nextEconId++}`,
      kind: 'inn_rest',
      name: 'Field Medic Patch-Up',
      description: 'Restores 50% HP to all living heroes (Long Rests & Leveling happen at Campfires).',
      costGold: 10,
      purchased: false,
    },
  ];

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
  const flags = getPartyBackgroundFlags(run.activeParty);
  return flags.hasNoble ? 2 : 3;
}

export function rerollWaystation(run: RunState, rng: SeededRng): boolean {
  if (!run.waystation) return false;
  const cost = getRerollCost(run);
  if (run.gold < cost) return false;
  run.gold -= cost;

  const flags = getPartyBackgroundFlags(run.activeParty);
  const targetCount = flags.hasCharlatan ? 5 : 4;
  const pinned = run.waystation.contracts.filter((c) => c.pinned);
  const next: MercenaryContract[] = [...pinned];

  while (next.length < targetCount) {
    const level = rollContractLevel(run.guildTier, rng);
    const hireCost = calculateHireCost(level, run.guildTier, flags.hasNoble);
    const hero = generateHero(rng, { level, idPrefix: 'merc', hireCostBasis: hireCost });
    next.push({
      id: `ctr_${nextEconId++}`,
      hero,
      level,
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

  // Standard recruit into 4 Active + 2 Bench (no duplicate Guild Promotions; all leveling happens at Campfires)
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
    return { ok: true, msg: 'Field Medic patched the party (+50% HP; Long Rests & leveling occur at Campfires).' };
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
  let strippedFallenCount = 0;

  for (const unit of combatUnits) {
    if (unit.team !== 'hero') continue;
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
    if (run.activeNodeId) {
      completeMapNode(run, run.activeNodeId);
    }

    const diff = getDifficultyConfig(run.difficulty);
    const flags = getPartyBackgroundFlags(run.activeParty);
    const fortuneMult = run.blessings.includes('blessing_fortune') ? 1.25 : 1;

    const baseGold =
      encounterId === 'miniboss'
        ? 32 + Math.floor(rng.chance() * 10)
        : encounterId === 'elite_pack'
          ? 18 + Math.floor(rng.chance() * 6)
          : encounterId === 'skirmish'
            ? 12 + Math.floor(rng.chance() * 5)
            : encounterId === 'goblin_patrol'
              ? 10 + Math.floor(rng.chance() * 5)
              : 8 + Math.floor(rng.chance() * 5);

    goldEarned = Math.round(
      baseGold * (flags.hasCriminal ? 1.2 : 1) * diff.goldMult * fortuneMult,
    );
    run.gold += goldEarned;

    const baseXp =
      encounterId === 'miniboss'
        ? 200
        : encounterId === 'elite_pack'
          ? 150
          : encounterId === 'skirmish'
            ? 130
            : encounterId === 'goblin_patrol'
              ? 110
              : encounterId === 'wave2'
                ? 90
                : 80;
    xpEarned = Math.round(baseXp * diff.xpMult);
    for (const h of [...run.activeParty, ...run.bench]) {
      if (h.alive) h.xp += xpEarned;
    }

    // Guaranteed Rare/Uncommon Magic Item on Elites & Boss; else consumable or gear drop
    if (encounterId === 'elite_pack' || encounterId === 'miniboss') {
      const rarities: Array<'uncommon' | 'rare'> =
        encounterId === 'miniboss' ? ['rare'] : ['uncommon', 'rare'];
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

  return { goldEarned, xpEarned, strippedFallenCount, droppedItemName };
}
