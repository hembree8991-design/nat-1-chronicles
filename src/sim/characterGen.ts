import { BACKGROUNDS, BACKGROUND_LIST, type BackgroundId } from '../data/backgrounds.ts';
import type { BlessingId } from '../data/blessings.ts';
import { HERO_TEMPLATES } from '../data/classes.ts';
import {
  CONSUMABLES_BY_ID,
  getBasicStarterEquipment,
  type ConsumableDef,
  type GearItemDef,
  type ProficiencyId,
} from '../data/items.ts';
import { RACES, RACE_LIST, type RaceId } from '../data/races.ts';
import { CLASS_SPELL_LISTS, SPELLS } from '../data/spells.ts';
import { TRAITS } from '../data/traits.ts';
import { SeededRng } from './dice.ts';
import { clamp, mod } from './rules5e.ts';
import type {
  AbilityDef,
  AbilityScore,
  AiBias,
  Alignment,
  Archetype,
  ClassChargePool,
  DamageType,
  LawAxis,
  MoralAxis,
  SlotPool,
  SubclassOrigin,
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

export interface SubclassEntry {
  name: string;
  ownerClass: AnyClassId;
}

export const ALL_SUBCLASSES: SubclassEntry[] = (Object.keys(CLASS_SUBCLASSES) as AnyClassId[]).flatMap(
  (ownerClass) => CLASS_SUBCLASSES[ownerClass].map((name) => ({ name, ownerClass })),
);

export function findSubclassOwner(subclassName: string | null | undefined): AnyClassId | undefined {
  if (!subclassName) return undefined;
  return ALL_SUBCLASSES.find((s) => s.name === subclassName)?.ownerClass;
}

export const SUBCLASS_DESCRIPTIONS: Record<string, string> = {
  // Barbarian
  'Path of the Berserker': 'Frenzied strikes channel Rage into relentless extra melee momentum and brutal heavy blows.',
  'Path of the Totem Warrior': 'Spirit-warded Rage toughens defenses against nearly all incoming battlefield damage.',
  'Path of Wild Magic': 'Entering Rage unleashes unpredictable arcane surges that bolster strikes and disrupt nearby foes.',
  // Bard
  'College of Lore': 'Master of arcane secrets and Cutting Words — bolsters spellcasting versatility and tactical disruption.',
  'College of Valor': 'Skald of the frontline — blends martial poise, shields, and rallying combat inspiration.',
  'College of Swords': 'Flourishing blade dancer weaving steel strikes seamlessly alongside Bardic spellcraft.',
  // Cleric
  'Life Domain': 'Empowers healing magic and Preserve Life Channel Divinity to keep frontline allies standing through lethal bursts.',
  'Light Domain': 'Wields searing solar radiance, burning AoE spells, and warding flashes against attackers.',
  'War Domain': 'Battlefield zealot combining heavy martial strikes with divine buffs and frontline resilience.',
  'Tempest Domain': 'Commands thunder and lightning blasts that punish enemies who dare strike in melee.',
  // Druid
  'Circle of the Land': 'Deepens druidic spellcasting reserves and battlefield control over vines, storms, and terrain.',
  'Circle of the Moon': 'Empowers Wild Shape transformations into durable frontline beasts.',
  'Circle of Spores': 'Surrounds the hero with toxic fungal spores that sap nearby foes and fortify vitality.',
  // Fighter
  'Battle Master': 'Grants 3 Superiority Dice (Short Rest) for Trip Attack maneuvers (+1d8 damage & knock targets Prone) and Riposte.',
  'Champion': 'Superior martial precision expands weapon Critical Hit range to 19–20 on attack rolls.',
  'Eldritch Knight': 'Weaves abjuration and evocation into martial combat — grants arcane Spell Slots plus Shield & Misty Step.',
  // Monk
  'Way of the Open Hand': 'Channels Ki into staggering palm strikes that knock foes Prone or break their guard.',
  'Way of Shadow': 'Grants Shadow Step (1/Short Rest Bonus Action) to teleport 30 ft through shadow and flank high-value targets.',
  'Way of Mercy': 'Balances Hands of Healing and Hands of Harm to mend allies or inflict necrotic trauma.',
  // Paladin
  'Oath of Devotion': 'Radiant bastion of sacred vows — reinforces weapon accuracy, saves, and protective auras.',
  'Oath of Vengeance': 'Relentless hunter of bosses and elites, focusing single-target burst and Divine Smite pressure.',
  'Oath of the Ancients': 'Wards allies with primal resilience against hostile spellcasters and dark magic.',
  // Ranger
  'Hunter': 'Honed slayer tactics delivering reliable extra weapon damage against wounded or clustered foes.',
  'Gloom Stalker': 'Ambusher of the dark — grants +3 Initiative for dominant opening turns and decisive alpha strikes.',
  'Beast Master': 'Disciplined skirmisher coordinating flanking pressure and sustained ranged/melee volleys.',
  // Rogue
  'Thief': 'Nimble opportunist excelling at fast positioning, quick item use, and lethal Sneak Attacks.',
  'Assassin': 'Lethal ambusher built to punish enemies before they act with high-impact opening strikes.',
  'Arcane Trickster': 'Blends illusion and utility magic with Sneak Attack — grants arcane Spell Slots plus Shield & Misty Step.',
  // Sorcerer
  'Draconic Bloodline': 'Draconic scales fortify innate resilience and infuse elemental spells with raw draconic potency.',
  'Wild Magic': 'Taps chaotic surges of the Weave to bend spell accuracy and unleash volatile magic.',
  'Storm Sorcery': 'Crackling tempest magic empowering lightning/thunder spells and agile storm-step repositioning.',
  // Warlock
  'The Fiend': 'Infernal pact siphoning vitality from fallen foes while fueling scorching blast spells.',
  'The Great Old One': 'Eldritch mind magic sowing psychic dread and eerie battlefield control.',
  'The Hexblade': 'Grants proficiency with Martial Weapons, Medium Armor & Shields, and channels CHA-empowered Greatsword strikes.',
  // Wizard
  'School of Evocation': 'Sculpts destructive elemental spells like Fireball and Magic Missile for maximum impact.',
  'School of Abjuration': 'Reinforces protective wards, Shield, and Counterspell to shut down enemy casters.',
  'School of Illusion': 'Bends sight and positioning with deceptive arcane tricks and evasive spellwork.',
};

export const CLASS_CHARGE_DESCRIPTIONS: Record<string, string> = {
  second_wind: 'Bonus Action: Regain 1d10 + Hero Level HP in combat when wounded. Recharges on a Short Rest.',
  action_surge: 'Surge forward in combat to take an extra full Action immediately on your turn. Recharges on a Short Rest.',
  barbarian_rage: 'Bonus Action: Enter a battle Rage for resistance to physical weapon damage and bonus melee damage. Recharges on a Long Rest.',
  channel_divinity: 'Invoke divine power for Preserve Life AoE healing or radiant bursts. Recharges on a Short Rest.',
  wild_shape: 'Bonus Action: Shift into a durable beast form with temporary HP and primal strikes. Recharges on a Short Rest.',
  lay_on_hands: 'Action: Touch a wounded ally to restore HP from your sacred healing pool (5 × Level). Recharges on a Long Rest.',
  ki: 'Spend Ki Points on Flurry of Blows extra strikes, Stunning Strike, or Patient Defense. Recharges on a Short Rest.',
  bardic_inspiration: 'Bonus Action: Inspire an ally with a bonus die (+1d6/+1d8) for attacks and saving throws.',
  superiority: 'Fuel Battle Master maneuvers such as Trip Attack (+1d8 damage & knock Prone) and Riposte. Recharges on a Short Rest.',
  shadow_step: 'Bonus Action: Teleport up to 30 ft through shadow to flank backline foes. Recharges on a Short Rest.',
  sorcery_points: 'Shape and empower spells with Metamagic surges. Recharges on a Long Rest.',
};

export function getClassChargeTooltip(key: string, pool: ClassChargePool): string {
  const base = CLASS_CHARGE_DESCRIPTIONS[key] ?? 'Class combat resource used automatically by hero AI when impactful.';
  const restText = pool.restType === 'short' ? 'Short Rest (SR) or Long Rest' : 'Long Rest (LR) at Town';
  return `${base} Remaining: ${pool.cur}/${pool.max} · Recovers on ${restText}.`;
}

export function getHeroSubclassLabel(hero: Pick<HeroCharacter, 'subclassName' | 'subclassOrigin' | 'subclassSourceClass'>): string {
  if (!hero.subclassName || hero.subclassOrigin === 'unbound') {
    return 'No Subclass';
  }
  return hero.subclassName;
}

export function getSubclassTooltip(hero: Pick<HeroCharacter, 'classId' | 'subclassName' | 'subclassOrigin'>): string {
  if (!hero.subclassName || hero.subclassOrigin === 'unbound') {
    return 'No subclass specialization yet — unlocks a natural class subclass at Level 3.';
  }
  return SUBCLASS_DESCRIPTIONS[hero.subclassName] ?? 'Specialized martial or arcane discipline shaping combat tactics.';
}

export function getSubclassAnomalyNote(hero: Pick<HeroCharacter, 'classId' | 'subclassName' | 'subclassOrigin'>): string {
  return getSubclassTooltip(hero);
}

export interface LegendaryRecruitTemplate {
  id: string;
  name: string;
  epithet: string;
  classId: AnyClassId;
  subclassName: string | null;
  raceId: RaceId;
  background: BackgroundId;
  trait: TraitId;
  bonusFeat: string;
  signatureQuirk: string;
}

export const LEGENDARY_RECRUITS: LegendaryRecruitTemplate[] = [
  {
    id: 'leg_vaelen',
    name: 'Vaelen Ashwalker',
    epithet: 'Oathkeeper of the Cinder Spire',
    classId: 'paladin',
    subclassName: 'Oath of Vengeance',
    raceId: 'human',
    background: 'soldier',
    trait: 'stalwart',
    bonusFeat: 'Great Weapon Master',
    signatureQuirk: 'Cinder-forged vows ignite every smite with ruthless precision.',
  },
  {
    id: 'leg_seraphine',
    name: 'Seraphine Dawnweaver',
    epithet: 'Voice of the Shattered Choir',
    classId: 'cleric',
    subclassName: 'Life Domain',
    raceId: 'high_elf',
    background: 'acolyte',
    trait: 'protector',
    bonusFeat: 'War Caster',
    signatureQuirk: 'Chants unbroken silver hymns that anchor Concentration under fire.',
  },
  {
    id: 'leg_kaelith',
    name: 'Kaelith Mirefang',
    epithet: 'Warden of the Sunken Fen',
    classId: 'ranger',
    subclassName: 'Gloom Stalker',
    raceId: 'wood_elf',
    background: 'criminal',
    trait: 'opportunist',
    bonusFeat: 'Sharpshooter',
    signatureQuirk: 'Draws first in darkness before foes raise their shields.',
  },
  {
    id: 'leg_bruk',
    name: 'Bruk Ironmaw',
    epithet: 'Breaker of the Obsidian Gate',
    classId: 'barbarian',
    subclassName: 'Path of the Berserker',
    raceId: 'hill_dwarf',
    background: 'soldier',
    trait: 'glory_hound',
    bonusFeat: 'Tough',
    signatureQuirk: 'Shrugs off siege bolts and tears through frontlines in a relentless Berserker roar.',
  },
  {
    id: 'leg_nyx',
    name: 'Nyx Veilstep',
    epithet: 'Whisper of the Velvet Crypt',
    classId: 'rogue',
    subclassName: 'Assassin',
    raceId: 'wood_elf',
    background: 'charlatan',
    trait: 'opportunist',
    bonusFeat: 'Alert',
    signatureQuirk: 'Strikes from the dark before foes can react for lethal Sneak Attacks.',
  },
  {
    id: 'leg_orin',
    name: 'Orin Starwright',
    epithet: 'Archivist of the Unwritten Tome',
    classId: 'wizard',
    subclassName: 'School of Evocation',
    raceId: 'high_elf',
    background: 'sage',
    trait: 'methodical',
    bonusFeat: 'Spell Sniper',
    signatureQuirk: 'Reads planar ley-lines to snipe backline casters from afar.',
  },
  {
    id: 'leg_morwen',
    name: 'Morwen Cinderveil',
    epithet: 'Empress of the Red Pact',
    classId: 'warlock',
    subclassName: 'The Fiend',
    raceId: 'human',
    background: 'noble',
    trait: 'trigger_happy',
    bonusFeat: 'Lucky',
    signatureQuirk: 'Bends infernal odds with loaded crits and relentless Eldritch volleys.',
  },
  {
    id: 'leg_alden',
    name: 'Ser Alden Vance',
    epithet: 'Last Standard of the Silver Wall',
    classId: 'fighter',
    subclassName: 'Battle Master',
    raceId: 'human',
    background: 'noble',
    trait: 'stalwart',
    bonusFeat: 'Sentinel',
    signatureQuirk: 'Locks down flankers with disciplined maneuvers and iron resolve.',
  },
  {
    id: 'leg_shen',
    name: 'Master Shen-Lu',
    epithet: 'Silent Fist of the Cracked Bell',
    classId: 'monk',
    subclassName: 'Way of the Open Hand',
    raceId: 'wood_elf',
    background: 'acolyte',
    trait: 'methodical',
    bonusFeat: 'Resilient',
    signatureQuirk: 'Turns incoming momentum aside with hurricane Ki flurries.',
  },
  {
    id: 'leg_sylvan',
    name: 'Sylvan Thornheart',
    epithet: 'Speaker of the Ashen Root',
    classId: 'druid',
    subclassName: 'Circle of the Moon',
    raceId: 'hill_dwarf',
    background: 'sage',
    trait: 'protector',
    bonusFeat: 'Heavy Armor Master',
    signatureQuirk: 'Commands ancient root-wards and ferocious Dire Bear transformations.',
  },
  {
    id: 'leg_lirael',
    name: 'Lirael Goldtongue',
    epithet: 'Virtuoso of the Broken Crown',
    classId: 'bard',
    subclassName: 'College of Lore',
    raceId: 'high_elf',
    background: 'charlatan',
    trait: 'over_preparer',
    bonusFeat: 'War Caster',
    signatureQuirk: 'Weaves biting mockery and inspiring ballads without missing a beat.',
  },
  {
    id: 'leg_zariel',
    name: 'Zariel Stormborn',
    epithet: 'Conduit of the Abyssal Rift',
    classId: 'sorcerer',
    subclassName: 'Storm Sorcery',
    raceId: 'human',
    background: 'noble',
    trait: 'trigger_happy',
    bonusFeat: 'Spell Sniper',
    signatureQuirk: 'Crackles with raw tempest lightning at the slightest provocation.',
  },
];

export const FIGHTING_STYLES: Array<{ id: string; label: string; summary: string }> = [
  { id: 'Dueling', label: 'Dueling', summary: '+2 damage with one-handed melee weapons.' },
  { id: 'Archery', label: 'Archery', summary: '+2 attack bonus with ranged weapons.' },
  { id: 'Defense', label: 'Defense', summary: '+1 AC while wearing armor.' },
  { id: 'Great Weapon Fighting', label: 'Great Weapon Fighting', summary: '+2 melee damage & expanded martial strike power.' },
];

export const CLASS_FIGHTING_STYLES: Partial<Record<AnyClassId, string[]>> = {
  fighter: ['Dueling', 'Archery', 'Defense', 'Great Weapon Fighting'],
  paladin: ['Dueling', 'Defense', 'Great Weapon Fighting'],
  ranger: ['Archery', 'Dueling', 'Defense'],
};

function pickFightingStyleForClass(classId: AnyClassId, rng: SeededRng): string | undefined {
  const pool = CLASS_FIGHTING_STYLES[classId];
  if (!pool || pool.length === 0) return undefined;
  return pool[Math.floor(rng.chance() * pool.length)];
}

export const XP_THRESHOLDS: number[] = [
  0, 0, 120, 280, 520, 850, 1250, 1750, 2350, 3050, 3850, 4750, 5750,
];

export const CAMP_FEAT_POOL: Array<{ id: string; label: string; summary: string }> = [
  { id: 'Great Weapon Master', label: 'Great Weapon Master', summary: '+5 heavy melee damage (-1 to hit) & brutal cleaving strikes.' },
  { id: 'Sharpshooter', label: 'Sharpshooter', summary: '+5 ranged damage & ignores range/cover penalties.' },
  { id: 'War Caster', label: 'War Caster', summary: '+2 to all Saving Throws & Advantage on Concentration checks.' },
  { id: 'Tough', label: 'Tough', summary: '+2 Max HP per Hero Level.' },
  { id: 'Sentinel', label: 'Sentinel', summary: '+1 AC, +2 peel attacks & Riposte/punishes foes slipping past the frontline.' },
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
  epithet?: string;
  isLegendary?: boolean;
  isAvatar?: boolean;
  legendaryTemplateId?: string;
  signatureQuirk?: string;
  bonusFeat?: string;
  raceId: RaceId;
  raceName: string;
  classId: AnyClassId;
  secondaryClassId?: AnyClassId;
  primaryClassLevel?: number;
  secondaryClassLevel?: number;
  subclassName: string | null;
  subclassOrigin: SubclassOrigin;
  subclassSourceClass?: AnyClassId;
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
  graftedSpellId?: string;
  equipment: HeroEquipment;
  quickBelt: Array<ConsumableDef | null>;
  currentSlots?: UnitSlots;
  classCharges: Record<string, ClassChargePool>;
  woundedStacks: number;
  tempHpFights?: { amount: number; fightsLeft: number };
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
    visualKind: 'barbarian',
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
    visualKind: 'bard',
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
    visualKind: 'druid',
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
    visualKind: 'monk',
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
    visualKind: 'paladin',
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
    visualKind: 'ranger',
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
    visualKind: 'sorcerer',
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
    visualKind: 'warlock',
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

export function getHeroClassSummary(hero: HeroCharacter): string {
  const cap = (c: string) => c.charAt(0).toUpperCase() + c.slice(1);
  if (hero.secondaryClassId && (hero.secondaryClassLevel ?? 0) > 0) {
    const pLvl = hero.primaryClassLevel ?? Math.max(1, hero.level - (hero.secondaryClassLevel ?? 0));
    return `${cap(hero.classId)} ${pLvl} / ${cap(hero.secondaryClassId)} ${hero.secondaryClassLevel}`;
  }
  return `Lvl ${hero.level} ${cap(hero.classId)}`;
}

export function getHeroSpellSource(hero: HeroCharacter, spellId: string): string {
  if (hero.graftedSpellId === spellId) return 'Spell-Stitcher Arcane Graft';
  const race = RACES[hero.raceId];
  const primaryList = CLASS_SPELL_LISTS[hero.classId] ?? [];
  const primarySpec = CLASS_SPECS[hero.classId];
  if (primarySpec.casterType !== 'none' && primaryList.includes(spellId)) {
    return `${hero.classId.charAt(0).toUpperCase() + hero.classId.slice(1)} Class Spell`;
  }
  if (
    hero.secondaryClassId &&
    CLASS_SPECS[hero.secondaryClassId].casterType !== 'none' &&
    (CLASS_SPELL_LISTS[hero.secondaryClassId] ?? []).includes(spellId)
  ) {
    return `${hero.secondaryClassId.charAt(0).toUpperCase() + hero.secondaryClassId.slice(1)} Multiclass Spell`;
  }
  if (
    (hero.subclassName === 'Eldritch Knight' && ['fire_bolt', 'shield', 'magic_missile', 'misty_step', 'haste'].includes(spellId)) ||
    (hero.subclassName === 'Arcane Trickster' && ['minor_illusion', 'shield', 'misty_step', 'greater_invisibility'].includes(spellId))
  ) {
    return `${hero.subclassName} Subclass Spell`;
  }
  if (race?.racialCantripId === spellId) {
    return `${race.name} Racial Cantrip`;
  }
  return 'Innate / Boon Spell';
}

export function isHeroCaster(hero: HeroCharacter): boolean {
  const spec = CLASS_SPECS[hero.classId];
  if (spec.casterType !== 'none') return true;
  if (hero.secondaryClassId && CLASS_SPECS[hero.secondaryClassId].casterType !== 'none') return true;
  if (hero.subclassName === 'Eldritch Knight' || hero.subclassName === 'Arcane Trickster') return true;
  return false;
}

export function getMaxCastableSlotLevel(
  classId: AnyClassId,
  level: number,
  subclassName?: string | null,
  secondaryClassId?: AnyClassId,
  secondaryClassLevel = 0,
): number {
  const primaryLvl = secondaryClassId && secondaryClassLevel > 0 ? Math.max(1, level - secondaryClassLevel) : level;
  const maxFor = (cid: AnyClassId, lvl: number, sub?: string | null): number => {
    const spec = CLASS_SPECS[cid];
    if (spec.casterType === 'full') {
      if (lvl >= 11) return 6;
      if (lvl >= 9) return 5;
      if (lvl >= 7) return 4;
      if (lvl >= 5) return 3;
      if (lvl >= 3) return 2;
      return 1;
    }
    if (spec.casterType === 'pact') {
      if (lvl >= 9) return 5;
      if (lvl >= 7) return 4;
      if (lvl >= 5) return 3;
      if (lvl >= 3) return 2;
      return 1;
    }
    if (spec.casterType === 'half') {
      if (lvl >= 9) return 3;
      if (lvl >= 5) return 2;
      return lvl >= 2 ? 1 : 0;
    }
    if (sub === 'Eldritch Knight' || sub === 'Arcane Trickster') {
      if (lvl >= 7) return 2;
      if (lvl >= 3) return 1;
    }
    return 0;
  };
  let best = maxFor(classId, primaryLvl, subclassName);
  if (secondaryClassId && secondaryClassLevel > 0) {
    best = Math.max(best, maxFor(secondaryClassId, secondaryClassLevel, null));
  }
  return best;
}

export function cloneSlots(s: UnitSlots): UnitSlots {
  return {
    1: { ...s[1] },
    2: { ...s[2] },
    3: { ...s[3] },
    4: s[4] ? { ...s[4] } : { max: 0, cur: 0 },
    5: s[5] ? { ...s[5] } : { max: 0, cur: 0 },
    6: s[6] ? { ...s[6] } : { max: 0, cur: 0 },
  };
}

export function getSlotsForClassLevel(
  classId: AnyClassId,
  level: number,
  subclassName?: string | null,
  blessings: BlessingId[] = [],
  secondaryClassId?: AnyClassId,
  secondaryClassLevel = 0,
): UnitSlots {
  const mk = (n: number): SlotPool => ({ max: n, cur: n });
  const bonusSlot = blessings.includes('asc_pact_dominion') ? 1 : 0;

  // Multiclass combined 5e spellcaster table!
  if (secondaryClassId && secondaryClassLevel > 0) {
    const pLvl = Math.max(1, level - secondaryClassLevel);
    const pSpec = CLASS_SPECS[classId];
    const sSpec = CLASS_SPECS[secondaryClassId];

    const contrib = (spec: ClassSpec, lvl: number, sub?: string | null): number => {
      if (spec.casterType === 'full') return lvl;
      if (spec.casterType === 'half') return Math.floor(lvl / 2);
      if (spec.casterType === 'none' && (sub === 'Eldritch Knight' || sub === 'Arcane Trickster')) {
        return Math.floor(lvl / 3);
      }
      return 0;
    };

    const effCasterLvl = contrib(pSpec, pLvl, subclassName) + contrib(sSpec, secondaryClassLevel, null);
    const base: UnitSlots =
      effCasterLvl > 0
        ? {
            1: mk((effCasterLvl >= 3 ? 4 : effCasterLvl === 2 ? 3 : 2) + bonusSlot),
            2: mk(effCasterLvl >= 4 ? 3 + bonusSlot : effCasterLvl >= 3 ? 2 + bonusSlot : 0),
            3: mk(effCasterLvl >= 6 ? 3 + bonusSlot : effCasterLvl >= 5 ? 2 + bonusSlot : 0),
            4: mk(effCasterLvl >= 9 ? 3 + bonusSlot : effCasterLvl >= 8 ? 2 + bonusSlot : effCasterLvl >= 7 ? 1 + bonusSlot : 0),
            5: mk(effCasterLvl >= 10 ? 2 : effCasterLvl >= 9 ? 1 : 0),
            6: mk(effCasterLvl >= 11 ? 1 : 0),
          }
        : { 1: mk(0), 2: mk(0), 3: mk(0), 4: mk(0), 5: mk(0), 6: mk(0) };

    // Warlock Pact Magic stacks cleanly on top in 5e multiclassing
    const warlockLvl =
      pSpec.casterType === 'pact' ? pLvl : sSpec.casterType === 'pact' ? secondaryClassLevel : 0;
    if (warlockLvl > 0) {
      const pactTier = getMaxCastableSlotLevel('warlock', warlockLvl) as 1 | 2 | 3 | 4 | 5;
      const pactCount = (warlockLvl >= 11 ? 3 : warlockLvl >= 2 ? 2 : 1) + bonusSlot;
      const pool = base[pactTier] ?? mk(0);
      pool.max += pactCount;
      pool.cur += pactCount;
      base[pactTier] = pool;
    }
    return base;
  }

  const spec = CLASS_SPECS[classId];

  if (spec.casterType === 'none') {
    if (subclassName === 'Eldritch Knight' || subclassName === 'Arcane Trickster') {
      const l1 = level >= 3 ? (level >= 7 ? 4 : 2) + bonusSlot : 0;
      const l2 = level >= 7 ? 2 + bonusSlot : 0;
      return {
        1: mk(l1),
        2: mk(l2),
        3: mk(level >= 11 ? 1 : 0),
        4: mk(0),
        5: mk(0),
        6: mk(0),
      };
    }
    return { 1: mk(0), 2: mk(0), 3: mk(0), 4: mk(0), 5: mk(0), 6: mk(0) };
  }

  if (spec.casterType === 'pact') {
    const pactSlots = (level >= 11 ? 3 : 2) + bonusSlot;
    const maxTier = getMaxCastableSlotLevel(classId, level, subclassName);
    return {
      1: mk(maxTier >= 1 ? 2 + bonusSlot : 0),
      2: mk(maxTier >= 2 ? pactSlots : 0),
      3: mk(maxTier >= 3 ? pactSlots : 0),
      4: mk(maxTier >= 4 ? pactSlots : 0),
      5: mk(maxTier >= 5 ? pactSlots : 0),
      6: mk(0),
    };
  }

  if (spec.casterType === 'half') {
    return {
      1: mk(level >= 2 ? (level >= 5 ? 4 : 3) + bonusSlot : 0),
      2: mk(level >= 5 ? (level >= 7 ? 3 : 2) + bonusSlot : 0),
      3: mk(level >= 9 ? (level >= 11 ? 3 : 2) + bonusSlot : 0),
      4: mk(0),
      5: mk(0),
      6: mk(0),
    };
  }

  // Full caster (Wizard, Cleric, Bard, Druid, Sorcerer)
  return {
    1: mk((level >= 3 ? 4 : level === 2 ? 3 : 2) + bonusSlot),
    2: mk(level >= 4 ? 3 + bonusSlot : level >= 3 ? 2 + bonusSlot : 0),
    3: mk(level >= 6 ? 3 + bonusSlot : level >= 5 ? 2 + bonusSlot : 0),
    4: mk(level >= 9 ? 3 + bonusSlot : level >= 8 ? 2 + bonusSlot : level >= 7 ? 1 + bonusSlot : 0),
    5: mk(level >= 10 ? 2 : level >= 9 ? 1 : 0),
    6: mk(level >= 11 ? 1 : 0),
  };
}

export function getDefaultClassCharges(
  classId: AnyClassId,
  level: number,
  subclassName: string | null,
  chaScore = 14,
  blessings: BlessingId[] = [],
  secondaryClassId?: AnyClassId,
  secondaryClassLevel = 0,
): Record<string, ClassChargePool> {
  const extra = blessings.includes('asc_pact_dominion') ? 1 : 0;
  const charges: Record<string, ClassChargePool> = {};

  const applyForClass = (cid: AnyClassId, cLvl: number) => {
    if (cid === 'fighter') {
      charges.second_wind = { cur: 1 + extra, max: 1 + extra, restType: 'short', label: 'Second Wind' };
      if (cLvl >= 2) {
        charges.action_surge = { cur: 1 + extra, max: 1 + extra, restType: 'short', label: 'Action Surge' };
      }
    }
    if (cid === 'barbarian') {
      const r = (cLvl >= 6 ? 4 : cLvl >= 3 ? 3 : 2) + extra;
      charges.barbarian_rage = { cur: r, max: r, restType: 'long', label: 'Rage' };
    }
    if (cid === 'cleric' && cLvl >= 2) {
      const cd = (cLvl >= 6 ? 2 : 1) + extra;
      charges.channel_divinity = { cur: cd, max: cd, restType: 'short', label: 'Channel Divinity' };
    }
    if (cid === 'druid' && cLvl >= 2) {
      const ws = 2 + extra;
      charges.wild_shape = { cur: ws, max: ws, restType: 'short', label: 'Wild Shape' };
    }
    if (cid === 'paladin') {
      const loh = 1 + extra;
      charges.lay_on_hands = { cur: loh, max: loh, restType: 'long', label: 'Lay on Hands' };
    }
    if (cid === 'monk' && cLvl >= 2) {
      const ki = Math.max(2, cLvl) + extra;
      charges.ki = { cur: ki, max: ki, restType: 'short', label: 'Ki Points' };
    }
    if (cid === 'bard') {
      const bi = Math.max(2, mod(chaScore)) + extra;
      charges.bardic_inspiration = { cur: bi, max: bi, restType: cLvl >= 5 ? 'short' : 'long', label: 'Bardic Insp.' };
    }
  };

  const pLvl = secondaryClassId && secondaryClassLevel > 0 ? Math.max(1, level - secondaryClassLevel) : level;
  applyForClass(classId, pLvl);
  if (secondaryClassId && secondaryClassLevel > 0) {
    applyForClass(secondaryClassId, secondaryClassLevel);
  }

  // Cross-class or matching subclass charges resolved safely!
  if (subclassName === 'Battle Master') {
    const sd = 3 + extra;
    charges.superiority = { cur: sd, max: sd, restType: 'short', label: 'Superiority Dice' };
  }
  if (subclassName === 'Way of Shadow') {
    charges.shadow_step = { cur: 1 + extra, max: 1 + extra, restType: 'short', label: 'Shadow Step' };
  }
  return charges;
}

export function restoreHeroResources(
  hero: HeroCharacter,
  restKind: 'short' | 'long',
  blessings: BlessingId[] = [],
): void {
  const maxSlots = getSlotsForClassLevel(
    hero.classId,
    hero.level,
    hero.subclassName,
    blessings,
    hero.secondaryClassId,
    hero.secondaryClassLevel ?? 0,
  );
  const hasPact =
    CLASS_SPECS[hero.classId].casterType === 'pact' ||
    (hero.secondaryClassId !== undefined && CLASS_SPECS[hero.secondaryClassId].casterType === 'pact');

  if (restKind === 'long') {
    hero.currentSlots = cloneSlots(maxSlots);
    hero.woundedStacks = 0;
  } else if (hasPact) {
    // Warlock Pact Magic recovers on Short Rest!
    hero.currentSlots = cloneSlots(maxSlots);
  } else if (!hero.currentSlots) {
    hero.currentSlots = cloneSlots(maxSlots);
  }

  const freshCharges = getDefaultClassCharges(
    hero.classId,
    hero.level,
    hero.subclassName,
    hero.stats.cha,
    blessings,
    hero.secondaryClassId,
    hero.secondaryClassLevel ?? 0,
  );
  for (const [k, def] of Object.entries(freshCharges)) {
    const existing = hero.classCharges[k];
    if (restKind === 'long' || def.restType === 'short' || !existing) {
      hero.classCharges[k] = { ...def };
    } else {
      hero.classCharges[k] = { ...existing, max: def.max, cur: Math.min(existing.cur, def.max) };
    }
  }
}

function getTierUnlockedSpells(
  classId: AnyClassId,
  level: number,
  subclassName: string | null,
  rng: SeededRng,
  raceId?: RaceId,
): string[] {
  const base = [...CLASS_SPECS[classId].defaultSpellsL3];
  if (subclassName === 'Eldritch Knight') {
    base.push('fire_bolt', 'shield', 'magic_missile');
  } else if (subclassName === 'Arcane Trickster') {
    base.push('minor_illusion', 'shield', 'misty_step');
  }

  // Racial Cantrips (e.g. High Elf -> Fire Bolt) granted cleanly regardless of class
  if (raceId) {
    const racialCantrip = RACES[raceId]?.racialCantripId;
    if (racialCantrip) base.push(racialCantrip);
  }

  const maxSlot = getMaxCastableSlotLevel(classId, level, subclassName);
  // Only actual spellcasters (or Eldritch Knight / Arcane Trickster) unlock class spells on higher levels!
  if (maxSlot > 0) {
    const pool = CLASS_SPELL_LISTS[classId] ?? [];
    const eligible = pool.filter((sid) => {
      const sp = SPELLS[sid];
      return sp && sp.slotLevel <= maxSlot && !base.includes(sid);
    });
    const extraCount = Math.max(0, Math.floor((level - 3) / 2));
    for (let i = 0; i < extraCount && eligible.length > 0; i++) {
      eligible.sort((a, b) => (SPELLS[b]?.slotLevel ?? 0) - (SPELLS[a]?.slotLevel ?? 0));
      const pickIdx = Math.min(eligible.length - 1, Math.floor(rng.chance() * Math.min(3, eligible.length)));
      base.push(eligible.splice(pickIdx, 1)[0]);
    }
  }
  return Array.from(new Set(base));
}

function rollClassSubclass(
  classId: AnyClassId,
  level: number,
  rng: SeededRng,
  forcedSubclass?: string | null,
): { subclassName: string | null; subclassOrigin: SubclassOrigin; subclassSourceClass?: AnyClassId } {
  const matching = CLASS_SUBCLASSES[classId];
  if (forcedSubclass !== undefined) {
    if (forcedSubclass === null) {
      return { subclassName: null, subclassOrigin: 'unbound' };
    }
    if (matching.includes(forcedSubclass)) {
      return { subclassName: forcedSubclass, subclassOrigin: 'matching', subclassSourceClass: classId };
    }
    // Reject cross-class mismatches and assign a randomized natural subclass for this class
    const fallback = matching[Math.floor(rng.chance() * matching.length)];
    return { subclassName: fallback, subclassOrigin: 'matching', subclassSourceClass: classId };
  }

  if (level < 3) {
    return { subclassName: null, subclassOrigin: 'unbound' };
  }

  // Always pick a natural subclass belonging to this class, randomized across all applicable subclasses
  const picked = matching[Math.floor(rng.chance() * matching.length)];
  return { subclassName: picked, subclassOrigin: 'matching', subclassSourceClass: classId };
}

export function generateHero(
  rng: SeededRng,
  opts: {
    level: number;
    classId?: AnyClassId;
    idPrefix?: string;
    hireCostBasis?: number;
    forcedName?: string;
    forcedRaceId?: RaceId;
    forcedBackground?: BackgroundId;
    forcedTrait?: TraitId;
    forcedSubclass?: string | null;
    starterBelt?: boolean;
    forceOptimalPrimary?: boolean;
  },
): HeroCharacter {
  const classId =
    opts.classId ?? ALL_CLASS_IDS[Math.floor(rng.chance() * ALL_CLASS_IDS.length)];
  const spec = CLASS_SPECS[classId];
  const race = opts.forcedRaceId
    ? RACES[opts.forcedRaceId]
    : RACE_LIST[Math.floor(rng.chance() * RACE_LIST.length)];
  const bg = opts.forcedBackground
    ? BACKGROUNDS[opts.forcedBackground]
    : BACKGROUND_LIST[Math.floor(rng.chance() * BACKGROUND_LIST.length)];
  const trait = opts.forcedTrait ?? ALL_TRAITS[Math.floor(rng.chance() * ALL_TRAITS.length)];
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

  // Always place top two 4d6-drop-lowest rolls into the class's natural primary & secondary ability scores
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

  for (const k of keys) {
    stats[k] = Math.min(20, stats[k] + (race.statBonuses[k] ?? 0));
  }

  const level = Math.max(1, Math.min(12, opts.level));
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

  const subRoll = rollClassSubclass(classId, level, rng, opts.forcedSubclass);
  const { subclassName, subclassOrigin, subclassSourceClass } = subRoll;

  const fightingStyle = spec.hasFightingStyle
    ? pickFightingStyleForClass(classId, rng)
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
  if (subclassName === 'The Hexblade') {
    profs.push('martial_weapons', 'medium_armor', 'shields');
  }
  const namePool = NAMES_BY_CLASS[classId];
  const name = opts.forcedName ?? namePool[Math.floor(rng.chance() * namePool.length)];
  const preparedSpellIds = getTierUnlockedSpells(classId, level, subclassName, rng, race.id);
  const currentSlots = getSlotsForClassLevel(classId, level, subclassName);
  const classCharges = getDefaultClassCharges(classId, level, subclassName, stats.cha);

  return {
    id: `${opts.idPrefix ?? 'hero'}_${nextGenId++}_${classId}`,
    name,
    raceId: race.id,
    raceName: race.name,
    classId,
    primaryClassLevel: level,
    subclassName,
    subclassOrigin,
    subclassSourceClass,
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
    equipment: getBasicStarterEquipment(classId),
    quickBelt: opts.starterBelt
      ? [{ ...CONSUMABLES_BY_ID.potion_healing }, null]
      : [null, null],
    currentSlots,
    classCharges,
    woundedStacks: 0,
    stagedBuffs: [],
    alive: true,
    hireCostBasis: opts.hireCostBasis ?? 6 + level * 3,
  };
}

/**
 * Generates a named MTG-style Legendary Recruit with a distinct epithet, signature quirk,
 * 1 Bonus Feat above standard level progression, and their highest rolled ability score
 * guaranteed in their class's primary stat! Excluded from run-start starter parties.
 */
export function generateLegendaryHero(
  rng: SeededRng,
  level: number,
  excludeTemplateIds: string[] = [],
  hireCostBasis?: number,
): HeroCharacter {
  const pool = LEGENDARY_RECRUITS.filter((t) => !excludeTemplateIds.includes(t.id));
  const tpl =
    pool.length > 0
      ? pool[Math.floor(rng.chance() * pool.length)]
      : LEGENDARY_RECRUITS[Math.floor(rng.chance() * LEGENDARY_RECRUITS.length)];

  const h = generateHero(rng, {
    level,
    classId: tpl.classId,
    idPrefix: 'legend',
    hireCostBasis: hireCostBasis ?? Math.round((6 + level * 3) * 1.45),
    forcedName: tpl.name,
    forcedRaceId: tpl.raceId,
    forcedBackground: tpl.background,
    forcedTrait: tpl.trait,
    forcedSubclass: tpl.subclassName,
    starterBelt: false,
    forceOptimalPrimary: true,
  });

  h.isLegendary = true;
  h.legendaryTemplateId = tpl.id;
  h.epithet = tpl.epithet;
  h.signatureQuirk = tpl.signatureQuirk;
  h.bonusFeat = tpl.bonusFeat;
  if (!h.campFeats.includes(tpl.bonusFeat)) {
    h.campFeats.push(tpl.bonusFeat);
  }
  // Guarantee highest ability score sits in the class's primary stat (even after racial bonuses)
  const primary = CLASS_SPECS[h.classId].primaryStat;
  const statKeys: AbilityScore[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  let highestKey: AbilityScore = primary;
  for (const k of statKeys) {
    if (h.stats[k] > h.stats[highestKey]) {
      highestKey = k;
    }
  }
  if (highestKey !== primary) {
    const tmp = h.stats[primary];
    h.stats[primary] = h.stats[highestKey];
    h.stats[highestKey] = tmp;
  }
  h.stats[primary] = Math.max(16, h.stats[primary]);
  const sheet = computeEffectiveSheet(h);
  h.maxHp = sheet.maxHp;
  h.currentHp = sheet.maxHp;
  h.subclassSwapUsed = true;
  return h;
}

/**
 * Draws 4 DISTINCT classes across ALL 12 D&D 5e classes at Level 3 with procedural
 * 4d6-drop-lowest stats, Open Wildcard Subclass rolls, basic mundane (+0) starting gear,
 * and zero starting potions. Excludes Legendary Recruits.
 */
export function createStarterLevel3Party(rng: SeededRng): HeroCharacter[] {
  const shuffled = [...ALL_CLASS_IDS];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng.chance() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const pickedClasses = shuffled.slice(0, 4);
  return pickedClasses.map((classId) =>
    generateHero(rng, {
      level: 3,
      classId,
      idPrefix: 'starter',
      starterBelt: false,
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
    const h = generateHero(rng, { level: 12, classId: cls, idPrefix: 'endless', starterBelt: true });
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

/**
 * One-time free pre-Fight-1 Class & Subclass swap (unlocked via Tymora's Wild Re-Roll boon).
 */
export function swapStarterClassAndSubclass(
  hero: HeroCharacter,
  newClassId: AnyClassId,
  newSubclass: string | null,
  blessings: BlessingId[] = [],
): boolean {
  if (hero.subclassSwapUsed) return false;
  const spec = CLASS_SPECS[newClassId];
  const race = RACES[hero.raceId];
  const classChanged = hero.classId !== newClassId;

  hero.classId = newClassId;
  hero.visualKind = spec.visualKind;
  hero.archetype = spec.archetype;
  hero.saveProfs = [...spec.saveProfs];

  const validSubs = CLASS_SUBCLASSES[newClassId];
  const resolvedSubclass =
    newSubclass === null
      ? hero.level >= 3
        ? validSubs[0]
        : null
      : validSubs.includes(newSubclass)
        ? newSubclass
        : validSubs[0];

  hero.subclassName = resolvedSubclass;
  if (resolvedSubclass === null) {
    hero.subclassOrigin = 'unbound';
    hero.subclassSourceClass = undefined;
  } else {
    hero.subclassOrigin = 'matching';
    hero.subclassSourceClass = newClassId;
  }

  const profs = new Set<ProficiencyId>([...spec.proficiencies, ...race.bonusProfs]);
  if (resolvedSubclass === 'The Hexblade') {
    profs.add('martial_weapons');
    profs.add('medium_armor');
    profs.add('shields');
  }
  hero.proficiencies = Array.from(profs);

  if (classChanged) {
    const freshGear = getBasicStarterEquipment(newClassId);
    if (!hero.equipment.weapon || hero.equipment.weapon.id.startsWith('basic_')) {
      hero.equipment.weapon = freshGear.weapon;
    }
    if (!hero.equipment.armor || hero.equipment.armor.id.startsWith('basic_')) {
      hero.equipment.armor = freshGear.armor;
    }
  }

  if (spec.hasFightingStyle) {
    const validStyles = CLASS_FIGHTING_STYLES[newClassId] ?? [];
    if (!hero.fightingStyle || !validStyles.includes(hero.fightingStyle)) {
      hero.fightingStyle = validStyles[0] ?? FIGHTING_STYLES[0].id;
    }
  } else {
    hero.fightingStyle = undefined;
  }

  if (classChanged) {
    const conMod = mod(hero.stats.con);
    hero.baseMaxHp = Math.max(
      12,
      spec.hitDie + conMod + (hero.level - 1) * (spec.hpPerLvl + conMod) + hero.level * race.bonusHpPerLevel,
    );
    let baseAc = spec.baseAc;
    if (newClassId === 'rogue' || newClassId === 'bard' || newClassId === 'warlock') baseAc = 12 + mod(hero.stats.dex);
    else if (newClassId === 'wizard' || newClassId === 'sorcerer') baseAc = 13 + mod(hero.stats.dex);
    else if (newClassId === 'monk') baseAc = 10 + mod(hero.stats.dex) + mod(hero.stats.wis);
    else if (newClassId === 'barbarian') baseAc = 10 + mod(hero.stats.dex) + mod(hero.stats.con);
    else if (newClassId === 'ranger') baseAc = 13 + Math.min(2, mod(hero.stats.dex));
    hero.baseAc = baseAc;
    hero.preparedSpellIds = getTierUnlockedSpells(
      newClassId,
      hero.level,
      resolvedSubclass,
      new SeededRng(hero.level * 37 + 11),
      hero.raceId,
    );
  } else {
    if (resolvedSubclass === 'Eldritch Knight' && !hero.preparedSpellIds.includes('shield')) {
      hero.preparedSpellIds.push('fire_bolt', 'shield', 'magic_missile');
    } else if (resolvedSubclass === 'Arcane Trickster' && !hero.preparedSpellIds.includes('misty_step')) {
      hero.preparedSpellIds.push('minor_illusion', 'shield', 'misty_step');
    }
  }

  hero.currentSlots = getSlotsForClassLevel(
    hero.classId,
    hero.level,
    hero.subclassName,
    blessings,
    hero.secondaryClassId,
    hero.secondaryClassLevel ?? 0,
  );
  hero.classCharges = getDefaultClassCharges(
    hero.classId,
    hero.level,
    hero.subclassName,
    hero.stats.cha,
    blessings,
    hero.secondaryClassId,
    hero.secondaryClassLevel ?? 0,
  );
  hero.subclassSwapUsed = true;

  const sheet = computeEffectiveSheet(hero, blessings);
  hero.maxHp = sheet.maxHp;
  hero.currentHp = hero.maxHp;
  return true;
}

export function swapStarterSubclass(
  hero: HeroCharacter,
  newSubclass: string | null,
  blessings: BlessingId[] = [],
): boolean {
  return swapStarterClassAndSubclass(hero, hero.classId, newSubclass, blessings);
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
  const maxSlot = getMaxCastableSlotLevel(
    hero.classId,
    hero.level,
    hero.subclassName,
    hero.secondaryClassId,
    hero.secondaryClassLevel ?? 0,
  );
  const allowedIds = new Set<string>();
  if (CLASS_SPECS[hero.classId].casterType !== 'none' || hero.subclassName === 'Eldritch Knight' || hero.subclassName === 'Arcane Trickster') {
    for (const sid of CLASS_SPELL_LISTS[hero.classId] ?? []) allowedIds.add(sid);
  }
  if (hero.secondaryClassId && CLASS_SPECS[hero.secondaryClassId].casterType !== 'none') {
    for (const sid of CLASS_SPELL_LISTS[hero.secondaryClassId] ?? []) allowedIds.add(sid);
  }
  const pool = Array.from(allowedIds).filter((sid) => {
    const sp = SPELLS[sid];
    return sp && sp.slotLevel <= maxSlot && !hero.preparedSpellIds.includes(sid);
  });
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng.chance() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}

/**
 * Interactive single-level advancement used inside the Camp/Town Level-Up Folio.
 * Supports advancing the primary class OR multiclassing into a second 5e class starting at the first Town visit!
 */
export function applyInteractiveLevelUp(
  hero: HeroCharacter,
  blessings: BlessingId[] = [],
  rng: SeededRng = new SeededRng(Date.now()),
  multiclassTarget?: AnyClassId,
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

  const isMulticlassing =
    Boolean(multiclassTarget) &&
    multiclassTarget !== hero.classId &&
    (!hero.secondaryClassId || hero.secondaryClassId === multiclassTarget);

  const activeClassId: AnyClassId = isMulticlassing && multiclassTarget ? multiclassTarget : hero.classId;
  const spec = CLASS_SPECS[activeClassId];
  const race = RACES[hero.raceId];
  const conMod = mod(hero.stats.con);
  const autoUnlocks: string[] = [];

  if (hero.primaryClassLevel === undefined) {
    hero.primaryClassLevel = hero.level - (hero.secondaryClassLevel ?? 0);
  }

  hero.level = Math.min(12, hero.level + 1);
  if (hero.pendingRestLevels > 0) hero.pendingRestLevels -= 1;
  hero.xp = Math.max(hero.xp, XP_THRESHOLDS[hero.level] ?? hero.xp);

  let classLvl = hero.level;
  if (isMulticlassing && multiclassTarget) {
    const firstDip = !hero.secondaryClassId;
    hero.secondaryClassId = multiclassTarget;
    hero.secondaryClassLevel = (hero.secondaryClassLevel ?? 0) + 1;
    classLvl = hero.secondaryClassLevel;

    const cap = multiclassTarget.charAt(0).toUpperCase() + multiclassTarget.slice(1);
    autoUnlocks.push(
      firstDip
        ? `Multiclassed into ${cap} (Level 1)`
        : `Advanced Multiclass: ${cap} Level ${classLvl}`,
    );

    if (firstDip) {
      // Grant 5e multiclass proficiencies & Level-1 starter spells if caster
      const mcProfs = spec.proficiencies.filter((p) => p !== 'heavy_armor');
      hero.proficiencies = Array.from(new Set([...hero.proficiencies, ...mcProfs]));
      if (spec.casterType !== 'none') {
        const starterSpells = spec.defaultSpellsL3.filter((sid) => (SPELLS[sid]?.slotLevel ?? 0) <= 1).slice(0, 2);
        for (const sid of starterSpells) {
          if (!hero.preparedSpellIds.includes(sid)) {
            hero.preparedSpellIds.push(sid);
          }
        }
        if (starterSpells.length > 0) {
          autoUnlocks.push(`Learned ${starterSpells.map((s) => SPELLS[s]?.name ?? s).join(', ')}`);
        }
      }
      if (spec.hasFightingStyle && !hero.fightingStyle) {
        hero.fightingStyle = pickFightingStyleForClass(multiclassTarget, rng);
      }
    }
  } else {
    hero.primaryClassLevel = (hero.primaryClassLevel ?? hero.level - 1) + 1;
    classLvl = hero.primaryClassLevel;
    if (classLvl >= 3 && !hero.subclassName) {
      const subRoll = rollClassSubclass(hero.classId, classLvl, rng);
      hero.subclassName = subRoll.subclassName;
      hero.subclassOrigin = subRoll.subclassOrigin;
      hero.subclassSourceClass = subRoll.subclassSourceClass;
      if (hero.subclassName) {
        autoUnlocks.push(`Subclass Unlocked: ${hero.subclassName}`);
        if (hero.subclassName === 'Eldritch Knight' && !hero.preparedSpellIds.includes('shield')) {
          hero.preparedSpellIds.push('fire_bolt', 'shield', 'magic_missile');
        } else if (hero.subclassName === 'Arcane Trickster' && !hero.preparedSpellIds.includes('misty_step')) {
          hero.preparedSpellIds.push('minor_illusion', 'shield', 'misty_step');
        }
      }
    }
  }

  const lvlHp = Math.max(3, spec.hpPerLvl + conMod + race.bonusHpPerLevel);
  hero.baseMaxHp += lvlHp;

  if (hero.level === 5) autoUnlocks.push('+3 Proficiency Bonus & Cantrip Scaling');
  if (hero.level === 9) autoUnlocks.push('+4 Proficiency Bonus');
  if (hero.level === 11) autoUnlocks.push('Master Cantrip Scaling');
  if (
    classLvl === 5 &&
    ['fighter', 'barbarian', 'paladin', 'ranger', 'monk'].includes(activeClassId)
  ) {
    autoUnlocks.push('Extra Attack (2x strikes/action)');
  }
  if (classLvl === 11 && activeClassId === 'fighter') {
    autoUnlocks.push('Extra Attack (3x strikes/action)');
  }
  if (classLvl === 5 && activeClassId === 'rogue') {
    autoUnlocks.push('Uncanny Dodge & 3d6 Sneak Attack');
  }
  if (classLvl === 7 && activeClassId === 'rogue') autoUnlocks.push('4d6 Sneak Attack');
  if (classLvl === 9 && activeClassId === 'rogue') autoUnlocks.push('5d6 Sneak Attack');
  if (classLvl === 11 && activeClassId === 'rogue') autoUnlocks.push('6d6 Sneak Attack');

  let gainedAsi = false;
  if (isAsiLevel(activeClassId, classLvl)) {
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
      autoUnlocks.push('Spellbook Scroll Draft (+1 New Spell)');
    }
  }

  const sheet = computeEffectiveSheet(hero, blessings);
  hero.maxHp = sheet.maxHp;
  hero.currentHp = hero.maxHp;
  restoreHeroResources(hero, 'long', blessings);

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

/** Tymora's Wild Re-Roll: rerolls party prepared spells, fighting styles, and traits cleanly within each hero's class. */
export function rerollPartyTymora(party: HeroCharacter[], rng: SeededRng): void {
  for (const h of party) {
    h.trait = ALL_TRAITS[Math.floor(rng.chance() * ALL_TRAITS.length)];
    if (CLASS_SPECS[h.classId].hasFightingStyle) {
      h.fightingStyle = pickFightingStyleForClass(h.classId, rng);
    }
    if (isHeroCaster(h)) {
      const maxSlot = getMaxCastableSlotLevel(
        h.classId,
        h.level,
        h.subclassName,
        h.secondaryClassId,
        h.secondaryClassLevel ?? 0,
      );
      const classPool = new Set<string>(CLASS_SPELL_LISTS[h.classId] ?? []);
      if (h.secondaryClassId) {
        for (const sid of CLASS_SPELL_LISTS[h.secondaryClassId] ?? []) classPool.add(sid);
      }
      const pool = Array.from(classPool).filter((sid) => {
        const sp = SPELLS[sid];
        return sp && sp.slotLevel <= maxSlot;
      });
      const count = Math.max(3, h.preparedSpellIds.length);
      const next: string[] = [];
      const racialCantrip = RACES[h.raceId]?.racialCantripId;
      if (racialCantrip) next.push(racialCantrip);
      const copy = pool.filter((sid) => !next.includes(sid));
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
    if (
      item.proficiencyReq &&
      !item.universalMastery &&
      !hero.proficiencies.includes(item.proficiencyReq)
    ) {
      nonProficientPenalty = true;
      if (item.slot === 'armor' || item.proficiencyReq === 'shields') {
        nonProficientArmor = true;
        warnings.push(`Non-proficient armor (${item.name}): Disadvantage on STR/DEX rolls & spellcasting blocked!`);
      } else {
        warnings.push(`Non-proficient weapon (${item.name}): Loses +Proficiency bonus on attacks.`);
      }
    }
  }

  if (blessings.includes('moradin_anvil_heart')) {
    stats.con = Math.min(20, stats.con + 2);
  }
  if (blessings.includes('corellon_blade_dance')) {
    stats.dex = Math.min(20, stats.dex + 2);
  }
  if (blessings.includes('tiamat_five_heads')) {
    for (const k of ['str', 'dex', 'con', 'int', 'wis', 'cha'] as AbilityScore[]) {
      stats[k] = Math.min(20, stats[k] + 2);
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
    !armorItem?.universalMastery &&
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
    ac = Math.min(ac, 11 + mod(stats.dex));
  }

  for (const item of items) {
    ac += item.bonuses.acBonus ?? 0;
  }
  if (blessings.includes('gond_clockwork_arsenal') && hero.equipment.armor) {
    ac += 1;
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
  if (blessings.includes('asc_domain_aegis')) {
    ac += 2;
  }
  if (blessings.includes('shar_empty_veil')) {
    ac = Math.max(8, ac - 2);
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
  if (blessings.includes('asc_domain_aegis') || blessings.includes('silvanus_living_roots')) {
    maxHp = Math.max(8, Math.round(maxHp * 1.15));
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
  if (blessings.includes('corellon_blade_dance')) initBonus += 3;
  if (blessings.includes('blessing_arcane')) {
    spellDcBonus += 2;
    spellAttackBonus += 2;
  }
  if (blessings.includes('blessing_bulwark')) saveBonus += 1;
  if (blessings.includes('vecna_severed_eye')) spellDcBonus += 2;
  if (blessings.includes('ilmater_martyrdom')) saveBonus += 3;
  if (blessings.includes('asc_domain_wrath')) {
    spellDcBonus += 2;
    spellAttackBonus += 2;
  }
  if (blessings.includes('asc_domain_aegis')) saveBonus += 2;
  if (blessings.includes('asc_pact_overload')) {
    spellDcBonus += 3;
    spellAttackBonus += 3;
  }

  const castStat = CLASS_SPECS[hero.classId].castStat;
  const spellSaveDc = 8 + profBonus + mod(stats[castStat]) + spellDcBonus;
  const totalSpellAtk = profBonus + mod(stats[castStat]) + spellAttackBonus;
  const maxAttunementSlots =
    blessings.includes('asmodeus_infernal_ledger') || blessings.includes('asc_pact_treasury')
      ? 4
      : 3;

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
    if (item.slot === 'weapon' || item.bonuses.specialEffect === 'quiver_infinite_stars') {
      wepAtkBonus += item.bonuses.attackBonus ?? 0;
      wepDmgBonus += item.bonuses.damageBonus ?? 0;
    }
  }
  if (
    hero.equipment.weapon?.proficiencyReq &&
    !hero.equipment.weapon.universalMastery &&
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

  // === ALL 12 CLASSES: WEAPONS & SIGNATURE FIGHTING SKILLS (Persistent Class Charges) ===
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
        chargeKey: 'second_wind',
        restType: 'short',
        description: `Bonus Action (Short Rest). Regain 1d10+${hero.level} HP.`,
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
        chargeKey: 'action_surge',
        restType: 'short',
        attackBonus: sheet.profBonus + strMod + wepAtkBonus,
        damageDice: `1d8${fmtMod(strMod + wepDmgBonus + styleMeleeDmg)}`,
        damageType: 'slashing',
        critMin,
        description: 'Short Rest. Surge into an immediate extra melee strike!',
      });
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
        chargeKey: 'barbarian_rage',
        restType: 'long',
        description: 'Bonus Action (Long Rest charges): Enter Rage (+2 melee dmg & physical resistance).',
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
        critMin,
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
        critMin,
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
        chargeKey: 'lay_on_hands',
        restType: 'long',
        description: `Long Rest. Restores 2d6+${hero.level * 3} HP by touch.`,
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
        chargeKey: 'ki',
        restType: 'short',
        attackBonus: sheet.profBonus + dexMod + wepAtkBonus,
        damageDice: `${martialDie}${fmtMod(dexMod + wepDmgBonus)}`,
        damageType: 'bludgeoning',
        critMin,
        description: '1 Ki (Short Rest): Unleashes 2 rapid Martial Arts strikes!',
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
        chargeKey: 'ki',
        restType: 'short',
        description: '1 Ki (Short Rest): Take the Dodge action, imposing Disadvantage on attackers.',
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
        chargeKey: 'bardic_inspiration',
        restType: hero.level >= 5 ? 'short' : 'long',
        description: 'Bonus Action (60 ft): Inspires an ally (+1d4/Bless bonus to attacks & saves).',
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
        chargeKey: 'channel_divinity',
        restType: 'short',
        description: 'Short Rest. Channels divine power for mass healing or radiant/tempest burst.',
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
        chargeKey: 'wild_shape',
        restType: 'short',
        description: `Short Rest. Assumes beast form, gaining 2d8+${hero.level * 3} beast Temp HP.`,
      });
      break;
    }
    case 'warlock': {
      if (hero.subclassName !== 'The Hexblade') {
        pushMelee('warlock_dagger', 'Pact Dagger', '1d4', 'piercing', dexMod, 2.5);
      }
      break;
    }
    case 'sorcerer':
    case 'wizard': {
      if (items.some((i) => i.bonuses.cursedLockMelee)) {
        pushMelee('cursed_axe', hero.equipment.weapon?.name ?? 'Axe', '1d8', 'slashing', strMod, 10);
      } else {
        pushMelee('arcane_staff_bonk', hero.equipment.weapon?.name ?? 'Quarterstaff', '1d6', 'bludgeoning', strMod, 2.2);
      }
      break;
    }
  }

  // === MULTICLASS SECONDARY CLASS SIGNATURE FEATURES ===
  const secClass = hero.secondaryClassId;
  const secLvl = hero.secondaryClassLevel ?? 0;
  if (secClass && secLvl > 0) {
    if (secClass === 'fighter' && !list.some((a) => a.id === 'second_wind')) {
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
        windup: 0.35,
        targeting: 'self',
        tags: ['heal', 'defensive'],
        baseWeight: 7.5,
        avgDmg: 0,
        effect: 'second_wind',
        healDice: '1d10',
        healFlat: secLvl,
        chargeKey: 'second_wind',
        restType: 'short',
        description: `Multiclass Fighter (Short Rest): Regain 1d10+${secLvl} HP.`,
      });
      if (secLvl >= 2 && !list.some((a) => a.id === 'action_surge')) {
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
          windup: 0.25,
          targeting: 'enemy',
          tags: ['damage', 'finisher'],
          baseWeight: 8.2,
          avgDmg: 9 + Math.max(strMod, dexMod),
          effect: 'action_surge',
          chargeKey: 'action_surge',
          restType: 'short',
          attackBonus: sheet.profBonus + Math.max(strMod, dexMod) + wepAtkBonus,
          damageDice: `1d8${fmtMod(Math.max(strMod, dexMod) + wepDmgBonus)}`,
          damageType: 'slashing',
          critMin,
          description: 'Multiclass Fighter (Short Rest): Surge into an immediate extra melee strike!',
        });
      }
    } else if (secClass === 'barbarian' && !list.some((a) => a.id === 'barbarian_rage')) {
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
        baseWeight: 10.2,
        avgDmg: 0,
        effect: 'barbarian_rage',
        chargeKey: 'barbarian_rage',
        restType: 'long',
        description: 'Multiclass Barbarian (Long Rest): Enter Rage (+2 melee dmg & physical resistance).',
      });
    } else if (secClass === 'paladin' && !list.some((a) => a.id === 'lay_on_hands')) {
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
        baseWeight: 8.2,
        avgDmg: 0,
        effect: 'cure_wounds',
        healDice: '1d8',
        healFlat: secLvl * 4,
        chargeKey: 'lay_on_hands',
        restType: 'long',
        description: `Multiclass Paladin (Long Rest): Restores 1d8+${secLvl * 4} HP by touch.`,
      });
      if (secLvl >= 2 && !list.some((a) => a.id === 'divine_smite')) {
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
          baseWeight: 11.4,
          avgDmg: 15 + Math.max(strMod, dexMod),
          effect: 'divine_smite',
          attackBonus: sheet.profBonus + Math.max(strMod, dexMod) + wepAtkBonus,
          damageDice: `1d8${fmtMod(Math.max(strMod, dexMod) + wepDmgBonus)}`,
          damageType: 'radiant',
          critMin,
          description: 'Multiclass Paladin (L1 Slot): Channels +2d8 Radiant Smite into a melee strike!',
        });
      }
    } else if (secClass === 'monk' && secLvl >= 2 && !list.some((a) => a.id === 'flurry_of_blows')) {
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
        baseWeight: 9.8,
        avgDmg: (3.5 + dexMod) * 2,
        effect: 'melee_attack',
        multiattack: 2,
        chargeKey: 'ki',
        restType: 'short',
        attackBonus: sheet.profBonus + dexMod,
        damageDice: `1d4${fmtMod(dexMod)}`,
        damageType: 'bludgeoning',
        critMin,
        description: 'Multiclass Monk (1 Ki): Unleashes 2 rapid Martial Arts strikes!',
      });
    } else if (secClass === 'bard' && !list.some((a) => a.id === 'bardic_inspiration')) {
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
        baseWeight: 8.4,
        avgDmg: 0,
        effect: 'bless_single',
        chargeKey: 'bardic_inspiration',
        restType: secLvl >= 5 ? 'short' : 'long',
        description: 'Multiclass Bard (Bonus Action): Inspires an ally (+1d4/Bless bonus).',
      });
    } else if (secClass === 'cleric' && secLvl >= 2 && !list.some((a) => a.id === 'channel_divinity')) {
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
        targeting: 'multi-ally',
        tags: ['heal'],
        baseWeight: 8.4,
        avgDmg: 0,
        effect: 'mass_heal',
        healDice: '2d6',
        healFlat: secLvl * 2,
        chargeKey: 'channel_divinity',
        restType: 'short',
        description: 'Multiclass Cleric (Short Rest): Channels divine power to heal allies.',
      });
    } else if (secClass === 'druid' && secLvl >= 2 && !list.some((a) => a.id === 'wild_shape')) {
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
        baseWeight: 8.0,
        avgDmg: 0,
        effect: 'wild_shape',
        healDice: '2d6',
        healFlat: secLvl * 3,
        chargeKey: 'wild_shape',
        restType: 'short',
        description: `Multiclass Druid (Short Rest): Assumes beast form for 2d6+${secLvl * 3} Temp HP.`,
      });
    }
  }

  // === OPEN WILDCARD SUBCLASS FEATURES (Safe Cross-Class Resolution!) ===
  if (hero.subclassName === 'The Hexblade') {
    pushMelee('hexblade', 'Hexblade Greatsword', '1d10', 'slashing', Math.max(chaMod, strMod), 9.4);
  }
  if (hero.subclassName === 'Battle Master') {
    const maneuverStat = Math.max(strMod, dexMod);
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
      avgDmg: 12 + maneuverStat,
      effect: 'maneuver_trip',
      chargeKey: 'superiority',
      restType: 'short',
      attackBonus: sheet.profBonus + maneuverStat + wepAtkBonus + 2,
      damageDice: `1d8${fmtMod(maneuverStat + wepDmgBonus + 4)}`,
      damageType: 'slashing',
      saveAbility: 'str',
      saveDc: 8 + sheet.profBonus + maneuverStat,
      statusEffect: 'prone',
      statusDuration: 6,
      critMin,
      description: 'Battle Master Maneuver (Short Rest): Precision +1d8 strike that knocks target Prone.',
    });
  }
  if (hero.subclassName === 'Way of Shadow') {
    list.push({
      id: 'shadow_step',
      name: 'Shadow Step',
      kind: 'feature',
      economy: 'bonus',
      slotLevel: 0,
      rangeFt: 30,
      reachFt: 0,
      isRanged: false,
      concentration: false,
      windup: 0.25,
      targeting: 'self',
      tags: ['disengage', 'defensive'],
      baseWeight: 7.4,
      avgDmg: 0,
      effect: 'misty_step',
      chargeKey: 'shadow_step',
      restType: 'short',
      description: 'Way of Shadow (Short Rest): Teleport through shadows away from danger.',
    });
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
      const lifeBonus = hero.subclassName === 'Life Domain' ? 3 : 0;
      copy.healFlat = Math.max(1, castMod + lifeBonus);
    }
    list.push(copy);
  }

  // Add Wandering Spell-Stitcher Grafted Spell (1/combat free cast with slotLevel 0!)
  if (hero.graftedSpellId && SPELLS[hero.graftedSpellId]) {
    const gsp = SPELLS[hero.graftedSpellId];
    list.push({
      ...gsp,
      id: `grafted_${gsp.id}`,
      name: `${gsp.name} (Grafted)`,
      slotLevel: 0,
      perFightLimit: 1,
      saveDc: gsp.saveDc !== undefined ? sheet.spellSaveDc : undefined,
      attackBonus: gsp.attackBonus !== undefined ? sheet.spellAttackBonus : undefined,
      description: `Spell-Stitcher Graft (1/combat, no slot): ${gsp.description}`,
    });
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
  if (blessings.includes('asc_pact_overload') || blessings.includes('talos_cataclysm_oath')) {
    basePeriod = Number((basePeriod * 0.75).toFixed(2));
  }

  const maxSlots = getSlotsForClassLevel(
    hero.classId,
    hero.level,
    hero.subclassName,
    blessings,
    hero.secondaryClassId,
    hero.secondaryClassLevel ?? 0,
  );
  let slots: UnitSlots;
  if (hero.sandboxSlotOverride) {
    slots = cloneSlots(hero.sandboxSlotOverride);
  } else if (hero.currentSlots) {
    slots = {
      1: { max: maxSlots[1].max, cur: Math.min(maxSlots[1].max, hero.currentSlots[1]?.cur ?? maxSlots[1].max) },
      2: { max: maxSlots[2].max, cur: Math.min(maxSlots[2].max, hero.currentSlots[2]?.cur ?? maxSlots[2].max) },
      3: { max: maxSlots[3].max, cur: Math.min(maxSlots[3].max, hero.currentSlots[3]?.cur ?? maxSlots[3].max) },
      4: { max: maxSlots[4]?.max ?? 0, cur: Math.min(maxSlots[4]?.max ?? 0, hero.currentSlots[4]?.cur ?? maxSlots[4]?.max ?? 0) },
      5: { max: maxSlots[5]?.max ?? 0, cur: Math.min(maxSlots[5]?.max ?? 0, hero.currentSlots[5]?.cur ?? maxSlots[5]?.max ?? 0) },
      6: { max: maxSlots[6]?.max ?? 0, cur: Math.min(maxSlots[6]?.max ?? 0, hero.currentSlots[6]?.cur ?? maxSlots[6]?.max ?? 0) },
    };
  } else {
    slots = maxSlots;
  }

  const defaultCharges = getDefaultClassCharges(
    hero.classId,
    hero.level,
    hero.subclassName,
    sheet.stats.cha,
    blessings,
    hero.secondaryClassId,
    hero.secondaryClassLevel ?? 0,
  );
  const classCharges: Record<string, ClassChargePool> = {};
  for (const [k, def] of Object.entries(defaultCharges)) {
    const existing = hero.classCharges?.[k];
    classCharges[k] = existing
      ? { ...def, cur: Math.min(def.max, existing.cur) }
      : { ...def };
  }

  const abilities = buildHeroAbilities(hero, sheet);
  const speedBonus =
    (items.some((i) => i.id === 'boots_of_striding') ? 5 : 0) +
    (blessings.includes('corellon_blade_dance') ? 10 : 0);
  const bg = BACKGROUNDS[hero.background];
  const healMult =
    items.reduce((m, it) => m * (it.bonuses.healWeightMult ?? 1), 1) *
    (bg.downedHealWeightMult ?? 1);
  const extraDiceItem = items.find((i) => i.bonuses.extraDamageDice);
  const legendaryEffects = items
    .map((i) => i.bonuses.specialEffect)
    .filter((e): e is NonNullable<typeof e> => Boolean(e));
  const physicalDmgReduction =
    items.reduce((s, it) => s + (it.bonuses.physicalDmgReduction ?? 0), 0) +
    (blessings.includes('moradin_anvil_heart') ? 2 : 0);

  const rawAcNoNeutral =
    hero.alignment.law === 'neutral' || hero.alignment.moral === 'neutral'
      ? sheet.ac - 1
      : sheet.ac;

  const startWounded = (hero.woundedStacks ?? 0) + (blessings.includes('asc_pact_overload') ? 1 : 0);
  const effectiveMaxHp =
    startWounded > 0
      ? Math.max(1, Math.floor(sheet.maxHp * Math.max(0.4, 1 - 0.1 * startWounded)))
      : sheet.maxHp;
  const rawStartTempHp =
    (hero.tempHpFights && hero.tempHpFights.fightsLeft > 0 ? hero.tempHpFights.amount : 0) +
    (blessings.includes('asc_domain_aegis') ? 12 : 0) +
    (blessings.includes('lathander_dawn_rebirth') ? 10 : 0);
  const startTempHp = blessings.includes('shar_empty_veil') ? 0 : rawStartTempHp;

  const resistances: DamageType[] = [];
  if (blessings.includes('bahamut_platinum_breath')) {
    resistances.push('fire', 'cold', 'lightning');
  }

  return {
    id: hero.id,
    name: hero.name,
    displayTitle: hero.isAvatar ? `AVATAR · ${hero.classId.toUpperCase()}` : hero.classId.toUpperCase(),
    classOrKind: `Lvl ${hero.level} ${hero.raceName} ${getHeroSubclassLabel(hero)}`,
    visualKind: hero.visualKind,
    team: 'hero',
    archetype: hero.archetype,
    stats: { ...sheet.stats },
    saveProfs: [...hero.saveProfs],
    prof: sheet.profBonus,
    maxHp: effectiveMaxHp,
    baseMaxHp: sheet.maxHp,
    hp: clamp(hero.currentHp, 1, effectiveMaxHp),
    tempHp: startTempHp,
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
    statuses:
      startWounded > 0
        ? [
            {
              id: `st_wounded_init_${hero.id}`,
              kind: 'wounded',
              sourceId: hero.id,
              expiresAt: 9999,
              stacks: startWounded,
            },
          ]
        : [],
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
    resistances: resistances.length > 0 ? resistances : undefined,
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
    subclassOrigin: hero.subclassOrigin,
    isLegendary: hero.isLegendary,
    epithet: hero.epithet,
    fightingStyle: hero.fightingStyle,
    feats: [...hero.campFeats],
    sneakDice:
      hero.classId === 'rogue'
        ? Math.min(6, Math.ceil((hero.primaryClassLevel ?? hero.level) / 2))
        : hero.secondaryClassId === 'rogue' && (hero.secondaryClassLevel ?? 0) > 0
          ? Math.min(6, Math.ceil((hero.secondaryClassLevel ?? 0) / 2))
          : 0,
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
    classCharges,
    quickBelt: (hero.quickBelt ?? [null, null]).map((c) => (c ? { ...c } : null)),
    potionsDrunkThisFight: 0,
    legendaryEffects,
    ignoreRangedMeleeDisadv: items.some((i) => i.bonuses.ignoreRangedMeleeDisadv),
    immuneProneRestrained:
      items.some((i) => i.bonuses.immuneProneRestrained) ||
      blessings.includes('moradin_anvil_heart'),
    physicalDmgReduction,
    concAdvantage: items.some((i) => i.bonuses.concAdvantage),
    timeSlipUsed: false,
    firstStrikeSurgeUsed: false,
    bastionReflectUsedThisCycle: false,
    lathanderRebirthUsed: false,
    kelemvorDeathSaveUsed: false,
    baneKillStacks: 0,
    tiamatCycleIdx: 0,
    justiceMarked: false,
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
    const sub = CLASS_SUBCLASSES[classId][0];
    return {
      id: tpl.id,
      name: tpl.name,
      raceId,
      raceName: RACES[raceId].name,
      classId,
      subclassName: sub,
      subclassOrigin: 'matching' as const,
      subclassSourceClass: classId,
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
      equipment: getBasicStarterEquipment(classId),
      quickBelt: [null, null],
      currentSlots: getSlotsForClassLevel(classId, 3, sub),
      classCharges: getDefaultClassCharges(classId, 3, sub, tpl.stats.cha),
      woundedStacks: 0,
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

// =========================================================================
// D&D 5e SMART AUTO LEVEL-UP ENGINE (Class Ability Priorities + Optimal Feats/Spells)
// =========================================================================

/**
 * Returns the optimal D&D 5e Ability Score priority order for a hero's class,
 * fighting style, and subclass (following 5e optimization guides).
 */
export function getClassStatPriority(hero: Pick<HeroCharacter, 'classId' | 'subclassName' | 'fightingStyle' | 'stats'>): AbilityScore[] {
  switch (hero.classId) {
    case 'barbarian':
      return ['str', 'con', 'dex', 'wis', 'cha', 'int'];
    case 'bard':
      return ['cha', 'con', 'dex', 'wis', 'int', 'str'];
    case 'cleric':
      return ['wis', 'con', 'str', 'dex', 'cha', 'int'];
    case 'druid':
      return ['wis', 'con', 'dex', 'int', 'cha', 'str'];
    case 'fighter':
      if (hero.fightingStyle === 'Archery' || hero.stats.dex > hero.stats.str + 1) {
        return ['dex', 'con', 'wis', 'str', 'cha', 'int'];
      }
      if (hero.subclassName === 'Eldritch Knight') {
        return ['str', 'con', 'int', 'dex', 'wis', 'cha'];
      }
      return ['str', 'con', 'dex', 'wis', 'cha', 'int'];
    case 'monk':
      return ['dex', 'wis', 'con', 'str', 'int', 'cha'];
    case 'paladin':
      return ['str', 'cha', 'con', 'wis', 'dex', 'int'];
    case 'ranger':
      return ['dex', 'wis', 'con', 'str', 'int', 'cha'];
    case 'rogue':
      if (hero.subclassName === 'Arcane Trickster') {
        return ['dex', 'con', 'int', 'wis', 'cha', 'str'];
      }
      return ['dex', 'con', 'wis', 'cha', 'int', 'str'];
    case 'sorcerer':
      return ['cha', 'con', 'dex', 'wis', 'int', 'str'];
    case 'warlock':
      return ['cha', 'con', 'dex', 'wis', 'int', 'str'];
    case 'wizard':
      return ['int', 'con', 'dex', 'wis', 'cha', 'str'];
  }
}

/** Scores how valuable a drafted D&D 5e Feat is for this specific hero build. */
function scoreFeatForHero(hero: HeroCharacter, featId: string): number {
  const c = hero.classId;
  const isRangedFighter = c === 'fighter' && (hero.fightingStyle === 'Archery' || hero.stats.dex > hero.stats.str + 1);
  const isMeleeStr = c === 'barbarian' || c === 'paladin' || (c === 'fighter' && !isRangedFighter);
  const isRangedDex = c === 'ranger' || isRangedFighter || c === 'rogue';
  const isFullCaster = ['wizard', 'sorcerer', 'cleric', 'druid', 'bard', 'warlock'].includes(c);
  const isHeavyArmor = c === 'fighter' || c === 'paladin' || c === 'cleric';

  switch (featId) {
    case 'Great Weapon Master':
      return isMeleeStr ? 96 : 10;
    case 'Sharpshooter':
      return isRangedDex ? 95 : 10;
    case 'War Caster':
      return isFullCaster ? 93 : c === 'paladin' || c === 'ranger' ? 70 : 18;
    case 'Resilient':
      // Half-feat: +1 CON + +2 Saves! Phenomenal if CON is odd, great for casters & tanks!
      return (hero.stats.con % 2 === 1 && hero.stats.con < 20 ? 94 : 78) + (isFullCaster ? 6 : 0);
    case 'Spell Sniper':
      return c === 'wizard' || c === 'sorcerer' || c === 'warlock' ? 88 : isFullCaster ? 72 : 8;
    case 'Tough':
      return isMeleeStr || c === 'monk' ? 85 : hero.stats.con <= 12 ? 82 : 66;
    case 'Sentinel':
      return isMeleeStr ? 84 : c === 'monk' ? 68 : 24;
    case 'Heavy Armor Master':
      return isHeavyArmor && !isRangedFighter ? 83 : 12;
    case 'Alert':
      return c === 'rogue' || c === 'ranger' || c === 'wizard' || c === 'sorcerer' ? 82 : 64;
    case 'Lucky':
      return 84;
    default:
      return 45;
  }
}

export interface AutoAsiChoice {
  kind: 'stat_plus2' | 'stat_split' | 'feat';
  statA?: AbilityScore;
  statB?: AbilityScore;
  featId?: string;
  label: string;
}

/**
 * Evaluates all available ASI (+2, +1/+1) and drafted Feat choices for a hero
 * using D&D 5e optimization heuristics (even modifier breakpoints, primary stat caps,
 * and S-tier build-defining feats like GWM, Sharpshooter, War Caster, and odd-CON Resilient).
 */
export function chooseOptimalAsiOrFeat(hero: HeroCharacter, rng: SeededRng): AutoAsiChoice {
  const priority = getClassStatPriority(hero);
  const primary = priority[0];
  const primaryVal = hero.stats[primary];
  const featIds =
    hero.draftedFeatIds.length > 0
      ? hero.draftedFeatIds
      : draftFeatOptionsForHero(hero, rng);

  let bestFeat: { id: string; score: number } | null = null;
  for (const fid of featIds) {
    if (hero.campFeats.includes(fid)) continue;
    const sc = scoreFeatForHero(hero, fid);
    if (!bestFeat || sc > bestFeat.score) {
      bestFeat = { id: fid, score: sc };
    }
  }

  // 1. If an S-tier build-defining feat is available and primary stat is already strong (>= 16), take the feat!
  //    Or if primary stat is >= 18 and a strong A/S-tier feat (>= 82) is drafted, take the feat!
  if (bestFeat) {
    const takeFeatOverAsi =
      (bestFeat.score >= 92 && primaryVal >= 16) ||
      (bestFeat.score >= 82 && primaryVal >= 18) ||
      (bestFeat.score >= 70 && primaryVal >= 20);
    if (takeFeatOverAsi) {
      return {
        kind: 'feat',
        featId: bestFeat.id,
        label: `Feat: ${bestFeat.id}`,
      };
    }
  }

  // 2. Otherwise invest in the most applicable Ability Scores (prioritizing even modifier breakpoints!)
  const uncapped = priority.filter((st) => hero.stats[st] < 20);
  if (uncapped.length === 0) {
    if (bestFeat) {
      return { kind: 'feat', featId: bestFeat.id, label: `Feat: ${bestFeat.id}` };
    }
    return { kind: 'stat_plus2', statA: primary, label: `+2 ${primary.toUpperCase()}` };
  }

  const top1 = uncapped[0];
  const top2 = uncapped[1];

  // If top priority stat is 19 (1 away from cap 20) OR both top1 & top2 are odd numbers,
  // +1/+1 grants TWO modifier increases (or avoids wasting 1 point at the 20 cap)!
  if (
    top2 &&
    (hero.stats[top1] === 19 || (hero.stats[top1] % 2 === 1 && hero.stats[top2] % 2 === 1))
  ) {
    return {
      kind: 'stat_split',
      statA: top1,
      statB: top2,
      label: `+1 ${top1.toUpperCase()} / +1 ${top2.toUpperCase()}`,
    };
  }

  // Standard optimal +2 to highest-priority uncapped stat
  return {
    kind: 'stat_plus2',
    statA: top1,
    label: `+2 ${top1.toUpperCase()}`,
  };
}

/** Chooses the highest-impact drafted spell for a hero's class and role. */
export function chooseOptimalSpellForHero(hero: HeroCharacter, rng: SeededRng): string | null {
  const drafted =
    hero.draftedSpellIds.length > 0
      ? hero.draftedSpellIds
      : draftSpellOptionsForHero(hero, rng);
  if (drafted.length === 0) return null;

  const isSupport = hero.archetype === 'support' || hero.classId === 'cleric' || hero.classId === 'bard' || hero.classId === 'paladin';
  const scoreSpell = (sid: string): number => {
    const sp = SPELLS[sid];
    if (!sp) return -1;
    let sc = sp.slotLevel * 18 + sp.avgDmg * 0.8 + sp.baseWeight;
    if (['fireball', 'haste', 'shield', 'misty_step', 'spirit_guardians', 'hypnotic_pattern', 'revivify', 'counterspell', 'chain_lightning', 'heal'].includes(sid)) {
      sc += 22;
    }
    if (isSupport && (sp.tags.includes('heal') || sp.tags.includes('buff'))) sc += 14;
    if (!isSupport && (sp.tags.includes('aoe') || sp.tags.includes('damage') || sp.tags.includes('control'))) sc += 10;
    return sc;
  };

  let bestId = drafted[0];
  let bestScore = -Infinity;
  for (const sid of drafted) {
    const sc = scoreSpell(sid);
    if (sc > bestScore) {
      bestScore = sc;
      bestId = sid;
    }
  }
  return bestId;
}

export interface AutoLevelUpSummary {
  heroId: string;
  heroName: string;
  levelsGained: number;
  newLevel: number;
  hpGained: number;
  picks: string[];
}

/**
 * Automatically levels up a hero through all pending levels, spending every ASI/Feat point
 * via D&D 5e class priority + feat optimization and drafting optimal spells.
 */
export function autoLevelUpHero(
  hero: HeroCharacter,
  blessings: BlessingId[] = [],
  rng: SeededRng = new SeededRng(Date.now()),
): AutoLevelUpSummary {
  const summary: AutoLevelUpSummary = {
    heroId: hero.id,
    heroName: hero.name,
    levelsGained: 0,
    newLevel: hero.level,
    hpGained: 0,
    picks: [],
  };
  if (!hero.alive) return summary;

  let guard = 0;
  while (getPendingLevelUps(hero) > 0 && guard < 12) {
    guard++;
    const res = applyInteractiveLevelUp(hero, blessings, rng);
    if (!res.leveled) break;
    summary.levelsGained += 1;
    summary.newLevel = res.newLevel;
    summary.hpGained += res.hpGained;
  }

  guard = 0;
  while (hero.levelUpPoints > 0 && guard < 8) {
    guard++;
    if (hero.draftedFeatIds.length === 0) {
      hero.draftedFeatIds = draftFeatOptionsForHero(hero, rng);
    }
    const pick = chooseOptimalAsiOrFeat(hero, rng);
    let ok = false;
    if (pick.kind === 'feat' && pick.featId) {
      ok = spendLevelUpFeat(hero, pick.featId, blessings);
    } else if (pick.kind === 'stat_split' && pick.statA && pick.statB) {
      ok = spendAsiSplit(hero, pick.statA, pick.statB, blessings);
    } else if (pick.statA) {
      ok = spendLevelUpStat(hero, pick.statA, blessings);
    }
    if (!ok) {
      // Fallback: first uncapped stat or first available feat
      const prio = getClassStatPriority(hero);
      const fallbackStat = prio.find((st) => hero.stats[st] < 20);
      if (fallbackStat && spendLevelUpStat(hero, fallbackStat, blessings)) {
        summary.picks.push(`+2 ${fallbackStat.toUpperCase()}`);
      } else {
        const fbFeat = CAMP_FEAT_POOL.find((f) => !hero.campFeats.includes(f.id));
        if (fbFeat && spendLevelUpFeat(hero, fbFeat.id, blessings)) {
          summary.picks.push(`Feat: ${fbFeat.id}`);
        } else {
          break;
        }
      }
    } else {
      summary.picks.push(pick.label);
    }
  }

  guard = 0;
  while (hero.pendingSpellDrafts > 0 && guard < 8) {
    guard++;
    if (hero.draftedSpellIds.length === 0) {
      hero.draftedSpellIds = draftSpellOptionsForHero(hero, rng);
    }
    const spId = chooseOptimalSpellForHero(hero, rng);
    if (!spId || !learnDraftedSpell(hero, spId)) {
      hero.pendingSpellDrafts = 0;
      break;
    }
    summary.picks.push(`Spell: ${SPELLS[spId]?.name ?? spId}`);
  }

  summary.newLevel = hero.level;
  return summary;
}

export function autoLevelUpParty(
  heroes: HeroCharacter[],
  blessings: BlessingId[] = [],
  rng: SeededRng = new SeededRng(Date.now()),
): AutoLevelUpSummary[] {
  const results: AutoLevelUpSummary[] = [];
  for (const h of heroes) {
    if (!h.alive) continue;
    if (getPendingLevelUps(h) > 0 || h.levelUpPoints > 0 || h.pendingSpellDrafts > 0) {
      results.push(autoLevelUpHero(h, blessings, rng));
    }
  }
  return results;
}

// =========================================================================
// CUSTOM D&D 5e CHARACTER SHEET BUILDER (Ao's Mortal Avatar)
// =========================================================================

export const POINT_BUY_COSTS: Record<number, number> = {
  8: 0,
  9: 1,
  10: 2,
  11: 3,
  12: 4,
  13: 5,
  14: 7,
  15: 9,
};

export const POINT_BUY_BUDGET = 27;

export function computePointBuySpent(baseStats: Record<AbilityScore, number>): number {
  const keys: AbilityScore[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  return keys.reduce((sum, k) => sum + (POINT_BUY_COSTS[clamp(baseStats[k], 8, 15)] ?? 0), 0);
}

export interface CustomAvatarSpec {
  name: string;
  raceId: RaceId;
  classId: AnyClassId;
  subclassName: string;
  background: BackgroundId;
  alignment: Alignment;
  trait: TraitId;
  aiBias: AiBias;
  baseStats: Record<AbilityScore, number>;
  fightingStyle?: string;
  bonusFeat: string;
  preparedSpellIds?: string[];
  level?: number;
}

/**
 * Builds a complete D&D 5e Mortal Avatar HeroCharacter from the player's custom sheet!
 * Applies racial stat bonuses on top of 27-point-buy scores, sets chosen Subclass,
 * Fighting Style, Bonus Feat, Prepared Spells, and mundane starter gear.
 */
export function createCustomAvatarHero(
  specInput: CustomAvatarSpec,
  blessings: BlessingId[] = [],
): HeroCharacter {
  const level = clamp(specInput.level ?? 3, 1, 12);
  const spec = CLASS_SPECS[specInput.classId];
  const race = RACES[specInput.raceId] ?? RACES.human;
  const validSubs = CLASS_SUBCLASSES[specInput.classId] ?? [];
  const subclassName = validSubs.includes(specInput.subclassName)
    ? specInput.subclassName
    : validSubs[0] ?? null;

  const finalStats: Record<AbilityScore, number> = {
    str: clamp((specInput.baseStats.str ?? 10) + (race.statBonuses.str ?? 0), 3, 20),
    dex: clamp((specInput.baseStats.dex ?? 10) + (race.statBonuses.dex ?? 0), 3, 20),
    con: clamp((specInput.baseStats.con ?? 10) + (race.statBonuses.con ?? 0), 3, 20),
    int: clamp((specInput.baseStats.int ?? 10) + (race.statBonuses.int ?? 0), 3, 20),
    wis: clamp((specInput.baseStats.wis ?? 10) + (race.statBonuses.wis ?? 0), 3, 20),
    cha: clamp((specInput.baseStats.cha ?? 10) + (race.statBonuses.cha ?? 0), 3, 20),
  };

  if (specInput.bonusFeat === 'Resilient' && finalStats.con < 20) {
    finalStats.con += 1;
  }

  const conMod = mod(finalStats.con);
  const baseMaxHp = Math.max(
    14,
    spec.hitDie + conMod + (level - 1) * (spec.hpPerLvl + conMod) + level * race.bonusHpPerLevel,
  );

  let baseAc = spec.baseAc;
  if (specInput.classId === 'rogue' || specInput.classId === 'bard' || specInput.classId === 'warlock') {
    baseAc = 12 + mod(finalStats.dex);
  } else if (specInput.classId === 'wizard' || specInput.classId === 'sorcerer') {
    baseAc = 13 + mod(finalStats.dex);
  } else if (specInput.classId === 'monk') {
    baseAc = 10 + mod(finalStats.dex) + mod(finalStats.wis);
  } else if (specInput.classId === 'barbarian') {
    baseAc = 10 + mod(finalStats.dex) + mod(finalStats.con);
  } else if (specInput.classId === 'ranger') {
    baseAc = 13 + Math.min(2, mod(finalStats.dex));
  }

  const validStyles = CLASS_FIGHTING_STYLES[specInput.classId] ?? [];
  const fightingStyle = spec.hasFightingStyle
    ? specInput.fightingStyle && validStyles.includes(specInput.fightingStyle)
      ? specInput.fightingStyle
      : validStyles[0]
    : undefined;

  let preparedSpellIds: string[] = [];
  if (specInput.preparedSpellIds && specInput.preparedSpellIds.length > 0) {
    preparedSpellIds = Array.from(new Set(specInput.preparedSpellIds.filter((sid) => Boolean(SPELLS[sid]))));
  } else {
    preparedSpellIds = getTierUnlockedSpells(
      specInput.classId,
      level,
      subclassName,
      new SeededRng(level * 71 + 19),
      specInput.raceId,
    );
  }
  if (race.racialCantripId && !preparedSpellIds.includes(race.racialCantripId)) {
    preparedSpellIds.unshift(race.racialCantripId);
  }

  const extraProfs: ProficiencyId[] =
    subclassName === 'The Hexblade' ? ['martial_weapons', 'medium_armor', 'shields'] : [];

  const hero: HeroCharacter = {
    id: `avatar_${nextGenId++}`,
    name: specInput.name.trim() || 'Avatar of Ao',
    epithet: 'Mortal Avatar of the Overgod',
    isLegendary: true,
    isAvatar: true,
    bonusFeat: specInput.bonusFeat,
    signatureQuirk: 'A fragment of divine will forged by your own hand walks beside your party.',
    raceId: specInput.raceId,
    raceName: race.name,
    classId: specInput.classId,
    primaryClassLevel: level,
    secondaryClassLevel: 0,
    subclassName,
    subclassOrigin: subclassName ? 'matching' : 'unbound',
    subclassSourceClass: subclassName ? specInput.classId : undefined,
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
    campFeats: specInput.bonusFeat ? [specInput.bonusFeat] : [],
    trimmedAbilityIds: [],
    stats: finalStats,
    saveProfs: [...spec.saveProfs],
    background: specInput.background,
    proficiencies: Array.from(new Set([...spec.proficiencies, ...race.bonusProfs, ...extraProfs])),
    trait: specInput.trait,
    alignment: { ...specInput.alignment },
    aiBias: specInput.aiBias,
    subclassSwapUsed: false,
    baseMaxHp,
    maxHp: baseMaxHp,
    currentHp: baseMaxHp,
    baseAc,
    speedFt: race.speedFt,
    preparedSpellIds,
    equipment: getBasicStarterEquipment(specInput.classId),
    quickBelt: [null, null],
    currentSlots: getSlotsForClassLevel(specInput.classId, level, subclassName, blessings),
    classCharges: getDefaultClassCharges(specInput.classId, level, subclassName, finalStats.cha, blessings),
    woundedStacks: 0,
    stagedBuffs: [],
    alive: true,
    hireCostBasis: 0,
  };

  const sheet = computeEffectiveSheet(hero, blessings);
  hero.maxHp = sheet.maxHp;
  hero.currentHp = sheet.maxHp;
  return hero;
}

export { BACKGROUNDS, type BackgroundId };
