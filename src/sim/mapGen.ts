// Milestone 4: 3-Act Branching Dungeon Map Generator

export type MapNodeType =
  | 'combat'
  | 'elite'
  | 'chest'
  | 'outpost'
  | 'campfire'
  | 'event'
  | 'waystation'
  | 'boss';

export interface MapNode {
  id: string;
  act: 1 | 2 | 3;
  depth: number;
  lane: number;
  type: MapNodeType;
  nextIds: string[];
  encounterId?: string;
}

// TODO (Milestone 4): Implement branching 14-node per Act map generator with guaranteed Waystation (6), Pre-Boss Campfire (13), and Act Boss (14).
export const ACT_NAMES: Record<1 | 2 | 3, string> = {
  1: 'Act 1: The Shattered Borderlands',
  2: 'Act 2: The Sunken Catacombs',
  3: 'Act 3: The Obsidian Spire',
};
