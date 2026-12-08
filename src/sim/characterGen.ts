import { BACKGROUNDS, BACKGROUND_LIST, type BackgroundId } from '../data/backgrounds.ts';
import type { BlessingId } from '../data/blessings.ts';
import { HERO_TEMPLATES } from '../data/classes.ts';
import type { GearItemDef, ProficiencyId } from '../data/items.ts';
import { RACES, RACE_LIST, type RaceId } from '../data/races.ts';
import { ALL_HERO_SPELL_IDS, CLASS_SPELL_LISTS, SPELLS } from '../data/spells.ts';
import { TRAITS } from '../data/traits.ts';
import { SeededRng } from './dice.ts';
import { clamp, mod } from './rules5e.ts';
import type {
  AbilityDef,
  AbilityScore,
  AiBias,
  Alignment,
  Archetype,
  DamageType,
  LawAxis,
  MoralAxis,
  SlotPool,
  TraitId,
  Unit,
  UnitSlots,
  Vec2,
  VisualKind,
} from './types.ts';

export type CoreClassId = 'fighter' | 'cleric' | 'rogue' | 'wizard';
export type FutureClassId =
  | 'barbarian'
  | 'bard'
  | 'druid'
  | 'monk'
  | 'paladin'
  | 'ranger'
  | 'sorcerer'
  | 'warlock';
export type AnyClassId = CoreClassId | FutureClassId;

export const ALL_CLASS_IDS: AnyClassId[] = [
  'barbarian',
  'bard',
  'cleric',
  'druid',
  'fighter',
  'monk',
  'paladin',
  'ranger',
  'rogue',
  'sorcerer',
  'warlock',
  'wizard',
];

export const CLASS_SUBCLASSES: Record<AnyClassId, string[]> = {
  barbarian: ['Path of the Berserker', 'Path of the Totem Warrior', 'Path of Wild Magic'],
  bard: ['College of Lore', 'College of Valor', 'College of Swords'],
  cleric: ['Life Domain', 'Light Domain', 'War Domain', 'Tempest Domain'],
  druid: ['Circle of the Land', 'Circle of the Moon', 'Circle of Spores'],
  fighter: ['Battle Master', 'Champion', 'Eldritch Knight'],
  monk: ['Way of the Open Hand', 'Way of Shadow', 'Way of Mercy'],
  paladin: ['Oath of Devotion', 'Oath of Vengeance', 'Oath of the Ancients'],
  ranger: ['Hunter', 'Gloom Stalker', 'Beast Master'],
  rogue: ['Thief', 'Assassin', 'Arcane Trickster'],
  sorcerer: ['Draconic Bloodline', 'Wild Magic', 'Storm Sorcery'],
  warlock: ['The Fiend', 'The Great Old One', 'The Hexblade'],
  wizard: ['School of Evocation', 'School of Abjuration', 'School of Illusion'],
};

export const FIGHTING_STYLES: Array<{ id: string; label: string; summary: string }> = [
  { id: 'Dueling', label: 'Dueling', summary: '+2 damage with one-handed melee weapons.' },
  { id: 'Archery', label: 'Archery', summary: '+2 attack bonus with ranged weapons.' },
  { id: 'Defense', label: 'Defense', summary: '+1 AC while wearing armor.' },
  { id: 'Great Weapon Fighting', label: 'Great Weapon Fighting', summary: '+2 melee damage & expanded martial strike power.' },
];

export const XP_THRESHOLDS: number[] = [
  0, 0, 120, 280, 520, 850, 1250, 1750, 2350, 3050, 3850, 4750, 5750,
];

export const CAMP_FEAT_POOL: Array<{ id: string; label: string; summary: string }> = [
  { id: 'Great Weapon Master', label: 'Great Weapon Master', summary: '+5 heavy melee damage (-1 to hit) & brutal cleaving strikes.' },
  { id: 'Sharpshooter', label: 'Sharpshooter', summary: '+5 ranged damage & ignores range/cover penalties.' },
  { id: 'War Caster', label: 'War Caster', summary: '+2 to all Saving Throws & Concentration checks.' },
  { id: 'Tough', label: 'Tough', summary: '+2 Max HP per Hero Level.' },
  { id: 'Sentinel', label: 'Sentinel', summary: '+1 AC, +2 peel attacks & punishes foes slipping past the frontline.' },
  { id: 'Alert', label: 'Alert', summary: '+5 Initiative for dominant opening turns.' },
  { id: 'Resilient', label: 'Resilient', summary: '+1 CON and +2 to all Saving Throws.' },
  { id: 'Lucky', label: 'Lucky', summary: '+1 Attack, +1 Save, and lucky crits on 19–20.' },
  { id: 'Spell Sniper', label: 'Spell Sniper', summary: '+2 Spell Attack, +1 Spell DC & +30 ft spell range.' },
  { id: 'Heavy Armor Master', label: 'Heavy Armor Master', summary: '+2 AC and reduces incoming physical weapon damage.' },
];

export interface HeroEquipment {
  weapon: GearItemDef | null;
  armor: GearItemDef | null;
  attunement: Array<GearItemDef | null>;
}

export interface HeroCharacter {
  id: string;
  name: string;
  raceId: RaceId;
  raceName: string;
  classId: AnyClassId;
  subclassName: string;
  fightingStyle?: string;
  visualKind: VisualKind;
  archetype: Archetype;
  level: number;
  xp: number;
  levelUpPoints: number;
  pendingRestLevels: number;
  pendingSpellDrafts: number;
  draftedFeatIds: string[];
  draftedSpellIds: string[];
  campFeats: string[];
  trimmedAbilityIds: string[];
  stats: Record<AbilityScore, number>;
  saveProfs: AbilityScore[];
  background: BackgroundId;
  proficiencies: ProficiencyId[];
  trait: TraitId;
  alignment: Alignment;
  aiBias: AiBias;
  subclassSwapUsed: boolean;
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
  sandboxSlotOverride?: UnitSlots;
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
  nonProficientArmor: boolean;
  maxAttunementSlots: number;
}

export interface BehaviorBreakdown {
  offensePct: number;
  supportPct: number;
  defensePct: number;
}

const NAMES_BY_CLASS: Record<AnyClassId, string[]> = {
  barbarian: ['Korg', 'Torva', 'Bruk', 'Skadi', 'Vorn', 'Grom'],
  bard: ['Lirael', 'Dorian', 'Pip', 'Seraphina', 'Caspian', 'Mireille'],
  cleric: ['Sister Hilde', 'Sera', 'Maren', 'Anselm', 'Caelum', 'Nadia'],
  druid: ['Sylvan', 'Rowan', 'Bramble', 'Elara', 'Oakhart', 'Fern'],
  fighter: ['Bram', 'Alden', 'Garrick', 'Kaelen', 'Toren', 'Vael'],
  monk: ['Shen', 'Kaira', 'Tenzin', 'Linh', 'Vesper', 'Oren'],
  paladin: ['Ser Cedric', 'Valeria', 'Roland', 'Aurelia', 'Cassian', 'Lyric'],
  ranger: ['Kael', 'Faye', 'Talon', 'Brynn', 'Hawke', 'Sylvi'],
  rogue: ['Vex', 'Lyra', 'Corvus', 'Nyx', 'Kip', 'Shade'],
  sorcerer: ['Zariel', 'Ignis', 'Vespera', 'Cinder', 'Aelindra', 'Kaelis'],
  warlock: ['Malakor', 'Mordecai', 'Lilith', 'Vane', 'Hester', 'Umbra'],
  wizard: ['Ozric', 'Vaelen', 'Isolde', 'Milo', 'Orin', 'Talia'],
};

interface ClassSpec {
  visualKind: VisualKind;
  archetype: Archetype;
  hitDie: number;
  hpPerLvl: number;
  baseAc: number;
  primaryStat: AbilityScore;
  secondaryStat: AbilityScore;
  castStat: AbilityScore;
  casterType: 'full' | 'half' | 'pact' | 'third' | 'none';
  saveProfs: AbilityScore[];
  proficiencies: ProficiencyId[];
  hasFightingStyle?: boolean;
  defaultSpellsL3: string[];
}

