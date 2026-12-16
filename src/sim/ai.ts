import { TRAITS } from '../data/traits.ts';
import {
  ARENA_BOUNDS,
  clamp,
  clampToArena,
  dist,
  edgeDistance,
  edgeDistanceToPoint,
  getUnitMeleeReach,
  hasHostileWithinEdge,
  hasStatus,
  isConscious,
  pointInCone,
} from './rules5e.ts';
import type {
  AbilityDef,
  AIOptionScore,
  DamageType,
  ResourceStance,
  RngLike,
  StatusKind,
  Summon,
  Unit,
  Vec2,
} from './types.ts';

function noiseFor(unit: Unit, rng: RngLike): number {
  if (unit.alignment?.law === 'lawful') return 0.85 + 0.3 * rng.chance();
  if (unit.alignment?.law === 'chaotic') return 0.6 + 0.8 * rng.chance();
  return 0.75 + 0.5 * rng.chance();
}

export interface CandidateAction {
  abilityId: string;
  abilityName: string;
  economy: 'action' | 'bonus';
  targetId?: string;
  targetName?: string;
  point?: Vec2;
  dir?: Vec2;
  weight: number;
  isNone?: boolean;
  isSummonAttack?: boolean;
  summonId?: string;
  isBeltSlot?: 0 | 1;
}

export interface AIDecisionResult {
  chosen: CandidateAction | null;
  topOptions: AIOptionScore[];
}

function getAllEnemies(unit: Unit, units: Unit[]): Unit[] {
  return units.filter((u) => u.team !== unit.team && isConscious(u));
}

function getAllAllies(unit: Unit, units: Unit[], includeDowned = false): Unit[] {
  return units.filter(
    (u) =>
      u.team === unit.team &&
      u.state !== 'dead' &&
      u.state !== 'stable' &&
      (includeDowned ? u.hp >= 0 : isConscious(u)),
  );
}

function hasResources(
  unit: Unit,
  ab: AbilityDef,
  units: Unit[],
  resourceStance: ResourceStance = 'balanced',
): boolean {
  if (ab.kind === 'spell' && unit.nonProficientArmor) return false;
  if (ab.slotLevel >= 1 && ab.slotLevel <= 6) {
    const pool = unit.slots[ab.slotLevel as 1 | 2 | 3 | 4 | 5 | 6];
    if (!pool || pool.cur <= 0) return false;
    // Cantrips & Steel Only stance: conserve spell slots unless an ally is downed/critical (<20% HP) and this is a heal!
    if (unit.team === 'hero' && resourceStance === 'conserve') {
      const emergencyHeal =
        ab.tags.includes('heal') &&
        units.some(
          (a) =>
            a.team === 'hero' &&
            (a.state === 'downed' || (isConscious(a) && a.hp < a.maxHp * 0.2)),
        );
      if (!emergencyHeal) return false;
    }
  }
  if (ab.chargeKey && unit.classCharges) {
    const ch = unit.classCharges[ab.chargeKey];
    if (ch && ch.cur <= 0) return false;
    if (unit.team === 'hero' && resourceStance === 'conserve' && ab.restType === 'long') {
      return false;
    }
  }
  if (ab.perFightLimit !== undefined) {
    const used = unit.perFightUses[ab.id] ?? 0;
    if (used >= ab.perFightLimit) return false;
  }
  const nextTurn = unit.turnsTaken + 1;
  if (ab.minTurn !== undefined && nextTurn < ab.minTurn) return false;
  if (ab.cooldownTurns !== undefined && unit.abilityLastTurn[ab.id] !== undefined) {
    if (nextTurn - unit.abilityLastTurn[ab.id] < ab.cooldownTurns) return false;
  }
  return true;
}

function isEngagedByEnemy(unit: Unit, units: Unit[]): boolean {
  return hasHostileWithinEdge(unit, units, 6);
}

function countAlliesEngaging(unit: Unit, target: Unit, units: Unit[]): number {
  let count = 0;
  for (const u of units) {
    if (u.id !== unit.id && u.team === unit.team && isConscious(u)) {
      if (edgeDistance(u, target) <= 6) count++;
    }
  }
  return count;
}

function findMostHurtAlly(unit: Unit, units: Unit[]): Unit | null {
  let best: Unit | null = null;
  let minFrac = 1;
  for (const u of units) {
    if (u.team === unit.team && u.state !== 'dead' && u.state !== 'stable') {
      const frac = u.hp / Math.max(1, u.maxHp);
      if (frac < minFrac) {
        minFrac = frac;
        best = u;
      }
    }
  }
  return best;
}

function findThreatToAlly(ally: Unit, enemies: Unit[]): Unit | null {
  let closest: Unit | null = null;
  let bestD = Infinity;
  for (const e of enemies) {
    const d = edgeDistance(ally, e);
    if (d < bestD) {
      bestD = d;
      closest = e;
    }
  }
  return bestD <= 12 ? closest : null;
}

function doesUnitRecognizeWeaknesses(unit: Unit, target: Unit): boolean {
  if (unit.team !== 'hero') return true;
  return Boolean(unit.recognizedEnemyIds?.includes(target.id));
}

function isRecognizedWeaknessDamage(
  unit: Unit,
  target: Unit,
  damageType: DamageType | undefined,
): boolean {
  if (!damageType) return false;
  if (!doesUnitRecognizeWeaknesses(unit, target)) return false;
  if (target.vulnerabilities?.includes(damageType)) return true;
  if (target.brandedWeakness === damageType) return true;
  if (
    unit.team === 'hero' &&
    target.enemyTraits?.includes('regenerator') &&
    (damageType === 'fire' || damageType === 'acid' || damageType === 'radiant')
  ) {
    return true;
  }
  if (
    unit.team === 'hero' &&
    target.enemyTraits?.includes('undead_fortitude') &&
    damageType === 'radiant'
  ) {
    return true;
  }
  return false;
}

function isResourcedAbility(ab: AbilityDef): boolean {
  return ab.slotLevel >= 1 || Boolean(ab.chargeKey) || ab.perFightLimit !== undefined;
}

function getResourceScaleMultiplier(
  unit: Unit,
  ab: AbilityDef,
  isEmergencyHeal = false,
): number {
  if (unit.team !== 'hero') return 1;
  const scale = clamp(Math.round(unit.resourceScale ?? 5), 1, 10);
  if (scale === 5) return 1;
  const resourced = isResourcedAbility(ab);
  const isFreeBasic = !resourced && (ab.kind === 'weapon' || (ab.kind === 'spell' && ab.slotLevel === 0));

  if (scale < 5) {
    const t = (5 - scale) / 4; // 0 -> 1 as scale goes 5 -> 1
    if (resourced) {
      if (isEmergencyHeal) return 1;
      return 1 - 0.86 * t; // down to 0.14x at scale 1
    }
    if (isFreeBasic) {
      return 1 + 1.8 * t; // up to 2.8x cantrips / basic weapon attacks at scale 1
    }
    return 1;
  }

  const t = (scale - 5) / 5; // 0 -> 1 as scale goes 5 -> 10
  if (resourced) {
    return 1 + 2.6 * t; // up to 3.6x spell slots / resourced skills at scale 10
  }
  if (isFreeBasic) {
    return 1 - 0.58 * t; // down to 0.42x basic attacks/cantrips at scale 10
  }
  return 1;
}

function shouldIgnoreSlotConservation(unit: Unit): boolean {
  if (TRAITS[unit.trait].ignoreSlotConservation) return true;
  if (unit.team === 'hero' && (unit.resourceScale ?? 5) >= 7) return true;
  return false;
}

function computeBestCircleAoE(
  caster: Unit,
  ab: AbilityDef,
  enemies: Unit[],
  allies: Unit[],
): { point: Vec2; enemiesHit: number; alliesHit: number; weakEnemiesHit: number } | null {
  if (enemies.length === 0 || !ab.aoe) return null;
  const radius = ab.aoe.radius;
  const trait = TRAITS[caster.trait];
  const ffSlope = trait.friendlyFireSlope ?? 0.6;
  const ffFloor = trait.friendlyFireFloor ?? 0.05;

  const candidates: Vec2[] = [];
  for (const e of enemies) {
    candidates.push({ x: e.pos.x, y: e.pos.y });
  }
  for (let i = 0; i < enemies.length; i++) {
    for (let j = i + 1; j < enemies.length; j++) {
      candidates.push({
        x: (enemies[i].pos.x + enemies[j].pos.x) * 0.5,
        y: (enemies[i].pos.y + enemies[j].pos.y) * 0.5,
      });
    }
  }

  let bestScore = -1;
  let best: { point: Vec2; enemiesHit: number; alliesHit: number; weakEnemiesHit: number } | null = null;

  for (const pt of candidates) {
    let eHit = 0;
    let aHit = 0;
    let weakHit = 0;
    for (const e of enemies) {
      if (dist(pt, e.pos) <= radius + e.radius * 0.5) {
        eHit++;
        if (isRecognizedWeaknessDamage(caster, e, ab.damageType)) {
          weakHit++;
        }
      }
    }
    if (eHit === 0) continue;
    for (const a of allies) {
      if (dist(pt, a.pos) <= radius + a.radius * 0.5) aHit++;
    }
    const eMult = (1 + 0.6 * (eHit - 1)) * (1 + 2.5 * weakHit);
    const aMult = Math.max(ffFloor, 1 - ffSlope * aHit);
    const rangePenalty = edgeDistanceToPoint(caster, pt) <= ab.rangeFt ? 1 : 0.6;
    const score = eMult * aMult * rangePenalty;
    if (score > bestScore) {
      bestScore = score;
      best = { point: pt, enemiesHit: eHit, alliesHit: aHit, weakEnemiesHit: weakHit };
    }
  }
  return best;
}

