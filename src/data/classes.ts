import { getAlignmentAcBonus, proficiencyBonusForLevel } from '../sim/rules5e';
import type { AbilityName, AbilityScores, Alignment, FormationPresetId, HeroClassId, TraitId, UnitState, Vec2 } from '../sim/types';
import { TRAITS } from './traits';

export interface HeroTemplate {
  id: string;
  slotIndex: number;
  name: string;
  classId: HeroClassId;
  spriteKey: string;
  level: number;
  baseHp: number;
  baseAc: number;
  moveSpeed: number;
  attackReach: number;
  spellRange: number;
  actionInterval: number;
  abilities: AbilityScores;
  saveProficiencies: AbilityName[];
  alignment: Alignment;
  traitId: TraitId;
  background: string;
  spellSlots: Record<number, number>;
  knownActionIds: string[];
}

export const HERO_TEMPLATES: readonly HeroTemplate[] = [
  {
    id: 'hero_fighter',
    slotIndex: 0,
    name: 'Gareth',
    classId: 'fighter',
    spriteKey: 'fighter',
    level: 3,
    baseHp: 30,
    baseAc: 18,
    moveSpeed: 1.85,
    attackReach: 1.4,
    spellRange: 1.4,
    actionInterval: 4.3,
    abilities: { str: 16, dex: 12, con: 15, int: 10, wis: 11, cha: 10 },
    saveProficiencies: ['str', 'con'],
    alignment: { lawChaos: 'Lawful', goodEvil: 'Good', label: 'Lawful Good' },
    traitId: 'stalwart',
    background: 'Soldier',
    spellSlots: {},
    knownActionIds: ['fighter_longsword', 'fighter_second_wind', 'reaction_opportunity_attack'],
  },
  {
    id: 'hero_cleric',
    slotIndex: 1,
    name: 'Vespera',
    classId: 'cleric',
    spriteKey: 'cleric',
    level: 3,
    baseHp: 24,
    baseAc: 17,
    moveSpeed: 1.75,
    attackReach: 1.5,
    spellRange: 7.5,
    actionInterval: 4.6,
    abilities: { str: 14, dex: 10, con: 14, int: 10, wis: 16, cha: 12 },
    saveProficiencies: ['wis', 'cha'],
    alignment: { lawChaos: 'Chaotic', goodEvil: 'Good', label: 'Chaotic Good' },
    traitId: 'glory_hound',
    background: 'Acolyte',
    spellSlots: { 1: 4, 2: 2 },
    knownActionIds: [
      'cleric_cure_wounds',
      'cleric_healing_word',
      'cleric_spiritual_weapon',
      'cleric_sacred_flame',
      'cleric_bless',
    ],
  },
  {
    id: 'hero_rogue',
    slotIndex: 2,
    name: 'Lyra',
    classId: 'rogue',
    spriteKey: 'rogue',
    level: 3,
    baseHp: 22,
    baseAc: 16, // 12 studded + 4 DEX + 1 Neutral = 17, or 15 + 1 = 16; baseAc 15 + 1 Neutral = 16
    moveSpeed: 2.25,
    attackReach: 1.35,
    spellRange: 5.5,
    actionInterval: 3.7,
    abilities: { str: 10, dex: 18, con: 12, int: 12, wis: 11, cha: 13 },
    saveProficiencies: ['dex', 'int'],
    alignment: { lawChaos: 'Neutral', goodEvil: 'Neutral', label: 'True Neutral' },
    traitId: 'opportunist',
    background: 'Criminal',
    spellSlots: {},
    knownActionIds: [
      'rogue_shortsword',
      'rogue_thrown_dagger',
      'reaction_uncanny_dodge',
      'reaction_opportunity_attack',
    ],
  },
  {
    id: 'hero_wizard',
    slotIndex: 3,
    name: 'Zephyr',
    classId: 'wizard',
    spriteKey: 'wizard',
    level: 3,
    baseHp: 19,
    baseAc: 15, // +1 Neutral = 16 AC
    moveSpeed: 1.7,
    attackReach: 1.3,
    spellRange: 8.5,
    actionInterval: 4.5,
    abilities: { str: 8, dex: 14, con: 13, int: 17, wis: 12, cha: 10 },
    saveProficiencies: ['int', 'wis'],
    alignment: { lawChaos: 'Chaotic', goodEvil: 'Neutral', label: 'Chaotic Neutral' },
    traitId: 'trigger_happy',
    background: 'Sage',
    spellSlots: { 1: 4, 2: 3, 3: 2 },
    knownActionIds: [
      'wizard_fireball',
      'wizard_haste',
      'wizard_web',
      'wizard_fire_bolt',
      'reaction_shield',
    ],
  },
];

