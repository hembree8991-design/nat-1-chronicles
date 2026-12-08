import { ACT1_EVENTS } from '../data/events.ts';
import { SeededRng } from './dice.ts';
import type { EncounterId } from './types.ts';

export type MapNodeType =
  | 'combat'
  | 'elite'
  | 'outpost'
  | 'campfire'
  | 'event'
  | 'boss';

export interface MapNode {
  id: string;
  act: 1 | 2 | 3;
  rank: number; // 1..9
  lane: number; // 0 (top), 1 (mid), 2 (bottom)
  type: MapNodeType;
  label: string;
  subtitle: string;
  nextIds: string[];
  encounterId?: EncounterId;
  eventId?: string;
}

export interface ActMapState {
  act: 1 | 2 | 3;
  seed: number;
  nodes: MapNode[];
  currentNodeId: string | null;
  visitedNodeIds: string[];
  bossDefeated: boolean;
}

export const ACT_NAMES: Record<1 | 2 | 3, string> = {
  1: 'Act 1: The Shattered Borderlands',
  2: 'Act 2: The Sunken Catacombs',
  3: 'Act 3: The Obsidian Spire',
};

/**
 * Generates a deterministic 9-Rank branching Act 1 map:
 * - Rank 1: Easy Opener #1 (wave1) — 2 entry paths
 * - Rank 2: Easy Opener #2 (wave2) — 2 gentle paths
 * - Rank 3: Branching (Combat / Event / Outpost) — 3 lanes
 * - Rank 4: GUARANTEED CAMPFIRE #1 across ALL lanes (Mid-Act)
 * - Rank 5: Branching (Combat / Event / Elite) — 3 lanes
 * - Rank 6: Branching (Outpost / Event / Combat) — 3 lanes
 * - Rank 7: Branching (Elite / Combat / Event) — 3 lanes
 * - Rank 8: GUARANTEED CAMPFIRE #2 across ALL lanes (Pre-Boss)
 * - Rank 9: Act 1 Boss (Bugbear War-Chief)
 *
 * Every path from Rank 1 to Rank 9 visits EXACTLY 2 Campfires (Rank 4 & Rank 8).
 */
