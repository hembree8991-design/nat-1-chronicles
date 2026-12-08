import { proficiencyBonusForLevel } from '../sim/rules5e';
import type { AbilityName, AbilityScores, Alignment, EnemyArchetype, TraitId, UnitState, Vec2 } from '../sim/types';
import { TRAITS } from './traits';

export interface EnemyTemplate {
  key: string;
  name: string;
  spriteKey: string;
  archetype: EnemyArchetype;
  level: number;
  isBoss: boolean;
  isElite: boolean;
  maxHp: number;
  ac: number;
  moveSpeed: number;
  attackReach: number;
  spellRange: number;
  actionInterval: number;
  abilities: AbilityScores;
  saveProficiencies: AbilityName[];
  alignment: Alignment;
  traitId: TraitId;
  spellSlots: Record<number, number>;
  knownActionIds: string[];
  maxLegendaryResistances: number;
  legendaryInterval: number;
}

export const ENEMY_TEMPLATES: Record<string, EnemyTemplate> = {
  goblin_bruiser: {
    key: 'goblin_bruiser',
    name: 'Goblin Bruiser',
    spriteKey: 'goblin_bruiser',
    archetype: 'frontline_bruiser',
    level: 1,
    isBoss: false,
    isElite: false,
    maxHp: 14,
    ac: 14,
    moveSpeed: 1.95,
    attackReach: 1.35,
    spellRange: 1.35,
    actionInterval: 4.4,
    abilities: { str: 10, dex: 14, con: 11, int: 8, wis: 9, cha: 8 },
    saveProficiencies: ['dex'],
    alignment: { lawChaos: 'Chaotic', goodEvil: 'Evil', label: 'Chaotic Evil' },
    traitId: 'stalwart',
    spellSlots: {},
    knownActionIds: ['goblin_scimitar'],
    maxLegendaryResistances: 0,
    legendaryInterval: 0,
  },
  hobgoblin_captain: {
    key: 'hobgoblin_captain',
    name: 'Hobgoblin Captain',
    spriteKey: 'hobgoblin_captain',
    archetype: 'frontline_bruiser',
    level: 3,
    isBoss: false,
    isElite: true,
    maxHp: 28,
    ac: 16,
    moveSpeed: 1.85,
    attackReach: 1.45,
    spellRange: 1.45,
    actionInterval: 4.2,
    abilities: { str: 15, dex: 12, con: 14, int: 10, wis: 11, cha: 12 },
    saveProficiencies: ['str', 'con'],
    alignment: { lawChaos: 'Lawful', goodEvil: 'Evil', label: 'Lawful Evil' },
    traitId: 'stalwart',
    spellSlots: {},
    knownActionIds: ['hobgoblin_longsword'],
    maxLegendaryResistances: 0,
    legendaryInterval: 0,
  },
  goblin_archer: {
    key: 'goblin_archer',
    name: 'Goblin Archer',
    spriteKey: 'goblin_archer',
    archetype: 'backline_sniper',
    level: 1,
    isBoss: false,
    isElite: false,
    maxHp: 11,
    ac: 13,
    moveSpeed: 1.85,
    attackReach: 1.2,
    spellRange: 7.5,
    actionInterval: 4.1,
    abilities: { str: 8, dex: 15, con: 10, int: 9, wis: 10, cha: 8 },
    saveProficiencies: ['dex'],
    alignment: { lawChaos: 'Chaotic', goodEvil: 'Evil', label: 'Chaotic Evil' },
    traitId: 'opportunist',
    spellSlots: {},
    knownActionIds: ['goblin_shortbow'],
    maxLegendaryResistances: 0,
    legendaryInterval: 0,
  },
  goblin_shaman: {
    key: 'goblin_shaman',
    name: 'Goblin Shaman',
    spriteKey: 'goblin_shaman',
    archetype: 'support_shaman',
    level: 2,
    isBoss: false,
    isElite: false,
    maxHp: 14,
    ac: 12,
    moveSpeed: 1.7,
    attackReach: 1.2,
    spellRange: 6.5,
    actionInterval: 4.7,
    abilities: { str: 8, dex: 12, con: 11, int: 10, wis: 14, cha: 11 },
    saveProficiencies: ['wis'],
    alignment: { lawChaos: 'Chaotic', goodEvil: 'Evil', label: 'Chaotic Evil' },
    traitId: 'over_preparer',
    spellSlots: { 1: 3 },
    knownActionIds: ['shaman_bless', 'shaman_sacred_flame'],
    maxLegendaryResistances: 0,
    legendaryInterval: 0,
  },
  dire_wolf: {
    key: 'dire_wolf',
    name: 'Dire Wolf',
    spriteKey: 'dire_wolf',
    archetype: 'flanker_diver',
    level: 2,
    isBoss: false,
    isElite: false,
    maxHp: 22,
    ac: 14,
    moveSpeed: 2.45,
    attackReach: 1.4,
    spellRange: 1.4,
    actionInterval: 3.9,
    abilities: { str: 15, dex: 15, con: 14, int: 3, wis: 12, cha: 7 },
    saveProficiencies: ['dex'],
    alignment: { lawChaos: 'Neutral', goodEvil: 'Evil', label: 'Neutral Evil' },
    traitId: 'opportunist',
    spellSlots: {},
    knownActionIds: ['wolf_bite'],
    maxLegendaryResistances: 0,
    legendaryInterval: 0,
  },
  bugbear_chief: {
    key: 'bugbear_chief',
    name: 'Bugbear War-Chief',
    spriteKey: 'bugbear_chief',
    archetype: 'boss_juggernaut',
    level: 4,
    isBoss: true,
    isElite: true,
    maxHp: 82,
    ac: 16,
    moveSpeed: 1.75,
    attackReach: 1.65,
    spellRange: 2.8,
    actionInterval: 4.4,
    abilities: { str: 18, dex: 13, con: 16, int: 9, wis: 11, cha: 11 },
    saveProficiencies: ['str', 'con'],
    alignment: { lawChaos: 'Chaotic', goodEvil: 'Evil', label: 'Chaotic Evil' },
    traitId: 'glory_hound',
    spellSlots: {},
    knownActionIds: ['bugbear_morningstar', 'bugbear_cleave'],
    maxLegendaryResistances: 1,
    legendaryInterval: 12,
  },
};

