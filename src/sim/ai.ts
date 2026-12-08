import { getActionDef } from '../data/spells';
import { SeededRng } from './dice';
import { getEffectiveAc, hasStatus } from './rules5e';
import type { ActionProbabilityEntry, SpellOrActionDef, UnitState, Vec2 } from './types';

export interface EvaluatedAction {
  action: SpellOrActionDef;
  targetUnit: UnitState | null;
  targetPos: Vec2;
  rawWeight: number;
  probability: number;
  reason: string;
  blunderSummary?: string;
  blunderSeverity?: number;
}

export function dist2d(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return Math.hypot(dx, dz);
}

export function isPointInCone(
  origin: Vec2,
  targetPos: Vec2,
  point: Vec2,
  radius: number,
  angleDeg: number,
): boolean {
  const dx = point.x - origin.x;
  const dz = point.z - origin.z;
  const d = Math.hypot(dx, dz);
  if (d > radius + 0.05) {
    return false;
  }
  if (d < 0.05) {
    return true;
  }
  const dirX = targetPos.x - origin.x;
  const dirZ = targetPos.z - origin.z;
  const dirLen = Math.hypot(dirX, dirZ);
  if (dirLen < 0.001) {
    return true;
  }
  const dot = (dx * dirX + dz * dirZ) / (d * dirLen);
  const clampedDot = Math.max(-1, Math.min(1, dot));
  const angleRad = Math.acos(clampedDot);
  const halfAngleRad = ((angleDeg * 0.5) * Math.PI) / 180;
  return angleRad <= halfAngleRad;
}

export function hasSpellSlotForAction(unit: UnitState, action: SpellOrActionDef): boolean {
  if (!action.isSpell || action.spellLevel <= 0) {
    return true;
  }
  const remaining = unit.spellSlots[action.spellLevel] ?? 0;
  return remaining > 0;
}

export function hasAdjacentAllyOfTarget(
  target: UnitState,
  attacker: UnitState,
  allUnits: readonly UnitState[],
): boolean {
  return allUnits.some(
    (u) =>
      u.id !== attacker.id &&
      u.team === attacker.team &&
      !u.isDead &&
      !u.isDowned &&
      dist2d(u.pos, target.pos) <= 1.75,
  );
}

