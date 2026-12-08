export type AdvantageState = 'normal' | 'advantage' | 'disadvantage';

export interface D20RollResult {
  d20: number;
  rawRolls: [number] | [number, number];
  modifier: number;
  total: number;
  isNat20: boolean;
  isNat1: boolean;
  advantageState: AdvantageState;
}

export interface DiceExprResult {
  expr: string;
  rolls: number[];
  modifier: number;
  total: number;
}

/**
 * Deterministic PRNG using Mulberry32 so combat simulations are reproducible by seed.
 */
export class SeededRng {
  private state: number;

  constructor(seed = 1337) {
    this.state = seed >>> 0 || 1;
  }

  getSeed(): number {
    return this.state;
  }

  setSeed(seed: number): void {
    this.state = seed >>> 0 || 1;
  }

  /**
   * Returns a floating-point number in [0, 1).
   */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * Returns an integer in [min, max] inclusive.
   */
  int(min: number, max: number): number {
    const lo = Math.ceil(Math.min(min, max));
    const hi = Math.floor(Math.max(min, max));
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new Error('Cannot pick from an empty array');
    }
    const idx = Math.floor(this.next() * items.length);
    const chosen = items[idx];
    if (chosen === undefined) {
      return items[0] as T;
    }
    return chosen;
  }
}

export function rollD20(
  rng: SeededRng,
  modifier = 0,
  advantageState: AdvantageState = 'normal',
): D20RollResult {
  const first = rng.int(1, 20);
  if (advantageState === 'normal') {
    return {
      d20: first,
      rawRolls: [first],
      modifier,
      total: first + modifier,
      isNat20: first === 20,
      isNat1: first === 1,
      advantageState,
    };
  }

  const second = rng.int(1, 20);
  const chosen = advantageState === 'advantage' ? Math.max(first, second) : Math.min(first, second);
  return {
    d20: chosen,
    rawRolls: [first, second],
    modifier,
    total: chosen + modifier,
    isNat20: chosen === 20,
    isNat1: chosen === 1,
    advantageState,
  };
}

/**
 * Parses and rolls standard dice expressions like "2d6+3", "8d6", "1d8-1", "d10", or "5".
 */
export function rollDice(rng: SeededRng, expr: string, doubleDice = false): DiceExprResult {
  const cleaned = expr.replace(/\s+/g, '').toLowerCase();
  const match = /^(\d*)d(\d+)([+-]\d+)?$/.exec(cleaned);
  if (!match) {
    const flat = Number.parseInt(cleaned, 10);
    const safeFlat = Number.isNaN(flat) ? 0 : flat;
    return {
      expr,
      rolls: [],
      modifier: safeFlat,
      total: safeFlat,
    };
  }

  const baseCount = match[1] ? Number.parseInt(match[1], 10) : 1;
  const sides = Math.max(1, Number.parseInt(match[2] ?? '6', 10));
  const modifier = match[3] ? Number.parseInt(match[3], 10) : 0;
  const count = Math.max(1, doubleDice ? baseCount * 2 : baseCount);

  const rolls: number[] = [];
  let sum = 0;
  for (let i = 0; i < count; i += 1) {
    const val = rng.int(1, sides);
    rolls.push(val);
    sum += val;
  }

  return {
    expr,
    rolls,
    modifier,
    total: sum + modifier,
  };
}

export function roll4d6DropLowest(rng: SeededRng): {
  total: number;
  rolls: [number, number, number, number];
  dropped: number;
} {
  const rolls: [number, number, number, number] = [
    rng.int(1, 6),
    rng.int(1, 6),
    rng.int(1, 6),
    rng.int(1, 6),
  ];
  let minVal = rolls[0];
  let sum = 0;
  for (const r of rolls) {
    sum += r;
    if (r < minVal) {
      minVal = r;
    }
  }
  return {
    total: sum - minVal,
    rolls,
    dropped: minVal,
  };
}