export function buildEnemyUnit(
  templateKey: string,
  instanceId: string,
  displayName: string,
  pos: Vec2,
): UnitState {
  const tpl = ENEMY_TEMPLATES[templateKey];
  if (!tpl) {
    throw new Error(`Unknown enemy template: ${templateKey}`);
  }
  return {
    id: instanceId,
    name: displayName,
    team: 'enemy',
    slotIndex: -1,
    spriteKey: tpl.spriteKey,
    archetype: tpl.archetype,
    level: tpl.level,
    isBoss: tpl.isBoss,
    isElite: tpl.isElite,
    pos: { x: pos.x, z: pos.z },
    facing: 1,
    hp: tpl.maxHp,
    maxHp: tpl.maxHp,
    ac: tpl.ac,
    moveSpeed: tpl.moveSpeed,
    attackReach: tpl.attackReach,
    spellRange: tpl.spellRange,
    proficiencyBonus: proficiencyBonusForLevel(tpl.level),
    abilities: { ...tpl.abilities },
    saveProficiencies: [...tpl.saveProficiencies],
    alignment: { ...tpl.alignment },
    trait: { ...TRAITS[tpl.traitId] },
    initiativeRoll: 0,
    actionTimer: 0,
    actionInterval: tpl.actionInterval,
    reactionAvailable: true,
    reactionCooldown: 0,
    spellSlots: { ...tpl.spellSlots },
    maxSpellSlots: { ...tpl.spellSlots },
    knownActionIds: [...tpl.knownActionIds],
    concentratingOn: null,
    activeStatuses: [],
    isDowned: false,
    isDead: false,
    isStabilized: false,
    deathSaveSuccesses: 0,
    deathSaveFailures: 0,
    woundedStacks: 0,
    skipNextBonusAction: false,
    legendaryResistances: tpl.maxLegendaryResistances,
    maxLegendaryResistances: tpl.maxLegendaryResistances,
    legendaryTimer: 0,
    legendaryInterval: tpl.legendaryInterval,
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
