import type { Vec2, VisualKind } from '../sim/types.ts';

export type FormationId = '2F2B' | '1T3B' | 'SPREAD';

export interface FormationDef {
  id: FormationId;
  label: string;
  description: string;
  positions: Partial<Record<VisualKind, Vec2>>;
}

export const FORMATIONS: Record<FormationId, FormationDef> = {
  '2F2B': {
    id: '2F2B',
    label: '2F / 2B',
    description: 'Frontliners & Skirmishers hold the front; Supports & Casters operate from behind.',
    positions: {
      fighter: { x: 14, y: -6 },
      barbarian: { x: 14, y: -6 },
      paladin: { x: 14, y: -6 },
      rogue: { x: 14, y: 8 },
      monk: { x: 14, y: 8 },
      ranger: { x: 14, y: 8 },
      cleric: { x: 34, y: -6 },
      druid: { x: 34, y: -6 },
      bard: { x: 34, y: -6 },
      wizard: { x: 40, y: 8 },
      sorcerer: { x: 40, y: 8 },
      warlock: { x: 40, y: 8 },
    },
  },
  '1T3B': {
    id: '1T3B',
    label: '1T / 3B',
    description: 'Lead tank solo-anchors the center while the party forms a protective triangle.',
    positions: {
      fighter: { x: 12, y: 0 },
      barbarian: { x: 12, y: 0 },
      paladin: { x: 12, y: 0 },
      cleric: { x: 34, y: -12 },
      druid: { x: 34, y: -12 },
      bard: { x: 34, y: -12 },
      rogue: { x: 32, y: 12 },
      monk: { x: 32, y: 12 },
      ranger: { x: 32, y: 12 },
      wizard: { x: 42, y: 0 },
      sorcerer: { x: 42, y: 0 },
      warlock: { x: 42, y: 0 },
    },
  },
  SPREAD: {
    id: 'SPREAD',
    label: 'Spread',
    description: 'Wide lane coverage to minimize Fireball/Cone AoE and intercept flankers.',
    positions: {
      fighter: { x: 14, y: -20 },
      barbarian: { x: 14, y: -20 },
      paladin: { x: 14, y: -20 },
      rogue: { x: 18, y: 20 },
      monk: { x: 18, y: 20 },
      ranger: { x: 18, y: 20 },
      cleric: { x: 30, y: -4 },
      druid: { x: 30, y: -4 },
      bard: { x: 30, y: -4 },
      wizard: { x: 44, y: 10 },
      sorcerer: { x: 44, y: 10 },
      warlock: { x: 44, y: 10 },
    },
  },
};
