import {
  ARENA_MAX_X,
  ARENA_MAX_Z,
  ARENA_MIN_X,
  ARENA_MIN_Z,
  BOSS_TELEGRAPH_SECONDS,
  CAST_WINDUP_SECONDS,
  ENEMY_ZONE,
  HERO_ZONE,
  INSPIRATION_FREEZE_SECONDS,
  ROUND_DURATION_SECONDS,
  SANDBOX_INSPIRATION_MAX,
  SUDDEN_DEATH_INTERVAL_SECONDS,
  SUDDEN_DEATH_START_SECONDS,
  UNIT_COLLISION_RADIUS,
  type ZoneBounds,
} from '../app/config';
import { HERO_FORMATIONS, createSandboxParty } from '../data/classes';
import { getEncounterDef, spawnEncounterEnemies } from '../data/encounters';
import { getActionDef } from '../data/spells';
import {
  EvaluatedAction,
  dist2d,
  evaluateUnitActions,
  hasAdjacentAllyOfTarget,
  isPointInCone,
  pickWeightedAction,
  toProbabilityEntries,
} from './ai';
import { SeededRng, rollD20, rollDice } from './dice';
import {
  abilityMod,
  applyHealToUnit,
  getAttackAdvantageState,
  getEffectiveAc,
  getInitiativeModifier,
  hasStatus,
  resolveAttackRoll,
  resolveConcentrationSave,
  resolveDeathSave,
  resolveSavingThrow,
  rollActionDamage,
} from './rules5e';
import type {
  ActionProbabilityEntry,
  ActiveCastWindup,
  ActiveStatus,
  ActiveZone,
  BattleBlunder,
  CombatEvent,
  CombatPhase,
  CombatStateSnapshot,
  EncounterId,
  FormationPresetId,
  ICombatEngine,
  SpellOrActionDef,
  UnitReachAndRanges,
  UnitState,
  Vec2,
} from './types';

function clampToZone(x: number, z: number, bounds: ZoneBounds): Vec2 {
  return {
    x: Math.max(bounds.minX, Math.min(bounds.maxX, x)),
    z: Math.max(bounds.minZ, Math.min(bounds.maxZ, z)),
  };
}

function cloneUnit(u: UnitState): UnitState {
  return {
    ...u,
    pos: { ...u.pos },
    abilities: { ...u.abilities },
    saveProficiencies: [...u.saveProficiencies],
    alignment: { ...u.alignment },
    trait: { ...u.trait },
    spellSlots: { ...u.spellSlots },
    maxSpellSlots: { ...u.maxSpellSlots },
    knownActionIds: [...u.knownActionIds],
    activeStatuses: u.activeStatuses.map((s) => ({ ...s })),
    stats: { ...u.stats },
  };
}

export class CombatEngine implements ICombatEngine {
  private readonly rng: SeededRng;
  private encounterId: EncounterId = 'goblin_warband';
  private encounterTitle = 'Goblin Warband';
  private threatLabel = 'Standard Skirmish';
  private goldReward = 45;
  private xpReward = 180;
  private phase: CombatPhase = 'staging';
  private elapsedSeconds = 0;
  private suddenDeathStacks = 0;
  private inspirationCharges = SANDBOX_INSPIRATION_MAX;
  private maxInspirationCharges = SANDBOX_INSPIRATION_MAX;
  private freezeSecondsRemaining = 0;
  private units: UnitState[] = [];
  private baseMaxHpMap = new Map<string, number>();
  private activeWindups: ActiveCastWindup[] = [];
  private activeZones: ActiveZone[] = [];
  private blunders: BattleBlunder[] = [];
  private zoneCounter = 0;

  constructor(seed = 2026) {
    this.rng = new SeededRng(seed);
    this.loadEncounter('goblin_warband');
  }

  loadEncounter(encounterId: EncounterId): CombatStateSnapshot {
    const def = getEncounterDef(encounterId);
    this.encounterId = encounterId;
    this.encounterTitle = def.title;
    this.threatLabel = def.threatLabel;
    this.goldReward = def.goldReward;
    this.xpReward = def.xpReward;
    this.phase = 'staging';
    this.elapsedSeconds = 0;
    this.suddenDeathStacks = 0;
    this.inspirationCharges = SANDBOX_INSPIRATION_MAX;
    this.maxInspirationCharges = SANDBOX_INSPIRATION_MAX;
    this.freezeSecondsRemaining = 0;
    this.activeWindups = [];
    this.activeZones = [];
    this.blunders = [];
    this.zoneCounter = 0;

    const heroes = createSandboxParty('2f2b');
    const enemies = spawnEncounterEnemies(encounterId);
    this.units = [...heroes, ...enemies];
    this.baseMaxHpMap.clear();
    for (const u of this.units) {
      this.baseMaxHpMap.set(u.id, u.maxHp);
    }

    this.separateTeamUnits('hero', HERO_ZONE);
    this.separateTeamUnits('enemy', ENEMY_ZONE);
    this.refreshEnemyIntentTargets();

    return this.getState();
  }

  resetEncounter(): CombatStateSnapshot {
    return this.loadEncounter(this.encounterId);
  }

  setUnitPosition(unitId: string, x: number, z: number): Vec2 {
    const unit = this.units.find((u) => u.id === unitId);
    if (!unit) {
      return { x, z };
    }

    const bounds =
      this.phase === 'staging'
        ? unit.team === 'hero'
          ? HERO_ZONE
          : ENEMY_ZONE
        : {
            minX: ARENA_MIN_X + 0.5,
            maxX: ARENA_MAX_X - 0.5,
            minZ: ARENA_MIN_Z + 0.45,
            maxZ: ARENA_MAX_Z - 0.45,
          };

    const clamped = clampToZone(x, z, bounds);
    unit.pos.x = clamped.x;
    unit.pos.z = clamped.z;

    this.separateAroundMovedUnit(unit, bounds);
    this.refreshEnemyIntentTargets();

    return { x: unit.pos.x, z: unit.pos.z };
  }

  applyFormation(preset: FormationPresetId): CombatStateSnapshot {
    if (this.phase !== 'staging') {
      return this.getState();
    }
    const formation = HERO_FORMATIONS[preset];
    for (const unit of this.units) {
      if (unit.team === 'hero' && unit.classId) {
        const target = formation[unit.classId];
        const clamped = clampToZone(target.x, target.z, HERO_ZONE);
        unit.pos.x = clamped.x;
        unit.pos.z = clamped.z;
      }
    }
    this.separateTeamUnits('hero', HERO_ZONE);
    this.refreshEnemyIntentTargets();
    return this.getState();
  }