export function generateAct1Map(seed: number): ActMapState {
  const rng = new SeededRng(seed ^ 0x51a7);
  const eventPool = [...ACT1_EVENTS];
  for (let i = eventPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng.chance() * (i + 1));
    [eventPool[i], eventPool[j]] = [eventPool[j], eventPool[i]];
  }
  let eventCursor = 0;
  const nextEventId = () => {
    const ev = eventPool[eventCursor % eventPool.length];
    eventCursor++;
    return ev.id;
  };

  const shuffle = <T>(arr: T[]): T[] => {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng.chance() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  const nodes: MapNode[] = [];
  const byRank = new Map<number, MapNode[]>();

  const pushNode = (node: MapNode) => {
    nodes.push(node);
    const list = byRank.get(node.rank) ?? [];
    list.push(node);
    byRank.set(node.rank, list);
  };

  // Rank 1: Single opening crossroads or 2 light Wave 1 entry lanes -> let's give 2 clear Wave 1 opener trails
  pushNode({
    id: 'r1_l0',
    act: 1,
    rank: 1,
    lane: 0,
    type: 'combat',
    label: 'Borderland Scouts',
    subtitle: 'Wave 1 Opener · 3 Light Foes',
    nextIds: ['r2_l0', 'r2_l2'],
    encounterId: 'wave1',
  });
  pushNode({
    id: 'r1_l2',
    act: 1,
    rank: 1,
    lane: 2,
    type: 'combat',
    label: 'Old Mill Outriders',
    subtitle: 'Wave 1 Opener · 3 Light Foes',
    nextIds: ['r2_l0', 'r2_l2'],
    encounterId: 'wave1',
  });

  // Rank 2: Easy Opener #2 (wave2)
  pushNode({
    id: 'r2_l0',
    act: 1,
    rank: 2,
    lane: 0,
    type: 'combat',
    label: 'North Trail Raiders',
    subtitle: 'Wave 2 Opener · Light Raiders',
    nextIds: ['r3_l0', 'r3_l1'],
    encounterId: 'wave2',
  });
  pushNode({
    id: 'r2_l2',
    act: 1,
    rank: 2,
    lane: 2,
    type: 'combat',
    label: 'South Watch Raiders',
    subtitle: 'Wave 2 Opener · Light Raiders',
    nextIds: ['r3_l1', 'r3_l2'],
    encounterId: 'wave2',
  });

  // Rank 3: Combat / Event / Skirmish (3 lanes shuffled)
  const r3Specs = shuffle<Array<{ type: MapNodeType; enc?: EncounterId }>[number]>([
    { type: 'combat', enc: 'goblin_patrol' },
    { type: 'event' },
    { type: 'combat', enc: 'goblin_patrol' },
  ]);
  r3Specs.forEach((spec, lane) => {
    pushNode(makeBranchNode(3, lane, spec.type, spec.enc, nextEventId));
  });

  // Rank 4: GUARANTEED TOWN SANCTUARY #1 across ALL 3 lanes
  for (let lane = 0; lane < 3; lane++) {
    pushNode({
      id: `r4_l${lane}`,
      act: 1,
      rank: 4,
      lane,
      type: 'campfire',
      label: 'Borderland Town',
      subtitle: 'Long Rest, Level-Up, Tavern Recruiting & Outpost Services',
      nextIds: [],
    });
  }

  // Rank 5: Combat / Event / Elite (3 lanes shuffled)
  const r5Specs = shuffle<Array<{ type: MapNodeType; enc?: EncounterId }>[number]>([
    { type: 'combat', enc: 'goblin_patrol' },
    { type: 'event' },
    { type: 'elite', enc: 'elite_pack' },
  ]);
  r5Specs.forEach((spec, lane) => {
    pushNode(makeBranchNode(5, lane, spec.type, spec.enc, nextEventId));
  });

  // Rank 6: Combat / Event / Skirmish (3 lanes shuffled)
  const r6Specs = shuffle<Array<{ type: MapNodeType; enc?: EncounterId }>[number]>([
    { type: 'combat', enc: 'goblin_patrol' },
    { type: 'event' },
    { type: 'combat', enc: 'skirmish' },
  ]);
  r6Specs.forEach((spec, lane) => {
    pushNode(makeBranchNode(6, lane, spec.type, spec.enc, nextEventId));
  });

  // Rank 7: Elite / Combat / Event (3 lanes shuffled)
  const r7Specs = shuffle<Array<{ type: MapNodeType; enc?: EncounterId }>[number]>([
    { type: 'elite', enc: 'elite_pack' },
    { type: 'combat', enc: 'skirmish' },
    { type: 'event' },
  ]);
  r7Specs.forEach((spec, lane) => {
    pushNode(makeBranchNode(7, lane, spec.type, spec.enc, nextEventId));
  });

  // Rank 8: GUARANTEED TOWN SANCTUARY #2 across ALL 3 lanes (Pre-Boss)
  for (let lane = 0; lane < 3; lane++) {
    pushNode({
      id: `r8_l${lane}`,
      act: 1,
      rank: 8,
      lane,
      type: 'campfire',
      label: 'Borderland Town',
      subtitle: 'Final Long Rest, Level-Up, Recruiting & Outpost Services',
      nextIds: ['r9_boss'],
    });
  }

  // Rank 9: Act 1 Boss
  pushNode({
    id: 'r9_boss',
    act: 1,
    rank: 9,
    lane: 1,
    type: 'boss',
    label: 'Bugbear War-Chief',
    subtitle: 'Act 1 Boss · Shattered Citadel',
    nextIds: [],
    encounterId: 'miniboss',
  });

  // Connect ranks 3->4->5->6->7->8 cleanly without ugly line crossings
  const connect3to3 = (fromRank: number, toRank: number) => {
    const fromNodes = byRank.get(fromRank) ?? [];
    for (const fn of fromNodes) {
      const targets = new Set<string>();
      targets.add(`r${toRank}_l${fn.lane}`);
      if (fn.lane === 0 && rng.chance() < 0.7) targets.add(`r${toRank}_l1`);
      if (fn.lane === 1) {
        targets.add(`r${toRank}_l0`);
        targets.add(`r${toRank}_l2`);
      }
      if (fn.lane === 2 && rng.chance() < 0.7) targets.add(`r${toRank}_l1`);
      fn.nextIds = Array.from(targets);
    }
  };

  connect3to3(3, 4);
  connect3to3(4, 5);
  connect3to3(5, 6);
  connect3to3(6, 7);
  connect3to3(7, 8);

  return {
    act: 1,
    seed,
    nodes,
    currentNodeId: null,
    visitedNodeIds: [],
    bossDefeated: false,
  };
}

