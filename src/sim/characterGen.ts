import { BACKGROUNDS, BACKGROUND_LIST, type BackgroundId } from '../data/backgrounds.ts';
import type { BlessingId } from '../data/blessings.ts';
import { HERO_TEMPLATES } from '../data/classes.ts';
import type { GearItemDef, ProficiencyId } from '../data/items.ts';
import { RACES, RACE_LIST, type RaceId } from '../data/races.ts';
import { SPELLS } from '../data/spells.ts';
import { TRAITS } from '../data/traits.ts';
import { SeededRng } from './dice.ts';
import { clamp, mod } from './rules5e.ts';
import type {
  AbilityDef,
  AbilityScore,
  Alignment,
  Archetype,
  LawAxis,
  MoralAxis,
  SlotPool,
  TraitId,
  Unit,
  Vec2,
  VisualKind,
} from './types.ts';

export type CoreClassId = 'fighter' | 'cleric' | 'rogue' | 'wizard';
export type FutureClassId =
  | 'paladin'
  | 'barbarian'
  | 'ranger'
  | 'bard'
  | 'warlock'
  | 'sorcerer'
  | 'druid'
  | 'monk';
export type AnyClassId = CoreClassId | FutureClassId;

export const XP_THRESHOLDS: number[] = [0, 0, 120, 280, 520, 850, 1250, 1750, 2350, 3050, 3850, 4750, 5750];

export const CAMP_FEAT_POOL: Array<{ id: string; label: string; summary: string }> = [
  { id: 'Tough (+2 HP/Lvl)', label: 'Tough', summary: '+2 Max HP per Hero Level.' },
  { id: 'Alert (+3 Init)', label: 'Alert', summary: '+3 Initiative for faster opening turns.' },
  { id: 'War Caster (+2 Saves)', label: 'War Caster', summary: '+2 to all Saving Throws & Concentration checks.' },
];

export interface HeroEquipment {
  weapon: GearItemDef | null;
  armor: GearItemDef | null;
  attunement: [GearItemDef | null, GearItemDef | null, GearItemDef | null];
}

export interface HeroCharacter {
  id: string;
  name: string;
  raceId: RaceId;
  raceName: string;
  classId: CoreClassId;
  subclassName: string;
  visualKind: VisualKind;
  archetype: Archetype;
  level: number;
  xp: number;
  levelUpPoints: number;
  campFeats: string[];
  trimmedAbilityIds: string[];
  stats: Record<AbilityScore, number>;
  saveProfs: AbilityScore[];
  background: BackgroundId;
  proficiencies: ProficiencyId[];
  trait: TraitId;
  alignment: Alignment;
  baseMaxHp: number;
  maxHp: number;
  currentHp: number;
  baseAc: number;
  speedFt: number;
  preparedSpellIds: string[];
  equipment: HeroEquipment;
  stagedBuffs: string[];
  alive: boolean;
  hireCostBasis: number;
  /** Optional sandbox override for Ozric's Level-3 test slots */
  sandboxSlotOverride?: Record<1 | 2 | 3, SlotPool>;
}

export interface EffectiveSheet {
  stats: Record<AbilityScore, number>;
  ac: number;
  maxHp: number;
  saveBonus: number;
  initBonus: number;
  spellSaveDc: number;
  spellAttackBonus: number;
  profBonus: number;
  proficiencyWarnings: string[];
  nonProficientPenalty: boolean;
}

export interface BehaviorBreakdown {
  offensePct: number;
  supportPct: number;
  defensePct: number;
}

const NAMES_BY_CLASS: Record<CoreClassId, string[]> = {
  fighter: ['Alden', 'Bram', 'Garrick', 'Kaelen', 'Toren', 'Vael', 'Rowan'],
  cleric: ['Hilde', 'Sera', 'Maren', 'Anselm', 'Caelum', 'Nadia', 'Theron'],
  rogue: ['Vex', 'Lyra', 'Corvus', 'Nyx', 'Kip', 'Sylvi', 'Dorian'],
  wizard: ['Ozric', 'Vaelen', 'Isolde', 'Milo', 'Zariel', 'Orin', 'Talia'],
};

interface ClassSpec {
  visualKind: VisualKind;
  archetype: Archetype;
  hitDie: number;
  hpPerLvl: number;
  baseAc: number;
  primaryStat: AbilityScore;
  secondaryStat: AbilityScore;
  saveProfs: AbilityScore[];
  proficiencies: ProficiencyId[];
  subclassLvl3: string;
  coreAbilityIds: string[];
  poolSpellIds: string[];
}