  startCombat(): CombatEvent[] {
    this.phase = 'combat';
    this.elapsedSeconds = 0;
    this.suddenDeathStacks = 0;
    this.freezeSecondsRemaining = 0;
    this.activeWindups = [];
    this.activeZones = [];
    this.blunders = [];

    const rolls: Array<{
      unitId: string;
      unitName: string;
      team: UnitState['team'];
      d20: number;
      modifier: number;
      total: number;
    }> = [];

    for (const unit of this.units) {
      const mod = getInitiativeModifier(unit);
      const res = rollD20(this.rng, mod, 'normal');
      unit.initiativeRoll = res.total;
      unit.reactionAvailable = true;
      unit.reactionCooldown = 0;
      rolls.push({
        unitId: unit.id,
        unitName: unit.name,
        team: unit.team,
        d20: res.d20,
        modifier: mod,
        total: res.total,
      });
    }

    rolls.sort((a, b) => b.total - a.total);
    const maxInit = rolls[0]?.total ?? 20;
    const minInit = rolls[rolls.length - 1]?.total ?? 1;
    const span = Math.max(1, maxInit - minInit);

    for (const unit of this.units) {
      const normalized = (unit.initiativeRoll - minInit) / span;
      const ratio = 0.15 + 0.7 * normalized;
      unit.actionTimer = Number((unit.actionInterval * ratio).toFixed(3));
    }

    this.refreshEnemyIntentTargets();

    return [
      {
        type: 'INITIATIVE_ROLLED',
        timestamp: 0,
        rolls,
      },
    ];
  }

  step(dtSeconds: number): CombatEvent[] {
    if (this.phase !== 'combat' || dtSeconds <= 0) {
      return [];
    }

    const events: CombatEvent[] = [];
    const maxSubStep = 0.05;
    let remaining = dtSeconds;

    while (remaining > 1e-6 && this.phase === 'combat') {
      const stepDt = Math.min(remaining, maxSubStep);
      remaining -= stepDt;
      this.stepSlice(stepDt, events);
    }

    return events;
  }

  vetoWindup(unitId: string): CombatEvent[] {
    if (this.phase !== 'combat' || this.inspirationCharges <= 0) {
      return [];
    }

    const windupIdx = this.activeWindups.findIndex(
      (w) => w.unitId === unitId && w.team === 'hero',
    );
    if (windupIdx === -1) {
      return [];
    }

    const unit = this.units.find((u) => u.id === unitId);
    if (!unit || unit.isDead || unit.isDowned) {
      return [];
    }

    const vetoed = this.activeWindups[windupIdx]!;
    this.activeWindups.splice(windupIdx, 1);

    this.inspirationCharges = Math.max(0, this.inspirationCharges - 1);
    this.freezeSecondsRemaining = INSPIRATION_FREEZE_SECONDS;

    const vetoRoll = rollD20(this.rng, 0, 'normal');
    const events: CombatEvent[] = [
      {
        type: 'CAST_WINDUP_CANCELLED',
        timestamp: this.elapsedSeconds,
        unitId: unit.id,
        unitName: unit.name,
        actionName: vetoed.actionName,
        reason: 'vetoed',
      },
    ];

    const rerolled = pickWeightedAction(this.rng, unit, this.units, vetoed.actionId);
    const chosen = rerolled ?? pickWeightedAction(this.rng, unit, this.units);
    const newActionName = chosen ? chosen.action.name : vetoed.actionName;

    events.push({
      type: 'INSPIRATION_REROLL',
      timestamp: this.elapsedSeconds,
      unitId: unit.id,
      unitName: unit.name,
      vetoedActionName: vetoed.actionName,
      newActionName,
      d20: vetoRoll.d20,
      chargesLeft: this.inspirationCharges,
      pos: { ...unit.pos },
    });

    if (chosen) {
      const windup = this.createWindup(unit, chosen, false);
      this.activeWindups.push(windup);
      events.push({
        type: 'CAST_WINDUP_START',
        timestamp: this.elapsedSeconds,
        windup: { ...windup, targetPos: { ...windup.targetPos } },
      });
    }

    return events;
  }

  getActionProbabilities(unitId: string): ActionProbabilityEntry[] {
    const unit = this.units.find((u) => u.id === unitId);
    if (!unit) {
      return [];
    }
    return toProbabilityEntries(evaluateUnitActions(unit, this.units));
  }

  getEnemyIntentTarget(enemyId: string): string | null {
    const enemy = this.units.find((u) => u.id === enemyId);
    if (!enemy || enemy.isDead || enemy.isDowned) {
      return null;
    }
    const evaluated = evaluateUnitActions(enemy, this.units);
    const topTarget = evaluated[0]?.targetUnit?.id;
    if (topTarget) {
      return topTarget;
    }
    const livingHeroes = this.units.filter((u) => u.team === 'hero' && !u.isDead && !u.isDowned);
    livingHeroes.sort((a, b) => dist2d(enemy.pos, a.pos) - dist2d(enemy.pos, b.pos));
    return livingHeroes[0]?.id ?? null;
  }

  getUnitReachAndRanges(unitId: string): UnitReachAndRanges {
    const unit = this.units.find((u) => u.id === unitId);
    if (!unit) {
      return { meleeReach: 1.4, touchRange: 1.5, spellRange: 6.0 };
    }
    return {
      meleeReach: unit.attackReach,
      touchRange: 1.5,
      spellRange: unit.spellRange,
    };
  }

  getState(): CombatStateSnapshot {
    let worstBlunder: BattleBlunder | null = null;
    for (const b of this.blunders) {
      if (!worstBlunder || b.severity > worstBlunder.severity) {
        worstBlunder = { ...b };
      }
    }

    return {
      encounterId: this.encounterId,
      encounterTitle: this.encounterTitle,
      threatLabel: this.threatLabel,
      phase: this.phase,
      elapsedSeconds: Number(this.elapsedSeconds.toFixed(3)),
      suddenDeathStacks: this.suddenDeathStacks,
      inspirationCharges: this.inspirationCharges,
      maxInspirationCharges: this.maxInspirationCharges,
      freezeSecondsRemaining: Number(this.freezeSecondsRemaining.toFixed(3)),
      units: this.units.map(cloneUnit),
      activeWindups: this.activeWindups.map((w) => ({ ...w, targetPos: { ...w.targetPos } })),
      activeZones: this.activeZones.map((z) => ({ ...z, center: { ...z.center } })),
      blunders: this.blunders.map((b) => ({ ...b })),
      worstBlunder,
      goldReward: this.goldReward,
      xpReward: this.xpReward,
    };
  }

  // === INTERNAL STEP LOGIC ===