export const CLASS_SPECS: Record<AnyClassId, ClassSpec> = {
  barbarian: {
    visualKind: 'fighter',
    archetype: 'frontliner',
    hitDie: 12,
    hpPerLvl: 7,
    baseAc: 15, // Unarmored Defense baseline
    primaryStat: 'str',
    secondaryStat: 'con',
    castStat: 'con',
    casterType: 'none',
    saveProfs: ['str', 'con'],
    proficiencies: ['simple_weapons', 'martial_weapons', 'light_armor', 'medium_armor', 'shields'],
    defaultSpellsL3: [],
  },
  bard: {
    visualKind: 'cleric',
    archetype: 'support',
    hitDie: 8,
    hpPerLvl: 5,
    baseAc: 13,
    primaryStat: 'cha',
    secondaryStat: 'dex',
    castStat: 'cha',
    casterType: 'full',
    saveProfs: ['dex', 'cha'],
    proficiencies: ['simple_weapons', 'light_armor'],
    defaultSpellsL3: ['vicious_mockery', 'healing_word', 'bless', 'shatter'],
  },
  cleric: {
    visualKind: 'cleric',
    archetype: 'support',
    hitDie: 8,
    hpPerLvl: 5,
    baseAc: 17,
    primaryStat: 'wis',
    secondaryStat: 'con',
    castStat: 'wis',
    casterType: 'full',
    saveProfs: ['wis', 'cha'],
    proficiencies: ['simple_weapons', 'light_armor', 'medium_armor', 'heavy_armor', 'shields'],
    defaultSpellsL3: ['sacred_flame', 'cure_wounds', 'healing_word', 'bless', 'spiritual_weapon'],
  },
  druid: {
    visualKind: 'cleric',
    archetype: 'support',
    hitDie: 8,
    hpPerLvl: 5,
    baseAc: 15,
    primaryStat: 'wis',
    secondaryStat: 'con',
    castStat: 'wis',
    casterType: 'full',
    saveProfs: ['int', 'wis'],
    proficiencies: ['simple_weapons', 'light_armor', 'medium_armor', 'shields'],
    defaultSpellsL3: ['thorn_whip', 'healing_word', 'entangle', 'moonbeam'],
  },
  fighter: {
    visualKind: 'fighter',
    archetype: 'frontliner',
    hitDie: 10,
    hpPerLvl: 6,
    baseAc: 17,
    primaryStat: 'str',
    secondaryStat: 'con',
    castStat: 'int',
    casterType: 'none',
    saveProfs: ['str', 'con'],
    proficiencies: ['simple_weapons', 'martial_weapons', 'light_armor', 'medium_armor', 'heavy_armor', 'shields'],
    hasFightingStyle: true,
    defaultSpellsL3: [],
  },
  monk: {
    visualKind: 'rogue',
    archetype: 'skirmisher',
    hitDie: 8,
    hpPerLvl: 5,
    baseAc: 15, // Unarmored 10 + DEX + WIS
    primaryStat: 'dex',
    secondaryStat: 'wis',
    castStat: 'wis',
    casterType: 'none',
    saveProfs: ['str', 'dex'],
    proficiencies: ['simple_weapons'],
    defaultSpellsL3: [],
  },
  paladin: {
    visualKind: 'fighter',
    archetype: 'frontliner',
    hitDie: 10,
    hpPerLvl: 6,
    baseAc: 18,
    primaryStat: 'str',
    secondaryStat: 'cha',
    castStat: 'cha',
    casterType: 'half',
    saveProfs: ['wis', 'cha'],
    proficiencies: ['simple_weapons', 'martial_weapons', 'light_armor', 'medium_armor', 'heavy_armor', 'shields'],
    hasFightingStyle: true,
    defaultSpellsL3: ['bless', 'cure_wounds', 'shield'],
  },
  ranger: {
    visualKind: 'rogue',
    archetype: 'skirmisher',
    hitDie: 10,
    hpPerLvl: 6,
    baseAc: 14,
    primaryStat: 'dex',
    secondaryStat: 'wis',
    castStat: 'wis',
    casterType: 'half',
    saveProfs: ['str', 'dex'],
    proficiencies: ['simple_weapons', 'martial_weapons', 'light_armor', 'medium_armor', 'shields'],
    hasFightingStyle: true,
    defaultSpellsL3: ['hunters_mark', 'cure_wounds', 'entangle'],
  },
  rogue: {
    visualKind: 'rogue',
    archetype: 'skirmisher',
    hitDie: 8,
    hpPerLvl: 5,
    baseAc: 12,
    primaryStat: 'dex',
    secondaryStat: 'con',
    castStat: 'int',
    casterType: 'none',
    saveProfs: ['dex', 'int'],
    proficiencies: ['simple_weapons', 'martial_weapons', 'light_armor'],
    defaultSpellsL3: [],
  },
  sorcerer: {
    visualKind: 'wizard',
    archetype: 'caster',
    hitDie: 6,
    hpPerLvl: 4,
    baseAc: 13,
    primaryStat: 'cha',
    secondaryStat: 'con',
    castStat: 'cha',
    casterType: 'full',
    saveProfs: ['con', 'cha'],
    proficiencies: ['simple_weapons'],
    defaultSpellsL3: ['fire_bolt', 'ray_of_frost', 'magic_missile', 'shield', 'shatter'],
  },
  warlock: {
    visualKind: 'wizard',
    archetype: 'caster',
    hitDie: 8,
    hpPerLvl: 5,
    baseAc: 13,
    primaryStat: 'cha',
    secondaryStat: 'con',
    castStat: 'cha',
    casterType: 'pact',
    saveProfs: ['wis', 'cha'],
    proficiencies: ['simple_weapons', 'light_armor'],
    defaultSpellsL3: ['eldritch_blast', 'hex', 'misty_step', 'shatter'],
  },
  wizard: {
    visualKind: 'wizard',
    archetype: 'caster',
    hitDie: 6,
    hpPerLvl: 4,
    baseAc: 13,
    primaryStat: 'int',
    secondaryStat: 'dex',
    castStat: 'int',
    casterType: 'full',
    saveProfs: ['int', 'wis'],
    proficiencies: ['simple_weapons'],
    defaultSpellsL3: ['fire_bolt', 'magic_missile', 'web', 'misty_step'],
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

export function isAsiLevel(classId: AnyClassId, level: number): boolean {
  if (level === 4 || level === 8 || level === 12) return true;
  if (classId === 'fighter' && level === 6) return true;
  return false;
}

export function isHeroCaster(hero: HeroCharacter): boolean {
  const spec = CLASS_SPECS[hero.classId];
  if (spec.casterType !== 'none') return true;
  if (hero.subclassName === 'Eldritch Knight' || hero.subclassName === 'Arcane Trickster') return true;
  return false;
}

export function getMaxCastableSlotLevel(classId: AnyClassId, level: number, subclassName?: string): number {
  const spec = CLASS_SPECS[classId];
  if (spec.casterType === 'full') {
    if (level >= 11) return 6;
    if (level >= 9) return 5;
    if (level >= 7) return 4;
    if (level >= 5) return 3;
    if (level >= 3) return 2;
    return 1;
  }
  if (spec.casterType === 'pact') {
    if (level >= 9) return 5;
    if (level >= 7) return 4;
    if (level >= 5) return 3;
    if (level >= 3) return 2;
    return 1;
  }
  if (spec.casterType === 'half') {
    if (level >= 9) return 3;
    if (level >= 5) return 2;
    return 1;
  }
  if (subclassName === 'Eldritch Knight' || subclassName === 'Arcane Trickster') {
    if (level >= 7) return 2;
    if (level >= 3) return 1;
  }
  return 0;
}

export function getSlotsForClassLevel(
  classId: AnyClassId,
  level: number,
  subclassName?: string,
): UnitSlots {
  const mk = (n: number): SlotPool => ({ max: n, cur: n });
  const spec = CLASS_SPECS[classId];

  if (spec.casterType === 'none') {
    if (subclassName === 'Eldritch Knight' || subclassName === 'Arcane Trickster') {
      return {
        1: mk(level >= 3 ? (level >= 7 ? 4 : 2) : 0),
        2: mk(level >= 7 ? 2 : 0),
        3: mk(level >= 11 ? 1 : 0),
        4: mk(0),
        5: mk(0),
        6: mk(0),
      };
    }
    return { 1: mk(0), 2: mk(0), 3: mk(0), 4: mk(0), 5: mk(0), 6: mk(0) };
  }

  if (spec.casterType === 'pact') {
    const pactSlots = level >= 11 ? 3 : 2;
    const maxTier = getMaxCastableSlotLevel(classId, level, subclassName);
    return {
      1: mk(maxTier >= 1 ? 2 : 0),
      2: mk(maxTier >= 2 ? pactSlots : 0),
      3: mk(maxTier >= 3 ? pactSlots : 0),
      4: mk(maxTier >= 4 ? pactSlots : 0),
      5: mk(maxTier >= 5 ? pactSlots : 0),
      6: mk(0),
    };
  }

  if (spec.casterType === 'half') {
    return {
      1: mk(level >= 2 ? (level >= 5 ? 4 : 3) : 0),
      2: mk(level >= 5 ? (level >= 7 ? 3 : 2) : 0),
      3: mk(level >= 9 ? (level >= 11 ? 3 : 2) : 0),
      4: mk(0),
      5: mk(0),
      6: mk(0),
    };
  }

  // Full caster (Wizard, Cleric, Bard, Druid, Sorcerer)
  return {
    1: mk(level >= 3 ? 4 : level === 2 ? 3 : 2),
    2: mk(level >= 4 ? 3 : level >= 3 ? 2 : 0),
    3: mk(level >= 6 ? 3 : level >= 5 ? 2 : 0),
    4: mk(level >= 9 ? 3 : level >= 8 ? 2 : level >= 7 ? 1 : 0),
    5: mk(level >= 10 ? 2 : level >= 9 ? 1 : 0),
    6: mk(level >= 11 ? 1 : 0),
  };
}

function getTierUnlockedSpells(
  classId: AnyClassId,
  level: number,
  subclassName: string,
  rng: SeededRng,
): string[] {
  const base = [...CLASS_SPECS[classId].defaultSpellsL3];
  if (subclassName === 'Eldritch Knight') {
    base.push('fire_bolt', 'shield', 'magic_missile');
  } else if (subclassName === 'Arcane Trickster') {
    base.push('minor_illusion', 'shield', 'misty_step');
  }
  const pool = CLASS_SPELL_LISTS[classId] ?? [];
  const maxSlot = getMaxCastableSlotLevel(classId, level, subclassName);
  const eligible = pool.filter((sid) => {
    const sp = SPELLS[sid];
    return sp && sp.slotLevel <= maxSlot && !base.includes(sid);
  });
  // Add higher-tier spells automatically for high-level mercenaries or Level 12 Endless parties
  const extraCount = Math.max(0, Math.floor((level - 3) / 2));
  for (let i = 0; i < extraCount && eligible.length > 0; i++) {
    // Prefer higher slot spells first
    eligible.sort((a, b) => (SPELLS[b]?.slotLevel ?? 0) - (SPELLS[a]?.slotLevel ?? 0));
    const pickIdx = Math.min(eligible.length - 1, Math.floor(rng.chance() * Math.min(3, eligible.length)));
    base.push(eligible.splice(pickIdx, 1)[0]);
  }
  return Array.from(new Set(base));
}

export function generateHero(
  rng: SeededRng,
  opts: {
    level: number;
    classId?: AnyClassId;
    idPrefix?: string;
    hireCostBasis?: number;
    forcedName?: string;
  },
): HeroCharacter {
  const classId =
    opts.classId ?? ALL_CLASS_IDS[Math.floor(rng.chance() * ALL_CLASS_IDS.length)];
  const spec = CLASS_SPECS[classId];
  const race = RACE_LIST[Math.floor(rng.chance() * RACE_LIST.length)];
  const bg = BACKGROUND_LIST[Math.floor(rng.chance() * BACKGROUND_LIST.length)];
  const trait = ALL_TRAITS[Math.floor(rng.chance() * ALL_TRAITS.length)];
  const alignment: Alignment = {
    law: LAW_AXES[Math.floor(rng.chance() * LAW_AXES.length)],
    moral: MORAL_AXES[Math.floor(rng.chance() * MORAL_AXES.length)],
  };

  const rolled = [
    roll4d6DropLowest(rng),
    roll4d6DropLowest(rng),
    roll4d6DropLowest(rng),
    roll4d6DropLowest(rng),
    roll4d6DropLowest(rng),
    roll4d6DropLowest(rng),
  ];

  const keys: AbilityScore[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const stats = {} as Record<AbilityScore, number>;

  if (rng.chance() < 0.85) {
    const sorted = [...rolled].sort((a, b) => b - a);
    stats[spec.primaryStat] = sorted[0];
    stats[spec.secondaryStat] = sorted[1];
    const remStats = keys.filter((k) => k !== spec.primaryStat && k !== spec.secondaryStat);
    const remRolls = sorted.slice(2);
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

  for (const k of keys) {
    stats[k] = Math.min(20, stats[k] + (race.statBonuses[k] ?? 0));
  }

  const level = Math.max(1, Math.min(12, opts.level));
  // Apply automatic ASI scaling for higher-level recruits / Level 12 Endless parties
  const asiCount =
    (level >= 4 ? 1 : 0) +
    (level >= 6 && classId === 'fighter' ? 1 : 0) +
    (level >= 8 ? 1 : 0) +
    (level >= 12 ? 1 : 0);
  for (let i = 0; i < asiCount; i++) {
    if (stats[spec.primaryStat] < 20) {
      stats[spec.primaryStat] = Math.min(20, stats[spec.primaryStat] + 2);
    } else if (stats[spec.secondaryStat] < 20) {
      stats[spec.secondaryStat] = Math.min(20, stats[spec.secondaryStat] + 2);
    }
  }

  const subclasses = CLASS_SUBCLASSES[classId];
  const subclassName =
    level >= 3
      ? subclasses[Math.floor(rng.chance() * subclasses.length)]
      : 'Adventurer';

  const fightingStyle = spec.hasFightingStyle
    ? FIGHTING_STYLES[Math.floor(rng.chance() * FIGHTING_STYLES.length)].id
    : undefined;

  const conMod = mod(stats.con);
  const maxHp = Math.max(
    12,
    spec.hitDie + conMod + (level - 1) * (spec.hpPerLvl + conMod) + level * race.bonusHpPerLevel,
  );

  let baseAc = spec.baseAc;
  if (classId === 'rogue' || classId === 'bard' || classId === 'warlock') {
    baseAc = 12 + mod(stats.dex);
  } else if (classId === 'wizard' || classId === 'sorcerer') {
    baseAc = 13 + mod(stats.dex);
  } else if (classId === 'monk') {
    baseAc = 10 + mod(stats.dex) + mod(stats.wis);
  } else if (classId === 'barbarian') {
    baseAc = 10 + mod(stats.dex) + mod(stats.con);
  } else if (classId === 'ranger') {
    baseAc = 13 + Math.min(2, mod(stats.dex));
  }
  if (fightingStyle === 'Defense') baseAc += 1;

  const profs = Array.from(new Set<ProficiencyId>([...spec.proficiencies, ...race.bonusProfs]));
  if (classId === 'warlock' && subclassName === 'The Hexblade') {
    profs.push('martial_weapons', 'medium_armor', 'shields');
  }
  const namePool = NAMES_BY_CLASS[classId];
  const name = opts.forcedName ?? namePool[Math.floor(rng.chance() * namePool.length)];
  const preparedSpellIds = getTierUnlockedSpells(classId, level, subclassName, rng);

  return {
    id: `${opts.idPrefix ?? 'hero'}_${nextGenId++}_${classId}`,
    name,
    raceId: race.id,
    raceName: race.name,
    classId,
    subclassName,
    fightingStyle,
    visualKind: spec.visualKind,
    archetype: spec.archetype,
    level,
    xp: XP_THRESHOLDS[level] ?? 280,
    levelUpPoints: 0,
    pendingRestLevels: 0,
    pendingSpellDrafts: 0,
    draftedFeatIds: [],
    draftedSpellIds: [],
    campFeats: [],
    trimmedAbilityIds: [],
    stats,
    saveProfs: [...spec.saveProfs],
    background: bg.id,
    proficiencies: Array.from(new Set(profs)),
    trait,
    alignment,
    aiBias: 'balanced',
    subclassSwapUsed: false,
    baseMaxHp: maxHp,
    maxHp,
    currentHp: maxHp,
    baseAc,
    speedFt: race.speedFt + (classId === 'monk' ? 10 : classId === 'barbarian' && level >= 5 ? 10 : 0),
    preparedSpellIds,
    equipment: {
      weapon: null,
      armor: null,
      attunement: [null, null, null],
    },
    stagedBuffs: [],
    alive: true,
    hireCostBasis: opts.hireCostBasis ?? 6 + level * 3,
  };
}

/**
 * Spawns the signature Level 3 starter party (Fighter, Cleric, Rogue, Wizard)
 * with procedural 4d6-drop-lowest stats, Alignment, Background, Trait, and Level 3 Subclass.
 */
export function createStarterLevel3Party(rng: SeededRng): HeroCharacter[] {
  const starters: Array<{ classId: CoreClassId; name: string }> = [
    { classId: 'fighter', name: 'Bram' },
    { classId: 'cleric', name: 'Sister Hilde' },
    { classId: 'rogue', name: 'Vex' },
    { classId: 'wizard', name: 'Ozric' },
  ];
  return starters.map((s) =>
    generateHero(rng, {
      level: 3,
      classId: s.classId,
      idPrefix: 'starter',
      forcedName: s.name,
    }),
  );
}

/**
 * Spawns a fresh Level 12 Endless Simulator party (1 Frontliner, 1 Support, 1 Skirmisher, 1 Caster)
 * across all 12 classes with 2 Feats each!
 */
export function createLevel12EndlessParty(rng: SeededRng): HeroCharacter[] {
  const front: AnyClassId[] = ['fighter', 'barbarian', 'paladin'];
  const sup: AnyClassId[] = ['cleric', 'bard', 'druid'];
  const skir: AnyClassId[] = ['rogue', 'monk', 'ranger'];
  const cast: AnyClassId[] = ['wizard', 'sorcerer', 'warlock'];
  const picks: AnyClassId[] = [
    front[Math.floor(rng.chance() * front.length)],
    sup[Math.floor(rng.chance() * sup.length)],
    skir[Math.floor(rng.chance() * skir.length)],
    cast[Math.floor(rng.chance() * cast.length)],
  ];
  return picks.map((cls) => {
    const h = generateHero(rng, { level: 12, classId: cls, idPrefix: 'endless' });
    const f1 = CAMP_FEAT_POOL[Math.floor(rng.chance() * CAMP_FEAT_POOL.length)].id;
    const f2 =
      CAMP_FEAT_POOL.filter((f) => f.id !== f1)[
        Math.floor(rng.chance() * (CAMP_FEAT_POOL.length - 1))
      ].id;
    h.campFeats.push(f1, f2);
    const sheet = computeEffectiveSheet(h);
    h.maxHp = sheet.maxHp;
    h.currentHp = sheet.maxHp;
    h.subclassSwapUsed = true;
    return h;
  });
}

export function swapStarterSubclass(
  hero: HeroCharacter,
  newSubclass: string,
  blessings: BlessingId[] = [],
): boolean {
  if (hero.subclassSwapUsed) return false;
  const valid = CLASS_SUBCLASSES[hero.classId] ?? [];
  if (!valid.includes(newSubclass)) return false;
  hero.subclassName = newSubclass;
  hero.subclassSwapUsed = true;
  if (newSubclass === 'Eldritch Knight' && !hero.preparedSpellIds.includes('shield')) {
    hero.preparedSpellIds.push('fire_bolt', 'shield', 'magic_missile');
  } else if (newSubclass === 'Arcane Trickster' && !hero.preparedSpellIds.includes('misty_step')) {
    hero.preparedSpellIds.push('minor_illusion', 'shield', 'misty_step');
  } else if (newSubclass === 'The Hexblade') {
    for (const p of ['martial_weapons', 'medium_armor', 'shields'] as ProficiencyId[]) {
      if (!hero.proficiencies.includes(p)) hero.proficiencies.push(p);
    }
  }
  const sheet = computeEffectiveSheet(hero, blessings);
  hero.maxHp = sheet.maxHp;
  hero.currentHp = Math.min(hero.currentHp, hero.maxHp);
  return true;
}

export function setHeroAiBias(hero: HeroCharacter, bias: AiBias): void {
  hero.aiBias = bias;
}

export function getNextLevelXp(level: number): number {
  return XP_THRESHOLDS[Math.min(XP_THRESHOLDS.length - 1, level + 1)] ?? 9999;
}

export function getPendingLevelUps(hero: HeroCharacter): number {
  if (!hero.alive || hero.level >= 12) return 0;
  if (hero.pendingRestLevels > 0) return Math.min(12 - hero.level, hero.pendingRestLevels);
  let lvl = hero.level;
  let pending = 0;
  while (lvl < 12 && hero.xp >= getNextLevelXp(lvl)) {
    lvl++;
    pending++;
  }
  return pending;
}

export function draftFeatOptionsForHero(hero: HeroCharacter, rng: SeededRng): string[] {
  const pool = CAMP_FEAT_POOL.filter((f) => !hero.campFeats.includes(f.id)).map((f) => f.id);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng.chance() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}

export function draftSpellOptionsForHero(hero: HeroCharacter, rng: SeededRng): string[] {
  if (!isHeroCaster(hero)) return [];
  const maxSlot = getMaxCastableSlotLevel(hero.classId, hero.level, hero.subclassName);
  const classPool = (CLASS_SPELL_LISTS[hero.classId] ?? []).filter((sid) => {
    const sp = SPELLS[sid];
    return sp && sp.slotLevel <= maxSlot && !hero.preparedSpellIds.includes(sid);
  });
  const fallbackPool = ALL_HERO_SPELL_IDS.filter((sid) => {
    const sp = SPELLS[sid];
    return sp && sp.slotLevel <= maxSlot && !hero.preparedSpellIds.includes(sid);
  });
  const pool = classPool.length >= 3 ? [...classPool] : Array.from(new Set([...classPool, ...fallbackPool]));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng.chance() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}

/**
 * Interactive single-level advancement used inside the Camp/Town Level-Up Folio.
 * Applies automatic Hit Die HP gain + proficiency/class unlocks, and opens ASI/Feat & Spell Drafts!
 */
export function applyInteractiveLevelUp(
  hero: HeroCharacter,
  blessings: BlessingId[] = [],
  rng: SeededRng = new SeededRng(Date.now()),
): {
  leveled: boolean;
  newLevel: number;
  hpGained: number;
  autoUnlocks: string[];
  gainedAsi: boolean;
  gainedSpellDraft: boolean;
} {
  if (!hero.alive || hero.level >= 12) {
    return { leveled: false, newLevel: hero.level, hpGained: 0, autoUnlocks: [], gainedAsi: false, gainedSpellDraft: false };
  }

  const spec = CLASS_SPECS[hero.classId];
  const race = RACES[hero.raceId];
  const conMod = mod(hero.stats.con);

  hero.level = Math.min(12, hero.level + 1);
  if (hero.pendingRestLevels > 0) hero.pendingRestLevels -= 1;
  hero.xp = Math.max(hero.xp, XP_THRESHOLDS[hero.level] ?? hero.xp);

  const lvlHp = Math.max(3, spec.hpPerLvl + conMod + race.bonusHpPerLevel);
  hero.baseMaxHp += lvlHp;

  const autoUnlocks: string[] = [];
  if (hero.level === 5) autoUnlocks.push('+3 Proficiency Bonus & Cantrip Scaling');
  if (hero.level === 9) autoUnlocks.push('+4 Proficiency Bonus');
  if (hero.level === 11) autoUnlocks.push('Master Cantrip Scaling');
  if (
    hero.level === 5 &&
    ['fighter', 'barbarian', 'paladin', 'ranger', 'monk'].includes(hero.classId)
  ) {
    autoUnlocks.push('Extra Attack (2x strikes/action)');
  }
  if (hero.level === 11 && hero.classId === 'fighter') {
    autoUnlocks.push('Extra Attack (3x strikes/action)');
  }
  if (hero.level === 5 && hero.classId === 'rogue') {
    autoUnlocks.push('Uncanny Dodge & 3d6 Sneak Attack');
  }
  if (hero.level === 7 && hero.classId === 'rogue') autoUnlocks.push('4d6 Sneak Attack');
  if (hero.level === 9 && hero.classId === 'rogue') autoUnlocks.push('5d6 Sneak Attack');
  if (hero.level === 11 && hero.classId === 'rogue') autoUnlocks.push('6d6 Sneak Attack');

  let gainedAsi = false;
  if (isAsiLevel(hero.classId, hero.level)) {
    hero.levelUpPoints += 1;
    hero.draftedFeatIds = draftFeatOptionsForHero(hero, rng);
    gainedAsi = true;
    autoUnlocks.push('Ability Score Improvement or 1-of-3 Feat Draft');
  }

  let gainedSpellDraft = false;
  if (isHeroCaster(hero)) {
    hero.pendingSpellDrafts += 1;
    hero.draftedSpellIds = draftSpellOptionsForHero(hero, rng);
    if (hero.draftedSpellIds.length > 0) {
      gainedSpellDraft = true;
      autoUnlocks.push('Spellbook Scroll Draft (+1–2 New Spells)');
    }
  }

  const sheet = computeEffectiveSheet(hero, blessings);
  hero.maxHp = sheet.maxHp;
  hero.currentHp = hero.maxHp;

  return {
    leveled: true,
    newLevel: hero.level,
    hpGained: lvlHp,
    autoUnlocks,
    gainedAsi,
    gainedSpellDraft,
  };
}

/** Backwards-compatible campfire auto-level helper used by automated tests/legacy callers. */
export function applyCampfireLevelUp(
  hero: HeroCharacter,
  blessings: BlessingId[] = [],
): { levelsGained: number; hpGained: number; unlockedSubclass: boolean; newSpells: string[] } {
  const pending = getPendingLevelUps(hero);
  if (pending <= 0) {
    return { levelsGained: 0, hpGained: 0, unlockedSubclass: false, newSpells: [] };
  }
  const rng = new SeededRng(hero.level * 97 + hero.xp + 17);
  let hpGained = 0;
  const newSpells: string[] = [];
  for (let i = 0; i < pending; i++) {
    const res = applyInteractiveLevelUp(hero, blessings, rng);
    hpGained += res.hpGained;
  }
  return { levelsGained: pending, hpGained, unlockedSubclass: false, newSpells };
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

export function spendAsiSplit(
  hero: HeroCharacter,
  statA: AbilityScore,
  statB: AbilityScore,
  blessings: BlessingId[] = [],
): boolean {
  if (hero.levelUpPoints <= 0 || statA === statB) return false;
  if (hero.stats[statA] >= 20 || hero.stats[statB] >= 20) return false;
  const prevConMod = mod(hero.stats.con);
  hero.stats[statA] = Math.min(20, hero.stats[statA] + 1);
  hero.stats[statB] = Math.min(20, hero.stats[statB] + 1);
  hero.levelUpPoints -= 1;

  const newConMod = mod(hero.stats.con);
  if ((statA === 'con' || statB === 'con') && newConMod > prevConMod) {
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
  if (featId === 'Resilient' && hero.stats.con < 20) {
    hero.stats.con += 1;
  }
  const prevMax = hero.maxHp;
  const sheet = computeEffectiveSheet(hero, blessings);
  hero.maxHp = sheet.maxHp;
  if (hero.maxHp > prevMax) {
    hero.currentHp = Math.min(hero.maxHp, hero.currentHp + (hero.maxHp - prevMax));
  }
  return true;
}

export function learnDraftedSpell(hero: HeroCharacter, spellId: string): boolean {
  if (hero.pendingSpellDrafts <= 0) return false;
  if (!SPELLS[spellId] || hero.preparedSpellIds.includes(spellId)) return false;
  hero.preparedSpellIds.push(spellId);
  hero.draftedSpellIds = hero.draftedSpellIds.filter((id) => id !== spellId);
  hero.pendingSpellDrafts -= 1;
  return true;
}

export function unprepareHeroSpell(hero: HeroCharacter, spellId: string): boolean {
  if (hero.preparedSpellIds.length <= 1) return false;
  const idx = hero.preparedSpellIds.indexOf(spellId);
  if (idx < 0) return false;
  hero.preparedSpellIds.splice(idx, 1);
  return true;
}

export function pruneHeroAbility(hero: HeroCharacter, abilityId: string): boolean {
  if (hero.trimmedAbilityIds.includes(abilityId)) return false;
  hero.trimmedAbilityIds.push(abilityId);
  return true;
}

/** Tymora's Wild Re-Roll: rerolls party prepared spells, fighting styles, and traits across expanded pool. */
export function rerollPartyTymora(party: HeroCharacter[], rng: SeededRng): void {
  for (const h of party) {
    h.trait = ALL_TRAITS[Math.floor(rng.chance() * ALL_TRAITS.length)];
    if (h.fightingStyle || ['fighter', 'paladin', 'ranger', 'barbarian', 'rogue'].includes(h.classId)) {
      h.fightingStyle = FIGHTING_STYLES[Math.floor(rng.chance() * FIGHTING_STYLES.length)].id;
    }
    if (isHeroCaster(h) || h.preparedSpellIds.length > 0) {
      const maxSlot = Math.max(2, getMaxCastableSlotLevel(h.classId, h.level, h.subclassName));
      const pool = ALL_HERO_SPELL_IDS.filter((sid) => {
        const sp = SPELLS[sid];
        return sp && sp.slotLevel <= maxSlot;
      });
      const count = Math.max(4, h.preparedSpellIds.length);
      const next: string[] = [];
      const copy = [...pool];
      while (next.length < count && copy.length > 0) {
        const idx = Math.floor(rng.chance() * copy.length);
        next.push(copy.splice(idx, 1)[0]);
      }
      if (next.length > 0) h.preparedSpellIds = next;
    }
  }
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
  let nonProficientArmor = false;

  for (const item of items) {
    if (item.bonuses.setStat) {
      const { stat, value } = item.bonuses.setStat;
      if (stats[stat] < value) stats[stat] = value;
    }
    if (item.proficiencyReq && !hero.proficiencies.includes(item.proficiencyReq)) {
      nonProficientPenalty = true;
      if (item.slot === 'armor' || item.proficiencyReq === 'shields') {
        nonProficientArmor = true;
        warnings.push(`Non-proficient armor (${item.name}): Disadvantage on STR/DEX rolls & spellcasting blocked!`);
      } else {
        warnings.push(`Non-proficient weapon (${item.name}): Loses +Proficiency bonus on attacks.`);
      }
    }
  }

  const profBonus = 2 + Math.floor((hero.level - 1) / 4);
  const hasLoviatar = blessings.includes('loviatar_agony_pact');

  // AC calculation
  let ac = hero.baseAc;
  if (hero.classId === 'rogue' || hero.classId === 'bard' || hero.classId === 'warlock') {
    ac = 12 + mod(stats.dex);
  } else if (hero.classId === 'wizard' || hero.classId === 'sorcerer') {
    ac = 13 + mod(stats.dex);
  } else if (hero.classId === 'monk') {
    ac = 10 + mod(stats.dex) + mod(stats.wis);
  } else if (hero.classId === 'barbarian') {
    ac = 10 + mod(stats.dex) + mod(stats.con);
  }

  const armorItem = hero.equipment.armor;
  const armorBlockedByLoviatar =
    hasLoviatar &&
    (armorItem?.proficiencyReq === 'medium_armor' || armorItem?.proficiencyReq === 'heavy_armor');

  if (armorItem?.bonuses.baseAc !== undefined && !armorBlockedByLoviatar) {
    const b = armorItem.bonuses;
    const dexMod = mod(stats.dex);
    const cappedDex =
      b.maxDexBonus !== undefined ? Math.min(dexMod, b.maxDexBonus) : dexMod;
    ac = (b.baseAc ?? ac) + cappedDex;
    if (['fighter', 'cleric', 'paladin'].includes(hero.classId)) {
      ac += 2;
    }
  } else if (hasLoviatar && ['fighter', 'cleric', 'paladin', 'ranger'].includes(hero.classId)) {
    // Loviatar strips base medium/heavy armor AC bonus
    ac = Math.min(ac, 11 + mod(stats.dex));
  }

  for (const item of items) {
    ac += item.bonuses.acBonus ?? 0;
  }
  if (hero.fightingStyle === 'Defense') ac += 1;
  if (hero.campFeats.includes('Heavy Armor Master')) ac += 2;
  if (hero.campFeats.includes('Sentinel')) ac += 1;
  if (hero.alignment.law === 'neutral' || hero.alignment.moral === 'neutral') {
    ac += 1;
  }
  if (blessings.includes('blessing_war') && hero.archetype === 'frontliner') {
    ac += 1;
  }

  // Max HP
  const conDiff = mod(stats.con) - mod(hero.stats.con);
  const toughBonus =
    hero.campFeats.includes('Tough') || hero.campFeats.includes('Tough (+2 HP/Lvl)')
      ? hero.level * 2
      : 0;
  let maxHp = Math.max(8, hero.baseMaxHp + conDiff * hero.level + toughBonus);
  if (hasLoviatar) {
    maxHp = Math.max(8, Math.round(maxHp * 0.85));
  }

  let saveBonus = hero.alignment.law === 'lawful' ? 1 : 0;
  let initBonus = hero.alignment.law === 'chaotic' ? 1 : 0;
  let spellDcBonus = 0;
  let spellAttackBonus = 0;

  for (const item of items) {
    saveBonus += item.bonuses.saveBonus ?? 0;
    initBonus += item.bonuses.initBonus ?? 0;
    spellDcBonus += item.bonuses.spellDcBonus ?? 0;
    if (item.slot === 'attunement' || item.id === 'staff_of_healing' || item.id === 'plus1_quarterstaff') {
      spellAttackBonus += item.bonuses.attackBonus ?? 0;
    }
  }
  if (hero.campFeats.includes('Alert') || hero.campFeats.includes('Alert (+3 Init)')) initBonus += 5;
  if (hero.campFeats.includes('War Caster') || hero.campFeats.includes('War Caster (+2 Saves)')) saveBonus += 2;
  if (hero.campFeats.includes('Resilient')) saveBonus += 2;
  if (hero.campFeats.includes('Lucky')) saveBonus += 1;
  if (hero.campFeats.includes('Spell Sniper')) {
    spellAttackBonus += 2;
    spellDcBonus += 1;
  }
  if (hero.subclassName === 'Gloom Stalker') initBonus += 3;

  if (blessings.includes('blessing_shadow')) initBonus += 2;
  if (blessings.includes('blessing_arcane')) {
    spellDcBonus += 2;
    spellAttackBonus += 2;
  }
  if (blessings.includes('blessing_bulwark')) saveBonus += 1;
  if (blessings.includes('vecna_severed_eye')) spellDcBonus += 2;
  if (blessings.includes('ilmater_martyrdom')) saveBonus += 3;

  const castStat = CLASS_SPECS[hero.classId].castStat;
  const spellSaveDc = 8 + profBonus + mod(stats[castStat]) + spellDcBonus;
  const totalSpellAtk = profBonus + mod(stats[castStat]) + spellAttackBonus;
  const maxAttunementSlots = blessings.includes('asmodeus_infernal_ledger') ? 4 : 3;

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
    nonProficientArmor,
    maxAttunementSlots,
  };
}

function scaleCantripDice(baseDice: string, level: number): string {
  const mult = level >= 11 ? 3 : level >= 5 ? 2 : 1;
  if (mult === 1) return baseDice;
  const m = /^(\d+)d(\d+)(.*)$/.exec(baseDice);
  if (!m) return baseDice;
  return `${Number(m[1]) * mult}d${m[2]}${m[3]}`;
}

export function buildHeroAbilities(hero: HeroCharacter, sheet: EffectiveSheet): AbilityDef[] {
  const list: AbilityDef[] = [];
  const items = getEquippedItems(hero);

  let wepAtkBonus = hero.campFeats.includes('Lucky') ? 1 : 0;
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
    wepAtkBonus -= sheet.profBonus;
  }

  const strMod = mod(sheet.stats.str);
  const dexMod = mod(sheet.stats.dex);
  const chaMod = mod(sheet.stats.cha);
  const wisMod = mod(sheet.stats.wis);
  const hasGwm = hero.campFeats.includes('Great Weapon Master');
  const hasSharp = hero.campFeats.includes('Sharpshooter');
  const hasLucky = hero.campFeats.includes('Lucky');
  const styleMeleeDmg =
    hero.fightingStyle === 'Dueling' || hero.fightingStyle === 'Great Weapon Fighting' ? 2 : 0;
  const styleRangedAtk = hero.fightingStyle === 'Archery' ? 2 : 0;
  const extraAttacks =
    hero.classId === 'fighter' && hero.level >= 11
      ? 3
      : hero.level >= 5 && ['fighter', 'barbarian', 'paladin', 'ranger', 'monk'].includes(hero.classId)
        ? 2
        : 1;
  const critMin =
    hero.subclassName === 'Champion' || hasLucky ? 19 : 20;

  const fmtMod = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

  const pushMelee = (
    id: string,
    defaultName: string,
    die: string,
    dmgType: DamageType,
    statMod: number,
    baseWeight = 10,
  ) => {
    const atk = sheet.profBonus + statMod + wepAtkBonus + (hasGwm ? -1 : 0);
    const dmg = statMod + wepDmgBonus + styleMeleeDmg + (hasGwm ? 5 : 0);
    list.push({
      id,
      name: hero.equipment.weapon ? hero.equipment.weapon.name : defaultName,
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
      baseWeight,
      avgDmg: (4.5 + dmg) * extraAttacks,
      effect: 'melee_attack',
      attackBonus: atk,
      damageDice: `${die}${fmtMod(dmg)}`,
      damageType: dmgType,
      multiattack: extraAttacks,
      critMin,
      description: `Melee 5 ft (${extraAttacks}x), +${atk} to hit, ${die}${fmtMod(dmg)} ${dmgType}.`,
    });
  };

  const pushRanged = (
    id: string,
    name: string,
    die: string,
    rangeFt: number,
    statMod: number,
    baseWeight = 9,
  ) => {
    const atk = sheet.profBonus + statMod + wepAtkBonus + styleRangedAtk;
    const dmg = statMod + wepDmgBonus + (hasSharp ? 5 : 0);
    list.push({
      id,
      name,
      kind: 'weapon',
      economy: 'action',
      slotLevel: 0,
      rangeFt,
      reachFt: 0,
      isRanged: true,
      concentration: false,
      windup: 0,
      targeting: 'enemy',
      tags: ['damage', 'finisher'],
      baseWeight,
      avgDmg: (4.5 + dmg) * extraAttacks,
      effect: 'ranged_attack',
      attackBonus: atk,
      damageDice: `${die}${fmtMod(dmg)}`,
      damageType: 'piercing',
      multiattack: extraAttacks,
      critMin,
      description: `Ranged ${rangeFt} ft (${extraAttacks}x), +${atk} to hit, ${die}${fmtMod(dmg)} piercing.`,
    });
  };

  // === ALL 12 CLASSES: WEAPONS & SIGNATURE FIGHTING SKILLS ===
  switch (hero.classId) {
    case 'fighter': {
      pushMelee('longsword', 'Longsword', '1d8', 'slashing', strMod);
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
        windup: 0.4,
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
        windup: 0.4,
        targeting: 'enemy',
        tags: ['damage', 'finisher', 'peel'],
        baseWeight: 8.2,
        avgDmg: 9 + strMod,
        effect: 'action_surge',
        perFightLimit: 1,
        attackBonus: sheet.profBonus + strMod + wepAtkBonus,
        damageDice: `1d8${fmtMod(strMod + wepDmgBonus + styleMeleeDmg)}`,
        damageType: 'slashing',
        critMin,
        description: '1/fight. Surge into an immediate extra melee strike!',
      });
      if (hero.subclassName === 'Battle Master') {
        list.push({
          id: 'trip_attack',
          name: 'Trip Attack Maneuver',
          kind: 'feature',
          economy: 'action',
          slotLevel: 0,
          rangeFt: 5,
          reachFt: 5,
          isRanged: false,
          concentration: false,
          windup: 0.3,
          targeting: 'enemy',
          tags: ['damage', 'control', 'peel'],
          baseWeight: 11,
          avgDmg: 12 + strMod,
          effect: 'maneuver_trip',
          perFightLimit: 3,
          attackBonus: sheet.profBonus + strMod + wepAtkBonus + 2,
          damageDice: `1d8${fmtMod(strMod + wepDmgBonus + 4)}`,
          damageType: 'slashing',
          saveAbility: 'str',
          saveDc: 8 + sheet.profBonus + strMod,
          statusEffect: 'prone',
          statusDuration: 6,
          description: 'Battle Master Maneuver (3/fight): Precision +1d8 strike that knocks target Prone.',
        });
      }
      break;
    }
    case 'barbarian': {
      pushMelee('greataxe', 'Greataxe', '1d12', 'slashing', strMod, 10.5);
      list.push({
        id: 'barbarian_rage',
        name: 'Rage',
        kind: 'feature',
        economy: 'bonus',
        slotLevel: 0,
        rangeFt: 0,
        reachFt: 0,
        isRanged: false,
        concentration: false,
        windup: 0.35,
        targeting: 'self',
        tags: ['buff', 'defensive'],
        baseWeight: 10.5,
        avgDmg: 0,
        effect: 'barbarian_rage',
        perFightLimit: 2,
        description: 'Bonus Action: Enter Rage (+2 melee dmg, resistance to physical strikes for 24s).',
      });
      list.push({
        id: 'reckless_attack',
        name: 'Reckless Attack',
        kind: 'feature',
        economy: 'action',
        slotLevel: 0,
        rangeFt: 5,
        reachFt: 5,
        isRanged: false,
        concentration: false,
        windup: 0.25,
        targeting: 'enemy',
        tags: ['damage', 'finisher'],
        baseWeight: 11.2,
        avgDmg: (6.5 + strMod + 3) * extraAttacks,
        effect: 'reckless_attack',
        attackBonus: sheet.profBonus + strMod + wepAtkBonus + 3,
        damageDice: `1d12${fmtMod(strMod + wepDmgBonus + 2)}`,
        damageType: 'slashing',
        multiattack: extraAttacks,
        description: 'Fierce reckless strike with Advantage & +2 Rage damage.',
      });
      break;
    }
    case 'paladin': {
      pushMelee('warhammer', 'Longsword', '1d8', 'slashing', strMod, 10);
      list.push({
        id: 'divine_smite',
        name: 'Divine Smite',
        kind: 'feature',
        economy: 'action',
        slotLevel: 1,
        rangeFt: 5,
        reachFt: 5,
        isRanged: false,
        concentration: false,
        windup: 0.35,
        targeting: 'enemy',
        tags: ['damage', 'finisher', 'highSlot'],
        baseWeight: 11.8,
        avgDmg: 16 + strMod,
        effect: 'divine_smite',
        attackBonus: sheet.profBonus + strMod + wepAtkBonus + 1,
        damageDice: `1d8${fmtMod(strMod + wepDmgBonus + styleMeleeDmg)}`,
        damageType: 'radiant',
        description: 'L1 Slot: Channels +2d8 Radiant Smite into a melee weapon strike!',
      });
      list.push({
        id: 'lay_on_hands',
        name: 'Lay on Hands',
        kind: 'feature',
        economy: 'action',
        slotLevel: 0,
        rangeFt: 5,
        reachFt: 5,
        isRanged: false,
        concentration: false,
        windup: 0.4,
        targeting: 'ally',
        tags: ['heal'],
        baseWeight: 8.5,
        avgDmg: 0,
        effect: 'cure_wounds',
        healDice: '2d6',
        healFlat: hero.level * 3,
        perFightLimit: 1,
        description: `1/fight. Restores 2d6+${hero.level * 3} HP by touch.`,
      });
      break;
    }
    case 'monk': {
      const martialDie = hero.level >= 11 ? '1d8' : hero.level >= 5 ? '1d6' : '1d4';
      pushMelee('unarmed_strike', 'Martial Arts Strike', martialDie, 'bludgeoning', dexMod, 10);
      list.push({
        id: 'flurry_of_blows',
        name: 'Ki: Flurry of Blows',
        kind: 'feature',
        economy: 'bonus',
        slotLevel: 0,
        rangeFt: 5,
        reachFt: 5,
        isRanged: false,
        concentration: false,
        windup: 0.3,
        targeting: 'enemy',
        tags: ['damage', 'finisher'],
        baseWeight: 10.5,
        avgDmg: (4 + dexMod) * 2,
        effect: 'melee_attack',
        multiattack: 2,
        perFightLimit: Math.max(3, hero.level),
        attackBonus: sheet.profBonus + dexMod + wepAtkBonus,
        damageDice: `${martialDie}${fmtMod(dexMod + wepDmgBonus)}`,
        damageType: 'bludgeoning',
        description: 'Ki Bonus Action: Unleashes 2 rapid Martial Arts strikes!',
      });
      list.push({
        id: 'patient_defense',
        name: 'Ki: Patient Defense',
        kind: 'feature',
        economy: 'bonus',
        slotLevel: 0,
        rangeFt: 0,
        reachFt: 0,
        isRanged: false,
        concentration: false,
        windup: 0.25,
        targeting: 'self',
        tags: ['defensive'],
        baseWeight: 6.2,
        avgDmg: 0,
        effect: 'self_dodge',
        perFightLimit: 3,
        description: 'Ki Bonus Action: Take the Dodge action, imposing Disadvantage on attackers.',
      });
      break;
    }
    case 'ranger': {
      pushRanged('longbow', hero.equipment.weapon?.name ?? 'Longbow', '1d8', 110, dexMod, 10.5);
      pushMelee('ranger_blade', 'Scimitar', '1d6', 'slashing', dexMod, 6.5);
      break;
    }
    case 'rogue': {
      const sneakD = Math.min(6, Math.ceil(hero.level / 2));
      const atk = sheet.profBonus + dexMod + wepAtkBonus;
      const dmg = dexMod + wepDmgBonus;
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
        avgDmg: 3.5 + dmg + sneakD * 3.5,
        effect: 'melee_attack',
        attackBonus: atk,
        damageDice: `1d6${fmtMod(dmg)}`,
        damageType: 'piercing',
        critMin,
        description: `Melee 5 ft, +${atk} to hit, 1d6${fmtMod(dmg)} (+${sneakD}d6 Sneak Attack).`,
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
        avgDmg: 2.5 + dmg + sneakD * 3.5,
        effect: 'ranged_attack',
        attackBonus: atk + styleRangedAtk,
        damageDice: `1d4${fmtMod(dmg + (hasSharp ? 5 : 0))}`,
        damageType: 'piercing',
        critMin,
        description: `Ranged 60 ft, +${atk} to hit, 1d4${fmtMod(dmg)} (+${sneakD}d6 Sneak Attack).`,
      });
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
      break;
    }
    case 'bard': {
      pushMelee('rapier', 'Rapier', '1d8', 'piercing', dexMod, 5.5);
      list.push({
        id: 'bardic_inspiration',
        name: 'Bardic Inspiration',
        kind: 'feature',
        economy: 'bonus',
        slotLevel: 0,
        rangeFt: 60,
        reachFt: 0,
        isRanged: true,
        concentration: false,
        windup: 0.35,
        targeting: 'ally',
        tags: ['buff'],
        baseWeight: 8.6,
        avgDmg: 0,
        effect: 'bless_single',
        perFightLimit: Math.max(3, chaMod),
        description: 'Bonus Action (60 ft): Inspires an ally (+1d8/Bless bonus to attacks & saves).',
      });
      break;
    }
    case 'cleric': {
      pushMelee('mace', 'Mace', '1d6', 'bludgeoning', strMod, 4.0);
      list.push({
        id: 'channel_divinity',
        name: 'Channel Divinity',
        kind: 'feature',
        economy: 'action',
        slotLevel: 0,
        rangeFt: 30,
        reachFt: 0,
        isRanged: true,
        concentration: false,
        windup: 0.45,
        targeting: hero.subclassName === 'Life Domain' ? 'multi-ally' : 'point-aoe',
        aoe: hero.subclassName === 'Life Domain' ? undefined : { shape: 'circle', radius: 15 },
        tags: hero.subclassName === 'Life Domain' ? ['heal'] : ['damage', 'aoe'],
        baseWeight: 8.8,
        avgDmg: hero.subclassName === 'Life Domain' ? 0 : 12 + hero.level,
        effect: hero.subclassName === 'Life Domain' ? 'mass_heal' : 'aoe_save_enemies_only',
        healDice: '2d8',
        healFlat: hero.level * 2,
        damageDice: '2d10',
        damageType: hero.subclassName === 'Tempest Domain' ? 'lightning' : 'radiant',
        saveAbility: 'con',
        saveDc: sheet.spellSaveDc,
        perFightLimit: 1,
        description: '1/fight. Channels divine power for mass healing or radiant/tempest burst.',
      });
      break;
    }
    case 'druid': {
      pushMelee('quarterstaff', 'Shillelagh Staff', '1d8', 'bludgeoning', wisMod, 5.2);
      list.push({
        id: 'wild_shape',
        name: 'Wild Shape: Dire Bear',
        kind: 'feature',
        economy: 'bonus',
        slotLevel: 0,
        rangeFt: 0,
        reachFt: 0,
        isRanged: false,
        concentration: false,
        windup: 0.45,
        targeting: 'self',
        tags: ['buff', 'defensive', 'heal'],
        baseWeight: 8.4,
        avgDmg: 0,
        effect: 'wild_shape',
        healDice: '2d8',
        healFlat: hero.level * 3,
        perFightLimit: 1,
        description: `1/fight. Assumes beast form, gaining 2d8+${hero.level * 3} beast HP & fierce claws.`,
      });
      break;
    }
    case 'warlock': {
      if (hero.subclassName === 'The Hexblade') {
        pushMelee('hexblade', 'Hexblade Greatsword', '1d10', 'slashing', chaMod, 8.8);
      }
      break;
    }
    case 'sorcerer':
    case 'wizard': {
      if (items.some((i) => i.bonuses.cursedLockMelee)) {
        pushMelee('cursed_axe', hero.equipment.weapon?.name ?? 'Axe', '1d8', 'slashing', strMod, 10);
      }
      break;
    }
  }

  // Add Prepared Spells (with Cantrip L5/L11 scaling, Spell Sniper range, and caster mod!)
  const castMod = mod(sheet.stats[CLASS_SPECS[hero.classId].castStat]);
  const hasSpellSniper = hero.campFeats.includes('Spell Sniper');

  for (const sid of hero.preparedSpellIds) {
    const sp = SPELLS[sid];
    if (!sp) continue;
    const copy = { ...sp };
    if (copy.slotLevel === 0 && copy.damageDice) {
      copy.damageDice = scaleCantripDice(copy.damageDice, hero.level);
      copy.avgDmg = copy.avgDmg * (hero.level >= 11 ? 3 : hero.level >= 5 ? 2 : 1);
    }
    if (copy.saveDc !== undefined) copy.saveDc = sheet.spellSaveDc;
    if (copy.attackBonus !== undefined) copy.attackBonus = sheet.spellAttackBonus;
    if (hasSpellSniper && copy.isRanged && copy.rangeFt > 0) {
      copy.rangeFt += 30;
    }
    if (copy.healFlat !== undefined && copy.effect !== 'heal_major') {
      const lifeBonus = hero.classId === 'cleric' && hero.subclassName === 'Life Domain' ? 3 : 0;
      copy.healFlat = Math.max(1, castMod + lifeBonus);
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
    if (hero.aiBias === 'aggressive' && (ab.tags.includes('damage') || ab.tags.includes('aoe'))) w *= 1.35;
    if (hero.aiBias === 'protective' && (ab.tags.includes('heal') || ab.tags.includes('defensive') || ab.tags.includes('buff'))) w *= 1.4;

    if (ab.tags.includes('heal') || ab.tags.includes('buff')) {
      if (ab.tags.includes('heal')) w *= healMult;
      if (ab.targeting === 'self') def += w;
      else sup += w;
    } else if (ab.tags.includes('defensive') || ab.tags.includes('disengage') || ab.tags.includes('control')) {
      def += w;
    } else {
      off += w;
    }
  }

  const total = off + sup + def;
  if (total <= 0) return { offensePct: 100, supportPct: 0, defensePct: 0 };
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
  let basePeriod = clamp(6 - 0.4 * dexMod, 3.5, 6);
  if (blessings.includes('cyric_fractured_mind')) {
    basePeriod = Number((basePeriod * 0.65).toFixed(2));
  }

  const slots: UnitSlots = hero.sandboxSlotOverride
    ? {
        1: { ...hero.sandboxSlotOverride[1] },
        2: { ...hero.sandboxSlotOverride[2] },
        3: { ...hero.sandboxSlotOverride[3] },
        4: hero.sandboxSlotOverride[4] ? { ...hero.sandboxSlotOverride[4] } : { max: 0, cur: 0 },
        5: hero.sandboxSlotOverride[5] ? { ...hero.sandboxSlotOverride[5] } : { max: 0, cur: 0 },
        6: hero.sandboxSlotOverride[6] ? { ...hero.sandboxSlotOverride[6] } : { max: 0, cur: 0 },
      }
    : getSlotsForClassLevel(hero.classId, hero.level, hero.subclassName);

  const abilities = buildHeroAbilities(hero, sheet);
  const speedBonus = items.some((i) => i.id === 'boots_of_striding') ? 5 : 0;
  const bg = BACKGROUNDS[hero.background];
  const healMult =
    items.reduce((m, it) => m * (it.bonuses.healWeightMult ?? 1), 1) *
    (bg.downedHealWeightMult ?? 1);
  const extraDiceItem = items.find((i) => i.bonuses.extraDamageDice);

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
    tempHp: 0,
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
    aiBias: hero.aiBias,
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
    classId: hero.classId,
    subclassName: hero.subclassName,
    fightingStyle: hero.fightingStyle,
    feats: [...hero.campFeats],
    sneakDice: hero.classId === 'rogue' ? Math.min(6, Math.ceil(hero.level / 2)) : 0,
    extraAttacks:
      hero.classId === 'fighter' && hero.level >= 11
        ? 3
        : hero.level >= 5 && ['fighter', 'barbarian', 'paladin', 'ranger', 'monk'].includes(hero.classId)
          ? 2
          : 1,
    nonProficientArmor: sheet.nonProficientArmor,
    agonyStacks: 0,
    actionsThisFight: 0,
    spellsCastThisFight: 0,
    bloodrushUsed: false,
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
      subclassName: CLASS_SUBCLASSES[classId][0],
      fightingStyle: classId === 'fighter' ? 'Dueling' : undefined,
      visualKind: tpl.visualKind,
      archetype: tpl.archetype,
      level: 3,
      xp: 280,
      levelUpPoints: 0,
      pendingRestLevels: 0,
      pendingSpellDrafts: 0,
      draftedFeatIds: [],
      draftedSpellIds: [],
      campFeats: [],
      trimmedAbilityIds: [],
      stats: { ...tpl.stats },
      saveProfs: [...tpl.saveProfs],
      background: bgMap[tpl.id],
      proficiencies: [...spec.proficiencies, ...RACES[raceId].bonusProfs],
      trait: tpl.trait,
      alignment: { ...tpl.alignment },
      aiBias: 'balanced',
      subclassSwapUsed: false,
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
        4: { max: 0, cur: 0 },
        5: { max: 0, cur: 0 },
        6: { max: 0, cur: 0 },
      },
    };
  });
}

export { BACKGROUNDS, type BackgroundId };