const CLASS_SPECS: Record<CoreClassId, ClassSpec> = {
  fighter: {
    visualKind: 'fighter',
    archetype: 'frontliner',
    hitDie: 10,
    hpPerLvl: 6,
    baseAc: 17, // Chain + Shield baseline
    primaryStat: 'str',
    secondaryStat: 'con',
    saveProfs: ['str', 'con'],
    proficiencies: ['simple_weapons', 'martial_weapons', 'light_armor', 'medium_armor', 'heavy_armor', 'shields'],
    subclassLvl3: 'Champion',
    coreAbilityIds: ['longsword', 'second_wind', 'action_surge'],
    poolSpellIds: [],
  },
  cleric: {
    visualKind: 'cleric',
    archetype: 'support',
    hitDie: 8,
    hpPerLvl: 5,
    baseAc: 17, // Scale + Shield baseline
    primaryStat: 'wis',
    secondaryStat: 'con',
    saveProfs: ['wis', 'cha'],
    proficiencies: ['simple_weapons', 'light_armor', 'medium_armor', 'shields'],
    subclassLvl3: 'Life Domain',
    coreAbilityIds: ['mace', 'sacred_flame', 'cure_wounds', 'healing_word'],
    poolSpellIds: ['sacred_flame', 'cure_wounds', 'healing_word', 'bless', 'spiritual_weapon'],
  },
  rogue: {
    visualKind: 'rogue',
    archetype: 'skirmisher',
    hitDie: 8,
    hpPerLvl: 5,
    baseAc: 12, // Leather + DEX
    primaryStat: 'dex',
    secondaryStat: 'con',
    saveProfs: ['dex', 'int'],
    proficiencies: ['simple_weapons', 'martial_weapons', 'light_armor'],
    subclassLvl3: 'Thief',
    coreAbilityIds: ['shortsword', 'thrown_dagger', 'cunning_action'],
    poolSpellIds: [],
  },
  wizard: {
    visualKind: 'wizard',
    archetype: 'caster',
    hitDie: 6,
    hpPerLvl: 4,
    baseAc: 13, // Mage Armor passive + DEX
    primaryStat: 'int',
    secondaryStat: 'dex',
    saveProfs: ['int', 'wis'],
    proficiencies: ['simple_weapons'],
    subclassLvl3: 'School of Evocation',
    coreAbilityIds: ['fire_bolt', 'fireball', 'haste', 'web'],
    poolSpellIds: ['fire_bolt', 'web', 'haste', 'fireball'],
  },
};

const ALL_TRAITS: TraitId[] = [
  'stalwart',
  'glory_hound',
  'opportunist',
  'trigger_happy',
  'over_preparer',
  'self_preservationist',
  'protector',
  'methodical',
];

const LAW_AXES: LawAxis[] = ['lawful', 'neutral', 'chaotic'];
const MORAL_AXES: MoralAxis[] = ['good', 'neutral', 'evil'];

let nextGenId = 1;

export function roll4d6DropLowest(rng: SeededRng): number {
  const rolls = [rng.d(6), rng.d(6), rng.d(6), rng.d(6)];
  rolls.sort((a, b) => a - b);
  return rolls[1] + rolls[2] + rolls[3];
}

export function getSlotsForClassLevel(
  classId: CoreClassId,
  level: number,
): Record<1 | 2 | 3, SlotPool> {
  if (classId === 'fighter' || classId === 'rogue') {
    return { 1: { max: 0, cur: 0 }, 2: { max: 0, cur: 0 }, 3: { max: 0, cur: 0 } };
  }
  if (level <= 1) {
    return { 1: { max: 2, cur: 2 }, 2: { max: 0, cur: 0 }, 3: { max: 0, cur: 0 } };
  }
  if (level === 2) {
    return { 1: { max: 3, cur: 3 }, 2: { max: 0, cur: 0 }, 3: { max: 0, cur: 0 } };
  }
  if (classId === 'wizard') {
    // Sandbox/M2 Evoker Arcane Battery at Lvl 3+
    return { 1: { max: 4, cur: 4 }, 2: { max: 2, cur: 2 }, 3: { max: level >= 3 ? 2 : 0, cur: level >= 3 ? 2 : 0 } };
  }
  return { 1: { max: 4, cur: 4 }, 2: { max: 2, cur: 2 }, 3: { max: 0, cur: 0 } };
}