function computeBestConeAoE(
  caster: Unit,
  ab: AbilityDef,
  enemies: Unit[],
): { dir: Vec2; targetId: string; enemiesHit: number } | null {
  if (enemies.length === 0 || !ab.aoe) return null;
  const radius = ab.aoe.radius;
  const angleDeg = ab.aoe.angleDeg ?? 120;

  let bestHit = -1;
  let best: { dir: Vec2; targetId: string; enemiesHit: number } | null = null;

  for (const e of enemies) {
    const dx = e.pos.x - caster.pos.x;
    const dy = e.pos.y - caster.pos.y;
    const len = Math.hypot(dx, dy) || 1;
    const dir = { x: dx / len, y: dy / len };
    let hits = 0;
    for (const other of enemies) {
      if (pointInCone(caster.pos, dir, radius, angleDeg, other.pos, other.radius)) {
        hits++;
      }
    }
    const distBonus = edgeDistance(caster, e) <= radius ? 1 : 0;
    const score = hits * 10 + distBonus;
    if (score > bestHit && hits > 0) {
      bestHit = score;
      best = { dir, targetId: e.id, enemiesHit: hits };
    }
  }

  if (!best && enemies.length > 0) {
    // Allow boss to walk toward closest hero to execute cone
    let closest = enemies[0];
    let minD = edgeDistance(caster, closest);
    for (const e of enemies) {
      const d = edgeDistance(caster, e);
      if (d < minD) {
        minD = d;
        closest = e;
      }
    }
    const dx = closest.pos.x - caster.pos.x;
    const dy = closest.pos.y - caster.pos.y;
    const len = Math.hypot(dx, dy) || 1;
    best = { dir: { x: dx / len, y: dy / len }, targetId: closest.id, enemiesHit: 1 };
  }

  return best;
}

function getTraitTagMultiplier(unit: Unit, ab: AbilityDef): number {
  const trait = TRAITS[unit.trait];
  let mult = 1;
  for (const tag of ab.tags) {
    const tagMult = trait.tagMultipliers[tag];
    if (tagMult !== undefined) {
      mult *= tagMult;
    }
  }

  // Custom Action Weights (via Long Rest pencil editor) override quick-pick AI Bias bubbles when set
  if (unit.team === 'hero' && unit.customActionWeights) {
    const cw = unit.customActionWeights;
    let rawWeight = cw.attack;
    if (ab.tags.includes('heal') || ab.tags.includes('buff')) {
      rawWeight = cw.supportHeal;
    } else if (
      ab.tags.includes('control') ||
      ab.tags.includes('defensive') ||
      ab.tags.includes('peel')
    ) {
      rawWeight = cw.controlDefense;
    } else if (isResourcedAbility(ab) || ab.kind === 'feature' || (ab.kind === 'spell' && ab.slotLevel >= 1)) {
      rawWeight = cw.skillSpell;
    }
    const clampedW = clamp(rawWeight, 0, 10);
    mult *= clampedW <= 0 ? 0.05 : Math.pow(Math.max(0.35, clampedW) / 5, 1.35);
  } else if (unit.aiBias === 'aggressive') {
    if (ab.tags.includes('damage') || ab.tags.includes('aoe') || ab.tags.includes('finisher')) {
      mult *= 1.35;
    } else if (ab.tags.includes('defensive')) {
      mult *= 0.8;
    }
  } else if (unit.aiBias === 'protective') {
    if (ab.tags.includes('heal') || ab.tags.includes('buff') || ab.tags.includes('defensive') || ab.tags.includes('peel')) {
      mult *= 1.4;
    }
  }

  // Keep Glory Hound's combined damage+summon from stacking too wildly on Spiritual Weapon
  if (unit.trait === 'glory_hound' && ab.tags.includes('summon') && ab.tags.includes('damage')) {
    mult = 1.45;
  }
  if (ab.tags.includes('highSlot')) {
    if (unit.turnsTaken < 2 && trait.highSlotEarlyMult !== undefined) {
      mult *= trait.highSlotEarlyMult;
    } else if (trait.highSlotLateMult !== undefined) {
      mult *= trait.highSlotLateMult;
    }
  }
  return mult;
}