function selectTargetForEnemyAction(
  unit: UnitState,
  action: SpellOrActionDef,
  livingEnemies: readonly UnitState[],
  allUnits: readonly UnitState[],
): { target: UnitState; reasonSuffix: string } | null {
  if (livingEnemies.length === 0) {
    return null;
  }

  // Sniper / Flanker targeting
  if (unit.team === 'enemy') {
    if (unit.archetype === 'backline_sniper') {
      const concentrating = livingEnemies.filter((e) => e.concentratingOn !== null);
      if (concentrating.length > 0) {
        const chosen = [...concentrating].sort((a, b) => getEffectiveAc(a) - getEffectiveAc(b))[0]!;
        return { target: chosen, reasonSuffix: `disrupt ${chosen.name}'s Concentration` };
      }
      const lowestAc = [...livingEnemies].sort((a, b) => getEffectiveAc(a) - getEffectiveAc(b))[0]!;
      return { target: lowestAc, reasonSuffix: `lowest AC (${getEffectiveAc(lowestAc)})` };
    }

    if (unit.archetype === 'flanker_diver') {
      const squishiest = [...livingEnemies].sort(
        (a, b) => a.hp + getEffectiveAc(a) * 2 - (b.hp + getEffectiveAc(b) * 2),
      )[0]!;
      return { target: squishiest, reasonSuffix: `flank backline ${squishiest.name}` };
    }
  }

  // AoE cluster targeting (Fireball, Web, Cleave)
  if (action.aoeShape === 'circle' && action.aoeRadius > 0) {
    let bestTarget = livingEnemies[0]!;
    let bestScore = -999;
    for (const candidate of livingEnemies) {
      const hitsEnemies = livingEnemies.filter(
        (e) => dist2d(e.pos, candidate.pos) <= action.aoeRadius,
      ).length;
      const hitsAllies = action.friendlyFire
        ? allUnits.filter(
            (a) =>
              a.team === unit.team &&
              !a.isDead &&
              !a.isDowned &&
              dist2d(a.pos, candidate.pos) <= action.aoeRadius,
          ).length
        : 0;
      const ffPenalty = unit.trait.id === 'trigger_happy' ? hitsAllies * 0.2 : hitsAllies * 2.5;
      const score = hitsEnemies * 2 - ffPenalty - dist2d(unit.pos, candidate.pos) * 0.05;
      if (score > bestScore) {
        bestScore = score;
        bestTarget = candidate;
      }
    }
    const clusterCount = livingEnemies.filter(
      (e) => dist2d(e.pos, bestTarget.pos) <= action.aoeRadius,
    ).length;
    return { target: bestTarget, reasonSuffix: `${clusterCount} foe(s) in AoE` };
  }

  if (action.aoeShape === 'cone') {
    let bestTarget = livingEnemies[0]!;
    let bestCount = -1;
    for (const candidate of livingEnemies) {
      const hits = livingEnemies.filter((e) =>
        isPointInCone(unit.pos, candidate.pos, e.pos, action.aoeRadius, action.aoeAngleDeg ?? 85),
      ).length;
      if (hits > bestCount) {
        bestCount = hits;
        bestTarget = candidate;
      }
    }
    return { target: bestTarget, reasonSuffix: `${bestCount} foe(s) in cleave cone` };
  }

  // Rogue Sneak Attack / Opportunist target selection
  if (unit.classId === 'rogue' || unit.trait.id === 'opportunist') {
    const scored = livingEnemies.map((e) => {
      const flanked = hasAdjacentAllyOfTarget(e, unit, allUnits) || hasStatus(e, 'webbed');
      const lowHp = e.hp < e.maxHp * 0.5;
      const d = dist2d(unit.pos, e.pos);
      const score = (flanked ? 30 : 0) + (lowHp ? 15 : 0) - d * 2;
      return { enemy: e, score, flanked };
    });
    scored.sort((a, b) => b.score - a.score);
    const pick = scored[0]!;
    return {
      target: pick.enemy,
      reasonSuffix: pick.flanked ? `Sneak Attack on ${pick.enemy.name}` : `nearest exposed foe`,
    };
  }

  // Default: nearest living enemy (with slight preference for boss/elite or low HP)
  const sorted = [...livingEnemies].sort((a, b) => dist2d(unit.pos, a.pos) - dist2d(unit.pos, b.pos));
  const nearest = sorted[0]!;
  return { target: nearest, reasonSuffix: `nearest target (${dist2d(unit.pos, nearest.pos).toFixed(1)}m)` };
}

function selectTargetForAllyAction(
  unit: UnitState,
  action: SpellOrActionDef,
  allUnits: readonly UnitState[],
): { target: UnitState; reasonSuffix: string } | null {
  const allies = allUnits.filter((u) => u.team === unit.team && !u.isDead);
  if (allies.length === 0) {
    return null;
  }

  if (action.category === 'heal') {
    const hurt = allies
      .filter((a) => a.isDowned || a.hp < a.maxHp * 0.85)
      .sort((a, b) => {
        if (a.isDowned !== b.isDowned) {
          return a.isDowned ? -1 : 1;
        }
        return a.hp / a.maxHp - b.hp / b.maxHp;
      });
    const pick = hurt[0];
    if (!pick) {
      return null;
    }
    const pct = Math.round((pick.hp / pick.maxHp) * 100);
    return {
      target: pick,
      reasonSuffix: pick.isDowned ? `revive downed ${pick.name}` : `${pick.name} at ${pct}% HP`,
    };
  }

  // Buffs: Bless / Haste
  if (action.id === 'wizard_haste') {
    const candidates = allies.filter(
      (a) => a.id !== unit.id && !a.isDowned && !hasStatus(a, 'hasted') && !hasStatus(a, 'lethargy'),
    );
    if (candidates.length === 0) {
      return null;
    }
    // Prefer Fighter or Rogue martial striker
    candidates.sort((a, b) => {
      const scoreA = (a.classId === 'fighter' ? 3 : a.classId === 'rogue' ? 2 : 1) + a.hp * 0.05;
      const scoreB = (b.classId === 'fighter' ? 3 : b.classId === 'rogue' ? 2 : 1) + b.hp * 0.05;
      return scoreB - scoreA;
    });
    const pick = candidates[0]!;
    return { target: pick, reasonSuffix: `haste ${pick.name}` };
  }

  // Bless
  const unblessed = allies.filter((a) => !a.isDowned && !hasStatus(a, 'blessed'));
  if (unblessed.length === 0) {
    return null;
  }
  const anchor = unblessed[0]!;
  return { target: anchor, reasonSuffix: `bless ${unblessed.length} allies` };
}