  private stepSlice(stepDt: number, events: CombatEvent[]): void {
    if (this.freezeSecondsRemaining > 0) {
      this.freezeSecondsRemaining = Math.max(0, this.freezeSecondsRemaining - stepDt);
      return;
    }

    this.elapsedSeconds += stepDt;

    // Sudden Death progression
    const desiredSuddenStacks =
      this.elapsedSeconds >= SUDDEN_DEATH_START_SECONDS
        ? 1 +
          Math.floor(
            (this.elapsedSeconds - SUDDEN_DEATH_START_SECONDS) / SUDDEN_DEATH_INTERVAL_SECONDS,
          )
        : 0;
    if (desiredSuddenStacks > this.suddenDeathStacks) {
      this.suddenDeathStacks = desiredSuddenStacks;
      events.push({
        type: 'SUDDEN_DEATH_TICK',
        timestamp: this.elapsedSeconds,
        stacks: this.suddenDeathStacks,
        bonusDamagePct: this.suddenDeathStacks * 25,
        healingReductionPct: Math.min(100, this.suddenDeathStacks * 25),
      });
    }

    // Tick active zones & statuses
    this.tickZones(stepDt);
    this.tickStatusesAndReactions(stepDt);

    // Boss Phase 2 & Legendary Timer
    this.tickBossMechanics(stepDt, events);

    // Tick active windups
    const completedWindups: ActiveCastWindup[] = [];
    for (let i = this.activeWindups.length - 1; i >= 0; i -= 1) {
      const w = this.activeWindups[i]!;
      const caster = this.units.find((u) => u.id === w.unitId);
      if (!caster || caster.isDead || caster.isDowned) {
        this.activeWindups.splice(i, 1);
        events.push({
          type: 'CAST_WINDUP_CANCELLED',
          timestamp: this.elapsedSeconds,
          unitId: w.unitId,
          unitName: w.unitName,
          actionName: w.actionName,
          reason: 'downed',
        });
        continue;
      }

      // Track target position if single-target unit moved slightly
      if (w.targetUnitId && w.aoeShape === 'none') {
        const tgt = this.units.find((u) => u.id === w.targetUnitId && !u.isDead);
        if (tgt) {
          w.targetPos.x = tgt.pos.x;
          w.targetPos.z = tgt.pos.z;
        }
      }

      w.elapsedSeconds += stepDt;
      if (w.elapsedSeconds >= w.totalSeconds) {
        this.activeWindups.splice(i, 1);
        completedWindups.push(w);
      }
    }

    for (const w of completedWindups) {
      this.resolveCompletedWindup(w, events);
      if (this.checkVictoryOrDefeat(events)) {
        return;
      }
    }

    // Tick unit timers, death saves, movement, and new windups
    for (const unit of this.units) {
      if (unit.isDead) {
        continue;
      }

      if (unit.isDowned) {
        if (!unit.isStabilized) {
          unit.actionTimer += stepDt;
          if (unit.actionTimer >= unit.actionInterval) {
            unit.actionTimer = 0;
            this.performDeathSave(unit, events);
            if (this.checkVictoryOrDefeat(events)) {
              return;
            }
          }
        }
        continue;
      }

      const isWindingUp = this.activeWindups.some((w) => w.unitId === unit.id);
      if (isWindingUp) {
        continue;
      }

      // Movement & Opportunity Attacks
      this.moveUnitStep(unit, stepDt, events);
      if (this.checkVictoryOrDefeat(events)) {
        return;
      }

      if (unit.isDead || unit.isDowned) {
        continue;
      }

      // Action Timer advancement
      if (!hasStatus(unit, 'lethargy')) {
        const speedMult = hasStatus(unit, 'hasted')
          ? 1.45
          : hasStatus(unit, 'webbed')
            ? 0.85
            : 1.0;
        unit.actionTimer = Math.min(unit.actionInterval, unit.actionTimer + stepDt * speedMult);
      }

      if (unit.actionTimer >= unit.actionInterval) {
        const chosen = pickWeightedAction(this.rng, unit, this.units);
        if (chosen) {
          const inRange = this.isActionInRange(unit, chosen);
          if (inRange) {
            unit.actionTimer = 0;
            if (chosen.targetUnit) {
              unit.currentTargetId = chosen.targetUnit.id;
              unit.facing = chosen.targetPos.x >= unit.pos.x ? 1 : -1;
            }
            const windup = this.createWindup(unit, chosen, false);
            this.activeWindups.push(windup);
            events.push({
              type: 'CAST_WINDUP_START',
              timestamp: this.elapsedSeconds,
              windup: { ...windup, targetPos: { ...windup.targetPos } },
            });
          } else if (chosen.targetUnit) {
            // Hold timer ready while closing distance
            unit.currentTargetId = chosen.targetUnit.id;
          }
        }
      }
    }

    this.checkVictoryOrDefeat(events);
  }

  private tickZones(stepDt: number): void {
    for (let i = this.activeZones.length - 1; i >= 0; i -= 1) {
      const zone = this.activeZones[i]!;
      zone.remainingSeconds -= stepDt;
      if (zone.remainingSeconds <= 0) {
        this.activeZones.splice(i, 1);
      }
    }
  }

  private tickStatusesAndReactions(stepDt: number): void {
    for (const unit of this.units) {
      if (unit.isDead) {
        continue;
      }

      for (let i = unit.activeStatuses.length - 1; i >= 0; i -= 1) {
        const status = unit.activeStatuses[i]!;
        status.remainingSeconds -= stepDt;
        if (status.remainingSeconds <= 0) {
          unit.activeStatuses.splice(i, 1);
        }
      }

      if (!unit.reactionAvailable) {
        unit.reactionCooldown -= stepDt;
        if (unit.reactionCooldown <= 0) {
          unit.reactionAvailable = true;
          unit.reactionCooldown = 0;
        }
      }
    }
  }

  private tickBossMechanics(stepDt: number, events: CombatEvent[]): void {
    for (const unit of this.units) {
      if (!unit.isBoss || unit.isDead || unit.isDowned) {
        continue;
      }

      if (!unit.phase2Triggered && unit.hp <= unit.maxHp * 0.5) {
        unit.phase2Triggered = true;
        unit.moveSpeed = Number((unit.moveSpeed * 1.25).toFixed(2));
        unit.actionInterval = Number((unit.actionInterval * 0.85).toFixed(2));
        this.upsertStatus(unit, {
          id: 'enraged',
          label: 'Phase 2 Enrage',
          remainingSeconds: 999,
          sourceUnitId: unit.id,
        });
        events.push({
          type: 'BOSS_PHASE_CHANGE',
          timestamp: this.elapsedSeconds,
          unitId: unit.id,
          unitName: unit.name,
          phase: 2,
          pos: { ...unit.pos },
        });
      }

      if (unit.legendaryInterval > 0) {
        unit.legendaryTimer += stepDt;
        const alreadyWinding = this.activeWindups.some((w) => w.unitId === unit.id);
        if (unit.legendaryTimer >= unit.legendaryInterval && !alreadyWinding) {
          unit.legendaryTimer = 0;
          const livingHeroes = this.units.filter(
            (u) => u.team === 'hero' && !u.isDead && !u.isDowned,
          );
          if (livingHeroes.length > 0) {
            livingHeroes.sort((a, b) => dist2d(unit.pos, a.pos) - dist2d(unit.pos, b.pos));
            const nearest = livingHeroes[0]!;
            const cleave = getActionDef('bugbear_cleave');
            const morningstar = getActionDef('bugbear_morningstar');
            const chosenAction =
              dist2d(unit.pos, nearest.pos) <= cleave.range ? cleave : morningstar;

            const evaluated: EvaluatedAction = {
              action: chosenAction,
              targetUnit: nearest,
              targetPos: { ...nearest.pos },
              rawWeight: 100,
              probability: 1,
              reason: 'Legendary Action',
            };
            const windup = this.createWindup(unit, evaluated, true);
            this.activeWindups.push(windup);
            events.push({
              type: 'LEGENDARY_ACTION',
              timestamp: this.elapsedSeconds,
              unitId: unit.id,
              unitName: unit.name,
              actionName: chosenAction.name,
              pos: { ...unit.pos },
            });
            events.push({
              type: 'CAST_WINDUP_START',
              timestamp: this.elapsedSeconds,
              windup: { ...windup, targetPos: { ...windup.targetPos } },
            });
          }
        }
      }
    }
  }