function scoreAbilityCandidate(
  unit: Unit,
  ab: AbilityDef,
  units: Unit[],
  rng: RngLike,
): CandidateAction | null {
  const enemies = getAllEnemies(unit, units);
  const alliesConscious = getAllAllies(unit, units, false);
  const alliesAll = getAllAllies(unit, units, true);
  const trait = TRAITS[unit.trait];

  if (ab.targeting === 'enemy') {
    if (enemies.length === 0) return null;

    // Special: Rogue thrown dagger suppressed when enemy already within 15 ft
    const enemyWithin15 = enemies.some((e) => edgeDistance(unit, e) <= 15);

    let bestTarget: Unit | null = null;
    let bestWeight = -1;

    for (const target of enemies) {
      let w = ab.baseWeight;
      const dmgNorm = ab.avgDmg > 0 ? ab.avgDmg / 8 : 1;
      w *= dmgNorm;

      // Finisher check
      if (ab.tags.includes('finisher') && ab.avgDmg > 0 && target.hp <= ab.avgDmg) {
        w *= 1.5;
      }

      // Perception-gated weakness recognition: if the character recognizes an enemy's weakness, spam matching attacks/spells!
      const knowsTarget = doesUnitRecognizeWeaknesses(unit, target);
      const hitsWeakness = isRecognizedWeaknessDamage(unit, target, ab.damageType);
      if (ab.damageType) {
        if (knowsTarget && target.immunities?.includes(ab.damageType)) {
          w *= 0.06;
        } else if (knowsTarget && target.resistances?.includes(ab.damageType)) {
          w *= 0.5;
        } else if (hitsWeakness) {
          w *= unit.team === 'hero' ? 7.5 : 1.65;
        }
      }

      // Conditional payoff awareness: exploit Act-Broken foes when equipped for it
      if ((target.actBrokenUntil ?? 0) > 0 && unit.bonusVsActBroken) {
        w *= 1.85;
      }

      // Trait + AI Bias / Custom Action Weights + 1-10 Resource Behavior Scale
      w *= getTraitTagMultiplier(unit, ab);
      if (!hitsWeakness) {
        w *= getResourceScaleMultiplier(unit, ab, false);
      } else if (unit.team === 'hero' && (unit.resourceScale ?? 5) >= 5) {
        w *= getResourceScaleMultiplier(unit, ab, false);
      }

      // Opportunist bonus
      const engagedByAlly = countAlliesEngaging(unit, target, units) > 0;
      const belowHalf = target.hp <= target.maxHp * 0.5;
      if (trait.allyEngagedOrLowHpMult !== undefined && (engagedByAlly || belowHalf)) {
        w *= trait.allyEngagedOrLowHpMult;
      }

      // Stalwart peel bonus
      if (trait.peelMult !== undefined && ab.tags.includes('peel')) {
        const hurtAlly = findMostHurtAlly(unit, units);
        if (hurtAlly && hurtAlly.hp < hurtAlly.maxHp * 0.7) {
          const threat = findThreatToAlly(hurtAlly, enemies);
          if (threat && threat.id === target.id) {
            w *= trait.peelMult;
          }
        }
      }

      // Archetype target preferences
      if (unit.archetype === 'sniper') {
        const acFactor = clamp(1.8 - (target.ac - 12) * 0.12, 0.7, 1.8);
        w *= acFactor;
        if (target.concentration) w *= 2.0;
      } else if (unit.archetype === 'flanker') {
        const acHpScore = clamp(2.0 - (target.ac - 12) * 0.1, 0.8, 2.0);
        w *= acHpScore;
        if (target.hp < target.maxHp * 0.6) w *= 1.3;
      } else if (unit.archetype === 'leader') {
        const alliesNear = countAlliesEngaging(unit, target, units);
        if (alliesNear > 0) w *= 1 + 0.4 * alliesNear;
      }

      // Range feasibility
      const d = edgeDistance(unit, target);
      const inRange = d <= ab.rangeFt;
      w *= inRange ? 1.0 : 0.6;

      if (ab.id === 'thrown_dagger' && enemyWithin15) {
        w *= 0.05;
      }

      // Slot conservation (bypassed when exploiting a recognized weakness or high resourceScale)
      if (ab.slotLevel > 0 && !hitsWeakness && !shouldIgnoreSlotConservation(unit)) {
        w *= Math.max(0.3, 1 - 0.12 * ab.slotLevel);
      }

      // Concentration swap penalty
      if (ab.concentration && unit.concentration) {
        w *= trait.concDropPenalty ?? 0.3;
      }

      if (w > bestWeight) {
        bestWeight = w;
        bestTarget = target;
      }
    }

    if (!bestTarget || bestWeight <= 0) return null;
    const noise = noiseFor(unit, rng);
    return {
      abilityId: ab.id,
      abilityName: ab.name,
      economy: ab.economy === 'bonus' ? 'bonus' : 'action',
      targetId: bestTarget.id,
      targetName: bestTarget.name,
      weight: bestWeight * noise,
    };
  }

  if (ab.targeting === 'ally') {
    if (ab.tags.includes('heal')) {
      // Only heal if an ally is below 60% HP (or downed)
      const injured = alliesAll.filter((a) => a.hp < a.maxHp * 0.6 || a.state === 'downed');
      if (injured.length === 0) return null;

      let bestTarget: Unit | null = null;
      let bestWeight = -1;

      for (const ally of injured) {
        const hpFrac = clamp(ally.hp / Math.max(1, ally.maxHp), 0, 1);
        const isEmergency = ally.state === 'downed' || hpFrac < 0.25;
        let w = ab.baseWeight;
        w *= 1 + 4 * (1 - hpFrac);
        if (ally.state === 'downed') w *= 3.0;
        w *= getTraitTagMultiplier(unit, ab);
        w *= getResourceScaleMultiplier(unit, ab, isEmergency);

        if (trait.lowAllyHealBoost && hpFrac < 0.4) {
          w *= trait.lowAllyHealBoost;
        }
        if (unit.healWeightMult) {
          w *= unit.healWeightMult;
        }

        // Enemy Shaman heals allies under 50%
        if (unit.team === 'enemy' && hpFrac >= 0.5) continue;

        const d = edgeDistance(unit, ally);
        w *= d <= ab.rangeFt ? 1.0 : 0.6;
        if (ab.slotLevel > 0 && !isEmergency && !shouldIgnoreSlotConservation(unit)) {
          w *= Math.max(0.3, 1 - 0.12 * ab.slotLevel);
        }
        if (w > bestWeight) {
          bestWeight = w;
          bestTarget = ally;
        }
      }
      if (!bestTarget || bestWeight <= 0) return null;
      const noise = noiseFor(unit, rng);
      return {
        abilityId: ab.id,
        abilityName: ab.name,
        economy: ab.economy === 'bonus' ? 'bonus' : 'action',
        targetId: bestTarget.id,
        targetName: bestTarget.name,
        weight: bestWeight * noise,
      };
    }

    if (ab.id === 'haste') {
      const candidates = alliesConscious.filter((a) => !hasStatus(a, 'hasted'));
      if (candidates.length === 0) return null;

      let bestTarget: Unit | null = null;
      let bestWeight = -1;
      for (const ally of candidates) {
        let w = ab.baseWeight;
        w *= getTraitTagMultiplier(unit, ab);
        w *= getResourceScaleMultiplier(unit, ab, false);
        if (
          ally.visualKind === 'fighter' ||
          ally.visualKind === 'barbarian' ||
          ally.visualKind === 'paladin' ||
          ally.visualKind === 'rogue' ||
          ally.visualKind === 'monk' ||
          ally.visualKind === 'ranger'
        ) {
          w *= 2.2;
        } else if (
          ally.visualKind === 'cleric' ||
          ally.visualKind === 'druid' ||
          ally.visualKind === 'bard'
        ) {
          w *= 0.6;
        } else {
          w *= 0.2;
        }
        const d = edgeDistance(unit, ally);
        w *= d <= ab.rangeFt ? 1.0 : 0.6;
        if (ab.slotLevel > 0 && !shouldIgnoreSlotConservation(unit)) {
          w *= Math.max(0.3, 1 - 0.12 * ab.slotLevel);
        }
        if (ab.concentration && unit.concentration) {
          w *= trait.concDropPenalty ?? 0.3;
        }
        if (w > bestWeight) {
          bestWeight = w;
          bestTarget = ally;
        }
      }
      if (!bestTarget || bestWeight <= 0) return null;
      const noise = noiseFor(unit, rng);
      return {
        abilityId: ab.id,
        abilityName: ab.name,
        economy: 'action',
        targetId: bestTarget.id,
        targetName: bestTarget.name,
        weight: bestWeight * noise,
      };
    }

    const expectedStatus: StatusKind | null =
      ab.effect === 'shield_of_faith'
        ? 'shielded'
        : ab.effect === 'sanctuary_ward' || ab.effect === 'feather_fall'
          ? 'dodging'
          : ab.effect === 'heroism'
            ? 'leadership'
            : ab.effect === 'greater_invisibility'
              ? 'invisible'
              : ab.effect === 'jump_buff'
                ? 'hasted'
                : ab.effect === 'longstrider_buff'
                  ? 'disengaged'
                  : ab.effect === 'bless_single'
                    ? 'blessed'
                    : null;
    const candidates = expectedStatus
      ? alliesConscious.filter((a) => !hasStatus(a, expectedStatus))
      : alliesConscious;
    if (candidates.length === 0) return null;

    let bestTarget: Unit | null = null;
    let bestWeight = -1;
    const isWard = ab.tags.includes('defensive');
    for (const ally of candidates) {
      let w = ab.baseWeight * getTraitTagMultiplier(unit, ab) * getResourceScaleMultiplier(unit, ab, false);
      const hpFrac = clamp(ally.hp / Math.max(1, ally.maxHp), 0, 1);
      if (isWard) {
        w *= 1 + (1 - hpFrac) * 1.4;
        if (ally.archetype === 'frontliner' || ally.archetype === 'bruiser') w *= 1.25;
      } else if (ally.id !== unit.id) {
        w *= 1.1;
      }
      const d = edgeDistance(unit, ally);
      w *= d <= ab.rangeFt ? 1.0 : 0.6;
      if (ab.slotLevel > 0 && !shouldIgnoreSlotConservation(unit)) {
        w *= Math.max(0.3, 1 - 0.12 * ab.slotLevel);
      }
      if (ab.concentration && unit.concentration) {
        w *= trait.concDropPenalty ?? 0.3;
      }
      if (w > bestWeight) {
        bestWeight = w;
        bestTarget = ally;
      }
    }
    if (!bestTarget || bestWeight <= 0) return null;
    const noise = noiseFor(unit, rng);
    return {
      abilityId: ab.id,
      abilityName: ab.name,
      economy: ab.economy === 'bonus' ? 'bonus' : 'action',
      targetId: bestTarget.id,
      targetName: bestTarget.name,
      weight: bestWeight * noise,
    };
  }

  if (ab.targeting === 'multi-ally') {
    if (ab.effect === 'mass_heal') {
      const injured = alliesAll.filter((a) => a.hp < a.maxHp * 0.85 || a.state === 'downed');
      if (injured.length === 0) return null;
      const emergency = injured.some((a) => a.state === 'downed' || a.hp < a.maxHp * 0.35);
      let w = ab.baseWeight * getTraitTagMultiplier(unit, ab) * getResourceScaleMultiplier(unit, ab, emergency);
      w *= Math.min(2.2, 0.75 + 0.55 * injured.length);
      if (emergency) w *= 2.0;
      if (unit.healWeightMult) w *= unit.healWeightMult;
      if (ab.slotLevel > 0 && !emergency && !shouldIgnoreSlotConservation(unit)) {
        w *= Math.max(0.3, 1 - 0.12 * ab.slotLevel);
      }
      if (ab.concentration && unit.concentration) {
        w *= trait.concDropPenalty ?? 0.3;
      }
      if (w <= 0) return null;
      const noise = noiseFor(unit, rng);
      return {
        abilityId: ab.id,
        abilityName: ab.name,
        economy: ab.economy === 'bonus' ? 'bonus' : 'action',
        targetId: unit.id,
        targetName: 'Party',
        weight: w * noise,
      };
    }

    const statusKind: StatusKind =
      ab.effect === 'leadership'
        ? 'leadership'
        : ab.effect === 'party_ward'
          ? (ab.statusEffect ?? 'shielded')
          : ab.effect === 'party_veil'
            ? 'dodging'
            : 'blessed';
    const unbuffed = alliesConscious.filter(
      (a) => !hasStatus(a, statusKind) && edgeDistance(unit, a) <= Math.max(25, ab.rangeFt) + 20,
    );
    if (unbuffed.length === 0) return null;
    let w = ab.baseWeight * getTraitTagMultiplier(unit, ab) * getResourceScaleMultiplier(unit, ab, false);
    w *= Math.min(1.5, 0.7 + 0.3 * unbuffed.length);
    if (ab.slotLevel > 0 && !shouldIgnoreSlotConservation(unit)) {
      w *= Math.max(0.3, 1 - 0.12 * ab.slotLevel);
    }
    if (ab.concentration && unit.concentration) {
      w *= trait.concDropPenalty ?? 0.3;
    }
    if (w <= 0) return null;
    const noise = noiseFor(unit, rng);
    return {
      abilityId: ab.id,
      abilityName: ab.name,
      economy: ab.economy === 'bonus' ? 'bonus' : 'action',
      targetId: unit.id,
      targetName: 'Party',
      weight: w * noise,
    };
  }

  if (ab.targeting === 'self') {
    if (ab.id === 'second_wind') {
      const missingFrac = 1 - unit.hp / Math.max(1, unit.maxHp);
      if (missingFrac < 0.25) return null;
      const w =
        ab.baseWeight *
        (0.5 + 3.5 * missingFrac) *
        getTraitTagMultiplier(unit, ab) *
        getResourceScaleMultiplier(unit, ab, missingFrac > 0.7);
      const noise = noiseFor(unit, rng);
      return {
        abilityId: ab.id,
        abilityName: ab.name,
        economy: 'bonus',
        targetId: unit.id,
        targetName: unit.name,
        weight: w * noise,
      };
    }
    if (ab.id === 'nimble_escape') {
      if (!isEngagedByEnemy(unit, units)) return null;
      const w = ab.baseWeight * 1.5;
      const noise = noiseFor(unit, rng);
      return {
        abilityId: ab.id,
        abilityName: ab.name,
        economy: 'bonus',
        targetId: unit.id,
        targetName: unit.name,
        weight: w * noise,
      };
    }
    if (ab.id === 'cunning_action') {
      const engaged = isEngagedByEnemy(unit, units);
      if (!engaged && enemies.length === 0) return null;
      const w = (engaged ? ab.baseWeight * 1.3 : ab.baseWeight * 0.45) * getTraitTagMultiplier(unit, ab);
      const noise = noiseFor(unit, rng);
      return {
        abilityId: ab.id,
        abilityName: ab.name,
        economy: 'bonus',
        targetId: unit.id,
        targetName: unit.name,
        weight: w * noise,
      };
    }
    if (ab.effect === 'boss_summon_mummies' || ab.effect === 'boss_summon_skeletons') {
      const minionsAlive = units.filter(
        (u) => u.team === unit.team && !u.isBoss && isConscious(u),
      ).length;
      const cap = ab.effect === 'boss_summon_mummies' ? 4 : 5;
      if (minionsAlive >= cap) return null;
      const urgency = minionsAlive < 2 ? 1.75 : minionsAlive < cap - 1 ? 1.25 : 0.75;
      return {
        abilityId: ab.id,
        abilityName: ab.name,
        economy: ab.economy === 'bonus' ? 'bonus' : 'action',
        targetId: unit.id,
        targetName: unit.name,
        weight: ab.baseWeight * urgency * noiseFor(unit, rng),
      };
    }
    // Avoid redundant recasting of active self-buffs
    if ((ab.effect === 'mage_armor' || ab.effect === 'shield_spell') && hasStatus(unit, 'shielded')) {
      return null;
    }
    if (ab.effect === 'false_life' && (unit.tempHp ?? 0) >= 6) return null;
    if (ab.effect === 'silent_image' && (hasStatus(unit, 'invisible') || hasStatus(unit, 'dodging'))) {
      return null;
    }
    if (ab.effect === 'zephyr_strike' && hasStatus(unit, 'disengaged') && hasStatus(unit, 'hasted')) {
      return null;
    }
    if (ab.effect === 'shield_buff' && hasStatus(unit, 'shielded') && hasStatus(unit, 'dodging')) {
      return null;
    }
    if (ab.effect === 'misty_step' && hasStatus(unit, 'disengaged')) {
      return null;
    }
    // Generic resourced self actions (Rage, Wild Shape, Shield, etc.)
    let w =
      ab.baseWeight *
      getTraitTagMultiplier(unit, ab) *
      getResourceScaleMultiplier(unit, ab, false);
    if (ab.concentration && unit.concentration) {
      w *= trait.concDropPenalty ?? 0.3;
    }
    if (w <= 0) return null;
    return {
      abilityId: ab.id,
      abilityName: ab.name,
      economy: ab.economy === 'bonus' ? 'bonus' : 'action',
      targetId: unit.id,
      targetName: unit.name,
      weight: w * noiseFor(unit, rng),
    };
  }

  if (ab.targeting === 'point-aoe') {
    const best = computeBestCircleAoE(unit, ab, enemies, alliesConscious);
    if (!best) return null;
    let w = ab.baseWeight;
    if (ab.avgDmg > 0) {
      w *= ab.avgDmg / 8;
    }
    w *= 1 + 0.6 * (best.enemiesHit - 1);
    if (best.weakEnemiesHit > 0) {
      w *= 1 + 4.5 * best.weakEnemiesHit;
    }
    const ffSlope = trait.friendlyFireSlope ?? 0.6;
    const ffFloor = trait.friendlyFireFloor ?? 0.05;
    w *= Math.max(ffFloor, 1 - ffSlope * best.alliesHit);
    w *= getTraitTagMultiplier(unit, ab);
    if (best.weakEnemiesHit === 0 || (unit.resourceScale ?? 5) >= 5) {
      w *= getResourceScaleMultiplier(unit, ab, false);
    }

    const d = edgeDistanceToPoint(unit, best.point);
    w *= d <= ab.rangeFt ? 1.0 : 0.6;
    if (ab.slotLevel > 0 && best.weakEnemiesHit === 0 && !shouldIgnoreSlotConservation(unit)) {
      w *= Math.max(0.3, 1 - 0.12 * ab.slotLevel);
    }
    if (ab.concentration && unit.concentration) {
      w *= trait.concDropPenalty ?? 0.3;
    }
    if (w <= 0) return null;
    const noise = noiseFor(unit, rng);
    return {
      abilityId: ab.id,
      abilityName: ab.name,
      economy: 'action',
      point: best.point,
      targetName: `${best.enemiesHit} foes`,
      weight: w * noise,
    };
  }

  if (ab.targeting === 'cone') {
    const best = computeBestConeAoE(unit, ab, enemies);
    if (!best) return null;
    let w = ab.baseWeight * (ab.avgDmg / 8);
    w *= 1 + 0.55 * (best.enemiesHit - 1);
    w *= getTraitTagMultiplier(unit, ab) * getResourceScaleMultiplier(unit, ab, false);
    const target = enemies.find((e) => e.id === best.targetId);
    const d = target ? edgeDistance(unit, target) : 0;
    w *= d <= (ab.aoe?.radius ?? 18) ? 1.2 : 0.6;
    const noise = noiseFor(unit, rng);
    return {
      abilityId: ab.id,
      abilityName: ab.name,
      economy: 'action',
      targetId: best.targetId,
      dir: best.dir,
      targetName: `${best.enemiesHit} heroes`,
      weight: w * noise,
    };
  }

  return null;
}