export const HERO_FORMATIONS: Record<FormationPresetId, Record<HeroClassId, Vec2>> = {
  '2f2b': {
    fighter: { x: 1.5, z: -0.9 },
    rogue: { x: 1.75, z: 1.05 },
    cleric: { x: 3.7, z: -1.0 },
    wizard: { x: 4.35, z: 1.05 },
  },
  '1t3b': {
    fighter: { x: 1.35, z: 0.0 },
    cleric: { x: 3.55, z: -1.45 },
    rogue: { x: 3.3, z: 0.1 },
    wizard: { x: 4.45, z: 1.45 },
  },
  spread: {
    fighter: { x: 1.7, z: -2.0 },
    rogue: { x: 2.0, z: 2.0 },
    cleric: { x: 4.1, z: -1.55 },
    wizard: { x: 4.8, z: 1.55 },
  },
  reset: {
    fighter: { x: 1.5, z: -0.9 },
    rogue: { x: 1.75, z: 1.05 },
    cleric: { x: 3.7, z: -1.0 },
    wizard: { x: 4.35, z: 1.05 },
  },
};

export function buildHeroUnit(template: HeroTemplate, formation: FormationPresetId = '2f2b'): UnitState {
  const pos = HERO_FORMATIONS[formation][template.classId];
  const ac = template.baseAc + getAlignmentAcBonus(template.alignment);
  return {
    id: template.id,
    name: template.name,
    team: 'hero',
    slotIndex: template.slotIndex,
    spriteKey: template.spriteKey,
    classId: template.classId,
    level: template.level,
    isBoss: false,
    isElite: false,
    pos: { x: pos.x, z: pos.z },
    facing: -1,
    hp: template.baseHp,
    maxHp: template.baseHp,
    ac,
    moveSpeed: template.moveSpeed,
    attackReach: template.attackReach,
    spellRange: template.spellRange,
    proficiencyBonus: proficiencyBonusForLevel(template.level),
    abilities: { ...template.abilities },
    saveProficiencies: [...template.saveProficiencies],
    alignment: { ...template.alignment },
    trait: { ...TRAITS[template.traitId] },
    background: template.background,
    initiativeRoll: 0,
    actionTimer: 0,
    actionInterval: template.actionInterval,
    reactionAvailable: true,
    reactionCooldown: 0,
    spellSlots: { ...template.spellSlots },
    maxSpellSlots: { ...template.spellSlots },
    knownActionIds: [...template.knownActionIds],
    concentratingOn: null,
    activeStatuses: [],
    isDowned: false,
    isDead: false,
    isStabilized: false,
    deathSaveSuccesses: 0,
    deathSaveFailures: 0,
    woundedStacks: 0,
    skipNextBonusAction: false,
    legendaryResistances: 0,
    maxLegendaryResistances: 0,
    legendaryTimer: 0,
    legendaryInterval: 0,
    phase2Triggered: false,
    currentTargetId: null,
    stats: {
      damageDealt: 0,
      healingDone: 0,
      damageMitigated: 0,
      spellsCast: 0,
      kills: 0,
      crits: 0,
      natOnes: 0,
    },
  };
}

export function createSandboxParty(formation: FormationPresetId = '2f2b'): UnitState[] {
  return HERO_TEMPLATES.map((t) => buildHeroUnit(t, formation));
}