  private moveUnitStep(unit: UnitState, stepDt: number, events: CombatEvent[]): void {
    if (hasStatus(unit, 'lethargy')) {
      return;
    }

    const evaluated = evaluateUnitActions(unit, this.units);
    const topAction = evaluated[0];
    if (!topAction || !topAction.targetUnit) {
      return;
    }

    const target = topAction.targetUnit;
    unit.currentTargetId = target.id;
    const distance = dist2d(unit.pos, target.pos);
    unit.facing = target.pos.x >= unit.pos.x ? 1 : -1;

    // Determine desired distance based on role & selected action
    let desiredMaxDist = Math.max(0.95, topAction.action.range * 0.9);
    let shouldApproach = distance > desiredMaxDist;
    let shouldKite = false;

    if (
      topAction.action.targetSide === 'enemy' &&
      topAction.action.range >= 5.0 &&
      distance < 2.2
    ) {
      // Backline casters/snipers gently back off if a melee foe closes inside 2.2m
      shouldKite = true;
      shouldApproach = false;
    }

    if (!shouldApproach && !shouldKite) {
      return;
    }

    const inWebZone = this.activeZones.some(
      (z) =>
        z.kind === 'web' &&
        z.team !== unit.team &&
        dist2d(z.center, unit.pos) <= z.radius,
    );
    const speedMult =
      (hasStatus(unit, 'hasted') ? 1.45 : 1.0) *
      (hasStatus(unit, 'webbed') || inWebZone ? 0.35 : 1.0);

    const prevPos: Vec2 = { x: unit.pos.x, z: unit.pos.z };
    const dirX = shouldKite ? unit.pos.x - target.pos.x : target.pos.x - unit.pos.x;
    const dirZ = shouldKite ? unit.pos.z - target.pos.z : target.pos.z - unit.pos.z;
    const len = Math.hypot(dirX, dirZ);
    if (len < 0.001) {
      return;
    }

    const stepDist = unit.moveSpeed * speedMult * stepDt;
    const clampedStep = shouldApproach ? Math.min(stepDist, Math.max(0, distance - desiredMaxDist)) : stepDist;
    if (clampedStep <= 0.0001) {
      return;
    }

    const candX = unit.pos.x + (dirX / len) * clampedStep;
    const candZ = unit.pos.z + (dirZ / len) * clampedStep;

    unit.pos.x = Math.max(ARENA_MIN_X + 0.5, Math.min(ARENA_MAX_X - 0.5, candX));
    unit.pos.z = Math.max(ARENA_MIN_Z + 0.45, Math.min(ARENA_MAX_Z - 0.45, candZ));

    // Body-blocking against living units
    const minSep = UNIT_COLLISION_RADIUS * 2;
    for (const other of this.units) {
      if (other.id === unit.id || other.isDead || other.isDowned) {
        continue;
      }
      const dx = unit.pos.x - other.pos.x;
      const dz = unit.pos.z - other.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < minSep) {
        if (d > 0.001) {
          const push = minSep - d;
          unit.pos.x += (dx / d) * push;
          unit.pos.z += (dz / d) * push;
        } else {
          unit.pos.z += unit.team === 'hero' ? 0.4 : -0.4;
        }
      }
    }

    unit.pos.x = Math.max(ARENA_MIN_X + 0.5, Math.min(ARENA_MAX_X - 0.5, unit.pos.x));
    unit.pos.z = Math.max(ARENA_MIN_Z + 0.45, Math.min(ARENA_MAX_Z - 0.45, unit.pos.z));