function scoreCandidates(
  unit: Unit,
  economy: 'action' | 'bonus',
  units: Unit[],
  summons: Summon[],
  rng: RngLike,
  resourceStance: ResourceStance = 'balanced',
): CandidateAction[] {
  const candidates: CandidateAction[] = [];

  for (const ab of unit.abilities) {
    if (ab.economy !== economy) continue;
    if (unit.vetoedThisTurn.includes(ab.id)) continue;
    if (!hasResources(unit, ab, units, resourceStance)) continue;
    if (unit.suppressMelee && ab.kind === 'weapon' && !ab.isRanged) continue;
    if (unit.cursedLockMelee && ab.kind !== 'weapon') continue;

    // Cannot cast summon spells again while one is already active
    if (ab.effect === 'spiritual_weapon' && summons.some((s) => s.ownerId === unit.id)) {
      continue;
    }

    const cand = scoreAbilityCandidate(unit, ab, units, rng);
    if (cand && cand.weight > 0) {
      if (unit.team === 'hero' && resourceStance === 'unleash' && (ab.slotLevel >= 2 || ab.chargeKey)) {
        cand.weight *= 1.45;
      }
      candidates.push(cand);
    }
  }

  // Active Spiritual Weapon bonus attack + Automatic Hero 2-Slot Quick-Belt Consumables!
  if (economy === 'bonus') {
    const activeSw = summons.find((s) => s.ownerId === unit.id);
    if (activeSw) {
      const enemies = getAllEnemies(unit, units);
      if (enemies.length > 0) {
        let bestEnemy = enemies[0];
        let bestD = dist(activeSw.pos, bestEnemy.pos);
        for (const e of enemies) {
          const d = dist(activeSw.pos, e.pos);
          if (d < bestD || e.hp < bestEnemy.hp * 0.5) {
            bestD = d;
            bestEnemy = e;
          }
        }
        const noise = noiseFor(unit, rng);
        candidates.push({
          abilityId: 'spiritual_weapon_strike',
          abilityName: 'Spiritual Mace Strike',
          economy: 'bonus',
          targetId: bestEnemy.id,
          targetName: bestEnemy.name,
          weight: 12 * noise,
          isSummonAttack: true,
          summonId: activeSw.id,
        });
      }
    }

    // Automatic AI Quick-Belt Consumable Scoring (2-slot Hero Quick-Belt)
    if (unit.team === 'hero' && unit.quickBelt && unit.quickBelt.length > 0) {
      const hpFrac = unit.hp / Math.max(1, unit.maxHp);
      const enemies = getAllEnemies(unit, units);
      const allies = getAllAllies(unit, units, true);
      const stanceMult = resourceStance === 'unleash' ? 1.4 : resourceStance === 'conserve' ? 0.35 : 1.0;

      for (let slotIdx = 0; slotIdx < Math.min(2, unit.quickBelt.length); slotIdx++) {
        const cons = unit.quickBelt[slotIdx];
        if (!cons) continue;
        let w = 0;
        if (cons.effect === 'heal' || cons.effect === 'greater_heal' || cons.effect === 'superior_heal') {
          const thresh = resourceStance === 'conserve' ? 0.25 : 0.48;
          if (hpFrac < thresh) {
            w = 18 * (1.2 - hpFrac) * (hasStatus(unit, 'potion_sickness') ? 0.55 : 1.0);
          }
        } else if (cons.effect === 'antitoxin') {
          if (hasStatus(unit, 'poisoned')) w = 24;
        } else if (cons.effect === 'resist_fire') {
          if (resourceStance !== 'conserve' && !unit.resistances?.includes('fire')) w = 9.5 * stanceMult;
        } else if (cons.effect === 'speed') {
          if (resourceStance !== 'conserve' && !hasStatus(unit, 'hasted')) w = 13 * stanceMult;
        } else if (cons.effect === 'oil_sharpness') {
          if (resourceStance !== 'conserve' && !unit.stagedBuffs?.includes('oil_sharpness')) w = 10 * stanceMult;
        } else if (cons.effect === 'scroll_fireball') {
          if (resourceStance !== 'conserve' && enemies.length >= 2) w = 13.5 * stanceMult;
        } else if (cons.effect === 'scroll_healing') {
          const hurtCount = allies.filter((a) => a.hp < a.maxHp * 0.55 || a.state === 'downed').length;
          if (hurtCount >= 2 || allies.some((a) => a.state === 'downed')) w = 22;
        }
        if (w > 0) {
          candidates.push({
            abilityId: `belt_use_${slotIdx}`,
            abilityName: cons.name,
            economy: 'bonus',
            targetId: unit.id,
            targetName: unit.name,
            weight: w * noiseFor(unit, rng),
            isBeltSlot: slotIdx as 0 | 1,
          });
        }
      }
    }

    // Add "None" option for bonus actions at base 4
    if (candidates.length > 0) {
      candidates.push({
        abilityId: 'bonus_none',
        abilityName: 'Hold Bonus',
        economy: 'bonus',
        weight: 4 * noiseFor(unit, rng),
        isNone: true,
      });
    }
  }

  if (economy === 'action' && candidates.length > 0) {
    const isPureCaster =
      unit.team === 'hero' &&
      unit.archetype === 'caster' &&
      unit.subclassName !== 'Bladesinging' &&
      unit.subclassName !== 'The Hexblade' &&
      !unit.cursedLockMelee &&
      (unit.customActionWeights?.attack ?? 5) < 8;
    if (isPureCaster) {
      const weaponCands: CandidateAction[] = [];
      const nonWeaponCands: CandidateAction[] = [];
      for (const c of candidates) {
        if (c.isNone) continue;
        const ab = unit.abilities.find((a) => a.id === c.abilityId);
        if (ab?.kind === 'weapon') weaponCands.push(c);
        else nonWeaponCands.push(c);
      }
      const spellTotal = nonWeaponCands.reduce((s, c) => s + c.weight, 0);
      const weaponTotal = weaponCands.reduce((s, c) => s + c.weight, 0);
      const maxWeaponTotal = spellTotal * 0.25; // max 20% share of total action weight
      if (spellTotal > 0 && weaponTotal > maxWeaponTotal && weaponTotal > 0) {
        const scale = maxWeaponTotal / weaponTotal;
        for (const c of weaponCands) {
          c.weight *= scale;
        }
      }
    }
  }

  return candidates;
}

