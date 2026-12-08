import { AdvantageState, D20RollResult, SeededRng, rollD20, rollDice } from './dice';
import type { AbilityName, Alignment, UnitState } from './types';

export function abilityMod(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function proficiencyBonusForLevel(level: number): number {
  return 2 + Math.floor((Math.max(1, level) - 1) / 4);
}

export function hasStatus(unit: UnitState, statusId: UnitState['activeStatuses'][number]['id']): boolean {
  return unit.activeStatuses.some((s) => s.id === statusId);
}

/**
 * Alignment tertiary perks:
 * - Lawful: +1 Saving Throws & tighter AI decision variance
 * - Chaotic: +1 Initiative & wider crit/damage variance
 * - Good: +10% healing received & +1 Death Saves
 * - Evil: +1 damage vs targets < 50% HP
 * - Neutral: +1 AC (applied at character creation into base AC)
 */
export function getAlignmentAcBonus(alignment: Alignment): number {
  return alignment.lawChaos === 'Neutral' || alignment.goodEvil === 'Neutral' ? 1 : 0;
}

export function getInitiativeModifier(unit: UnitState): number {
  const dexMod = abilityMod(unit.abilities.dex);
  const chaoticBonus = unit.alignment.lawChaos === 'Chaotic' ? 1 : 0;
  return dexMod + chaoticBonus;
}

export function getEffectiveAc(unit: UnitState): number {
  let ac = unit.ac;
  if (hasStatus(unit, 'shielded')) {
    ac += 5;
  }
  if (hasStatus(unit, 'hasted')) {
    ac += 2;
  }
  return ac;
}

export function getSavingThrowModifier(unit: UnitState, ability: AbilityName): number {
  const base = abilityMod(unit.abilities[ability]);
  const prof = unit.saveProficiencies.includes(ability) ? unit.proficiencyBonus : 0;
  const lawfulBonus = unit.alignment.lawChaos === 'Lawful' ? 1 : 0;
  return base + prof + lawfulBonus;
}

export function combineAdvantage(hasAdvantage: boolean, hasDisadvantage: boolean): AdvantageState {
  if (hasAdvantage && hasDisadvantage) {
    return 'normal';
  }
  if (hasAdvantage) {
    return 'advantage';
  }
  if (hasDisadvantage) {
    return 'disadvantage';
  }
  return 'normal';
}

export function getAttackAdvantageState(attacker: UnitState, target: UnitState): AdvantageState {
  const attackerDisadvantage = hasStatus(attacker, 'webbed');
  const attackerAdvantage = hasStatus(target, 'webbed') || target.isDowned;
  const targetDodging = hasStatus(target, 'dodging');
  return combineAdvantage(attackerAdvantage, attackerDisadvantage || targetDodging);
}

export function getSaveAdvantageState(unit: UnitState, ability: AbilityName): AdvantageState {
  if (ability === 'dex') {
    const hasAdv = hasStatus(unit, 'hasted');
    const hasDis = hasStatus(unit, 'webbed');
    return combineAdvantage(hasAdv, hasDis);
  }
  return 'normal';
}

export function resolveAttackRoll(
  rng: SeededRng,
  attacker: UnitState,
  target: UnitState,
  attackAbility: AbilityName,
  forceAdvantage = false,
): {
  roll: D20RollResult;
  targetAc: number;
  hit: boolean;
  isCrit: boolean;
  isNatOne: boolean;
} {
  const baseMod = abilityMod(attacker.abilities[attackAbility]) + attacker.proficiencyBonus;
  const blessBonus = hasStatus(attacker, 'blessed') ? rng.int(1, 4) : 0;
  const phase2Bonus = attacker.isBoss && attacker.phase2Triggered ? 1 : 0;
  const totalMod = baseMod + blessBonus + phase2Bonus;

  const baseState = getAttackAdvantageState(attacker, target);
  const finalState: AdvantageState = forceAdvantage
    ? baseState === 'disadvantage'
      ? 'normal'
      : 'advantage'
    : baseState;

  const roll = rollD20(rng, totalMod, finalState);
  const targetAc = getEffectiveAc(target);
  const isCrit = roll.isNat20;
  const isNatOne = roll.isNat1;
  const hit = !isNatOne && (isCrit || roll.total >= targetAc);

  return {
    roll,
    targetAc,
    hit,
    isCrit,
    isNatOne,
  };
}

export function resolveSavingThrow(
  rng: SeededRng,
  unit: UnitState,
  ability: AbilityName,
  dc: number,
): {
  roll: D20RollResult;
  dc: number;
  success: boolean;
} {
  const mod = getSavingThrowModifier(unit, ability);
  const blessBonus = hasStatus(unit, 'blessed') ? rng.int(1, 4) : 0;
  const advState = getSaveAdvantageState(unit, ability);
  const roll = rollD20(rng, mod + blessBonus, advState);
  return {
    roll,
    dc,
    success: roll.total >= dc,
  };
}

export function rollActionDamage(
  rng: SeededRng,
  attacker: UnitState,
  target: UnitState,
  damageDice: string,
  options: {
    isCrit?: boolean;
    sneakAttackDice?: string;
    suddenDeathStacks?: number;
  } = {},
): number {
  const isCrit = Boolean(options.isCrit);
  const baseRoll = rollDice(rng, damageDice, isCrit);
  let total = baseRoll.total;

  if (options.sneakAttackDice) {
    total += rollDice(rng, options.sneakAttackDice, isCrit).total;
  }

  // Chaotic alignment: wider crit & damage variance
  if (attacker.alignment.lawChaos === 'Chaotic') {
    if (isCrit) {
      total += rng.int(2, 5);
    } else {
      total += rng.int(-1, 2);
    }
  }

  // Evil alignment: +1 bonus damage vs targets under 50% HP
  if (attacker.alignment.goodEvil === 'Evil' && target.hp < target.maxHp * 0.5) {
    total += 1;
  }

  // Boss Phase 2 enrage bonus damage
  if (attacker.isBoss && attacker.phase2Triggered) {
    total = Math.round(total * 1.25);
  }

  // Sudden Death fatigue (+25% damage per stack)
  const stacks = options.suddenDeathStacks ?? 0;
  if (stacks > 0) {
    total = Math.round(total * (1 + 0.25 * stacks));
  }

  return Math.max(1, total);
}

export function getConcentrationDc(damage: number): number {
  return Math.max(10, Math.floor(damage / 2));
}

export function resolveConcentrationSave(
  rng: SeededRng,
  unit: UnitState,
  damage: number,
): {
  dc: number;
  roll: D20RollResult;
  maintained: boolean;
} {
  const dc = getConcentrationDc(damage);
  const res = resolveSavingThrow(rng, unit, 'con', dc);
  return {
    dc,
    roll: res.roll,
    maintained: res.success,
  };
}

export function computeMaxHpWithWounded(baseMaxHp: number, woundedStacks: number): number {
  const multiplier = Math.max(0.1, 1 - 0.1 * woundedStacks);
  return Math.max(1, Math.floor(baseMaxHp * multiplier));
}

export interface DeathSaveResolution {
  roll: D20RollResult;
  success: boolean;
  stabilized: boolean;
  revivedAtOneHp: boolean;
  died: boolean;
  successes: number;
  failures: number;
}

export function resolveDeathSave(
  rng: SeededRng,
  unit: UnitState,
  baseMaxHp: number,
): DeathSaveResolution {
  const goodBonus = unit.alignment.goodEvil === 'Good' ? 1 : 0;
  const roll = rollD20(rng, goodBonus, 'normal');

  if (roll.isNat20) {
    unit.isDowned = false;
    unit.isStabilized = false;
    unit.deathSaveSuccesses = 0;
    unit.deathSaveFailures = 0;
    unit.woundedStacks += 1;
    unit.maxHp = computeMaxHpWithWounded(baseMaxHp, unit.woundedStacks);
    unit.hp = 1;
    unit.skipNextBonusAction = true;

    return {
      roll,
      success: true,
      stabilized: false,
      revivedAtOneHp: true,
      died: false,
      successes: 0,
      failures: 0,
    };
  }

  if (roll.isNat1) {
    unit.deathSaveFailures = Math.min(3, unit.deathSaveFailures + 2);
  } else if (roll.total >= 10) {
    unit.deathSaveSuccesses = Math.min(3, unit.deathSaveSuccesses + 1);
  } else {
    unit.deathSaveFailures = Math.min(3, unit.deathSaveFailures + 1);
  }

  const died = unit.deathSaveFailures >= 3;
  const stabilized = !died && unit.deathSaveSuccesses >= 3;
  if (died) {
    unit.isDead = true;
    unit.isDowned = false;
    unit.isStabilized = false;
  } else if (stabilized) {
    unit.isStabilized = true;
  }

  return {
    roll,
    success: !roll.isNat1 && roll.total >= 10,
    stabilized,
    revivedAtOneHp: false,
    died,
    successes: unit.deathSaveSuccesses,
    failures: unit.deathSaveFailures,
  };
}

export function computeEffectiveHeal(
  target: UnitState,
  rawAmount: number,
  suddenDeathStacks = 0,
): number {
  let amount = Math.max(0, rawAmount);
  if (target.alignment.goodEvil === 'Good') {
    amount = Math.round(amount * 1.1);
  }
  if (suddenDeathStacks > 0) {
    const penalty = Math.max(0, 1 - 0.25 * suddenDeathStacks);
    amount = Math.floor(amount * penalty);
  }
  return Math.max(0, amount);
}

export function applyHealToUnit(
  target: UnitState,
  rawAmount: number,
  baseMaxHp: number,
  suddenDeathStacks = 0,
): {
  applied: number;
  revived: boolean;
} {
  if (target.isDead) {
    return { applied: 0, revived: false };
  }

  const effective = computeEffectiveHeal(target, rawAmount, suddenDeathStacks);
  if (effective <= 0) {
    return { applied: 0, revived: false };
  }

  if (target.isDowned) {
    target.isDowned = false;
    target.isStabilized = false;
    target.deathSaveSuccesses = 0;
    target.deathSaveFailures = 0;
    target.woundedStacks += 1;
    target.maxHp = computeMaxHpWithWounded(baseMaxHp, target.woundedStacks);
    target.hp = Math.min(target.maxHp, effective);
    target.skipNextBonusAction = true;
    return { applied: target.hp, revived: true };
  }

  const before = target.hp;
  target.hp = Math.min(target.maxHp, target.hp + effective);
  return { applied: target.hp - before, revived: false };
}