export function evaluateUnitActions(
  unit: UnitState,
  allUnits: readonly UnitState[],
  excludeActionId?: string,
): EvaluatedAction[] {
  if (unit.isDead || unit.isDowned) {
    return [];
  }

  const livingEnemies = allUnits.filter(
    (u) => u.team !== unit.team && !u.isDead && !u.isDowned,
  );
  const livingAllies = allUnits.filter((u) => u.team === unit.team && !u.isDead);
  const hurtAllies = livingAllies.filter((a) => a.isDowned || a.hp < a.maxHp * 0.45);
  const criticallyHurtAllies = livingAllies.filter((a) => a.isDowned || a.hp < a.maxHp * 0.4);
  const anyDownedAlly = livingAllies.some((a) => a.isDowned);

  const candidates: EvaluatedAction[] = [];

  for (const actionId of unit.knownActionIds) {
    const action = getActionDef(actionId);
    if (action.economy === 'reaction') {
      continue;
    }
    if (action.economy === 'bonus' && unit.skipNextBonusAction) {
      continue;
    }
    if (!hasSpellSlotForAction(unit, action)) {
      continue;
    }

    let weight = action.baseWeight;
    let targetUnit: UnitState | null = null;
    let targetPos: Vec2 = { ...unit.pos };
    let reason = action.description;
    let blunderSummary: string | undefined;
    let blunderSeverity: number | undefined;

    if (action.targetSide === 'self') {
      if (action.id === 'fighter_second_wind') {
        if (hasStatus(unit, 'second_wind_used') || unit.hp >= unit.maxHp * 0.78) {
          continue;
        }
        const hpRatio = unit.hp / unit.maxHp;
        weight = hpRatio < 0.45 ? 85 : 52;
        if (unit.trait.id === 'stalwart') {
          weight *= 1.3;
        }
        reason = `HP at ${Math.round(hpRatio * 100)}%`;
      }
      targetUnit = unit;
      targetPos = { ...unit.pos };
    } else if (action.targetSide === 'ally') {
      const sel = selectTargetForAllyAction(unit, action, allUnits);
      if (!sel) {
        continue;
      }
      targetUnit = sel.target;
      targetPos = { ...sel.target.pos };
      reason = sel.reasonSuffix;

      if (action.category === 'heal') {
        const ratio = sel.target.hp / sel.target.maxHp;
        if (sel.target.isDowned) {
          weight = action.id === 'cleric_healing_word' ? 84 : 42;
        } else if (ratio < 0.45) {
          weight = action.id === 'cleric_healing_word' ? 74 : 42;
        } else if (ratio < 0.68) {
          weight = action.id === 'cleric_healing_word' ? 44 : 26;
        } else {
          weight = 14;
        }

        const d = dist2d(unit.pos, sel.target.pos);
        if (d > action.range + 0.35 && action.id === 'cleric_cure_wounds') {
          weight *= 0.78;
          reason += ' (requires moving to Touch)';
        }
      } else if (action.id === 'cleric_bless' || action.id === 'shaman_bless') {
        if (unit.concentratingOn === action.id) {
          continue;
        }
        weight = action.id === 'shaman_bless' ? 62 : 24;
      } else if (action.id === 'wizard_haste') {
        if (unit.concentratingOn === 'wizard_haste') {
          continue;
        }
        weight = 38;
      }
    } else {
      // Enemy / Ground target
      const sel = selectTargetForEnemyAction(unit, action, livingEnemies, allUnits);
      if (!sel) {
        continue;
      }
      targetUnit = sel.target;
      targetPos = { ...sel.target.pos };
      reason = sel.reasonSuffix;

      if (action.id === 'wizard_fireball') {
        const hitsEnemies = livingEnemies.filter(
          (e) => dist2d(e.pos, targetPos) <= action.aoeRadius,
        ).length;
        const hitsAllies = livingAllies.filter(
          (a) => !a.isDowned && dist2d(a.pos, targetPos) <= action.aoeRadius,
        ).length;
        weight = 26 + hitsEnemies * 14;
        if (hitsAllies > 0 && unit.trait.id !== 'trigger_happy') {
          weight *= Math.max(0.15, 1 - hitsAllies * 0.45);
        } else if (hitsAllies > 0) {
          weight *= 0.92;
          blunderSummary = `${unit.name} risks Fireball friendly fire on ${hitsAllies} ally(s)!`;
          blunderSeverity = 7 + hitsAllies * 2;
        }
      } else if (action.id === 'wizard_web') {
        if (unit.concentratingOn === 'wizard_web') {
          continue;
        }
        const hitsEnemies = livingEnemies.filter(
          (e) => dist2d(e.pos, targetPos) <= action.aoeRadius && !hasStatus(e, 'webbed'),
        ).length;
        if (hitsEnemies === 0) {
          weight = 8;
        } else {
          weight = 22 + hitsEnemies * 11;
        }
      } else if (action.id === 'cleric_spiritual_weapon') {
        weight = hurtAllies.length > 0 ? 18 : 36;
        if (hasStatus(unit, 'spiritual_weapon')) {
          weight *= 0.85;
        }
      } else if (action.id === 'cleric_sacred_flame') {
        weight = hurtAllies.length > 0 ? 9 : 22;
      } else if (action.id === 'rogue_shortsword') {
        const d = dist2d(unit.pos, targetPos);
        const flanked = hasAdjacentAllyOfTarget(targetUnit, unit, allUnits);
        weight = d <= 3.0 ? 48 : 26;
        if (flanked) {
          weight *= 1.35;
        }
      } else if (action.id === 'rogue_thrown_dagger') {
        const d = dist2d(unit.pos, targetPos);
        weight = d > 2.2 ? 38 : 14;
        if (unit.hp < unit.maxHp * 0.45) {
          weight *= 1.4;
          reason += ' (kite at range)';
        }
      } else if (action.id === 'bugbear_cleave') {
        const coneHits = livingEnemies.filter((e) =>
          isPointInCone(unit.pos, targetPos, e.pos, action.aoeRadius, action.aoeAngleDeg ?? 85),
        ).length;
        weight = coneHits >= 2 ? 72 : coneHits === 1 ? 42 : 12;
      }
    }

    // === TRAIT MODIFIERS ===
    switch (unit.trait.id) {
      case 'glory_hound': {
        if (action.category === 'offense') {
          weight *= action.id === 'cleric_sacred_flame' ? 1.45 : 2.0;
          if (criticallyHurtAllies.length > 0 || anyDownedAlly) {
            const victim = criticallyHurtAllies[0];
            blunderSummary = victim
              ? `${unit.name} cast ${action.name} while ${victim.name} was at ${victim.hp}/${victim.maxHp} HP!`
              : `${unit.name} chased glory with ${action.name} while an ally bled out!`;
            blunderSeverity = anyDownedAlly ? 10 : 8;
          }
        } else if (action.category === 'heal' || action.category === 'buff') {
          weight *= 0.5;
        }
        break;
      }
      case 'trigger_happy': {
        if (action.spellLevel >= 2) {
          weight *= 1.6;
        }
        if (action.isConcentration && unit.concentratingOn && unit.concentratingOn !== action.id) {
          // Trigger-Happy barely respects active Concentration (Haste -> Web shatter!)
          weight *= 0.85;
          const prev = getActionDef(unit.concentratingOn);
          blunderSummary = `${unit.name} cast ${action.name}, shattering ${prev.name} Concentration!`;
          blunderSeverity = unit.concentratingOn === 'wizard_haste' ? 9 : 6;
        }
        break;
      }
      case 'over_preparer': {
        if (action.category === 'buff' || action.category === 'control') {
          weight *= 1.5;
        }
        break;
      }
      case 'protector': {
        if (action.category === 'heal' && criticallyHurtAllies.length > 0) {
          weight *= 2.0;
        }
        break;
      }
      case 'self_preservationist': {
        if (action.targetSide === 'self' || action.category === 'defense') {
          weight *= 1.75;
        }
        break;
      }
      case 'methodical': {
        if (action.isConcentration && unit.concentratingOn && unit.concentratingOn !== action.id) {
          weight *= 0.08;
        }
        break;
      }
      case 'opportunist': {
        if (action.category === 'offense' && targetUnit && targetUnit.hp < targetUnit.maxHp * 0.5) {
          weight *= 1.3;
        }
        break;
      }
      case 'stalwart':
      default: {
        if (action.isConcentration && unit.concentratingOn && unit.concentratingOn !== action.id) {
          weight *= 0.2;
        }
        break;
      }
    }

    // Non-trigger-happy casters strongly avoid overwriting Concentration
    if (
      unit.trait.id !== 'trigger_happy' &&
      unit.trait.id !== 'methodical' &&
      unit.trait.id !== 'stalwart' &&
      action.isConcentration &&
      unit.concentratingOn &&
      unit.concentratingOn !== action.id
    ) {
      weight *= 0.15;
    }

    // Alignment variance shaping
    if (unit.alignment.lawChaos === 'Lawful') {
      weight = Math.pow(Math.max(0.01, weight), 1.25);
    } else if (unit.alignment.lawChaos === 'Chaotic') {
      weight = Math.pow(Math.max(0.01, weight), 0.92);
    }

    if (weight > 0.01) {
      candidates.push({
        action,
        targetUnit,
        targetPos,
        rawWeight: Math.round(weight * 100) / 100,
        probability: 0,
        reason,
        blunderSummary,
        blunderSeverity,
      });
    }
  }

  // Handle DM Inspiration veto exclusion (keep fallback if excluding leaves nothing)
  let filtered = candidates;
  if (excludeActionId && candidates.length > 1) {
    const withoutExcluded = candidates.filter((c) => c.action.id !== excludeActionId);
    if (withoutExcluded.length > 0) {
      filtered = withoutExcluded;
    }
  }

  const totalWeight = filtered.reduce((sum, c) => sum + c.rawWeight, 0);
  if (totalWeight > 0) {
    for (const c of filtered) {
      c.probability = c.rawWeight / totalWeight;
    }
  }

  filtered.sort((a, b) => b.probability - a.probability);
  return filtered;
}

export function pickWeightedAction(
  rng: SeededRng,
  unit: UnitState,
  allUnits: readonly UnitState[],
  excludeActionId?: string,
): EvaluatedAction | null {
  const evaluated = evaluateUnitActions(unit, allUnits, excludeActionId);
  if (evaluated.length === 0) {
    return null;
  }
  const roll = rng.next();
  let cumulative = 0;
  for (const entry of evaluated) {
    cumulative += entry.probability;
    if (roll <= cumulative) {
      return entry;
    }
  }
  return evaluated[evaluated.length - 1] ?? null;
}

export function toProbabilityEntries(evaluated: readonly EvaluatedAction[]): ActionProbabilityEntry[] {
  return evaluated.map((e) => ({
    actionId: e.action.id,
    actionName: e.action.name,
    category: e.action.category,
    rawWeight: e.rawWeight,
    probability: e.probability,
    targetName: e.targetUnit ? e.targetUnit.name : null,
    reason: e.reason,
  }));
}