export function chooseAction(
  unit: Unit,
  economy: 'action' | 'bonus',
  units: Unit[],
  summons: Summon[],
  rng: RngLike,
  resourceStance: ResourceStance = 'balanced',
): AIDecisionResult {
  const candidates = scoreCandidates(unit, economy, units, summons, rng, resourceStance);
  if (candidates.length === 0) {
    return { chosen: null, topOptions: [] };
  }

  const totalWeight = candidates.reduce((acc, c) => acc + c.weight, 0);
  if (totalWeight <= 0) {
    return { chosen: null, topOptions: [] };
  }

  const sorted = [...candidates].sort((a, b) => b.weight - a.weight);
  const topOptions: AIOptionScore[] = sorted.slice(0, 3).map((c) => ({
    abilityId: c.abilityId,
    abilityName: c.abilityName,
    targetId: c.targetId,
    targetName: c.targetName,
    weight: Number(c.weight.toFixed(2)),
    pct: Math.round((c.weight / totalWeight) * 100),
  }));

  // Roulette-wheel selection
  let roll = rng.chance() * totalWeight;
  let chosen = candidates[candidates.length - 1];
  for (const c of candidates) {
    roll -= c.weight;
    if (roll <= 0) {
      chosen = c;
      break;
    }
  }

  if (chosen.isNone) {
    return { chosen: null, topOptions };
  }
  return { chosen, topOptions };
}

export function previewActionOdds(
  unit: Unit,
  units: Unit[],
  summons: Summon[],
  resourceStance: ResourceStance = 'balanced',
): { action: AIOptionScore[]; bonus: AIOptionScore[] } {
  const stubRng: RngLike = { chance: () => 0.5 };
  const evalUnits: Unit[] = [...units];
  if (!evalUnits.some((u) => u.team !== unit.team && isConscious(u))) {
    const dummyEnemy: Unit = {
      ...unit,
      id: '__preview_dummy_foe__',
      name: 'Training Dummy',
      team: unit.team === 'hero' ? 'enemy' : 'hero',
      archetype: 'bruiser',
      pos: { x: unit.pos.x + (unit.team === 'hero' ? -28 : 28), y: unit.pos.y },
      desiredPoint: { x: unit.pos.x + (unit.team === 'hero' ? -28 : 28), y: unit.pos.y },
      hp: 60,
      maxHp: 60,
      baseMaxHp: 60,
      ac: 14,
      radius: 2.5,
      state: 'idle',
      statuses: [],
      concentration: null,
      abilities: [],
      isBoss: false,
    };
    evalUnits.push(dummyEnemy);
  }
  if (
    unit.abilities.some(
      (a) =>
        (a.targeting === 'ally' || a.targeting === 'multi-ally') &&
        (a.tags.includes('heal') || a.tags.includes('buff')),
    ) &&
    !evalUnits.some((u) => u.team === unit.team && u.id !== unit.id && isConscious(u))
  ) {
    const dummyAlly: Unit = {
      ...unit,
      id: '__preview_dummy_ally__',
      name: 'Party Ally',
      team: unit.team,
      archetype: 'frontliner',
      pos: { x: unit.pos.x + (unit.team === 'hero' ? -10 : 10), y: unit.pos.y + 4 },
      desiredPoint: { x: unit.pos.x + (unit.team === 'hero' ? -10 : 10), y: unit.pos.y + 4 },
      hp: 35,
      maxHp: 50,
      baseMaxHp: 50,
      ac: 15,
      radius: 2.5,
      state: 'idle',
      statuses: [],
      concentration: null,
      abilities: [],
      isBoss: false,
    };
    evalUnits.push(dummyAlly);
  }

  const format = (economy: 'action' | 'bonus'): AIOptionScore[] => {
    const cands = scoreCandidates(unit, economy, evalUnits, summons, stubRng, resourceStance);
    const total = cands.reduce((acc, c) => acc + c.weight, 0);
    if (total <= 0) return [];
    return [...cands]
      .sort((a, b) => b.weight - a.weight)
      .map((c) => ({
        abilityId: c.abilityId,
        abilityName: c.abilityName,
        targetId: c.targetId,
        targetName: c.targetName,
        weight: Number(c.weight.toFixed(2)),
        pct: Math.round((c.weight / total) * 100),
      }));
  };
  return {
    action: format('action'),
    bonus: format('bonus'),
  };
}

