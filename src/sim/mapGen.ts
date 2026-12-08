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
  rank: number; // 1..10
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
  1: 'Act 1: The Shattered Borderlands (Lvl 3 → 6)',
  2: 'Act 2: The Sunken Catacombs (Lvl 6 → 9)',
  3: 'Act 3: The Obsidian Spire (Lvl 9 → 12)',
};

const ACT_BOSS_META: Record<1 | 2 | 3, { label: string; subtitle: string; enc: EncounterId }> = {
  1: { label: 'Bugbear War-Chief', subtitle: 'Act 1 Boss · Shattered Citadel', enc: 'miniboss' },
  2: { label: 'Ossuary Dread-Chief', subtitle: 'Act 2 Boss · Sunken Sepulcher', enc: 'act2_boss' },
  3: { label: 'Obsidian Arch-Warlord', subtitle: 'Final Act 3 Boss · Unlocks Endless Mode', enc: 'act3_boss' },
};

const ACT_TIER_ENC: Record<1 | 2 | 3, { opener1: EncounterId; opener2: EncounterId; std: EncounterId; stdAlt: EncounterId; elite: EncounterId }> = {
  1: { opener1: 'wave1', opener2: 'wave2', std: 'goblin_patrol', stdAlt: 'skirmish', elite: 'elite_pack' },
  2: { opener1: 'act2_skirmish', opener2: 'act2_skirmish', std: 'act2_skirmish', stdAlt: 'act2_skirmish', elite: 'act2_elite' },
  3: { opener1: 'act3_skirmish', opener2: 'act3_skirmish', std: 'act3_skirmish', stdAlt: 'act3_skirmish', elite: 'act3_elite' },
};

/**
 * Generates a deterministic 10-Rank branching Act map (Acts 1, 2, or 3):
 * - Ranks 3, 6, and 9 are GUARANTEED unified Rest/Town Waystations across ALL lanes
 *   (3 Rest/Town stops per Act = 9 total across Acts 1-3, advancing Level 3 -> 12!).
 * - Zero standalone Outpost nodes (Tavern & Outfitter live inside every Town stop).
 * - Rank 10 is the Act Boss.
 */
