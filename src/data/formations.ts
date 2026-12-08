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
    description: 'Fighter & Rogue hold the front; Cleric & Wizard support from behind.',
    positions: {
      fighter: { x: 14, y: -6 },
      rogue: { x: 14, y: 8 },
      cleric: { x: 34, y: -6 },
      wizard: { x: 40, y: 8 },
    },
  },
  '1T3B': {
    id: '1T3B',
    label: '1T / 3B',
    description: 'Fighter solo-anchors the center while the party forms a protective triangle.',
    positions: {
      fighter: { x: 12, y: 0 },
      cleric: { x: 34, y: -12 },
      rogue: { x: 32, y: 12 },
      wizard: { x: 42, y: 0 },
    },
  },
  SPREAD: {
    id: 'SPREAD',
    label: 'Spread',
    description: 'Wide lane coverage to minimize Fireball/Cone AoE and intercept flankers.',
    positions: {
      fighter: { x: 14, y: -20 },
      rogue: { x: 18, y: 20 },
      cleric: { x: 30, y: -4 },
      wizard: { x: 44, y: 10 },
    },
  },
};