export function generateHero(
  rng: SeededRng,
  opts: { level: number; classId?: CoreClassId; idPrefix?: string; hireCostBasis?: number },
): HeroCharacter {
  const classes: CoreClassId[] = ['fighter', 'cleric', 'rogue', 'wizard'];
  const classId = opts.classId ?? classes[Math.floor(rng.chance() * classes.length)];
  const spec = CLASS_SPECS[classId];
  const race = RACE_LIST[Math.floor(rng.chance() * RACE_LIST.length)];
  const bg = BACKGROUND_LIST[Math.floor(rng.chance() * BACKGROUND_LIST.length)];
  const trait = ALL_TRAITS[Math.floor(rng.chance() * ALL_TRAITS.length)];
  const alignment: Alignment = {
    law: LAW_AXES[Math.floor(rng.chance() * LAW_AXES.length)],
    moral: MORAL_AXES[Math.floor(rng.chance() * MORAL_AXES.length)],
  };

  // Roll 6x 4d6 drop lowest
  const rolled = [
    roll4d6DropLowest(rng),
    roll4d6DropLowest(rng),
    roll4d6DropLowest(rng),
    roll4d6DropLowest(rng),
    roll4d6DropLowest(rng),
    roll4d6DropLowest(rng),
  ];

  // Assign highest roll to class primary stat ~75% of the time, else completely wild tabletop roll!
  const keys: AbilityScore[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const stats = {} as Record<AbilityScore, number>;

  if (rng.chance() < 0.75) {
    const sorted = [...rolled].sort((a, b) => b - a);
    stats[spec.primaryStat] = sorted[0];
    stats[spec.secondaryStat] = sorted[1];
    const remStats = keys.filter((k) => k !== spec.primaryStat && k !== spec.secondaryStat);
    const remRolls = sorted.slice(2);
    // Shuffle remaining rolls
    for (let i = remRolls.length - 1; i > 0; i--) {
      const j = Math.floor(rng.chance() * (i + 1));
      [remRolls[i], remRolls[j]] = [remRolls[j], remRolls[i]];
    }
    remStats.forEach((k, i) => {
      stats[k] = remRolls[i];
    });
  } else {
    keys.forEach((k, i) => {
      stats[k] = rolled[i];
    });
  }

  // Apply Racial Stat Bonuses
  for (const k of keys) {
    stats[k] += race.statBonuses[k] ?? 0;
  }

  const level = Math.max(1, Math.min(12, opts.level));
  const conMod = mod(stats.con);
  const maxHp = Math.max(
    6,
    spec.hitDie + conMod + (level - 1) * (spec.hpPerLvl + conMod) + level * race.bonusHpPerLevel,
  );

  // Base AC scales appropriately for Rogue / Wizard with DEX
  let baseAc = spec.baseAc;
  if (classId === 'rogue') {
    baseAc = 11 + mod(stats.dex);
  } else if (classId === 'wizard') {
    baseAc = 13 + mod(stats.dex); // Mage Armor passive
  }

  const profs = Array.from(new Set<ProficiencyId>([...spec.proficiencies, ...race.bonusProfs]));
  const namePool = NAMES_BY_CLASS[classId];
  const name = namePool[Math.floor(rng.chance() * namePool.length)];

  // Prepared spells scale with level
  let preparedSpellIds: string[] = [];
  if (classId === 'cleric') {
    preparedSpellIds =
      level >= 3
        ? ['sacred_flame', 'cure_wounds', 'healing_word', 'bless', 'spiritual_weapon']
        : ['sacred_flame', 'cure_wounds', 'healing_word', 'bless'];
  } else if (classId === 'wizard') {
    preparedSpellIds =
      level >= 3
        ? ['fire_bolt', 'web', 'haste', 'fireball']
        : level === 2
          ? ['fire_bolt', 'web']
          : ['fire_bolt'];
  }

  return {
    id: `${opts.idPrefix ?? 'hero'}_${nextGenId++}_${classId}`,
    name,
    raceId: race.id,
    raceName: race.name,
    classId,
    subclassName: level >= 3 ? spec.subclassLvl3 : 'Adventurer',
    visualKind: spec.visualKind,
    archetype: spec.archetype,
    level,
    xp: 0,
    levelUpPoints: 0,
    campFeats: [],
    trimmedAbilityIds: [],
    stats,
    saveProfs: [...spec.saveProfs],
    background: bg.id,
    proficiencies: profs,
    trait,
    alignment,
    baseMaxHp: maxHp,
    maxHp,
    currentHp: maxHp,
    baseAc,
    speedFt: race.speedFt,
    preparedSpellIds,
    equipment: {
      weapon: null,
      armor: null,
      attunement: [null, null, null],
    },
    stagedBuffs: [],
    alive: true,
    hireCostBasis: opts.hireCostBasis ?? 4 + level * 2,
  };
}

export function getNextLevelXp(level: number): number {
  return XP_THRESHOLDS[Math.min(XP_THRESHOLDS.length - 1, level + 1)] ?? 9999;
}

export function getPendingLevelUps(hero: HeroCharacter): number {
  if (!hero.alive) return 0;
  let lvl = hero.level;
  let pending = 0;
  while (lvl < 12 && hero.xp >= getNextLevelXp(lvl)) {
    lvl++;
    pending++;
  }
  return pending;
}

export function applyCampfireLevelUp(
  hero: HeroCharacter,
  blessings: BlessingId[] = [],
): { levelsGained: number; hpGained: number; unlockedSubclass: boolean; newSpells: string[] } {
  const pending = getPendingLevelUps(hero);
  if (pending <= 0) {
    return { levelsGained: 0, hpGained: 0, unlockedSubclass: false, newSpells: [] };
  }

  const spec = CLASS_SPECS[hero.classId];
  const race = RACES[hero.raceId];
  const conMod = mod(hero.stats.con);
  let hpGained = 0;
  let unlockedSubclass = false;
  const newSpells: string[] = [];

  for (let i = 0; i < pending; i++) {
    hero.level = Math.min(12, hero.level + 1);
    const lvlHp = Math.max(2, spec.hpPerLvl + conMod + race.bonusHpPerLevel);
    hero.baseMaxHp += lvlHp;
    hpGained += lvlHp;
    hero.levelUpPoints += 1;

    if (hero.level === 3 && hero.subclassName === 'Adventurer') {
      hero.subclassName = spec.subclassLvl3;
      unlockedSubclass = true;
    }

    // Unlock level-appropriate spells
    if (hero.classId === 'cleric' && hero.level >= 3 && !hero.preparedSpellIds.includes('spiritual_weapon')) {
      hero.preparedSpellIds.push('spiritual_weapon');
      newSpells.push('Spiritual Weapon');
    } else if (hero.classId === 'wizard') {
      if (hero.level >= 2 && !hero.preparedSpellIds.includes('web')) {
        hero.preparedSpellIds.push('web');
        newSpells.push('Web');
      }
      if (hero.level >= 3) {
        if (!hero.preparedSpellIds.includes('haste')) {
          hero.preparedSpellIds.push('haste');
          newSpells.push('Haste');
        }
        if (!hero.preparedSpellIds.includes('fireball')) {
          hero.preparedSpellIds.push('fireball');
          newSpells.push('Fireball');
        }
      }
    }
  }

  const sheet = computeEffectiveSheet(hero, blessings);
  hero.maxHp = sheet.maxHp;
  hero.currentHp = hero.maxHp;

  return { levelsGained: pending, hpGained, unlockedSubclass, newSpells };
}

export function spendLevelUpStat(
  hero: HeroCharacter,
  stat: AbilityScore,
  blessings: BlessingId[] = [],
): boolean {
  if (hero.levelUpPoints <= 0 || hero.stats[stat] >= 20) return false;
  const prevConMod = mod(hero.stats.con);
  hero.stats[stat] = Math.min(20, hero.stats[stat] + 2);
  hero.levelUpPoints -= 1;

  const newConMod = mod(hero.stats.con);
  if (stat === 'con' && newConMod > prevConMod) {
    hero.baseMaxHp += (newConMod - prevConMod) * hero.level;
  }
  const sheet = computeEffectiveSheet(hero, blessings);
  hero.maxHp = sheet.maxHp;
  hero.currentHp = Math.min(hero.maxHp, hero.currentHp + Math.max(0, (newConMod - prevConMod) * hero.level));
  return true;
}

export function spendLevelUpFeat(
  hero: HeroCharacter,
  featId: string,
  blessings: BlessingId[] = [],
): boolean {
  if (hero.levelUpPoints <= 0 || hero.campFeats.includes(featId)) return false;
  hero.campFeats.push(featId);
  hero.levelUpPoints -= 1;
  const prevMax = hero.maxHp;
  const sheet = computeEffectiveSheet(hero, blessings);
  hero.maxHp = sheet.maxHp;
  if (hero.maxHp > prevMax) {
    hero.currentHp = Math.min(hero.maxHp, hero.currentHp + (hero.maxHp - prevMax));
  }
  return true;
}

export function pruneHeroAbility(hero: HeroCharacter, abilityId: string): boolean {
  if (hero.trimmedAbilityIds.includes(abilityId)) return false;
  hero.trimmedAbilityIds.push(abilityId);
  return true;
}

export function getEquippedItems(hero: HeroCharacter): GearItemDef[] {
  const list: GearItemDef[] = [];
  if (hero.equipment.weapon) list.push(hero.equipment.weapon);
  if (hero.equipment.armor) list.push(hero.equipment.armor);
  for (const att of hero.equipment.attunement) {
    if (att) list.push(att);
  }
  return list;
}

export function computeEffectiveSheet(
  hero: HeroCharacter,
  blessings: BlessingId[] = [],
): EffectiveSheet {
  const stats = { ...hero.stats };
  const items = getEquippedItems(hero);
  const warnings: string[] = [];
  let nonProficientPenalty = false;

  for (const item of items) {
    if (item.bonuses.setStat) {
      const { stat, value } = item.bonuses.setStat;
      if (stats[stat] < value) stats[stat] = value;
    }
    if (item.proficiencyReq && !hero.proficiencies.includes(item.proficiencyReq)) {
      nonProficientPenalty = true;
      warnings.push(`Not proficient with ${item.name} (needs ${item.proficiencyReq.replace('_', ' ')})`);
    }
  }

  const profBonus = 2 + Math.floor((hero.level - 1) / 4);

  // AC calculation
  let ac = hero.baseAc;
  if (hero.classId === 'rogue') {
    ac = 11 + mod(stats.dex);
  } else if (hero.classId === 'wizard') {
    ac = 13 + mod(stats.dex);
  }
  if (hero.equipment.armor?.bonuses.baseAc !== undefined) {
    const b = hero.equipment.armor.bonuses;
    const dexMod = mod(stats.dex);
    const cappedDex =
      b.maxDexBonus !== undefined ? Math.min(dexMod, b.maxDexBonus) : dexMod;
    ac = b.baseAc! + cappedDex;
    if (hero.classId === 'fighter' || hero.classId === 'cleric') {
      ac += 2; // Shield assumed for frontline tank/cleric
    }
  }
  for (const item of items) {
    ac += item.bonuses.acBonus ?? 0;
  }
  if (hero.alignment.law === 'neutral' || hero.alignment.moral === 'neutral') {
    ac += 1;
  }
  if (blessings.includes('blessing_war') && hero.archetype === 'frontliner') {
    ac += 1;
  }

  // Max HP (scales if CON boosted by Amulet of Health or Campfire Tough feat)
  const conDiff = mod(stats.con) - mod(hero.stats.con);
  const toughBonus = hero.campFeats.includes('Tough (+2 HP/Lvl)') ? hero.level * 2 : 0;
  const maxHp = Math.max(4, hero.baseMaxHp + conDiff * hero.level + toughBonus);

  let saveBonus = hero.alignment.law === 'lawful' ? 1 : 0;
  let initBonus = hero.alignment.law === 'chaotic' ? 1 : 0;
  let spellDcBonus = 0;
  let spellAttackBonus = 0;

  for (const item of items) {
    saveBonus += item.bonuses.saveBonus ?? 0;
    initBonus += item.bonuses.initBonus ?? 0;
    spellDcBonus += item.bonuses.spellDcBonus ?? 0;
    if (item.slot === 'attunement' || item.id === 'staff_of_healing') {
      spellAttackBonus += item.bonuses.attackBonus ?? 0;
    }
  }
  if (hero.campFeats.includes('Alert (+3 Init)')) {
    initBonus += 3;
  }
  if (hero.campFeats.includes('War Caster (+2 Saves)')) {
    saveBonus += 2;
  }
  if (blessings.includes('blessing_shadow')) {
    initBonus += 2;
  }
  if (blessings.includes('blessing_arcane')) {
    spellDcBonus += 2;
    spellAttackBonus += 2;
  }
  if (blessings.includes('blessing_bulwark')) {
    saveBonus += 1;
  }

  const castStat = hero.classId === 'cleric' ? stats.wis : stats.int;
  const spellSaveDc = 8 + profBonus + mod(castStat) + spellDcBonus;
  const totalSpellAtk = profBonus + mod(castStat) + spellAttackBonus;

  return {
    stats,
    ac,
    maxHp,
    saveBonus,
    initBonus,
    spellSaveDc,
    spellAttackBonus: totalSpellAtk,
    profBonus,
    proficiencyWarnings: warnings,
    nonProficientPenalty,
  };
}

export function buildHeroAbilities(hero: HeroCharacter, sheet: EffectiveSheet): AbilityDef[] {
  const list: AbilityDef[] = [];
  const items = getEquippedItems(hero);

  let wepAtkBonus = 0;
  let wepDmgBonus = 0;
  for (const item of items) {
    if (item.slot === 'weapon') {
      wepAtkBonus += item.bonuses.attackBonus ?? 0;
      wepDmgBonus += item.bonuses.damageBonus ?? 0;
    }
  }
  if (
    hero.equipment.weapon?.proficiencyReq &&
    !hero.proficiencies.includes(hero.equipment.weapon.proficiencyReq)
  ) {
    wepAtkBonus -= sheet.profBonus; // lose proficiency bonus when untrained!
  }

  const strMod = mod(sheet.stats.str);
  const dexMod = mod(sheet.stats.dex);

  if (hero.classId === 'fighter') {
    const atk = sheet.profBonus + strMod + wepAtkBonus;
    const dmgFlat = strMod + wepDmgBonus;
    const sign = dmgFlat >= 0 ? `+${dmgFlat}` : `${dmgFlat}`;
    list.push({
      id: 'longsword',
      name: hero.equipment.weapon ? hero.equipment.weapon.name : 'Longsword',
      kind: 'weapon',
      economy: 'action',
      slotLevel: 0,
      rangeFt: 5,
      reachFt: 5,
      isRanged: false,
      concentration: false,
      windup: 0,
      targeting: 'enemy',
      tags: ['damage', 'peel', 'finisher'],
      baseWeight: 10,
      avgDmg: 4.5 + dmgFlat,
      effect: 'melee_attack',
      attackBonus: atk,
      damageDice: `1d8${sign}`,
      damageType: 'slashing',
      critMin: hero.level >= 3 ? 19 : 20,
      description: `Melee 5 ft, +${atk} to hit, 1d8${sign} slashing.`,
    });
    list.push({
      id: 'second_wind',
      name: 'Second Wind',
      kind: 'feature',
      economy: 'bonus',
      slotLevel: 0,
      rangeFt: 0,
      reachFt: 0,
      isRanged: false,
      concentration: false,
      windup: 0.45,
      targeting: 'self',
      tags: ['heal', 'defensive'],
      baseWeight: 9,
      avgDmg: 0,
      effect: 'second_wind',
      healDice: '1d10',
      healFlat: hero.level,
      perFightLimit: 1,
      description: `Bonus Action (1/fight). Regain 1d10+${hero.level} HP.`,
    });
    if (hero.level >= 2) {
      list.push({
        id: 'action_surge',
        name: 'Action Surge',
        kind: 'feature',
        economy: 'bonus',
        slotLevel: 0,
        rangeFt: 5,
        reachFt: 5,
        isRanged: false,
        concentration: false,
        windup: 0.45,
        targeting: 'enemy',
        tags: ['damage', 'finisher', 'peel'],
        baseWeight: 7.5,
        avgDmg: 4.5 + dmgFlat,
        effect: 'action_surge',
        perFightLimit: 1,
        attackBonus: atk,
        damageDice: `1d8${sign}`,
        damageType: 'slashing',
        critMin: hero.level >= 3 ? 19 : 20,
        description: '1/fight. Surge into an immediate extra melee strike!',
      });
    }
  } else if (hero.classId === 'cleric') {
    const atk = sheet.profBonus + strMod + wepAtkBonus;
    const dmgFlat = strMod + wepDmgBonus;
    const sign = dmgFlat >= 0 ? `+${dmgFlat}` : `${dmgFlat}`;
    list.push({
      id: 'mace',
      name: hero.equipment.weapon ? hero.equipment.weapon.name : 'Mace',
      kind: 'weapon',
      economy: 'action',
      slotLevel: 0,
      rangeFt: 5,
      reachFt: 5,
      isRanged: false,
      concentration: false,
      windup: 0,
      targeting: 'enemy',
      tags: ['damage', 'finisher'],
      baseWeight: 4.0,
      avgDmg: 3.5 + dmgFlat,
      effect: 'melee_attack',
      attackBonus: atk,
      damageDice: `1d6${sign}`,
      damageType: 'bludgeoning',
      description: `Melee 5 ft, +${atk} to hit, 1d6${sign} bludgeoning.`,
    });
  } else if (hero.classId === 'rogue') {
    const atk = sheet.profBonus + dexMod + wepAtkBonus;
    const dmgFlat = dexMod + wepDmgBonus;
    const sign = dmgFlat >= 0 ? `+${dmgFlat}` : `${dmgFlat}`;
    list.push({
      id: 'shortsword',
      name: hero.equipment.weapon ? hero.equipment.weapon.name : 'Shortsword',
      kind: 'weapon',
      economy: 'action',
      slotLevel: 0,
      rangeFt: 5,
      reachFt: 5,
      isRanged: false,
      concentration: false,
      windup: 0,
      targeting: 'enemy',
      tags: ['damage', 'finisher'],
      baseWeight: 10,
      avgDmg: 3.5 + dmgFlat + (hero.level >= 3 ? 7 : 3.5),
      effect: 'melee_attack',
      attackBonus: atk,
      damageDice: `1d6${sign}`,
      damageType: 'piercing',
      description: `Melee 5 ft, +${atk} to hit, 1d6${sign} (+Sneak Attack).`,
    });
    list.push({
      id: 'thrown_dagger',
      name: 'Thrown Dagger',
      kind: 'weapon',
      economy: 'action',
      slotLevel: 0,
      rangeFt: 60,
      reachFt: 0,
      isRanged: true,
      concentration: false,
      windup: 0,
      targeting: 'enemy',
      tags: ['damage', 'finisher'],
      baseWeight: 6.5,
      avgDmg: 2.5 + dmgFlat + (hero.level >= 3 ? 7 : 3.5),
      effect: 'ranged_attack',
      attackBonus: atk,
      damageDice: `1d4${sign}`,
      damageType: 'piercing',
      description: `Ranged 60 ft, +${atk} to hit, 1d4${sign} (+Sneak Attack).`,
    });
    if (hero.level >= 2) {
      list.push({
        id: 'cunning_action',
        name: 'Cunning Action',
        kind: 'feature',
        economy: 'bonus',
        slotLevel: 0,
        rangeFt: 0,
        reachFt: 0,
        isRanged: false,
        concentration: false,
        windup: 0.35,
        targeting: 'self',
        tags: ['disengage', 'defensive'],
        baseWeight: 5.5,
        avgDmg: 0,
        effect: 'cunning_disengage',
        description: 'Bonus Action: Disengage and flank around engaged targets.',
      });
    }
  } else if (hero.classId === 'wizard') {
    // Fallback weak staff/dagger strike in case Berserker Axe curses wizard!
    if (items.some((i) => i.bonuses.cursedLockMelee)) {
      const atk = sheet.profBonus + strMod + wepAtkBonus;
      const dmgFlat = strMod + wepDmgBonus;
      const sign = dmgFlat >= 0 ? `+${dmgFlat}` : `${dmgFlat}`;
      list.push({
        id: 'cursed_axe',
        name: hero.equipment.weapon?.name ?? 'Axe',
        kind: 'weapon',
        economy: 'action',
        slotLevel: 0,
        rangeFt: 5,
        reachFt: 5,
        isRanged: false,
        concentration: false,
        windup: 0,
        targeting: 'enemy',
        tags: ['damage'],
        baseWeight: 10,
        avgDmg: 4.5 + dmgFlat,
        effect: 'melee_attack',
        attackBonus: atk,
        damageDice: `1d8${sign}`,
        damageType: 'slashing',
        description: `Cursed melee attack (+${atk}, 1d8${sign}).`,
      });
    }
  }

  for (const sid of hero.preparedSpellIds) {
    const sp = SPELLS[sid];
    if (!sp) continue;
    const copy = { ...sp };
    if (copy.saveDc !== undefined) copy.saveDc = sheet.spellSaveDc;
    if (copy.attackBonus !== undefined) copy.attackBonus = sheet.spellAttackBonus;
    if (copy.healFlat !== undefined) {
      const wisMod = mod(sheet.stats.wis);
      copy.healFlat = wisMod + 3; // Disciple of Life
    }
    list.push(copy);
  }

  return list.filter((ab) => !hero.trimmedAbilityIds.includes(ab.id));
}

export function computeBehaviorBar(hero: HeroCharacter): BehaviorBreakdown {
  const sheet = computeEffectiveSheet(hero);
  const abilities = buildHeroAbilities(hero, sheet);
  const traitDef = TRAITS[hero.trait];
  const items = getEquippedItems(hero);

  const healMult = items.reduce((m, it) => m * (it.bonuses.healWeightMult ?? 1), 1);
  const suppressMelee = items.some((it) => it.bonuses.suppressMelee);
  const cursedMelee = items.some((it) => it.bonuses.cursedLockMelee);

  let off = 0;
  let sup = 0;
  let def = 0;

  for (const ab of abilities) {
    if (suppressMelee && ab.kind === 'weapon' && !ab.isRanged) continue;
    if (cursedMelee && ab.kind !== 'weapon') continue;

    let w = ab.baseWeight;
    for (const tag of ab.tags) {
      w *= traitDef.tagMultipliers[tag] ?? 1;
    }

    if (ab.tags.includes('heal') || ab.tags.includes('buff')) {
      if (ab.tags.includes('heal')) w *= healMult;
      if (ab.targeting === 'self') {
        def += w;
      } else {
        sup += w;
      }
    } else if (ab.tags.includes('defensive') || ab.tags.includes('disengage') || ab.tags.includes('control')) {
      def += w;
    } else {
      off += w;
    }
  }

  const total = off + sup + def;
  if (total <= 0) {
    return { offensePct: 100, supportPct: 0, defensePct: 0 };
  }
  const o = Math.round((off / total) * 100);
  const s = Math.round((sup / total) * 100);
  const d = Math.max(0, 100 - o - s);
  return { offensePct: o, supportPct: s, defensePct: d };
}

export function heroToCombatUnit(
  hero: HeroCharacter,
  defaultPos: Vec2,
  partyInitBonus: number,
  blessings: BlessingId[] = [],
): Unit {
  const sheet = computeEffectiveSheet(hero, blessings);
  const items = getEquippedItems(hero);
  const dexMod = mod(sheet.stats.dex);
  const basePeriod = clamp(6 - 0.4 * dexMod, 3.5, 6);

  const slots = hero.sandboxSlotOverride
    ? {
        1: { ...hero.sandboxSlotOverride[1] },
        2: { ...hero.sandboxSlotOverride[2] },
        3: { ...hero.sandboxSlotOverride[3] },
      }
    : getSlotsForClassLevel(hero.classId, hero.level);

  const abilities = buildHeroAbilities(hero, sheet);
  const speedBonus = items.some((i) => i.id === 'boots_of_striding') ? 5 : 0;
  const bg = BACKGROUNDS[hero.background];
  const healMult =
    items.reduce((m, it) => m * (it.bonuses.healWeightMult ?? 1), 1) *
    (bg.downedHealWeightMult ?? 1);

  const extraDiceItem = items.find((i) => i.bonuses.extraDamageDice);

  // Use raw AC (without alignment neutral +1, because effectiveAc() adds alignment neutral +1 dynamically)
  const rawAcNoNeutral =
    hero.alignment.law === 'neutral' || hero.alignment.moral === 'neutral'
      ? sheet.ac - 1
      : sheet.ac;

  return {
    id: hero.id,
    name: hero.name,
    displayTitle: hero.classId.toUpperCase(),
    classOrKind: `Lvl ${hero.level} ${hero.raceName} ${hero.subclassName}`,
    visualKind: hero.visualKind,
    team: 'hero',
    archetype: hero.archetype,
    stats: { ...sheet.stats },
    saveProfs: [...hero.saveProfs],
    prof: sheet.profBonus,
    maxHp: sheet.maxHp,
    baseMaxHp: sheet.maxHp,
    hp: clamp(hero.currentHp, 1, sheet.maxHp),
    ac: rawAcNoNeutral,
    speedFt: hero.speedFt + speedBonus,
    radius: 2.5,
    pos: { ...defaultPos },
    facing: Math.PI,
    state: 'idle',
    timer: 0,
    basePeriod,
    slots,
    concentration: null,
    reactionAvailable: true,
    statuses: [],
    deathSaves: { s: 0, f: 0 },
    trait: hero.trait,
    alignment: { ...hero.alignment },
    abilities,
    perFightUses: {},
    abilityLastTurn: {},
    turnsTaken: 0,
    sneakUsedThisTurn: false,
    martialAdvantageUsedThisTurn: false,
    surpriseUsed: false,
    woundedSkipBonus: false,
    skipNextTurn: false,
    pendingAction: null,
    windupRemaining: 0,
    windupDuration: 0,
    vetoedThisTurn: [],
    desiredPoint: { ...defaultPos },
    isBoss: false,
    initBonus: sheet.initBonus + partyInitBonus - (hero.alignment.law === 'chaotic' ? 1 : 0),
    initRoll: null,
    spellAttackBonus: sheet.spellAttackBonus,
    spellSaveDc: sheet.spellSaveDc,
    itemSaveBonus: sheet.saveBonus - (hero.alignment.law === 'lawful' ? 1 : 0),
    healWeightMult: healMult,
    suppressMelee: items.some((i) => i.bonuses.suppressMelee),
    cursedLockMelee: items.some((i) => i.bonuses.cursedLockMelee),
    attackersDisadvantage: items.some((i) => i.bonuses.attackersDisadvantage),
    extraWeaponDmgDice: extraDiceItem?.bonuses.extraDamageDice,
    extraWeaponDmgType: extraDiceItem?.bonuses.extraDamageType,
    stagedBuffs: [...hero.stagedBuffs],
    heroCharacterId: hero.id,
  };
}

export function createDefaultSandboxHeroes(): HeroCharacter[] {
  const raceMap: Record<string, RaceId> = {
    hero_fighter: 'human',
    hero_cleric: 'hill_dwarf',
    hero_rogue: 'wood_elf',
    hero_wizard: 'high_elf',
  };
  const bgMap: Record<string, BackgroundId> = {
    hero_fighter: 'soldier',
    hero_cleric: 'acolyte',
    hero_rogue: 'criminal',
    hero_wizard: 'sage',
  };
  const classMap: Record<string, CoreClassId> = {
    hero_fighter: 'fighter',
    hero_cleric: 'cleric',
    hero_rogue: 'rogue',
    hero_wizard: 'wizard',
  };

  return HERO_TEMPLATES.map((tpl) => {
    const classId = classMap[tpl.id];
    const raceId = raceMap[tpl.id];
    const spec = CLASS_SPECS[classId];
    return {
      id: tpl.id,
      name: tpl.name,
      raceId,
      raceName: RACES[raceId].name,
      classId,
      subclassName: spec.subclassLvl3,
      visualKind: tpl.visualKind,
      archetype: tpl.archetype,
      level: 3,
      xp: 900,
      levelUpPoints: 0,
      campFeats: [],
      trimmedAbilityIds: [],
      stats: { ...tpl.stats },
      saveProfs: [...tpl.saveProfs],
      background: bgMap[tpl.id],
      proficiencies: [...spec.proficiencies, ...RACES[raceId].bonusProfs],
      trait: tpl.trait,
      alignment: { ...tpl.alignment },
      baseMaxHp: tpl.maxHp,
      maxHp: tpl.maxHp,
      currentHp: tpl.maxHp,
      baseAc: tpl.ac - (tpl.alignment.law === 'neutral' || tpl.alignment.moral === 'neutral' ? 1 : 0),
      speedFt: tpl.speedFt,
      preparedSpellIds: tpl.abilities.filter((a) => a.kind === 'spell').map((a) => a.id),
      equipment: {
        weapon: null,
        armor: null,
        attunement: [null, null, null],
      },
      stagedBuffs: [],
      alive: true,
      hireCostBasis: 10,
      sandboxSlotOverride: {
        1: { ...tpl.slots[1] },
        2: { ...tpl.slots[2] },
        3: { ...tpl.slots[3] },
      },
    };
  });
}

export { BACKGROUNDS, type BackgroundId };