export function generateActMap(act: 1 | 2 | 3, seed: number): ActMapState {
  const rng = new SeededRng(seed ^ (0x51a7 * act));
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

  const encs = ACT_TIER_ENC[act];
  const nodes: MapNode[] = [];
  const byRank = new Map<number, MapNode[]>();

  const pushNode = (node: MapNode) => {
    nodes.push(node);
    const list = byRank.get(node.rank) ?? [];
    list.push(node);
    byRank.set(node.rank, list);
  };

  // Rank 1: Act Opener #1 (2 entry lanes)
  pushNode({
    id: `a${act}_r1_l0`,
    act,
    rank: 1,
    lane: 0,
    type: 'combat',
    label: act === 1 ? 'Borderland Scouts' : act === 2 ? 'Catacomb Vanguard' : 'Spire Outer Watch',
    subtitle: act === 1 ? 'Opener I · Gentle Entry' : `Act ${act} Standard Tier`,
    nextIds: [`a${act}_r2_l0`, `a${act}_r2_l2`],
    encounterId: encs.opener1,
  });
  pushNode({
    id: `a${act}_r1_l2`,
    act,
    rank: 1,
    lane: 2,
    type: 'combat',
    label: act === 1 ? 'Old Mill Outriders' : act === 2 ? 'Sunken Causeway' : 'Obsidian Approach',
    subtitle: act === 1 ? 'Opener I · Gentle Entry' : `Act ${act} Standard Tier`,
    nextIds: [`a${act}_r2_l0`, `a${act}_r2_l2`],
    encounterId: encs.opener1,
  });

  // Rank 2: Act Opener #2 (2 lanes -> connects into Rank 3 Town Sanctuary #1)
  pushNode({
    id: `a${act}_r2_l0`,
    act,
    rank: 2,
    lane: 0,
    type: 'combat',
    label: act === 1 ? 'North Trail Raiders' : act === 2 ? 'Crypt Reavers' : 'Spire Phalanx',
    subtitle: act === 1 ? 'Opener II · Light Raiders' : `Act ${act} Standard Tier`,
    nextIds: [`a${act}_r3_l0`, `a${act}_r3_l1`],
    encounterId: encs.opener2,
  });
  pushNode({
    id: `a${act}_r2_l2`,
    act,
    rank: 2,
    lane: 2,
    type: 'combat',
    label: act === 1 ? 'South Watch Raiders' : act === 2 ? 'Vault Stalkers' : 'Ash Garrison',
    subtitle: act === 1 ? 'Opener II · Light Raiders' : `Act ${act} Standard Tier`,
    nextIds: [`a${act}_r3_l1`, `a${act}_r3_l2`],
    encounterId: encs.opener2,
  });

  // Rank 3: GUARANTEED REST / TOWN HUB #1 across ALL 3 lanes (+1 Level -> L4 / L7 / L10)
  for (let lane = 0; lane < 3; lane++) {
    pushNode({
      id: `a${act}_r3_l${lane}`,
      act,
      rank: 3,
      lane,
      type: 'campfire',
      label: `Town Waystation I (Act ${act})`,
      subtitle: 'Long Rest (+1 Level), Interactive Level-Up Folio, Tavern & Armory',
      nextIds: [],
    });
  }

  // Rank 4: Standard / Event / Standard
  shuffle<Array<{ type: MapNodeType; enc?: EncounterId }>[number]>([
    { type: 'combat', enc: encs.std },
    { type: 'event' },
    { type: 'combat', enc: encs.stdAlt },
  ]).forEach((spec, lane) => {
    pushNode(makeBranchNode(act, 4, lane, spec.type, spec.enc, nextEventId));
  });

  // Rank 5: Standard / Elite / Event
  shuffle<Array<{ type: MapNodeType; enc?: EncounterId }>[number]>([
    { type: 'combat', enc: encs.std },
    { type: 'elite', enc: encs.elite },
    { type: 'event' },
  ]).forEach((spec, lane) => {
    pushNode(makeBranchNode(act, 5, lane, spec.type, spec.enc, nextEventId));
  });

  // Rank 6: GUARANTEED REST / TOWN HUB #2 across ALL 3 lanes (+1 Level -> L5 / L8 / L11)
  for (let lane = 0; lane < 3; lane++) {
    pushNode({
      id: `a${act}_r6_l${lane}`,
      act,
      rank: 6,
      lane,
      type: 'campfire',
      label: `Town Waystation II (Act ${act})`,
      subtitle: 'Long Rest (+1 Level), Interactive Level-Up Folio, Tavern & Armory',
      nextIds: [],
    });
  }

  // Rank 7: Standard / Event / Elite
  shuffle<Array<{ type: MapNodeType; enc?: EncounterId }>[number]>([
    { type: 'combat', enc: encs.stdAlt },
    { type: 'event' },
    { type: 'elite', enc: encs.elite },
  ]).forEach((spec, lane) => {
    pushNode(makeBranchNode(act, 7, lane, spec.type, spec.enc, nextEventId));
  });

  // Rank 8: Elite / Standard / Event
  shuffle<Array<{ type: MapNodeType; enc?: EncounterId }>[number]>([
    { type: 'elite', enc: encs.elite },
    { type: 'combat', enc: encs.stdAlt },
    { type: 'event' },
  ]).forEach((spec, lane) => {
    pushNode(makeBranchNode(act, 8, lane, spec.type, spec.enc, nextEventId));
  });

  // Rank 9: GUARANTEED REST / TOWN HUB #3 across ALL 3 lanes (+1 Level -> L6 / L9 / L12)
  const bossId = `a${act}_r10_boss`;
  for (let lane = 0; lane < 3; lane++) {
    pushNode({
      id: `a${act}_r9_l${lane}`,
      act,
      rank: 9,
      lane,
      type: 'campfire',
      label: `Pre-Boss Town Sanctuary (Act ${act})`,
      subtitle: 'Final Long Rest (+1 Level), Tavern & Outfitter Before Act Boss',
      nextIds: [bossId],
    });
  }

  // Rank 10: Act Boss
  const bMeta = ACT_BOSS_META[act];
  pushNode({
    id: bossId,
    act,
    rank: 10,
    lane: 1,
    type: 'boss',
    label: bMeta.label,
    subtitle: bMeta.subtitle,
    nextIds: [],
    encounterId: bMeta.enc,
  });

  const connect3to3 = (fromRank: number, toRank: number) => {
    const fromNodes = byRank.get(fromRank) ?? [];
    for (const fn of fromNodes) {
      const targets = new Set<string>();
      targets.add(`a${act}_r${toRank}_l${fn.lane}`);
      if (fn.lane === 0 && rng.chance() < 0.7) targets.add(`a${act}_r${toRank}_l1`);
      if (fn.lane === 1) {
        targets.add(`a${act}_r${toRank}_l0`);
        targets.add(`a${act}_r${toRank}_l2`);
      }
      if (fn.lane === 2 && rng.chance() < 0.7) targets.add(`a${act}_r${toRank}_l1`);
      fn.nextIds = Array.from(targets);
    }
  };

  connect3to3(3, 4);
  connect3to3(4, 5);
  connect3to3(5, 6);
  connect3to3(6, 7);
  connect3to3(7, 8);
  connect3to3(8, 9);

  return {
    act,
    seed,
    nodes,
    currentNodeId: null,
    visitedNodeIds: [],
    bossDefeated: false,
  };
}

export function generateAct1Map(seed: number): ActMapState {
  return generateActMap(1, seed);
}

function makeBranchNode(
  act: 1 | 2 | 3,
  rank: number,
  lane: number,
  type: MapNodeType,
  enc: EncounterId | undefined,
  nextEventId: () => string,
): MapNode {
  const id = `a${act}_r${rank}_l${lane}`;
  if (type === 'event') {
    return {
      id,
      act,
      rank,
      lane,
      type: 'event',
      label: 'Mystery Event',
      subtitle: 'D&D Skill Check & Choices',
      nextIds: [],
      eventId: nextEventId(),
    };
  }
  if (type === 'elite') {
    return {
      id,
      act,
      rank,
      lane,
      type: 'elite',
      label: act === 1 ? 'Ironfang Elite' : act === 2 ? 'Sepulcher Wardens' : 'Crownbreaker Guard',
      subtitle: 'Elite Clash · Guaranteed Magic Gear',
      nextIds: [],
      encounterId: enc ?? 'elite_pack',
    };
  }
  return {
    id,
    act,
    rank,
    lane,
    type: 'combat',
    label:
      act === 1
        ? enc === 'skirmish'
          ? 'Goblin Warband'
          : 'Borderland Patrol'
        : act === 2
          ? 'Crypt Vanguard'
          : 'Spire Garrison',
    subtitle: `Act ${act} Standard Tier · Gold & XP`,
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

/** Verifies every path from Rank 1 to Rank 10 Boss visits exact 3 Rest/Town hubs per Act. */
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

  return { ok: minC === 3 && maxC === 3, minCampfires: minC, maxCampfires: maxC };
}