function makeBranchNode(
  rank: number,
  lane: number,
  type: MapNodeType,
  enc: EncounterId | undefined,
  nextEventId: () => string,
): MapNode {
  const id = `r${rank}_l${lane}`;
  if (type === 'event') {
    return {
      id,
      act: 1,
      rank,
      lane,
      type: 'event',
      label: 'Mystery Event',
      subtitle: 'D&D Skill Check & Choices',
      nextIds: [],
      eventId: nextEventId(),
    };
  }
  if (type === 'outpost') {
    return {
      id,
      act: 1,
      rank,
      lane,
      type: 'outpost',
      label: 'Guild Outpost',
      subtitle: 'Mercenaries, Gear & Services',
      nextIds: [],
    };
  }
  if (type === 'elite') {
    return {
      id,
      act: 1,
      rank,
      lane,
      type: 'elite',
      label: 'Ironfang Elite',
      subtitle: 'Tough Clash · Guaranteed Relic Gear',
      nextIds: [],
      encounterId: enc ?? 'elite_pack',
    };
  }
  return {
    id,
    act: 1,
    rank,
    lane,
    type: 'combat',
    label: enc === 'skirmish' ? 'Goblin Warband' : 'Borderland Patrol',
    subtitle: 'Standard Encounter · Gold & XP',
    nextIds: [],
    encounterId: enc ?? 'goblin_patrol',
  };
}

export function getMapNode(map: ActMapState, id: string | null): MapNode | null {
  if (!id) return null;
  return map.nodes.find((n) => n.id === id) ?? null;
}

export function getReachableNodeIds(map: ActMapState): string[] {
  if (map.bossDefeated) return [];
  if (!map.currentNodeId) {
    return map.nodes.filter((n) => n.rank === 1).map((n) => n.id);
  }
  const cur = getMapNode(map, map.currentNodeId);
  return cur ? [...cur.nextIds] : [];
}

/**
 * Verifies that every path from any Rank 1 node to the Rank 9 Boss passes through
 * the exact guaranteed count of Campfires (2).
 */
export function verifyAct1CampfireInvariant(map: ActMapState): { ok: boolean; minCampfires: number; maxCampfires: number } {
  const startNodes = map.nodes.filter((n) => n.rank === 1);
  let minC = Infinity;
  let maxC = -Infinity;

  const dfs = (nodeId: string, campCount: number) => {
    const node = getMapNode(map, nodeId);
    if (!node) return;
    const nextCount = campCount + (node.type === 'campfire' ? 1 : 0);
    if (node.nextIds.length === 0) {
      minC = Math.min(minC, nextCount);
      maxC = Math.max(maxC, nextCount);
      return;
    }
    for (const nid of node.nextIds) {
      dfs(nid, nextCount);
    }
  };

  for (const s of startNodes) {
    dfs(s.id, 0);
  }

  return { ok: minC === 2 && maxC === 2, minCampfires: minC, maxCampfires: maxC };
}