    // Opportunity Attack check when slipping out of an enemy's melee reach
    for (const opp of this.units) {
      if (
        opp.team === unit.team ||
        opp.isDead ||
        opp.isDowned ||
        !opp.reactionAvailable ||
        !opp.knownActionIds.includes('reaction_opportunity_attack')
      ) {
        continue;
      }
      const prevDist = dist2d(prevPos, opp.pos);
      const nextDist = dist2d(unit.pos, opp.pos);
      if (prevDist <= opp.attackReach + 0.12 && nextDist > opp.attackReach + 0.16) {
        this.triggerOpportunityAttack(opp, unit, events);
        if (unit.isDead || unit.isDowned) {
          break;
        }
      }
    }
  }

  private triggerOpportunityAttack(
    attacker: UnitState,
    mover: UnitState,
    events: CombatEvent[],
  ): void {
    attacker.reactionAvailable = false;
    attacker.reactionCooldown = ROUND_DURATION_SECONDS;

    events.push({
      type: 'REACTION_TRIGGERED',
      timestamp: this.elapsedSeconds,
      unitId: attacker.id,
      unitName: attacker.name,
      reactionName: 'Opportunity Attack',
      targetId: mover.id,
      targetName: mover.name,
      detail: `${attacker.name} strikes ${mover.name} leaving melee reach!`,
      pos: { ...attacker.pos },
    });

    const oaAction = getActionDef('reaction_opportunity_attack');
    const ability = attacker.classId === 'rogue' ? 'dex' : 'str';
    this.executeAttackRollAction(attacker, mover, oaAction, ability, events);
  }

  private isActionInRange(unit: UnitState, evaluated: EvaluatedAction): boolean {
    if (evaluated.action.targetSide === 'self' || !evaluated.targetUnit) {
      return true;
    }
    const d = dist2d(unit.pos, evaluated.targetPos);
    return d <= evaluated.action.range + 0.25;
  }

  private createWindup(
    unit: UnitState,
    evaluated: EvaluatedAction,
    isLegendary: boolean,
  ): ActiveCastWindup {
    const isBossTelegraph =
      unit.isBoss && (evaluated.action.aoeShape !== 'none' || isLegendary);
    const totalSeconds = isBossTelegraph
      ? BOSS_TELEGRAPH_SECONDS
      : evaluated.action.windupSeconds ?? CAST_WINDUP_SECONDS;

    return {
      unitId: unit.id,
      unitName: unit.name,
      team: unit.team,
      slotIndex: unit.slotIndex,
      actionId: evaluated.action.id,
      actionName: evaluated.action.name,
      category: evaluated.action.category,
      targetUnitId: evaluated.targetUnit ? evaluated.targetUnit.id : null,
      targetPos: { ...evaluated.targetPos },
      aoeShape: evaluated.action.aoeShape,
      aoeRadius: evaluated.action.aoeRadius,
      aoeAngleDeg: evaluated.action.aoeAngleDeg ?? 0,
      isBossTelegraph,
      isLegendary,
      elapsedSeconds: 0,
      totalSeconds,
    };
  }

  private resolveCompletedWindup(windup: ActiveCastWindup, events: CombatEvent[]): void {
    const caster = this.units.find((u) => u.id === windup.unitId);
    if (!caster || caster.isDead || caster.isDowned) {
      return;
    }

    const action = getActionDef(windup.actionId);

    // Verify & spend spell slot
    if (action.isSpell && action.spellLevel > 0) {
      const slots = caster.spellSlots[action.spellLevel] ?? 0;
      if (slots <= 0) {
        return;
      }
      caster.spellSlots[action.spellLevel] = slots - 1;
    }

    caster.stats.spellsCast += 1;
    if (caster.skipNextBonusAction && action.economy !== 'bonus') {
      caster.skipNextBonusAction = false;
    }

    // Check Blunder conditions at cast moment
    this.checkAndRecordCastBlunder(caster, action, windup.targetPos, events);

    // Concentration replacement check
    if (action.isConcentration) {
      if (caster.concentratingOn) {
        this.breakConcentration(caster, 'replaced', events);
      }
      caster.concentratingOn = action.id;
      events.push({
        type: 'CONCENTRATION_STARTED',
        timestamp: this.elapsedSeconds,
        unitId: caster.id,
        unitName: caster.name,
        spellName: action.name,
      });
    }

    events.push({
      type: 'SPELL_CAST',
      timestamp: this.elapsedSeconds,
      unitId: caster.id,
      unitName: caster.name,
      team: caster.team,
      actionId: action.id,
      actionName: action.name,
      category: action.category,
      targetPos: { ...windup.targetPos },
      targetUnitId: windup.targetUnitId,
      aoeShape: action.aoeShape,
      aoeRadius: action.aoeRadius,
      isSpell: action.isSpell,
    });

    // === HEAL ===
    if (action.healDice) {
      const target =
        action.targetSide === 'self'
          ? caster
          : this.units.find((u) => u.id === windup.targetUnitId && !u.isDead) ?? caster;
      const rolled = rollDice(this.rng, action.healDice);
      const baseMaxHp = this.baseMaxHpMap.get(target.id) ?? target.maxHp;
      const healRes = applyHealToUnit(target, rolled.total, baseMaxHp, this.suddenDeathStacks);
      caster.stats.healingDone += healRes.applied;

      events.push({
        type: 'HEAL_APPLIED',
        timestamp: this.elapsedSeconds,
        sourceId: caster.id,
        sourceName: caster.name,
        targetId: target.id,
        targetName: target.name,
        amount: healRes.applied,
        pos: { ...target.pos },
      });

      if (healRes.revived) {
        events.push({
          type: 'UNIT_REVIVED',
          timestamp: this.elapsedSeconds,
          unitId: target.id,
          unitName: target.name,
          woundedStacks: target.woundedStacks,
          pos: { ...target.pos },
        });
      }

      if (action.statusApplied) {
        this.upsertStatus(caster, {
          id: action.statusApplied.id,
          label: action.statusApplied.label,
          remainingSeconds: action.statusApplied.durationSeconds,
          sourceUnitId: caster.id,
        });
      }
      return;
    }

    // === BUFF ===
    if (action.category === 'buff' && action.statusApplied) {
      if (action.aoeShape === 'circle' && action.aoeRadius > 0) {
        const allies = this.units
          .filter(
            (u) =>
              u.team === caster.team &&
              !u.isDead &&
              !u.isDowned &&
              dist2d(u.pos, windup.targetPos) <= action.aoeRadius + 0.25,
          )
          .slice(0, 3);
        for (const ally of allies) {
          this.upsertStatus(ally, {
            id: action.statusApplied.id,
            label: action.statusApplied.label,
            remainingSeconds: action.statusApplied.durationSeconds,
            sourceUnitId: caster.id,
          });
        }
      } else {
        const target = this.units.find(
          (u) => u.id === windup.targetUnitId && !u.isDead && !u.isDowned,
        );
        if (target) {
          this.upsertStatus(target, {
            id: action.statusApplied.id,
            label: action.statusApplied.label,
            remainingSeconds: action.statusApplied.durationSeconds,
            sourceUnitId: caster.id,
          });
        }
      }
      return;
    }

    // === CONTROL ZONE (WEB) ===
    if (action.id === 'wizard_web') {
      this.zoneCounter += 1;
      const zone: ActiveZone = {
        id: `zone_${this.zoneCounter}`,
        name: 'Web',
        sourceUnitId: caster.id,
        team: caster.team,
        kind: 'web',
        center: { ...windup.targetPos },
        radius: action.aoeRadius,
        remainingSeconds: 12,
      };
      this.activeZones.push(zone);
      events.push({
        type: 'ZONE_CREATED',
        timestamp: this.elapsedSeconds,
        zone: { ...zone, center: { ...zone.center } },
      });

      const dc = 8 + caster.proficiencyBonus + abilityMod(caster.abilities.int);
      const targets = this.units.filter(
        (u) =>
          u.team !== caster.team &&
          !u.isDead &&
          !u.isDowned &&
          dist2d(u.pos, windup.targetPos) <= action.aoeRadius + 0.15,
      );
      for (const t of targets) {
        const saveRes = resolveSavingThrow(this.rng, t, 'dex', dc);
        if (!saveRes.success) {
          if (t.isBoss && t.legendaryResistances > 0) {
            t.legendaryResistances -= 1;
            events.push({
              type: 'BOSS_LEGENDARY_RESISTANCE',
              timestamp: this.elapsedSeconds,
              unitId: t.id,
              unitName: t.name,
              spellName: action.name,
              remaining: t.legendaryResistances,
              d20: saveRes.roll.d20,
              total: saveRes.roll.total,
              dc,
              pos: { ...t.pos },
            });
            continue;
          }
          if (action.statusApplied) {
            this.upsertStatus(t, {
              id: action.statusApplied.id,
              label: action.statusApplied.label,
              remainingSeconds: action.statusApplied.durationSeconds,
              sourceUnitId: caster.id,
            });
          }
        }
      }
      return;
    }

    // === OFFENSE: AOE ===
    if (action.aoeShape !== 'none' && action.damageDice) {
      const affected = this.units.filter((u) => {
        if (u.isDead || u.isDowned) {
          return false;
        }
        if (u.team === caster.team && !action.friendlyFire) {
          return false;
        }
        if (action.aoeShape === 'circle') {
          return dist2d(u.pos, windup.targetPos) <= action.aoeRadius + 0.15;
        }
        if (action.aoeShape === 'cone') {
          return (
            u.team !== caster.team &&
            isPointInCone(
              caster.pos,
              windup.targetPos,
              u.pos,
              action.aoeRadius,
              action.aoeAngleDeg ?? 85,
            )
          );
        }
        return false;
      });

      const castStat = caster.classId === 'wizard' ? 'int' : caster.classId === 'cleric' ? 'wis' : 'str';
      const dc = 8 + caster.proficiencyBonus + abilityMod(caster.abilities[castStat]);
      const baseDamage = rollDice(this.rng, action.damageDice, false).total;

      for (const target of affected) {
        let finalDmg = baseDamage;
        if (caster.isBoss && caster.phase2Triggered) {
          finalDmg = Math.round(finalDmg * 1.25);
        }
        if (this.suddenDeathStacks > 0) {
          finalDmg = Math.round(finalDmg * (1 + 0.25 * this.suddenDeathStacks));
        }
        if (action.saveAbility) {
          const save = resolveSavingThrow(this.rng, target, action.saveAbility, dc);
          if (save.success) {
            finalDmg = action.saveHalfDamage ? Math.max(1, Math.floor(finalDmg / 2)) : 0;
          }
        }
        if (finalDmg > 0) {
          const isFriendlyFire = target.team === caster.team;
          this.applyDamageToUnit(
            caster,
            target,
            finalDmg,
            action.damageType ?? 'fire',
            false,
            isFriendlyFire,
            events,
          );
        }
      }
      return;
    }

    // === OFFENSE: SINGLE TARGET ===
    const target = this.units.find(
      (u) => u.id === windup.targetUnitId && !u.isDead && !u.isDowned,
    );
    if (!target) {
      return;
    }

    if (action.statusApplied && action.id === 'cleric_spiritual_weapon') {
      this.upsertStatus(caster, {
        id: action.statusApplied.id,
        label: action.statusApplied.label,
        remainingSeconds: action.statusApplied.durationSeconds,
        sourceUnitId: caster.id,
      });
    }

    if (action.requiresAttackRoll) {
      const ability = action.attackAbility ?? 'str';
      this.executeAttackRollAction(caster, target, action, ability, events);
    } else if (action.saveAbility && action.damageDice) {
      const castStat = caster.classId === 'cleric' ? 'wis' : caster.archetype === 'support_shaman' ? 'wis' : 'int';
      const dc = 8 + caster.proficiencyBonus + abilityMod(caster.abilities[castStat]);
      const save = resolveSavingThrow(this.rng, target, action.saveAbility, dc);
      if (!save.success || action.saveHalfDamage) {
        const dmg = rollActionDamage(this.rng, caster, target, action.damageDice, {
          suddenDeathStacks: this.suddenDeathStacks,
        });
        const applied = save.success ? Math.max(1, Math.floor(dmg / 2)) : dmg;
        this.applyDamageToUnit(
          caster,
          target,
          applied,
          action.damageType ?? 'radiant',
          false,
          false,
          events,
        );
      }
    }
  }

  private executeAttackRollAction(
    attacker: UnitState,
    target: UnitState,
    action: SpellOrActionDef,
    attackAbility: keyof UnitState['abilities'],
    events: CombatEvent[],
  ): void {
    const packTactics =
      attacker.spriteKey === 'dire_wolf' && hasAdjacentAllyOfTarget(target, attacker, this.units);
    const attackRes = resolveAttackRoll(this.rng, attacker, target, attackAbility, packTactics);
    let { hit } = attackRes;
    const { roll, isCrit, isNatOne } = attackRes;
    let targetAc = attackRes.targetAc;

    if (isCrit) {
      attacker.stats.crits += 1;
    }
    if (isNatOne) {
      attacker.stats.natOnes += 1;
    }

    // Shield Reaction check (+5 AC when an attack would otherwise hit)
    if (
      hit &&
      !isCrit &&
      target.reactionAvailable &&
      target.knownActionIds.includes('reaction_shield') &&
      (target.spellSlots[1] ?? 0) > 0 &&
      roll.total < targetAc + 5
    ) {
      target.reactionAvailable = false;
      target.reactionCooldown = ROUND_DURATION_SECONDS;
      target.spellSlots[1] = (target.spellSlots[1] ?? 1) - 1;
      this.upsertStatus(target, {
        id: 'shielded',
        label: 'Shield (+5 AC)',
        remainingSeconds: ROUND_DURATION_SECONDS,
        sourceUnitId: target.id,
      });
      targetAc = getEffectiveAc(target);
      hit = false;
      target.stats.damageMitigated += 7;

      events.push({
        type: 'REACTION_TRIGGERED',
        timestamp: this.elapsedSeconds,
        unitId: target.id,
        unitName: target.name,
        reactionName: 'Shield',
        targetId: attacker.id,
        targetName: attacker.name,
        detail: `${target.name} raises Shield (+5 AC) to deflect ${action.name}!`,
        pos: { ...target.pos },
      });
    }

    events.push({
      type: 'ATTACK_ROLLED',
      timestamp: this.elapsedSeconds,
      attackerId: attacker.id,
      attackerName: attacker.name,
      targetId: target.id,
      targetName: target.name,
      actionName: action.name,
      d20: roll.d20,
      modifier: roll.modifier,
      total: roll.total,
      targetAc,
      hit,
      isCrit,
      isNatOne,
      advantageState: roll.advantageState,
    });

    if (!hit || !action.damageDice) {
      return;
    }

    // Sneak Attack / Martial Advantage bonus dice
    let sneakAttackDice: string | undefined;
    if (attacker.classId === 'rogue') {
      const adv = getAttackAdvantageState(attacker, target) === 'advantage';
      const flanked = hasAdjacentAllyOfTarget(target, attacker, this.units);
      if (adv || flanked) {
        sneakAttackDice = '2d6';
      }
    } else if (action.id === 'hobgoblin_longsword') {
      if (hasAdjacentAllyOfTarget(target, attacker, this.units)) {
        sneakAttackDice = '2d6';
      }
    }

    let dmg = rollActionDamage(this.rng, attacker, target, action.damageDice, {
      isCrit,
      sneakAttackDice,
      suddenDeathStacks: this.suddenDeathStacks,
    });

    // Uncanny Dodge Reaction check
    if (
      target.reactionAvailable &&
      target.knownActionIds.includes('reaction_uncanny_dodge')
    ) {
      target.reactionAvailable = false;
      target.reactionCooldown = ROUND_DURATION_SECONDS;
      const halved = Math.max(1, Math.floor(dmg / 2));
      target.stats.damageMitigated += dmg - halved;
      dmg = halved;

      events.push({
        type: 'REACTION_TRIGGERED',
        timestamp: this.elapsedSeconds,
        unitId: target.id,
        unitName: target.name,
        reactionName: 'Uncanny Dodge',
        targetId: attacker.id,
        targetName: attacker.name,
        detail: `${target.name} uses Uncanny Dodge, halving damage to ${dmg}!`,
        pos: { ...target.pos },
      });
    }

    this.applyDamageToUnit(
      attacker,
      target,
      dmg,
      action.damageType ?? 'slashing',
      isCrit,
      false,
      events,
    );
  }

  private applyDamageToUnit(
    source: UnitState,
    target: UnitState,
    amount: number,
    damageType: NonNullable<SpellOrActionDef['damageType']>,
    isCrit: boolean,
    isFriendlyFire: boolean,
    events: CombatEvent[],
  ): void {
    const actual = Math.max(1, amount);
    target.hp = Math.max(0, target.hp - actual);
    if (!isFriendlyFire) {
      source.stats.damageDealt += actual;
    }

    events.push({
      type: 'DAMAGE_DEALT',
      timestamp: this.elapsedSeconds,
      sourceId: source.id,
      sourceName: source.name,
      targetId: target.id,
      targetName: target.name,
      amount: actual,
      damageType,
      isCrit,
      isFriendlyFire,
      pos: { ...target.pos },
    });

    if (target.hp === 0) {
      if (target.concentratingOn) {
        this.breakConcentration(target, 'downed', events);
      }
      this.cancelWindupForUnit(target, 'downed', events);

      if (target.team === 'enemy') {
        target.isDead = true;
        target.isDowned = false;
        if (!isFriendlyFire) {
          source.stats.kills += 1;
        }
        events.push({
          type: 'UNIT_DIED',
          timestamp: this.elapsedSeconds,
          unitId: target.id,
          unitName: target.name,
          team: target.team,
          pos: { ...target.pos },
        });
      } else {
        target.isDowned = true;
        target.isStabilized = false;
        target.actionTimer = 0;
        events.push({
          type: 'UNIT_DOWNED',
          timestamp: this.elapsedSeconds,
          unitId: target.id,
          unitName: target.name,
          team: target.team,
          pos: { ...target.pos },
        });
      }
      return;
    }

    // Concentration check on taking damage
    if (target.concentratingOn) {
      const conc = resolveConcentrationSave(this.rng, target, actual);
      if (!conc.maintained) {
        this.breakConcentration(target, 'damage', events, conc.dc, conc.roll.total);
      }
    }
  }

  private breakConcentration(
    caster: UnitState,
    reason: 'damage' | 'replaced' | 'downed',
    events: CombatEvent[],
    dc?: number,
    rollTotal?: number,
  ): void {
    const spellId = caster.concentratingOn;
    if (!spellId) {
      return;
    }
    const spell = getActionDef(spellId);
    caster.concentratingOn = null;

    // Remove Concentration-linked buffs or zones
    for (const u of this.units) {
      for (let i = u.activeStatuses.length - 1; i >= 0; i -= 1) {
        const s = u.activeStatuses[i]!;
        if (s.sourceUnitId === caster.id && (s.id === 'blessed' || s.id === 'hasted')) {
          const wasHaste = s.id === 'hasted' && spellId === 'wizard_haste';
          u.activeStatuses.splice(i, 1);
          if (wasHaste && !u.isDead && !u.isDowned) {
            this.upsertStatus(u, {
              id: 'lethargy',
              label: 'Haste Lethargy',
              remainingSeconds: u.actionInterval,
              sourceUnitId: caster.id,
            });
          }
        }
      }
    }

    if (spellId === 'wizard_web') {
      this.activeZones = this.activeZones.filter((z) => z.sourceUnitId !== caster.id);
    }

    events.push({
      type: 'CONCENTRATION_BROKEN',
      timestamp: this.elapsedSeconds,
      unitId: caster.id,
      unitName: caster.name,
      spellName: spell.name,
      reason,
      dc,
      rollTotal,
      pos: { ...caster.pos },
    });
  }

  private cancelWindupForUnit(
    unit: UnitState,
    reason: 'vetoed' | 'downed' | 'interrupted',
    events: CombatEvent[],
  ): void {
    for (let i = this.activeWindups.length - 1; i >= 0; i -= 1) {
      const w = this.activeWindups[i]!;
      if (w.unitId === unit.id) {
        this.activeWindups.splice(i, 1);
        events.push({
          type: 'CAST_WINDUP_CANCELLED',
          timestamp: this.elapsedSeconds,
          unitId: unit.id,
          unitName: unit.name,
          actionName: w.actionName,
          reason,
        });
      }
    }
  }

  private performDeathSave(unit: UnitState, events: CombatEvent[]): void {
    const baseMaxHp = this.baseMaxHpMap.get(unit.id) ?? unit.maxHp;
    const res = resolveDeathSave(this.rng, unit, baseMaxHp);

    events.push({
      type: 'DEATH_SAVE_ROLLED',
      timestamp: this.elapsedSeconds,
      unitId: unit.id,
      unitName: unit.name,
      d20: res.roll.d20,
      modifier: res.roll.modifier,
      total: res.roll.total,
      success: res.success,
      successes: res.successes,
      failures: res.failures,
      pos: { ...unit.pos },
    });

    if (res.revivedAtOneHp) {
      events.push({
        type: 'UNIT_REVIVED',
        timestamp: this.elapsedSeconds,
        unitId: unit.id,
        unitName: unit.name,
        woundedStacks: unit.woundedStacks,
        pos: { ...unit.pos },
      });
    } else if (res.died) {
      events.push({
        type: 'UNIT_DIED',
        timestamp: this.elapsedSeconds,
        unitId: unit.id,
        unitName: unit.name,
        team: unit.team,
        pos: { ...unit.pos },
      });
    }
  }

  private checkAndRecordCastBlunder(
    caster: UnitState,
    action: SpellOrActionDef,
    targetPos: Vec2,
    events: CombatEvent[],
  ): void {
    if (caster.team !== 'hero') {
      return;
    }

    // 1. Cleric Glory Hound blunder: casts offense while an ally is < 40% HP or downed
    if (caster.trait.id === 'glory_hound' && action.category === 'offense') {
      const hurtAllies = this.units.filter(
        (u) =>
          u.team === caster.team &&
          u.id !== caster.id &&
          !u.isDead &&
          (u.isDowned || u.hp < u.maxHp * 0.4),
      );
      if (hurtAllies.length > 0) {
        const victim = hurtAllies.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]!;
        const summary = victim.isDowned
          ? `${caster.name} cast ${action.name} instead of healing downed ${victim.name}!`
          : `${caster.name} cast ${action.name} while ${victim.name} was at ${victim.hp}/${victim.maxHp} HP!`;
        const blunder: BattleBlunder = {
          unitId: caster.id,
          unitName: caster.name,
          actionName: action.name,
          summary,
          severity: victim.isDowned ? 10 : 8,
          timestamp: this.elapsedSeconds,
        };
        this.blunders.push(blunder);
        events.push({
          type: 'AI_BLUNDER_RECORDED',
          timestamp: this.elapsedSeconds,
          blunder: { ...blunder },
        });
      }
    }

    // 2. Concentration shatter blunder (e.g. Wizard Haste -> Web)
    if (action.isConcentration && caster.concentratingOn && caster.concentratingOn !== action.id) {
      const prev = getActionDef(caster.concentratingOn);
      const blunder: BattleBlunder = {
        unitId: caster.id,
        unitName: caster.name,
        actionName: action.name,
        summary: `${caster.name} cast ${action.name}, shattering ${prev.name} Concentration!`,
        severity: caster.concentratingOn === 'wizard_haste' ? 9 : 6,
        timestamp: this.elapsedSeconds,
      };
      this.blunders.push(blunder);
      events.push({
        type: 'AI_BLUNDER_RECORDED',
        timestamp: this.elapsedSeconds,
        blunder: { ...blunder },
      });
    }

    // 3. Fireball friendly fire blunder
    if (action.friendlyFire && action.aoeShape === 'circle') {
      const clippedAllies = this.units.filter(
        (u) =>
          u.team === caster.team &&
          !u.isDead &&
          !u.isDowned &&
          dist2d(u.pos, targetPos) <= action.aoeRadius + 0.15,
      );
      if (clippedAllies.length > 0) {
        const names = clippedAllies.map((a) => a.name).join(', ');
        const blunder: BattleBlunder = {
          unitId: caster.id,
          unitName: caster.name,
          actionName: action.name,
          summary: `${caster.name}'s ${action.name} scorched ${names}!`,
          severity: 7 + clippedAllies.length,
          timestamp: this.elapsedSeconds,
        };
        this.blunders.push(blunder);
        events.push({
          type: 'AI_BLUNDER_RECORDED',
          timestamp: this.elapsedSeconds,
          blunder: { ...blunder },
        });
      }
    }
  }

  private checkVictoryOrDefeat(events: CombatEvent[]): boolean {
    if (this.phase !== 'combat') {
      return true;
    }

    const livingEnemies = this.units.some((u) => u.team === 'enemy' && !u.isDead);
    if (!livingEnemies) {
      this.phase = 'victory';
      this.activeWindups = [];
      events.push({
        type: 'COMBAT_ENDED',
        timestamp: this.elapsedSeconds,
        outcome: 'victory',
        elapsedSeconds: this.elapsedSeconds,
      });
      return true;
    }

    const standingHeroes = this.units.some(
      (u) => u.team === 'hero' && !u.isDead && !u.isDowned,
    );
    if (!standingHeroes) {
      this.phase = 'defeat';
      this.activeWindups = [];
      events.push({
        type: 'COMBAT_ENDED',
        timestamp: this.elapsedSeconds,
        outcome: 'defeat',
        elapsedSeconds: this.elapsedSeconds,
      });
      return true;
    }

    return false;
  }

  private upsertStatus(unit: UnitState, status: ActiveStatus): void {
    const existing = unit.activeStatuses.find((s) => s.id === status.id);
    if (existing) {
      existing.remainingSeconds = Math.max(existing.remainingSeconds, status.remainingSeconds);
      existing.sourceUnitId = status.sourceUnitId;
      existing.label = status.label;
    } else {
      unit.activeStatuses.push({ ...status });
    }
  }

  private separateAroundMovedUnit(moved: UnitState, bounds: ZoneBounds): void {
    const minSep = UNIT_COLLISION_RADIUS * 2.1;
    const peers = this.units.filter((u) => u.team === moved.team && u.id !== moved.id);

    for (let pass = 0; pass < 4; pass += 1) {
      for (const peer of peers) {
        const dx = peer.pos.x - moved.pos.x;
        const dz = peer.pos.z - moved.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < minSep) {
          const nx = d > 0.001 ? dx / d : 0;
          const nz = d > 0.001 ? dz / d : 1;
          const overlap = minSep - d;
          peer.pos.x += nx * overlap * 0.65;
          peer.pos.z += nz * overlap * 0.65;
          const clampedPeer = clampToZone(peer.pos.x, peer.pos.z, bounds);
          peer.pos.x = clampedPeer.x;
          peer.pos.z = clampedPeer.z;

          const newDist = dist2d(moved.pos, peer.pos);
          if (newDist < minSep) {
            const rem = minSep - newDist;
            moved.pos.x -= nx * rem;
            moved.pos.z -= nz * rem;
            const clampedMoved = clampToZone(moved.pos.x, moved.pos.z, bounds);
            moved.pos.x = clampedMoved.x;
            moved.pos.z = clampedMoved.z;
          }
        }
      }
    }
  }

  private separateTeamUnits(team: UnitState['team'], bounds: ZoneBounds): void {
    const teamUnits = this.units.filter((u) => u.team === team);
    const minSep = UNIT_COLLISION_RADIUS * 2.1;

    for (let pass = 0; pass < 4; pass += 1) {
      for (let i = 0; i < teamUnits.length; i += 1) {
        for (let j = i + 1; j < teamUnits.length; j += 1) {
          const a = teamUnits[i]!;
          const b = teamUnits[j]!;
          const dx = b.pos.x - a.pos.x;
          const dz = b.pos.z - a.pos.z;
          const d = Math.hypot(dx, dz);
          if (d < minSep) {
            const nx = d > 0.001 ? dx / d : 0;
            const nz = d > 0.001 ? dz / d : 1;
            const push = (minSep - d) * 0.5;
            a.pos.x -= nx * push;
            a.pos.z -= nz * push;
            b.pos.x += nx * push;
            b.pos.z += nz * push;
            const ca = clampToZone(a.pos.x, a.pos.z, bounds);
            const cb = clampToZone(b.pos.x, b.pos.z, bounds);
            a.pos = ca;
            b.pos = cb;
          }
        }
      }
    }
  }

  private refreshEnemyIntentTargets(): void {
    for (const unit of this.units) {
      if (unit.team === 'enemy' && !unit.isDead && !unit.isDowned) {
        unit.currentTargetId = this.getEnemyIntentTarget(unit.id);
      }
    }
  }
}
