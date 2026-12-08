import type { AbilityScore } from '../sim/types.ts';
import type { ProficiencyId } from './items.ts';

export type RaceId =
  | 'human'
  | 'hill_dwarf'
  | 'mountain_dwarf'
  | 'wood_elf'
  | 'high_elf'
  | 'halfling'
  | 'half_orc'
  | 'tiefling';

export interface RaceDef {
  id: RaceId;
  name: string;
  speedFt: number;
  statBonuses: Partial<Record<AbilityScore, number>>;
  bonusHpPerLevel: number;
  bonusProfs: ProficiencyId[];
  racialCantripId?: string;
  summary: string;
}

export const RACES: Record<RaceId, RaceDef> = {
  human: {
    id: 'human',
    name: 'Human',
    speedFt: 30,
    statBonuses: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 },
    bonusHpPerLevel: 0,
    bonusProfs: [],
    summary: '+1 to all Ability Scores.',
  },
  hill_dwarf: {
    id: 'hill_dwarf',
    name: 'Hill Dwarf',
    speedFt: 25,
    statBonuses: { con: 2, wis: 1 },
    bonusHpPerLevel: 1,
    bonusProfs: [],
    summary: '+2 CON, +1 WIS, +1 Max HP per level.',
  },
  mountain_dwarf: {
    id: 'mountain_dwarf',
    name: 'Mountain Dwarf',
    speedFt: 25,
    statBonuses: { str: 2, con: 2 },
    bonusHpPerLevel: 0,
    bonusProfs: ['medium_armor'],
    summary: '+2 STR, +2 CON, native Medium Armor proficiency.',
  },
  wood_elf: {
    id: 'wood_elf',
    name: 'Wood Elf',
    speedFt: 35,
    statBonuses: { dex: 2, wis: 1 },
    bonusHpPerLevel: 0,
    bonusProfs: [],
    summary: '+2 DEX, +1 WIS, 35 ft speed.',
  },
  high_elf: {
    id: 'high_elf',
    name: 'High Elf',
    speedFt: 30,
    statBonuses: { dex: 2, int: 1 },
    bonusHpPerLevel: 0,
    bonusProfs: [],
    racialCantripId: 'fire_bolt',
    summary: '+2 DEX, +1 INT, Racial Cantrip: Fire Bolt.',
  },
  halfling: {
    id: 'halfling',
    name: 'Lightfoot Halfling',
    speedFt: 25,
    statBonuses: { dex: 2, cha: 1 },
    bonusHpPerLevel: 0,
    bonusProfs: [],
    summary: '+2 DEX, +1 CHA.',
  },
  half_orc: {
    id: 'half_orc',
    name: 'Half-Orc',
    speedFt: 30,
    statBonuses: { str: 2, con: 1 },
    bonusHpPerLevel: 0,
    bonusProfs: ['martial_weapons'],
    summary: '+2 STR, +1 CON, Martial Weapons proficiency.',
  },
  tiefling: {
    id: 'tiefling',
    name: 'Tiefling',
    speedFt: 30,
    statBonuses: { cha: 2, int: 1 },
    bonusHpPerLevel: 0,
    bonusProfs: [],
    summary: '+2 CHA, +1 INT.',
  },
};

export const RACE_LIST: RaceDef[] = Object.values(RACES);