export function predictInitialTarget(unit: Unit, units: Unit[]): string | null {
  const heroes = units.filter((u) => u.team === 'hero' && isConscious(u));
  if (heroes.length === 0) return null;

  let nearest = heroes[0];
  let nearestD = edgeDistance(unit, nearest);
  for (const h of heroes) {
    const d = edgeDistance(unit, h);
    if (d < nearestD) {
      nearestD = d;
      nearest = h;
    }
  }

  switch (unit.archetype) {
    case 'sniper': {
      let lowAc = heroes[0];
      for (const h of heroes) {
        if (h.ac < lowAc.ac) lowAc = h;
      }
      return lowAc.id;
    }
    case 'flanker': {
      let prey = heroes[0];
      let bestScore = Infinity;
      for (const h of heroes) {
        const score = h.ac * 3 + h.hp;
        if (score < bestScore) {
          bestScore = score;
          prey = h;
        }
      }
      return prey.id;
    }
    default:
      return nearest.id;
  }
}

function unitHash(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function unitHashSign(id: string): -1 | 1 {
  return unitHash(id) % 2 === 0 ? 1 : -1;
}

function computeMeleeAttackSlot(
  unit: Unit,
  target: Unit,
  units: Unit[],
  preferOppositeOf?: Unit | null,
): Vec2 {
  const reach = getUnitMeleeReach(unit);
  const curEdge = edgeDistance(unit, target);
  const overlappingOther = units.some(
    (o) =>
      o.id !== unit.id &&
      o.id !== target.id &&
      isConscious(o) &&
      Math.hypot(unit.pos.x - o.pos.x, unit.pos.y - o.pos.y) < unit.radius + o.radius - 0.1,
  );
  if (curEdge <= reach - 0.2 && !overlappingOther && !preferOppositeOf) {
    return { ...unit.pos };
  }

  const slotR = target.radius + unit.radius + Math.min(2.0, Math.max(0.4, reach * 0.35));
  const hashSlot = unitHash(unit.id) % 12;

  let fx = 0;
  let fy = 0;
  let hasFlank = false;
  if (preferOppositeOf && preferOppositeOf.id !== unit.id && preferOppositeOf.id !== target.id) {
    const dx = target.pos.x - preferOppositeOf.pos.x;
    const dy = target.pos.y - preferOppositeOf.pos.y;
    const len = Math.hypot(dx, dy);
    if (len > 0.01) {
      fx = dx / len;
      fy = dy / len;
      hasFlank = true;
    }
  }

  let bestPos: Vec2 = { x: target.pos.x + slotR, y: target.pos.y };
  let bestScore = Infinity;

  for (let k = 0; k < 12; k++) {
    const theta = k * (Math.PI / 6);
    const ux = Math.cos(theta);
    const uy = Math.sin(theta);
    const px = target.pos.x + ux * slotR;
    const py = target.pos.y + uy * slotR;

    let score = Math.hypot(px - unit.pos.x, py - unit.pos.y);

    if (
      px < ARENA_BOUNDS.minX + 1.2 ||
      px > ARENA_BOUNDS.maxX - 1.2 ||
      py < ARENA_BOUNDS.minY + 1.2 ||
      py > ARENA_BOUNDS.maxY - 1.2
    ) {
      score += 500;
    }

    for (const o of units) {
      if (o.id === unit.id || o.id === target.id || !isConscious(o)) continue;
      const minClear = unit.radius + o.radius + 0.6;
      const od = Math.hypot(px - o.pos.x, py - o.pos.y);
      if (od < minClear) {
        score += 250 * (minClear - od + 1);
      }
      if (o.team === unit.team && o.desiredPoint) {
        const cd = Math.hypot(px - o.desiredPoint.x, py - o.desiredPoint.y);
        if (cd < minClear) {
          const oEdge = edgeDistance(o, target);
          if (oEdge + 0.5 < curEdge || (Math.abs(oEdge - curEdge) <= 0.5 && o.id < unit.id)) {
            score += 120;
          }
        }
      }
    }

    // Mild penalty if straight segment from unit.pos to slot passes through target body
    const svx = px - unit.pos.x;
    const svy = py - unit.pos.y;
    const sv2 = svx * svx + svy * svy;
    if (sv2 > 0.001) {
      const t = clamp(((target.pos.x - unit.pos.x) * svx + (target.pos.y - unit.pos.y) * svy) / sv2, 0, 1);
      const cx = unit.pos.x + svx * t;
      const cy = unit.pos.y + svy * t;
      if (Math.hypot(cx - target.pos.x, cy - target.pos.y) < target.radius + unit.radius * 0.5) {
        score += 8;
      }
    }

    if (hasFlank) {
      score -= 10 * (ux * fx + uy * fy);
    }

    if (unit.desiredPoint && Math.hypot(px - unit.desiredPoint.x, py - unit.desiredPoint.y) < 3.0) {
      score -= 3.5;
    }

    score += 0.05 * ((k + hashSlot) % 12);

    if (score < bestScore) {
      bestScore = score;
      bestPos = { x: px, y: py };
    }
  }

  return clampToArena(bestPos, 1);
}

function applyAllyCorridorYield(unit: Unit, baseTarget: Vec2, units: Unit[]): Vec2 {
  if (unit.state === 'casting') return baseTarget;

  for (const ally of units) {
    if (ally.id === unit.id || ally.team !== unit.team || !isConscious(ally)) continue;
    const centerDist = Math.hypot(unit.pos.x - ally.pos.x, unit.pos.y - ally.pos.y);
    if (centerDist >= unit.radius + ally.radius + 5.5) continue;

    const adx = ally.desiredPoint.x - ally.pos.x;
    const ady = ally.desiredPoint.y - ally.pos.y;
    const alen = Math.hypot(adx, ady);
    if (alen <= 2.5) continue;

    // Only yield to advancing melee/midline movers (avoid two backliners mutual-yielding)
    const allyIsBackline =
      ally.archetype === 'caster' || ally.archetype === 'sniper' || ally.archetype === 'support';
    if (allyIsBackline && alen <= 4.5) continue;

    const ax = adx / alen;
    const ay = ady / alen;
    const rx = unit.pos.x - ally.pos.x;
    const ry = unit.pos.y - ally.pos.y;
    const proj = rx * ax + ry * ay;
    const perp = rx * -ay + ry * ax;
    const clearBand = unit.radius + ally.radius + 1.2;

    if (proj > 0 && proj < centerDist + 2 && Math.abs(perp) < clearBand) {
      const sideOffset = unit.radius + ally.radius + 2.5;
      let yieldSign: -1 | 1;
      if (ally.avoidSide) {
        yieldSign = ally.avoidSide === 1 ? -1 : 1;
      } else if (Math.abs(perp) > 0.25) {
        yieldSign = perp >= 0 ? 1 : -1;
      } else {
        yieldSign = unitHashSign(unit.id);
      }

      const lineX = ally.pos.x + ax * proj;
      const lineY = ally.pos.y + ay * proj;
      const candPos = { x: lineX + -ay * yieldSign * sideOffset, y: lineY + ax * yieldSign * sideOffset };
      const altSign: -1 | 1 = yieldSign === 1 ? -1 : 1;
      const altPos = { x: lineX + -ay * altSign * sideOffset, y: lineY + ax * altSign * sideOffset };

      const inArena = (p: Vec2) =>
        p.x >= ARENA_BOUNDS.minX + 2 &&
        p.x <= ARENA_BOUNDS.maxX - 2 &&
        p.y >= ARENA_BOUNDS.minY + 2 &&
        p.y <= ARENA_BOUNDS.maxY - 2;

      const chosen = !inArena(candPos) && inArena(altPos) ? altPos : candPos;
      return clampToArena(chosen, 2);
    }
  }

  return baseTarget;
}

interface RangedZoneConfig {
  kiteDist: number;
  idealMin: number;
  idealMax: number;
  zoneMinX: number;
  zoneMaxX: number;
  anchorPos?: Vec2;
}

function pickRangedTacticalPoint(
  unit: Unit,
  units: Unit[],
  enemies: Unit[],
  nearest: Unit,
  nearestD: number,
  cfg: RangedZoneConfig,
): Vec2 {
  const finalize = (rawTarget: Vec2): Vec2 => {
    const yielded = applyAllyCorridorYield(unit, rawTarget, units);
    if (unit.team === 'enemy' && unit.archetype === 'caster') {
      return { x: Math.min(yielded.x, -4), y: yielded.y };
    }
    return yielded;
  };

  if ((unit.postActionHold ?? 0) > 0 && nearestD >= cfg.kiteDist - 4) {
    return finalize({ ...unit.pos });
  }

  if (
    unit.tacticalPoint &&
    Math.hypot(unit.tacticalPoint.x - unit.pos.x, unit.tacticalPoint.y - unit.pos.y) <= 1.25
  ) {
    unit.repositionTimer = Math.min(unit.repositionTimer ?? 0, 0.35);
  }

  const minEnemyDistAt = (px: number, py: number): number => {
    let minE = Infinity;
    for (const e of enemies) {
      const ed = Math.max(0, Math.hypot(px - e.pos.x, py - e.pos.y) - unit.radius - e.radius);
      if (ed < minE) minE = ed;
    }
    return minE;
  };

  const tp = unit.tacticalPoint;
  const isUrgentKite =
    nearestD < cfg.kiteDist && (!tp || minEnemyDistAt(tp.x, tp.y) < cfg.kiteDist - 1);

  const needsRefresh =
    !tp ||
    (unit.repositionTimer ?? 0) <= 0 ||
    isUrgentKite ||
    tp.x < cfg.zoneMinX ||
    tp.x > cfg.zoneMaxX ||
    tp.y < ARENA_BOUNDS.minY + 2 ||
    tp.y > ARENA_BOUNDS.maxY - 2 ||
    Math.max(0, dist(tp, nearest.pos) - unit.radius - nearest.radius) > cfg.idealMax + 6 ||
    units.some(
      (a) =>
        a.id !== unit.id &&
        a.team === unit.team &&
        isConscious(a) &&
        Math.hypot(a.pos.x - tp.x, a.pos.y - tp.y) < 4.5,
    );

  if (needsRefresh) {
    const hash = unitHash(unit.id);
    const step = unit.repositionCount ?? 0;
    unit.repositionCount = step + 1;
    const baseAngle = ((hash % 12) + step * 5) * ((Math.PI * 2) / 12);
    const minY = ARENA_BOUNDS.minY + 2.5;
    const maxY = ARENA_BOUNDS.maxY - 2.5;

    const candidates: Vec2[] = [];
    for (let k = 0; k < 12; k++) {
      const ang = baseAngle + k * ((Math.PI * 2) / 12);
      const r = k % 2 === 0 ? 10 : 14;
      candidates.push({
        x: clamp(unit.pos.x + Math.cos(ang) * r, cfg.zoneMinX, cfg.zoneMaxX),
        y: clamp(unit.pos.y + Math.sin(ang) * r, minY, maxY),
      });
    }

    const midX = (cfg.zoneMinX + cfg.zoneMaxX) * 0.5;
    const deepX = unit.team === 'hero' ? cfg.zoneMaxX - 3 : cfg.zoneMinX + 3;
    const fwdX = unit.team === 'hero' ? cfg.zoneMinX + 6 : cfg.zoneMaxX - 6;
    const pockets: Vec2[] = [
      { x: fwdX, y: -11 },
      { x: fwdX, y: 11 },
      { x: midX, y: -12 },
      { x: midX, y: 0 },
      { x: midX, y: 12 },
      { x: deepX, y: -9 },
      { x: deepX, y: 9 },
    ];
    for (const pk of pockets) {
      candidates.push({
        x: clamp(pk.x, cfg.zoneMinX, cfg.zoneMaxX),
        y: clamp(pk.y, minY, maxY),
      });
    }

    const allies = units.filter(
      (a) => a.id !== unit.id && a.team === unit.team && isConscious(a),
    );
    let best: Vec2 = { ...unit.pos };
    let bestScore = Infinity;

    for (let k = 0; k < candidates.length; k++) {
      const px = candidates[k].x;
      const py = candidates[k].y;
      let score = 0;

      const minEnemyEdge = minEnemyDistAt(px, py);
      const nearestEnemyEdge = Math.max(
        0,
        Math.hypot(px - nearest.pos.x, py - nearest.pos.y) - unit.radius - nearest.radius,
      );

      if (minEnemyEdge < cfg.idealMin) {
        score += (cfg.idealMin - minEnemyEdge) * 4.2;
      }
      if (nearestEnemyEdge > cfg.idealMax) {
        score += (nearestEnemyEdge - cfg.idealMax) * 1.4;
      }

      for (const a of allies) {
        const da = Math.hypot(px - a.pos.x, py - a.pos.y);
        if (da < 9.5) {
          score += (9.5 - da) * 4.5;
        }
        if (a.tacticalPoint) {
          const dtp = Math.hypot(px - a.tacticalPoint.x, py - a.tacticalPoint.y);
          if (dtp < 8.0) {
            score += (8.0 - dtp) * 3.5;
          }
        }
        const isBacklineOrRanged =
          a.archetype === 'caster' ||
          a.archetype === 'sniper' ||
          a.archetype === 'support' ||
          a.weaponVisual === 'bow' ||
          a.weaponVisual === 'crossbow';
        if (isBacklineOrRanged) {
          const dxAlly = Math.abs(px - a.pos.x);
          if (dxAlly < 5.0) {
            score += (5.0 - dxAlly) * 2.4;
          }
          if (a.tacticalPoint && Math.abs(px - a.tacticalPoint.x) < 5.0) {
            score += 4.5;
          }
        }

        const adx = a.desiredPoint.x - a.pos.x;
        const ady = a.desiredPoint.y - a.pos.y;
        const alen = Math.hypot(adx, ady);
        if (alen > 2.5) {
          const ax = adx / alen;
          const ay = ady / alen;
          const rx = px - a.pos.x;
          const ry = py - a.pos.y;
          const proj = rx * ax + ry * ay;
          const perp = Math.abs(rx * -ay + ry * ax);
          if (proj > 0 && proj < alen + 4 && perp < a.radius + unit.radius + 1.5) {
            score += 12;
          }
        }
      }

      const wallMarginX = Math.min(px - ARENA_BOUNDS.minX, ARENA_BOUNDS.maxX - px);
      if (wallMarginX < 6.5) {
        score += (6.5 - wallMarginX) * 2.4;
      }
      const wallMarginY = Math.min(py - ARENA_BOUNDS.minY, ARENA_BOUNDS.maxY - py);
      if (wallMarginY < 4.0) {
        score += (4.0 - wallMarginY) * 1.8;
      }

      if (cfg.anchorPos) {
        score += Math.hypot(px - cfg.anchorPos.x, py - cfg.anchorPos.y) * 0.35;
      }

      const moveDist = Math.hypot(px - unit.pos.x, py - unit.pos.y);
      if (nearestD >= cfg.kiteDist) {
        if (moveDist < 6.5) {
          score += (6.5 - moveDist) * 3.8;
        }
        if (moveDist > 16.5) {
          score += (moveDist - 16.5) * 1.0;
        }
      }

      score += ((k + hash + step * 3) % 7) * 0.45;

      if (score < bestScore) {
        bestScore = score;
        best = { x: px, y: py };
      }
    }

    unit.tacticalPoint = best;
    unit.repositionTimer = isUrgentKite ? 1.15 : 2.1 + (hash % 13) * 0.1;
  }

  return finalize(unit.tacticalPoint!);
}

export function computeDesiredPoint(unit: Unit, units: Unit[]): Vec2 {
  const enemies = getAllEnemies(unit, units);
  if (enemies.length === 0) return { ...unit.pos };

  // If unit has a pending action that is out of range, move only just into range for ranged actions
  // (never charge into melee), and hold position if already in range.
  if (unit.pendingAction) {
    const pendingAb = unit.abilities.find((a) => a.id === unit.pendingAction?.abilityId);
    if (unit.pendingAction.targetId) {
      const tgt = units.find((u) => u.id === unit.pendingAction?.targetId);
      if (tgt && isConscious(tgt)) {
        if (pendingAb?.isRanged) {
          const curD = edgeDistance(unit, tgt);
          if (curD <= pendingAb.rangeFt) {
            return applyAllyCorridorYield(unit, { ...unit.pos }, units);
          }
          const desiredCenterDist =
            tgt.radius + unit.radius + Math.max(14, pendingAb.rangeFt - 6);
          const dx = unit.pos.x - tgt.pos.x;
          const dy = unit.pos.y - tgt.pos.y;
          const len = Math.hypot(dx, dy) || 1;
          return clampToArena(
            {
              x: tgt.pos.x + (dx / len) * desiredCenterDist,
              y: tgt.pos.y + (dy / len) * desiredCenterDist,
            },
            2,
          );
        }
        // Opportunist flank preference + anti-stacking surround slot when closing into melee
        let engager: Unit | null = null;
        if (unit.trait === 'opportunist') {
          engager =
            units.find(
              (u) =>
                u.id !== unit.id &&
                u.team === unit.team &&
                isConscious(u) &&
                edgeDistance(u, tgt) <= 6,
            ) ?? null;
        }
        return computeMeleeAttackSlot(unit, tgt, units, engager);
      }
    }
    if (unit.pendingAction.point) {
      if (pendingAb) {
        const curD = edgeDistanceToPoint(unit, unit.pendingAction.point);
        if (curD <= pendingAb.rangeFt) {
          return applyAllyCorridorYield(unit, { ...unit.pos }, units);
        }
        if (pendingAb.isRanged) {
          const desiredCenterDist = unit.radius + Math.max(12, pendingAb.rangeFt - 6);
          const dx = unit.pos.x - unit.pendingAction.point.x;
          const dy = unit.pos.y - unit.pendingAction.point.y;
          const len = Math.hypot(dx, dy) || 1;
          return clampToArena(
            {
              x: unit.pendingAction.point.x + (dx / len) * desiredCenterDist,
              y: unit.pendingAction.point.y + (dy / len) * desiredCenterDist,
            },
            2,
          );
        }
      }
      return clampToArena(unit.pendingAction.point, 1);
    }
  }

  // Nearest conscious enemy
  let nearest = enemies[0];
  let nearestD = edgeDistance(unit, nearest);
  for (const e of enemies) {
    const d = edgeDistance(unit, e);
    if (d < nearestD) {
      nearestD = d;
      nearest = e;
    }
  }

  // Mirror spellcasting distance for all ranged weapon users (bows, crossbows, hand crossbows, etc.)
  const weaponActions = unit.abilities.filter((a) => a.kind === 'weapon' && a.economy === 'action');
  const rangedWeaponActions = weaponActions.filter((a) => a.isRanged);
  const isRangedWeaponHero =
    unit.team === 'hero' &&
    rangedWeaponActions.length > 0 &&
    (weaponActions.every((a) => a.isRanged) ||
      unit.weaponVisual === 'bow' ||
      unit.weaponVisual === 'crossbow');
  const isMeleeSwappedCasterOrRanger =
    unit.team === 'hero' &&
    unit.visualKind === 'ranger' &&
    weaponActions.length > 0 &&
    weaponActions.every((a) => !a.isRanged);

  if (isRangedWeaponHero) {
    const maxWepRange = Math.max(...rangedWeaponActions.map((a) => a.rangeFt));
    if (maxWepRange >= 60) {
      const kiteDist = unit.ignoreRangedMeleeDisadv ? 16 : 22;
      return pickRangedTacticalPoint(unit, units, enemies, nearest, nearestD, {
        kiteDist,
        idealMin: kiteDist + 2,
        idealMax: Math.min(46, maxWepRange - 8),
        zoneMinX: 6,
        zoneMaxX: ARENA_BOUNDS.maxX - 3.5,
      });
    }

    const kiteDist = Math.min(16, Math.max(12, Math.round(maxWepRange * 0.35)));
    const idealMax = Math.max(22, maxWepRange - 6);
    return pickRangedTacticalPoint(unit, units, enemies, nearest, nearestD, {
      kiteDist,
      idealMin: kiteDist + 2,
      idealMax,
      zoneMinX: 4,
      zoneMaxX: ARENA_BOUNDS.maxX - 4,
    });
  }
  if (isMeleeSwappedCasterOrRanger) {
    return computeMeleeAttackSlot(unit, nearest, units);
  }

  switch (unit.archetype) {
    case 'frontliner': {
      // Stalwart moves to peel for hurt allies if needed
      const hurtAlly = findMostHurtAlly(unit, units);
      if (hurtAlly && hurtAlly.hp < hurtAlly.maxHp * 0.65) {
        const threat = findThreatToAlly(hurtAlly, enemies);
        if (threat) return computeMeleeAttackSlot(unit, threat, units);
      }
      return computeMeleeAttackSlot(unit, nearest, units);
    }
    case 'bruiser':
      return computeMeleeAttackSlot(unit, nearest, units);
    case 'leader': {
      let best = nearest;
      let mostAllies = -1;
      for (const e of enemies) {
        const c = countAlliesEngaging(unit, e, units);
        if (c > mostAllies) {
          mostAllies = c;
          best = e;
        }
      }
      return computeMeleeAttackSlot(unit, best, units);
    }
    case 'boss':
      return computeMeleeAttackSlot(unit, nearest, units);
    case 'skirmisher': {
      // Rogue: flank opposite an engaging ally around nearest/engaged enemy
      let target = nearest;
      for (const e of enemies) {
        if (countAlliesEngaging(unit, e, units) > 0) {
          target = e;
          break;
        }
      }
      const engager =
        units.find(
          (u) => u.id !== unit.id && u.team === unit.team && isConscious(u) && edgeDistance(u, target) <= 6,
        ) ?? null;
      return computeMeleeAttackSlot(unit, target, units, engager);
    }
    case 'flanker': {
      // Dire Wolves path along outer lanes inside the arena toward lowest AC/HP hero, then dive
      let prey = enemies[0];
      let preyScore = Infinity;
      for (const e of enemies) {
        const s = e.ac * 3 + e.hp;
        if (s < preyScore) {
          preyScore = s;
          prey = e;
        }
      }
      const laneY = unit.pos.y >= 0 ? ARENA_BOUNDS.maxY - 2 : ARENA_BOUNDS.minY + 2;
      if (unit.pos.x < prey.pos.x - 10 && Math.abs(unit.pos.y - prey.pos.y) > 8) {
        return { x: clamp(prey.pos.x, ARENA_BOUNDS.minX + 2, ARENA_BOUNDS.maxX - 2), y: laneY };
      }
      return computeMeleeAttackSlot(unit, prey, units);
    }
    case 'sniper': {
      const isHero = unit.team === 'hero';
      return pickRangedTacticalPoint(unit, units, enemies, nearest, nearestD, {
        kiteDist: 22,
        idealMin: 25,
        idealMax: 46,
        zoneMinX: isHero ? 6 : ARENA_BOUNDS.minX + 3.5,
        zoneMaxX: isHero ? ARENA_BOUNDS.maxX - 3.5 : -10,
      });
    }
    case 'support': {
      if (unit.team === 'hero') {
        const fighter = units.find(
          (u) =>
            u.team === 'hero' &&
            u.id !== unit.id &&
            isConscious(u) &&
            (u.archetype === 'frontliner' || u.archetype === 'bruiser') &&
            u.weaponVisual !== 'bow' &&
            u.weaponVisual !== 'crossbow',
        );
        const anchorPos = fighter
          ? {
              x: clamp(fighter.pos.x + 14, 6, ARENA_BOUNDS.maxX - 5),
              y: clamp(fighter.pos.y, ARENA_BOUNDS.minY + 3, ARENA_BOUNDS.maxY - 3),
            }
          : undefined;
        return pickRangedTacticalPoint(unit, units, enemies, nearest, nearestD, {
          kiteDist: 17,
          idealMin: 20,
          idealMax: 40,
          zoneMinX: 4,
          zoneMaxX: ARENA_BOUNDS.maxX - 3.5,
          anchorPos,
        });
      } else {
        const frontline = units.find(
          (u) =>
            u.team === 'enemy' &&
            u.id !== unit.id &&
            isConscious(u) &&
            (u.archetype === 'bruiser' || u.archetype === 'leader'),
        );
        const anchorPos = frontline
          ? {
              x: clamp(frontline.pos.x - 12, ARENA_BOUNDS.minX + 5, -10),
              y: clamp(frontline.pos.y, ARENA_BOUNDS.minY + 3, ARENA_BOUNDS.maxY - 3),
            }
          : undefined;
        return pickRangedTacticalPoint(unit, units, enemies, nearest, nearestD, {
          kiteDist: 17,
          idealMin: 20,
          idealMax: 40,
          zoneMinX: ARENA_BOUNDS.minX + 3.5,
          zoneMaxX: -8,
          anchorPos,
        });
      }
    }
    case 'caster': {
      const isHero = unit.team === 'hero';
      const offensiveSpellRanges = unit.abilities
        .filter((a) => a.kind === 'spell' && a.targeting === 'enemy' && a.isRanged && a.rangeFt > 0)
        .map((a) => a.rangeFt);
      const maxSpellRange =
        offensiveSpellRanges.length > 0 ? Math.max(...offensiveSpellRanges) : 60;
      return pickRangedTacticalPoint(unit, units, enemies, nearest, nearestD, {
        kiteDist: 20,
        idealMin: 23,
        idealMax: Math.min(44, Math.max(28, maxSpellRange - 8)),
        zoneMinX: isHero ? 6 : ARENA_BOUNDS.minX + 3.5,
        zoneMaxX: isHero ? ARENA_BOUNDS.maxX - 3.5 : -10,
      });
    }
  }
}
