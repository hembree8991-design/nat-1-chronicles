import type { BlessingId } from '../data/blessings.ts';
import { HERO_TEMPLATES } from '../data/classes.ts';
import { ENCOUNTERS } from '../data/encounters.ts';
import { ENEMY_TEMPLATES } from '../data/enemies.ts';
import { chooseAction, computeDesiredPoint, type CandidateAction } from './ai.ts';
import { SeededRng } from './dice.ts';
import {
  DIFFICULTIES,
  type DifficultyConfig,
  type DifficultyId,
} from './difficulty.ts';
import {
  clamp,
  dist,
  edgeDistance,
  edgeDistanceToPoint,
  effectiveAc,
  getUnitMeleeReach,
  hasAllyWithinEdgeOf,
  hasStatus,
  isConscious,
  mod,
  pointInCone,
  rollAttack,
  rollSave,
} from './rules5e.ts';
import type {
  AbilityDef,
  DamageType,
  EncounterId,
  SimEvent,
  StatusEffect,
  StatusKind,
  Summon,
  Telegraph,
  Unit,
  Vec2,
  Zone,
} from './types.ts';

let nextUid = 1;
function uid(prefix: string): string {
  return `${prefix}_${nextUid++}`;
}

export class CombatEngine {
  public readonly encounterId: EncounterId;
  public readonly seed: number;
  public readonly difficulty: DifficultyId;
  public readonly difficultyConfig: DifficultyConfig;
  public readonly blessings: BlessingId[];
  public readonly rng: SeededRng;

  public phase: 'staging' | 'combat' | 'victory' | 'defeat' = 'staging';
  public time = 0;
  public units: Unit[] = [];
  public summons: Summon[] = [];
  public zones: Zone[] = [];
  public telegraphs: Telegraph[] = [];
  public inspiration = { cur: 2, max: 2 };
  public fatigueStacks = 0;

  private events: SimEvent[] = [];
  private nextRoundRefresh = 6;
  private prevWithinReach = new Set<string>();
  private unitInWeb = new Set<string>();
  private heroOrderIds: string[] = [];
  private mercyUsedByUnit = new Set<string>();
  private fortuneRerollUsed = new Set<string>();

  constructor(
    encounterId: EncounterId,
    seed: number,
    customHeroUnits?: Unit[],
    difficulty: DifficultyId = 'normal',
    blessings: BlessingId[] = [],
  ) {
    this.encounterId = encounterId;
    this.seed = seed;
    this.difficulty = difficulty;
    this.difficultyConfig = DIFFICULTIES[difficulty];
    this.blessings = [...blessings];
    this.rng = new SeededRng(seed);
    this.initUnits(customHeroUnits);
  }

  public hasBlessing(id: BlessingId): boolean {
    return this.blessings.includes(id);
  }

  private initUnits(customHeroUnits?: Unit[]): void {
    this.units = [];
    this.heroOrderIds = [];
    const dc = this.difficultyConfig;
    const heroHpMult = dc.heroHpMult * (this.hasBlessing('blessing_bulwark') ? 1.15 : 1);

    if (customHeroUnits && customHeroUnits.length > 0) {
      for (const hu of customHeroUnits) {
        this.heroOrderIds.push(hu.id);
        const scaledMaxHp = Math.max(1, Math.round(hu.maxHp * heroHpMult));
        const hpCushion = scaledMaxHp - hu.maxHp;
        const scaledHp = clamp(hu.hp + hpCushion, 1, scaledMaxHp);
        this.units.push({
          ...hu,
          maxHp: scaledMaxHp,
          baseMaxHp: scaledMaxHp,
          hp: scaledHp,
          stats: { ...hu.stats },
          saveProfs: [...hu.saveProfs],
          pos: { ...hu.pos },
          desiredPoint: { ...hu.pos },
          slots: {
            1: { ...hu.slots[1] },
            2: { ...hu.slots[2] },
            3: { ...hu.slots[3] },
          },
          statuses: [],
          deathSaves: { s: 0, f: 0 },
          abilities: hu.abilities.map((a) => ({ ...a })),
          perFightUses: {},
          abilityLastTurn: {},
          vetoedThisTurn: [],
          resistances: hu.resistances ? [...hu.resistances] : undefined,
          stagedBuffs: hu.stagedBuffs ? [...hu.stagedBuffs] : undefined,
        });
      }
    } else {
      for (const h of HERO_TEMPLATES) {
        this.heroOrderIds.push(h.id);
        const dexMod = mod(h.stats.dex);
        const basePeriod = clamp(6 - 0.4 * dexMod, 3.5, 6);
        const scaledMaxHp = Math.max(1, Math.round(h.maxHp * heroHpMult));
        const extraAc = this.hasBlessing('blessing_war') && h.archetype === 'frontliner' ? 1 : 0;
        const extraInit = this.hasBlessing('blessing_shadow') ? 2 : 0;
        const extraSave = this.hasBlessing('blessing_bulwark') ? 1 : 0;
        const extraSpell = this.hasBlessing('blessing_arcane') ? 2 : 0;
        this.units.push({
          id: h.id,
          name: h.name,
          displayTitle: h.displayTitle,
          classOrKind: h.classOrKind,
          visualKind: h.visualKind,
          team: 'hero',
          archetype: h.archetype,
          stats: { ...h.stats },
          saveProfs: [...h.saveProfs],
          prof: h.prof,
          maxHp: scaledMaxHp,
          baseMaxHp: scaledMaxHp,
          hp: scaledMaxHp,
          ac: h.ac + extraAc,
          speedFt: h.speedFt,
          radius: h.radius,
          pos: { ...h.defaultPos },
          facing: Math.PI,
          state: 'idle',
          timer: 0,
          basePeriod,
          slots: {
            1: { ...h.slots[1] },
            2: { ...h.slots[2] },
            3: { ...h.slots[3] },
          },
          concentration: null,
          reactionAvailable: true,
          statuses: [],
          deathSaves: { s: 0, f: 0 },
          trait: h.trait,
          alignment: { ...h.alignment },
          abilities: h.abilities.map((a) => ({
            ...a,
            saveDc: a.saveDc !== undefined ? a.saveDc + extraSpell : undefined,
            attackBonus:
              a.kind === 'spell' && a.attackBonus !== undefined
                ? a.attackBonus + extraSpell
                : a.attackBonus,
          })),
          perFightUses: {},
          abilityLastTurn: {},
          turnsTaken: 0,
          sneakUsedThisTurn: false,
          martialAdvantageUsedThisTurn: false,
          surpriseUsed: false,
          woundedSkipBonus: false,
          skipNextTurn: false,
          pendingAction: null,
          windupRemaining: 0,
          windupDuration: 0,
          vetoedThisTurn: [],
          desiredPoint: { ...h.defaultPos },
          isBoss: false,
          initBonus: extraInit,
          initRoll: null,
          itemSaveBonus: extraSave,
          spellAttackBonus:
            h.spellAttackBonus !== undefined ? h.spellAttackBonus + extraSpell : undefined,
          spellSaveDc: h.spellSaveDc !== undefined ? h.spellSaveDc + extraSpell : undefined,
        });
      }
    }

    const enc = ENCOUNTERS[this.encounterId];
    enc.enemies.forEach((spawn, idx) => {
      const tpl = ENEMY_TEMPLATES[spawn.templateId];
      const dexMod = mod(tpl.stats.dex);
      const basePeriod = clamp(6 - 0.4 * dexMod, 3.5, 6) * dc.enemyTimerPeriodMult;
      const scaledMaxHp = Math.max(1, Math.round(tpl.maxHp * dc.enemyHpMult));
      const scaledAbilities = tpl.abilities.map((a) => ({
        ...a,
        attackBonus:
          a.attackBonus !== undefined ? a.attackBonus + dc.enemyAttackDcMod : undefined,
        saveDc:
          a.saveDc !== undefined ? Math.max(5, a.saveDc + dc.enemyAttackDcMod) : undefined,
      }));
      this.units.push({
        id: `enemy_${idx}_${tpl.templateId}`,
        name: spawn.label ?? tpl.name,
        displayTitle: tpl.displayTitle,
        classOrKind: tpl.classOrKind,
        visualKind: tpl.visualKind,
        team: 'enemy',
        archetype: tpl.archetype,
        stats: { ...tpl.stats },
        saveProfs: [...tpl.saveProfs],
        prof: tpl.prof,
        maxHp: scaledMaxHp,
        baseMaxHp: scaledMaxHp,
        hp: scaledMaxHp,
        ac: tpl.ac,
        speedFt: tpl.speedFt,
        radius: tpl.radius,
        pos: { ...spawn.pos },
        facing: 0,
        state: 'idle',
        timer: 0,
        basePeriod,
        slots: {
          1: { ...tpl.slots[1] },
          2: { ...tpl.slots[2] },
          3: { ...tpl.slots[3] },
        },
        concentration: null,
        reactionAvailable: true,
        statuses: [],
        deathSaves: { s: 0, f: 0 },
        trait: tpl.trait,
        alignment: null,
        abilities: scaledAbilities,
        perFightUses: {},
        abilityLastTurn: {},
        turnsTaken: 0,
        sneakUsedThisTurn: false,
        martialAdvantageUsedThisTurn: false,
        surpriseUsed: false,
        woundedSkipBonus: false,
        skipNextTurn: false,
        pendingAction: null,
        windupRemaining: 0,
        windupDuration: 0,
        vetoedThisTurn: [],
        desiredPoint: { ...spawn.pos },
        isBoss: tpl.isBoss,
        legendary: tpl.isBoss
          ? {
              resist: tpl.legendaryResist ?? 1,
              maxResist: tpl.legendaryResist ?? 1,
              actionTimer: 0,
              actionPeriod: (tpl.legendaryPeriod ?? 13) * dc.enemyTimerPeriodMult,
              phase2Triggered: false,
            }
          : undefined,
        initBonus: 0,
        initRoll: null,
        spellAttackBonus:
          tpl.spellAttackBonus !== undefined
            ? tpl.spellAttackBonus + dc.enemyAttackDcMod
            : undefined,
        spellSaveDc:
          tpl.spellSaveDc !== undefined
            ? Math.max(5, tpl.spellSaveDc + dc.enemyAttackDcMod)
            : undefined,
      });
    });
  }

  public setHeroPosition(id: string, x: number, y: number): void {
    if (this.phase !== 'staging') return;
    const hero = this.units.find((u) => u.id === id && u.team === 'hero');
    if (!hero) return;

    let nx = clamp(x, 4, 56);
    let ny = clamp(y, -27, 27);

    // Push away from overlapping allies
    for (let iter = 0; iter < 4; iter++) {
      for (const other of this.units) {
        if (other.id === hero.id || other.team !== 'hero') continue;
        const minD = hero.radius + other.radius + 0.5;
        const dx = nx - other.pos.x;
        const dy = ny - other.pos.y;
        const d = Math.hypot(dx, dy);
        if (d < minD) {
          const push = minD - d + 0.05;
          const ux = d > 0.001 ? dx / d : 1;
          const uy = d > 0.001 ? dy / d : 0;
          nx = clamp(nx + ux * push, 4, 56);
          ny = clamp(ny + uy * push, -27, 27);
        }
      }
    }

    hero.pos.x = nx;
    hero.pos.y = ny;
    hero.desiredPoint.x = nx;
    hero.desiredPoint.y = ny;
  }

  public getHeroOrder(): Unit[] {
    return this.units
      .filter((u) => u.team === 'hero')
      .sort((a, b) => this.heroOrderIds.indexOf(a.id) - this.heroOrderIds.indexOf(b.id));
  }

  public startCombat(): void {
    if (this.phase !== 'staging') return;
    this.phase = 'combat';
    this.time = 0;
    this.fatigueStacks = 0;
    this.nextRoundRefresh = 6;
    this.prevWithinReach = this.computeWithinReachSet();

    // Apply pre-combat staged consumables (Speed, Oil of Sharpness, Fire Resistance)
    for (const u of this.units) {
      if (u.team !== 'hero' || !u.stagedBuffs) continue;
      if (u.stagedBuffs.includes('speed')) {
        this.addStatus(u, 'hasted', u.id, 18);
      }
      if (u.stagedBuffs.includes('resist_fire')) {
        u.resistances = Array.from(new Set([...(u.resistances ?? []), 'fire']));
      }
    }

    for (const u of this.units) {
      const roll = this.rng.d(20);
      const bonus = mod(u.stats.dex) + u.initBonus + (u.alignment?.law === 'chaotic' ? 1 : 0);
      const total = roll + bonus;
      u.initRoll = total;
      const startTimer = clamp(0.05 + ((total - 1) / 24) * 0.9, 0.05, 0.95);
      u.timer = startTimer;

      this.events.push({
        t: this.time,
        type: 'INITIATIVE_ROLLED',
        unitId: u.id,
        unitName: u.name,
        roll,
        bonus,
        total,
        startTimer,
      });
      this.events.push({
        t: this.time,
        type: 'CALLOUT',
        unitId: u.id,
        team: u.team,
        text: roll === 20 ? `NAT 20! INIT ${total}` : `INIT ${total}`,
        style: roll === 20 ? 'crit' : 'normal',
      });
    }
  }

  public drainEvents(): SimEvent[] {
    if (this.events.length === 0) return [];
    const out = this.events;
    this.events = [];
    return out;
  }

  public getInspirableUnit(): Unit | null {
    if (this.phase !== 'combat' || this.inspiration.cur <= 0) return null;
    const casting = this.units.filter(
      (u) => u.team === 'hero' && u.state === 'casting' && u.pendingAction !== null,
    );
    if (casting.length === 0) return null;
    casting.sort((a, b) => (b.pendingAction?.startedAt ?? 0) - (a.pendingAction?.startedAt ?? 0));
    return casting[0];
  }

  public useInspiration(unitId?: string): boolean {
    if (this.phase !== 'combat' || this.inspiration.cur <= 0) return false;
    const unit = unitId
      ? this.units.find((u) => u.id === unitId && u.team === 'hero' && u.state === 'casting')
      : this.getInspirableUnit();
    if (!unit || !unit.pendingAction) return false;

    const vetoedId = unit.pendingAction.abilityId;
    const vetoedAb = unit.abilities.find((a) => a.id === vetoedId);
    const vetoedName = vetoedAb?.name ?? vetoedId;
    const economy = unit.pendingAction.economy;

    this.inspiration.cur -= 1;
    unit.vetoedThisTurn.push(vetoedId);
    unit.pendingAction = null;
    unit.windupRemaining = 0;
    unit.windupDuration = 0;

    this.events.push({
      t: this.time,
      type: 'CAST_WINDUP_CANCELLED',
      unitId: unit.id,
      abilityId: vetoedId,
      reason: 'DM Inspiration Veto',
    });

    const decision = chooseAction(unit, economy, this.units, this.summons, this.rng);
    let newName = 'Hold Action';
    const trayRoll = this.rng.d(20);

    if (decision.chosen) {
      newName = decision.chosen.abilityName;
      this.events.push({
        t: this.time,
        type: 'AI_DECISION',
        unitId: unit.id,
        unitName: unit.name,
        economy,
        chosenAbilityId: decision.chosen.abilityId,
        chosenName: decision.chosen.abilityName,
        topOptions: decision.topOptions,
      });

      this.events.push({
        t: this.time,
        type: 'INSPIRATION_REROLL',
        unitId: unit.id,
        unitName: unit.name,
        vetoedName,
        newName,
        chargesLeft: this.inspiration.cur,
        roll: trayRoll,
      });

      this.beginCandidateAction(unit, decision.chosen);
    } else {
      unit.state = 'idle';
      unit.timer = 0;
      this.events.push({
        t: this.time,
        type: 'INSPIRATION_REROLL',
        unitId: unit.id,
        unitName: unit.name,
        vetoedName,
        newName,
        chargesLeft: this.inspiration.cur,
        roll: trayRoll,
      });
    }

    return true;
  }

  public step(dt: number): void {
    if (this.phase !== 'combat') return;
    this.time += dt;

    // 0. Sudden Death Fatigue failsafe (75s+)
    const newStacks = this.time >= 75 ? 1 + Math.floor((this.time - 75) / 10) : 0;
    if (newStacks > this.fatigueStacks) {
      this.fatigueStacks = newStacks;
      this.events.push({
        t: this.time,
        type: 'SUDDEN_DEATH',
        stacks: this.fatigueStacks,
        damageMult: 1 + 0.25 * this.fatigueStacks,
        healMult: Math.max(0, 1 - 0.25 * this.fatigueStacks),
      });
      this.events.push({
        t: this.time,
        type: 'CALLOUT',
        text: `SUDDEN DEATH FATIGUE x${this.fatigueStacks}!`,
        style: 'danger',
        isBanner: true,
      });
    }

    // 1. Expirations
    this.expireEffects();

    // 2. 6-second round clock
    if (this.time >= this.nextRoundRefresh) {
      this.nextRoundRefresh += 6;
      for (const u of this.units) {
        if (isConscious(u)) u.reactionAvailable = true;
      }
    }

    // 3. Boss Legendary Actions
    for (const u of this.units) {
      if (
        u.isBoss &&
        u.legendary &&
        isConscious(u) &&
        u.state !== 'casting' &&
        !hasStatus(u, 'restrained') &&
        !hasStatus(u, 'prone')
      ) {
        u.legendary.actionTimer += dt;
        if (u.legendary.actionTimer >= u.legendary.actionPeriod) {
          u.legendary.actionTimer = 0;
          this.triggerLegendaryWarHowl(u);
        }
      }
    }

    // 4. Zone checks (Web entry / periodic check)
    this.checkWebZones();

    // 5. Timers, windups, pending actions, turns
    for (const u of this.units) {
      if (u.state === 'dead' || u.state === 'stable') continue;

      if (u.state === 'downed') {
        u.timer += dt / u.basePeriod;
        if (u.timer >= 1) {
          u.timer = 0;
          this.rollDeathSave(u);
        }
        continue;
      }

      if (!isConscious(u)) continue;

      if (u.state === 'casting' && u.pendingAction) {
        u.windupRemaining -= dt;
        if (u.windupRemaining <= 0) {
          this.finishCasting(u);
        }
        continue;
      }

      if (u.state === 'pending' && u.pendingAction) {
        if (!this.isPendingTargetValid(u)) {
          u.pendingAction = null;
          u.state = 'idle';
        } else if (this.isPendingActionInRange(u)) {
          this.executeOrWindupPending(u);
        } else if (this.time - u.pendingAction.startedAt >= 3.0) {
          // Re-pick after 3s pending
          u.pendingAction = null;
          u.state = 'idle';
          this.startUnitTurn(u);
        }
        continue;
      }

      // Freeze timer while restrained or prone
      if (hasStatus(u, 'restrained') || hasStatus(u, 'prone')) {
        continue;
      }

      const hastedMult = hasStatus(u, 'hasted') ? 1.5 : 1;
      const enragedMult = hasStatus(u, 'enraged') ? 1.25 : 1;
      u.timer += (dt / u.basePeriod) * hastedMult * enragedMult;

      if (u.timer >= 1) {
        if (u.skipNextTurn) {
          u.skipNextTurn = false;
          u.timer = 0;
          this.removeStatusesByKind(u, 'lethargic');
          this.events.push({
            t: this.time,
            type: 'CALLOUT',
            unitId: u.id,
            team: u.team,
            text: 'LETHARGIC!',
            style: 'danger',
          });
        } else {
          this.startUnitTurn(u);
        }
      }
    }

    // 6. Continuous movement & collision
    this.stepMovement(dt);
    this.separateCollisions();

    // 7. Opportunity attacks on reach exit
    this.checkOpportunityAttacks();

    // 8. Telegraphs
    this.stepTelegraphs();

    // 9. Victory / Defeat check
    this.checkCombatEnd();
  }

  private expireEffects(): void {
    for (const u of this.units) {
      if (u.statuses.length === 0) continue;
      const kept: StatusEffect[] = [];
      for (const s of u.statuses) {
        if (s.expiresAt <= this.time) {
          this.events.push({
            t: this.time,
            type: 'STATUS_EXPIRED',
            unitId: u.id,
            unitName: u.name,
            kind: s.kind,
          });
        } else {
          kept.push(s);
        }
      }
      u.statuses = kept;
    }

    // Expire zones
    const activeZones: Zone[] = [];
    for (const z of this.zones) {
      if (z.expiresAt <= this.time) {
        this.events.push({ t: this.time, type: 'ZONE_REMOVED', zoneId: z.id });
      } else {
        activeZones.push(z);
      }
    }
    this.zones = activeZones;

    // Expire summons
    const activeSummons: Summon[] = [];
    for (const s of this.summons) {
      if (s.expiresAt <= this.time) {
        this.events.push({ t: this.time, type: 'SUMMON_REMOVED', summonId: s.id });
      } else {
        activeSummons.push(s);
      }
    }
    this.summons = activeSummons;
  }

  private removeStatusesByKind(unit: Unit, kind: StatusKind): void {
    unit.statuses = unit.statuses.filter((s) => s.kind !== kind);
  }

  private addStatus(
    unit: Unit,
    kind: StatusKind,
    sourceId: string,
    duration: number,
    concentrationOf?: string,
  ): string {
    const id = uid('st');
    if (kind !== 'wounded') {
      this.removeStatusesByKind(unit, kind);
    }
    unit.statuses.push({
      id,
      kind,
      sourceId,
      expiresAt: this.time + duration,
      concentrationOf,
    });
    this.events.push({
      t: this.time,
      type: 'STATUS_APPLIED',
      unitId: unit.id,
      unitName: unit.name,
      kind,
      sourceId,
    });
    return id;
  }

  private breakConcentration(caster: Unit, reason: string): void {
    if (!caster.concentration) return;
    const { spellId, spellName, effectIds } = caster.concentration;
    caster.concentration = null;

    this.events.push({
      t: this.time,
      type: 'CONCENTRATION_BROKEN',
      unitId: caster.id,
      unitName: caster.name,
      spellId,
      spellName,
      reason,
    });
    this.events.push({
      t: this.time,
      type: 'CALLOUT',
      unitId: caster.id,
      team: caster.team,
      text: `${spellName.toUpperCase()} DROPPED!`,
      style: 'danger',
    });

    let hasteVictimName: string | null = null;
    // Remove linked statuses; trigger Haste Lethargy if Haste was broken early!
    for (const u of this.units) {
      const removed = u.statuses.filter((s) => effectIds.includes(s.id));
      if (removed.length > 0) {
        u.statuses = u.statuses.filter((s) => !effectIds.includes(s.id));
        for (const r of removed) {
          this.events.push({
            t: this.time,
            type: 'STATUS_EXPIRED',
            unitId: u.id,
            unitName: u.name,
            kind: r.kind,
          });
          if (r.kind === 'hasted' && isConscious(u)) {
            hasteVictimName = u.name;
            u.timer = 0;
            u.skipNextTurn = true;
            this.addStatus(u, 'lethargic', caster.id, 12);
            this.events.push({
              t: this.time,
              type: 'CALLOUT',
              unitId: u.id,
              team: u.team,
              text: 'LETHARGY!',
              style: 'danger',
            });
          }
        }
      }
    }

    if (caster.team === 'hero' && reason.startsWith('Cast ')) {
      const newSpell = reason.slice(5);
      const isHaste = spellId === 'haste';
      this.events.push({
        t: this.time,
        type: 'AI_BLUNDER',
        unitId: caster.id,
        unitName: caster.name,
        text: isHaste && hasteVictimName
          ? `${caster.name} dropped Haste on ${hasteVictimName} to cast ${newSpell} — ${hasteVictimName} is lethargic!`
          : `${caster.name} broke Concentration on ${spellName} to cast ${newSpell}!`,
        severity: isHaste ? 3 : 1,
      });
    }

    // Remove linked zones (e.g., Web)
    const remainingZones: Zone[] = [];
    for (const z of this.zones) {
      if (z.concentrationOf === caster.id && z.kind === spellId) {
        this.events.push({ t: this.time, type: 'ZONE_REMOVED', zoneId: z.id });
      } else {
        remainingZones.push(z);
      }
    }
    this.zones = remainingZones;
  }

  private isCatastrophicBlunder(unit: Unit, chosen: CandidateAction): boolean {
    if (unit.team !== 'hero') return false;
    const ab = unit.abilities.find((a) => a.id === chosen.abilityId);
    if (!ab) return false;

    // 1. Ignoring a downed or critical (<25% HP) ally while holding an affordable ally heal
    const hasHealReady = unit.abilities.some(
      (a) =>
        a.tags.includes('heal') &&
        a.targeting === 'ally' &&
        (a.slotLevel === 0 || unit.slots[a.slotLevel as 1 | 2 | 3].cur > 0),
    );
    if (hasHealReady && !ab.tags.includes('heal')) {
      const needHeal = this.units.some(
        (a) =>
          a.team === 'hero' &&
          (a.state === 'downed' || (isConscious(a) && a.hp < a.maxHp * 0.25)),
      );
      if (needHeal) return true;
    }

    // 2. Dropping active Haste concentration for another concentration spell
    if (ab.concentration && unit.concentration?.spellId === 'haste') {
      return true;
    }

    // 3. Fireball blast hitting an ally
    if (ab.id === 'fireball' && chosen.point) {
      const r = ab.aoe?.radius ?? 15;
      const hitsAlly = this.units.some(
        (u) =>
          u.team === 'hero' &&
          isConscious(u) &&
          dist(chosen.point!, u.pos) <= r + u.radius * 0.5,
      );
      if (hitsAlly) return true;
    }

    return false;
  }

  private startUnitTurn(unit: Unit): void {
    this.removeStatusesByKind(unit, 'shielded');
    this.removeStatusesByKind(unit, 'disengaged');
    this.removeStatusesByKind(unit, 'dodging');
    unit.sneakUsedThisTurn = false;
    unit.martialAdvantageUsedThisTurn = false;
    unit.vetoedThisTurn = [];
    unit.turnsTaken += 1;

    let decision = chooseAction(unit, 'action', this.units, this.summons, this.rng);
    if (!decision.chosen) {
      unit.timer = 0;
      unit.state = 'idle';
      this.tryBonusAction(unit);
      return;
    }

    // Automatic DM Inspiration Safety Net (100% hands-off combat)
    if (
      unit.team === 'hero' &&
      this.inspiration.cur > 0 &&
      this.isCatastrophicBlunder(unit, decision.chosen)
    ) {
      const vetoedId = decision.chosen.abilityId;
      const vetoedName = decision.chosen.abilityName;
      unit.vetoedThisTurn.push(vetoedId);
      const rerollDecision = chooseAction(unit, 'action', this.units, this.summons, this.rng);
      if (rerollDecision.chosen && rerollDecision.chosen.abilityId !== vetoedId) {
        this.inspiration.cur -= 1;
        const trayRoll = this.rng.d(20);
        decision = rerollDecision;
        this.events.push({
          t: this.time,
          type: 'INSPIRATION_REROLL',
          unitId: unit.id,
          unitName: unit.name,
          vetoedName,
          newName: decision.chosen!.abilityName,
          chargesLeft: this.inspiration.cur,
          roll: trayRoll,
        });
        this.events.push({
          t: this.time,
          type: 'CALLOUT',
          unitId: unit.id,
          team: unit.team,
          text: 'AUTO-INSPIRATION!',
          style: 'gold',
        });
      }
    }

    this.events.push({
      t: this.time,
      type: 'AI_DECISION',
      unitId: unit.id,
      unitName: unit.name,
      economy: 'action',
      chosenAbilityId: decision.chosen!.abilityId,
      chosenName: decision.chosen!.abilityName,
      topOptions: decision.topOptions,
    });

    // Blunder check: hero ignored a downed or critical (<25% HP) ally while holding an affordable heal
    if (unit.team === 'hero') {
      const chosenAb = unit.abilities.find((a) => a.id === decision.chosen?.abilityId);
      const hasHealReady = unit.abilities.some(
        (a) =>
          a.tags.includes('heal') &&
          a.targeting === 'ally' &&
          (a.slotLevel === 0 || unit.slots[a.slotLevel as 1 | 2 | 3].cur > 0),
      );
      if (hasHealReady && chosenAb && !chosenAb.tags.includes('heal')) {
        const downedAlly = this.units.find((a) => a.team === 'hero' && a.state === 'downed');
        const critAlly = downedAlly ?? this.units.find(
          (a) => a.team === 'hero' && isConscious(a) && a.hp < a.maxHp * 0.25,
        );
        if (critAlly) {
          this.events.push({
            t: this.time,
            type: 'AI_BLUNDER',
            unitId: unit.id,
            unitName: unit.name,
            text: `${unit.name} used ${chosenAb.name} while ${critAlly.name} lay at ${critAlly.hp} HP!`,
            severity: downedAlly ? 3 : 2,
          });
        }
      }
    }

    this.beginCandidateAction(unit, decision.chosen!);
  }

  private beginCandidateAction(unit: Unit, cand: CandidateAction): void {
    if (cand.isSummonAttack) {
      this.resolveSpiritualWeaponAttack(unit, cand);
      unit.timer = 0;
      unit.state = 'idle';
      return;
    }

    unit.pendingAction = {
      abilityId: cand.abilityId,
      targetId: cand.targetId,
      point: cand.point ? { ...cand.point } : undefined,
      dir: cand.dir ? { ...cand.dir } : undefined,
      startedAt: this.time,
      economy: cand.economy,
    };

    if (this.isPendingActionInRange(unit)) {
      this.executeOrWindupPending(unit);
    } else {
      unit.state = 'pending';
    }
  }

  private isPendingTargetValid(unit: Unit): boolean {
    const p = unit.pendingAction;
    if (!p) return false;
    if (p.point || p.dir) return true;
    if (!p.targetId) return true;
    const ab = unit.abilities.find((a) => a.id === p.abilityId);
    const tgt = this.units.find((u) => u.id === p.targetId);
    if (!tgt || tgt.state === 'dead' || tgt.state === 'stable') return false;
    if (ab?.tags.includes('heal')) return true; // can heal downed allies
    return isConscious(tgt);
  }

  private isPendingActionInRange(unit: Unit): boolean {
    const p = unit.pendingAction;
    if (!p) return false;
    const ab = unit.abilities.find((a) => a.id === p.abilityId);
    if (!ab) return false;
    if (ab.targeting === 'self' || ab.targeting === 'multi-ally') return true;
    if (p.point) {
      return edgeDistanceToPoint(unit, p.point) <= ab.rangeFt;
    }
    if (p.targetId) {
      const tgt = this.units.find((u) => u.id === p.targetId);
      if (!tgt) return false;
      const reqRange = ab.targeting === 'cone' ? (ab.aoe?.radius ?? 18) : ab.rangeFt;
      return edgeDistance(unit, tgt) <= reqRange;
    }
    return true;
  }

  private executeOrWindupPending(unit: Unit): void {
    const p = unit.pendingAction;
    if (!p) return;
    const ab = unit.abilities.find((a) => a.id === p.abilityId);
    if (!ab) {
      unit.pendingAction = null;
      unit.state = 'idle';
      unit.timer = 0;
      return;
    }

    if (ab.windup > 0) {
      unit.state = 'casting';
      unit.windupRemaining = ab.windup;
      unit.windupDuration = ab.windup;
      this.events.push({
        t: this.time,
        type: 'CAST_WINDUP_START',
        unitId: unit.id,
        unitName: unit.name,
        team: unit.team,
        abilityId: ab.id,
        abilityName: ab.name,
        duration: ab.windup,
      });
      const isBossTelegraph = ab.id === 'brutal_cleave';
      this.events.push({
        t: this.time,
        type: 'CALLOUT',
        unitId: unit.id,
        team: unit.team,
        text: isBossTelegraph
          ? 'BRUTAL CLEAVE!'
          : `${unit.displayTitle}: ${ab.name.toUpperCase()}!`,
        style: isBossTelegraph ? 'gold' : 'normal',
        isWindup: true,
      });

      if (isBossTelegraph && p.dir) {
        const tgt = this.units.find((u) => u.id === p.targetId);
        if (tgt) {
          const dx = tgt.pos.x - unit.pos.x;
          const dy = tgt.pos.y - unit.pos.y;
          const len = Math.hypot(dx, dy) || 1;
          p.dir = { x: dx / len, y: dy / len };
        }
        const tg: Telegraph = {
          id: uid('tg'),
          ownerId: unit.id,
          abilityId: ab.id,
          name: ab.name,
          shape: 'cone',
          origin: { ...unit.pos },
          dir: { ...p.dir },
          radius: ab.aoe?.radius ?? 18,
          angleDeg: ab.aoe?.angleDeg ?? 120,
          startAt: this.time,
          resolveAt: this.time + ab.windup,
          saveAbility: ab.saveAbility ?? 'dex',
          saveDc: ab.saveDc ?? 14,
          damageDice: ab.damageDice ?? '3d8+4',
          damageType: ab.damageType ?? 'slashing',
        };
        this.telegraphs.push(tg);
        this.events.push({ t: this.time, type: 'TELEGRAPH_START', telegraph: tg });
      }
    } else {
      this.finishCasting(unit);
    }
  }

  private finishCasting(unit: Unit): void {
    const p = unit.pendingAction;
    if (!p) {
      unit.state = 'idle';
      unit.timer = 0;
      return;
    }
    const ab = unit.abilities.find((a) => a.id === p.abilityId);
    unit.pendingAction = null;

    if (!ab) {
      unit.state = 'idle';
      unit.timer = 0;
      return;
    }

    // Consume resources on completion (not on vetoed windup)
    if (ab.slotLevel === 1 || ab.slotLevel === 2 || ab.slotLevel === 3) {
      if (unit.slots[ab.slotLevel].cur > 0) {
        unit.slots[ab.slotLevel].cur -= 1;
      }
    }
    if (ab.perFightLimit !== undefined) {
      unit.perFightUses[ab.id] = (unit.perFightUses[ab.id] ?? 0) + 1;
    }
    unit.abilityLastTurn[ab.id] = unit.turnsTaken;

    // Concentration swap if casting a new Concentration spell
    if (ab.concentration && unit.concentration) {
      this.breakConcentration(unit, `Cast ${ab.name}`);
    }

    if (ab.kind === 'spell') {
      this.events.push({
        t: this.time,
        type: 'SPELL_CAST',
        unitId: unit.id,
        unitName: unit.name,
        abilityId: ab.id,
        abilityName: ab.name,
        slotLevel: ab.slotLevel,
        targetId: p.targetId,
        point: p.point,
        aoeRadius: ab.aoe?.radius,
      });
    }

    this.resolveAbilityEffect(unit, ab, p.targetId, p.point);

    // If main action finished, allow Haste extra attack + Bonus Action!
    if (p.economy === 'action') {
      if (hasStatus(unit, 'hasted') && isConscious(unit)) {
        this.performHasteExtraAttack(unit);
      }

      if (isConscious(unit)) {
        if (unit.woundedSkipBonus) {
          unit.woundedSkipBonus = false;
          unit.timer = 0;
          unit.state = 'idle';
        } else {
          const startedBonusWindup = this.tryBonusAction(unit);
          if (!startedBonusWindup) {
            unit.timer = 0;
            unit.state = 'idle';
          }
        }
      } else {
        unit.timer = 0;
      }
    } else {
      // Bonus action finished -> end turn
      unit.timer = 0;
      if (isConscious(unit)) unit.state = 'idle';
    }
  }

  private tryBonusAction(unit: Unit): boolean {
    if (!isConscious(unit)) return false;
    const decision = chooseAction(unit, 'bonus', this.units, this.summons, this.rng);
    if (!decision.chosen) return false;

    this.events.push({
      t: this.time,
      type: 'AI_DECISION',
      unitId: unit.id,
      unitName: unit.name,
      economy: 'bonus',
      chosenAbilityId: decision.chosen.abilityId,
      chosenName: decision.chosen.abilityName,
      topOptions: decision.topOptions,
    });

    if (decision.chosen.isSummonAttack) {
      this.resolveSpiritualWeaponAttack(unit, decision.chosen);
      return false;
    }

    const ab = unit.abilities.find((a) => a.id === decision.chosen?.abilityId);
    if (!ab) return false;

    // Only start bonus windup if in range right now
    unit.pendingAction = {
      abilityId: decision.chosen.abilityId,
      targetId: decision.chosen.targetId,
      point: decision.chosen.point ? { ...decision.chosen.point } : undefined,
      startedAt: this.time,
      economy: 'bonus',
    };
    if (!this.isPendingActionInRange(unit)) {
      unit.pendingAction = null;
      return false;
    }

    if (ab.windup > 0) {
      this.executeOrWindupPending(unit);
      return true;
    } else {
      this.finishCasting(unit);
      return false;
    }
  }

  private performHasteExtraAttack(unit: Unit): void {
    const weapon = unit.abilities.find((a) => a.kind === 'weapon' && !a.isRanged) ??
      unit.abilities.find((a) => a.kind === 'weapon');
    if (!weapon) return;
    const enemies = this.units.filter(
      (u) => u.team !== unit.team && isConscious(u) && edgeDistance(unit, u) <= weapon.rangeFt,
    );
    if (enemies.length === 0) return;
    enemies.sort((a, b) => a.hp - b.hp);
    this.resolveWeaponAttack(unit, weapon, enemies[0], true);
  }

  private resolveAbilityEffect(
    unit: Unit,
    ab: AbilityDef,
    targetId?: string,
    point?: Vec2,
  ): void {
    switch (ab.effect) {
      case 'melee_attack':
      case 'ranged_attack':
      case 'wolf_bite': {
        const tgt = this.units.find((u) => u.id === targetId);
        if (!tgt || !isConscious(tgt)) return;
        const count = ab.multiattack ?? 1;
        for (let i = 0; i < count; i++) {
          if (!isConscious(tgt)) break;
          this.resolveWeaponAttack(unit, ab, tgt, false);
        }
        break;
      }
      case 'action_surge': {
        this.events.push({
          t: this.time,
          type: 'CALLOUT',
          unitId: unit.id,
          team: unit.team,
          text: 'ACTION SURGE!',
          style: 'gold',
        });
        const tgt = this.units.find((u) => u.id === targetId && isConscious(u)) ??
          this.units.find(
            (u) => u.team !== unit.team && isConscious(u) && edgeDistance(unit, u) <= ab.rangeFt,
          );
        if (tgt) {
          this.resolveWeaponAttack(unit, ab, tgt, false);
        }
        break;
      }
      case 'second_wind': {
        const roll = this.rng.roll(ab.healDice ?? '1d10');
        const amount = roll.total + (ab.healFlat ?? 3);
        this.applyHealing(unit, unit, amount, ab.name);
        break;
      }
      case 'cure_wounds':
      case 'healing_word': {
        const tgt = this.units.find((u) => u.id === targetId);
        if (!tgt || tgt.state === 'dead' || tgt.state === 'stable') return;
        const roll = this.rng.roll(ab.healDice ?? '1d4');
        const amount = roll.total + (ab.healFlat ?? 3);
        this.applyHealing(unit, tgt, amount, ab.name);
        break;
      }
      case 'sacred_flame': {
        const tgt = this.units.find((u) => u.id === targetId);
        if (!tgt || !isConscious(tgt)) return;
        this.events.push({
          t: this.time,
          type: 'PROJECTILE',
          from: { ...unit.pos },
          to: { ...tgt.pos },
          kind: 'sacred_flame',
          targetId: tgt.id,
        });
        const dc = ab.saveDc ?? unit.spellSaveDc ?? 13;
        const save = rollSave(this.rng, tgt, 'dex', dc);
        this.events.push({
          t: this.time,
          type: 'SAVE_ROLLED',
          unitId: tgt.id,
          unitName: tgt.name,
          ability: 'dex',
          roll: save.roll,
          blessBonus: save.blessBonus,
          bonus: save.bonus,
          total: save.total,
          dc,
          success: save.success,
          sourceName: ab.name,
        });
        if (!save.success) {
          const arcaneBonus = unit.team === 'hero' && this.hasBlessing('blessing_arcane') ? 3 : 0;
          const dmg = this.rng.roll(ab.damageDice ?? '1d8').total + arcaneBonus;
          this.applyDamage(unit, tgt, dmg, 'radiant', false, ab.name);
        } else {
          this.events.push({
            t: this.time,
            type: 'CALLOUT',
            unitId: tgt.id,
            team: tgt.team,
            text: 'SAVED!',
            style: 'normal',
          });
        }
        break;
      }
      case 'bless': {
        const allies = this.units
          .filter(
            (u) =>
              u.team === unit.team &&
              isConscious(u) &&
              edgeDistance(unit, u) <= ab.rangeFt + 15,
          )
          .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)
          .slice(0, 3);
        const effectIds: string[] = [];
        for (const a of allies) {
          effectIds.push(this.addStatus(a, 'blessed', unit.id, 18, ab.id));
        }
        if (ab.concentration) {
          unit.concentration = { spellId: ab.id, spellName: ab.name, effectIds };
          this.events.push({
            t: this.time,
            type: 'CONCENTRATION_STARTED',
            unitId: unit.id,
            unitName: unit.name,
            spellId: ab.id,
            spellName: ab.name,
          });
        }
        break;
      }
      case 'leadership': {
        this.events.push({
          t: this.time,
          type: 'CALLOUT',
          unitId: unit.id,
          team: unit.team,
          text: 'FOR THE WARLORD!',
          style: 'gold',
        });
        for (const a of this.units) {
          if (a.team === unit.team && isConscious(a) && edgeDistance(unit, a) <= ab.rangeFt) {
            this.addStatus(a, 'leadership', unit.id, 12);
          }
        }
        break;
      }
      case 'spiritual_weapon': {
        const tgt = this.units.find((u) => u.id === targetId && isConscious(u));
        const pos = tgt ? { x: tgt.pos.x + 3, y: tgt.pos.y } : { x: unit.pos.x - 10, y: unit.pos.y };
        const sw: Summon = {
          id: uid('sw'),
          ownerId: unit.id,
          team: unit.team,
          kind: 'spiritual_weapon',
          name: 'Spiritual Weapon',
          pos,
          expiresAt: this.time + 18,
          attackBonus: ab.attackBonus ?? 5,
          damageDice: ab.damageDice ?? '1d8+3',
          damageType: ab.damageType ?? 'force',
        };
        this.summons.push(sw);
        this.events.push({ t: this.time, type: 'SUMMON_CREATED', summon: sw });
        if (tgt) {
          this.resolveSummonAttack(unit, sw, tgt);
        }
        break;
      }
      case 'fire_bolt': {
        const tgt = this.units.find((u) => u.id === targetId && isConscious(u));
        if (!tgt) return;
        this.events.push({
          t: this.time,
          type: 'PROJECTILE',
          from: { ...unit.pos },
          to: { ...tgt.pos },
          kind: 'firebolt',
          targetId: tgt.id,
        });
        const atk = rollAttack(
          this.rng,
          unit,
          tgt,
          ab.attackBonus ?? 5,
          true,
          20,
          this.units,
        );
        this.emitAttackEvent(unit, tgt, ab.name, atk);
        if (atk.result === 'hit' || atk.result === 'crit') {
          const arcaneBonus = unit.team === 'hero' && this.hasBlessing('blessing_arcane') ? 3 : 0;
          const dmg =
            this.rng.roll(ab.damageDice ?? '1d10', atk.result === 'crit').total + arcaneBonus;
          this.applyDamage(unit, tgt, dmg, 'fire', atk.result === 'crit', ab.name);
        }
        break;
      }
      case 'fireball': {
        if (!point) return;
        const radius = ab.aoe?.radius ?? 15;
        this.events.push({
          t: this.time,
          type: 'PROJECTILE',
          from: { ...unit.pos },
          to: { ...point },
          kind: 'fireball',
          aoeRadius: radius,
        });
        const dc = ab.saveDc ?? unit.spellSaveDc ?? 13;
        const arcaneBonus = unit.team === 'hero' && this.hasBlessing('blessing_arcane') ? 3 : 0;
        const baseDmg = this.rng.roll(ab.damageDice ?? '6d6').total + arcaneBonus;
        let alliesHit = 0;
        let friendlyDmgTotal = 0;
        let allyDownedByBlast = false;
        for (const u of this.units) {
          if (!isConscious(u)) continue;
          if (dist(point, u.pos) <= radius + u.radius * 0.5) {
            const save = rollSave(this.rng, u, 'dex', dc);
            this.events.push({
              t: this.time,
              type: 'SAVE_ROLLED',
              unitId: u.id,
              unitName: u.name,
              ability: 'dex',
              roll: save.roll,
              blessBonus: save.blessBonus,
              bonus: save.bonus,
              total: save.total,
              dc,
              success: save.success,
              sourceName: ab.name,
            });
            const dmg = save.success ? Math.floor(baseDmg / 2) : baseDmg;
            if (dmg > 0) {
              const isFriendly = u.team === unit.team;
              this.applyDamage(
                unit,
                u,
                dmg,
                'fire',
                false,
                isFriendly ? `${ab.name} (Friendly Fire!)` : ab.name,
              );
              if (isFriendly) {
                alliesHit += 1;
                friendlyDmgTotal += dmg;
                if (u.hp === 0) allyDownedByBlast = true;
              }
            }
          }
        }
        if (unit.team === 'hero' && alliesHit > 0) {
          this.events.push({
            t: this.time,
            type: 'AI_BLUNDER',
            unitId: unit.id,
            unitName: unit.name,
            text: `${unit.name} roasted ${alliesHit} ${alliesHit === 1 ? 'ally' : 'allies'} with Fireball (${friendlyDmgTotal} friendly fire)!`,
            severity: 2 + (allyDownedByBlast ? 2 : 0),
          });
        }
        break;
      }
      case 'haste': {
        const tgt = this.units.find((u) => u.id === targetId && isConscious(u));
        if (!tgt) return;
        const statusId = this.addStatus(tgt, 'hasted', unit.id, 18, ab.id);
        unit.concentration = {
          spellId: ab.id,
          spellName: ab.name,
          effectIds: [statusId],
        };
        this.events.push({
          t: this.time,
          type: 'CONCENTRATION_STARTED',
          unitId: unit.id,
          unitName: unit.name,
          spellId: ab.id,
          spellName: ab.name,
        });
        break;
      }
      case 'web': {
        if (!point) return;
        const zone: Zone = {
          id: uid('web'),
          ownerId: unit.id,
          team: unit.team,
          kind: 'web',
          pos: { ...point },
          radius: ab.aoe?.radius ?? 10,
          expiresAt: this.time + 18,
          saveDc: ab.saveDc ?? 13,
          concentrationOf: unit.id,
        };
        this.zones.push(zone);
        this.events.push({ t: this.time, type: 'ZONE_CREATED', zone });
        unit.concentration = {
          spellId: ab.id,
          spellName: ab.name,
          effectIds: [],
        };
        this.events.push({
          t: this.time,
          type: 'CONCENTRATION_STARTED',
          unitId: unit.id,
          unitName: unit.name,
          spellId: ab.id,
          spellName: ab.name,
        });
        this.checkWebZones();
        break;
      }
      case 'cunning_disengage':
      case 'nimble_escape': {
        this.addStatus(unit, 'disengaged', unit.id, 4);
        this.events.push({
          t: this.time,
          type: 'CALLOUT',
          unitId: unit.id,
          team: unit.team,
          text: ab.id === 'nimble_escape' ? 'NIMBLE ESCAPE!' : 'DISENGAGE!',
          style: 'normal',
        });
        // Immediate tactical step away or toward flank
        const dirX = unit.team === 'hero' ? (unit.visualKind === 'rogue' ? -6 : 6) : -8;
        unit.pos.x = clamp(unit.pos.x + dirX, -56, 56);
        break;
      }
      case 'brutal_cleave': {
        // Damage happens in stepTelegraphs() at resolveAt!
        break;
      }
    }
  }

  private resolveSpiritualWeaponAttack(caster: Unit, cand: CandidateAction): void {
    const sw = this.summons.find((s) => s.id === cand.summonId);
    const tgt = this.units.find((u) => u.id === cand.targetId && isConscious(u));
    if (!sw || !tgt) return;
    sw.pos = { x: tgt.pos.x + (caster.team === 'hero' ? 3.5 : -3.5), y: tgt.pos.y };
    this.resolveSummonAttack(caster, sw, tgt);
  }

  private resolveSummonAttack(caster: Unit, sw: Summon, tgt: Unit): void {
    const atk = rollAttack(this.rng, caster, tgt, sw.attackBonus, false, 20, this.units);
    this.emitAttackEvent(caster, tgt, sw.name, atk);
    if (atk.result === 'hit' || atk.result === 'crit') {
      const dmg = this.rng.roll(sw.damageDice, atk.result === 'crit').total;
      this.applyDamage(caster, tgt, dmg, sw.damageType, atk.result === 'crit', sw.name);
    }
  }

  private resolveWeaponAttack(
    attacker: Unit,
    ab: AbilityDef,
    target: Unit,
    isHasteExtra: boolean,
  ): void {
    if (!isConscious(target)) return;
    attacker.facing = Math.atan2(target.pos.y - attacker.pos.y, target.pos.x - attacker.pos.x);

    if (ab.isRanged) {
      this.events.push({
        t: this.time,
        type: 'PROJECTILE',
        from: { ...attacker.pos },
        to: { ...target.pos },
        kind: attacker.visualKind === 'rogue' ? 'dagger' : 'arrow',
        targetId: target.id,
      });
    }

    const oilBonus = attacker.stagedBuffs?.includes('oil_sharpness') ? 2 : 0;
    const warAtkBonus =
      attacker.team === 'hero' && this.hasBlessing('blessing_war') ? 1 : 0;
    const isShadowStrike =
      attacker.team === 'hero' &&
      this.hasBlessing('blessing_shadow') &&
      (attacker.archetype === 'skirmisher' || ab.damageType === 'piercing');
    const effCritMin = isShadowStrike ? Math.min(ab.critMin ?? 20, 19) : (ab.critMin ?? 20);

    let atk = rollAttack(
      this.rng,
      attacker,
      target,
      (ab.attackBonus ?? 4) + oilBonus + warAtkBonus,
      ab.isRanged,
      effCritMin,
      this.units,
    );

    // Favor of the Laughing Coin: reroll 1st Nat 1 attack fumble per hero per fight
    if (
      atk.result === 'nat1' &&
      attacker.team === 'hero' &&
      this.hasBlessing('blessing_fortune') &&
      !this.fortuneRerollUsed.has(attacker.id)
    ) {
      this.fortuneRerollUsed.add(attacker.id);
      this.events.push({
        t: this.time,
        type: 'CALLOUT',
        unitId: attacker.id,
        team: attacker.team,
        text: 'FORTUNE REROLL!',
        style: 'gold',
      });
      atk = rollAttack(
        this.rng,
        attacker,
        target,
        (ab.attackBonus ?? 4) + oilBonus + warAtkBonus,
        ab.isRanged,
        effCritMin,
        this.units,
      );
    }

    // Shield Reaction check (Wizard L1 slot)
    if (
      (atk.result === 'hit') &&
      target.reactionAvailable &&
      target.visualKind === 'wizard' &&
      target.slots[1].cur > 0 &&
      !hasStatus(target, 'shielded') &&
      atk.total < effectiveAc(target) + 5 &&
      this.rng.chance() < 0.85
    ) {
      target.reactionAvailable = false;
      target.slots[1].cur -= 1;
      this.addStatus(target, 'shielded', target.id, 6);
      const newAc = effectiveAc(target);
      const turnedMiss = atk.total < newAc;
      this.events.push({
        t: this.time,
        type: 'REACTION_TRIGGERED',
        unitId: target.id,
        unitName: target.name,
        reactionName: 'Shield',
        triggerDesc: `Raised AC to ${newAc} vs ${atk.total}`,
        mitigated: turnedMiss ? Math.round(ab.avgDmg) : 0,
      });
      this.events.push({
        t: this.time,
        type: 'CALLOUT',
        unitId: target.id,
        team: target.team,
        text: 'SHIELD!',
        style: 'normal',
      });
      atk = {
        ...atk,
        ac: newAc,
        result: turnedMiss ? 'miss' : 'hit',
      };
    }

    // Chaotic alignment Nat 1 fumble: loses Reaction
    if (atk.result === 'nat1' && attacker.alignment?.law === 'chaotic') {
      attacker.reactionAvailable = false;
    }

    this.emitAttackEvent(attacker, target, isHasteExtra ? `${ab.name} (Haste)` : ab.name, atk);

    if (atk.result === 'hit' || atk.result === 'crit') {
      const isCrit = atk.result === 'crit';
      let dmg = this.rng.roll(ab.damageDice ?? '1d6', isCrit).total + oilBonus;
      if (attacker.team === 'hero' && !ab.isRanged && this.hasBlessing('blessing_war')) {
        dmg += 2;
      }
      if (isShadowStrike) {
        dmg += 3;
      }
      if (isCrit && attacker.alignment?.law === 'chaotic') {
        dmg += this.rng.d(6);
      }
      if (attacker.alignment?.moral === 'evil' && target.hp <= target.maxHp * 0.5) {
        dmg += 1;
      }
      let extraNote = '';

      // Sneak Attack (Rogue)
      if (
        attacker.visualKind === 'rogue' &&
        !attacker.sneakUsedThisTurn &&
        (atk.advState === 'adv' || hasAllyWithinEdgeOf(attacker, target, this.units, 5))
      ) {
        attacker.sneakUsedThisTurn = true;
        dmg += this.rng.roll('2d6', isCrit).total;
        extraNote = 'Sneak Attack!';
        this.events.push({
          t: this.time,
          type: 'CALLOUT',
          unitId: attacker.id,
          team: attacker.team,
          text: 'SNEAK ATTACK!',
          style: 'gold',
        });
      }

      // Martial Advantage (Hobgoblin Captain)
      if (
        attacker.visualKind === 'hobgoblin_captain' &&
        !attacker.martialAdvantageUsedThisTurn &&
        hasAllyWithinEdgeOf(attacker, target, this.units, 5)
      ) {
        attacker.martialAdvantageUsedThisTurn = true;
        dmg += this.rng.roll('2d6', isCrit).total;
        extraNote = 'Martial Advantage';
      }

      // Surprise Attack (Bugbear War-Chief)
      if (attacker.visualKind === 'bugbear_warchief' && !attacker.surpriseUsed) {
        attacker.surpriseUsed = true;
        dmg += this.rng.roll('2d6', isCrit).total;
        extraNote = 'Surprise Attack!';
        this.events.push({
          t: this.time,
          type: 'CALLOUT',
          unitId: attacker.id,
          team: attacker.team,
          text: 'SURPRISE ATTACK!',
          style: 'danger',
        });
      }

      // Uncanny Dodge Reaction (Rogue)
      if (
        target.visualKind === 'rogue' &&
        target.reactionAvailable &&
        dmg >= 5 &&
        isConscious(target)
      ) {
        target.reactionAvailable = false;
        const origDmg = dmg;
        dmg = Math.floor(dmg / 2);
        this.events.push({
          t: this.time,
          type: 'REACTION_TRIGGERED',
          unitId: target.id,
          unitName: target.name,
          reactionName: 'Uncanny Dodge',
          triggerDesc: `Halved damage to ${dmg}`,
          mitigated: origDmg - dmg,
        });
        this.events.push({
          t: this.time,
          type: 'CALLOUT',
          unitId: target.id,
          team: target.team,
          text: 'UNCANNY DODGE!',
          style: 'normal',
        });
      }

      this.applyDamage(
        attacker,
        target,
        dmg,
        ab.damageType ?? 'slashing',
        isCrit,
        extraNote || ab.name,
      );

      if (attacker.extraWeaponDmgDice && isConscious(target)) {
        const extraDmg = this.rng.roll(attacker.extraWeaponDmgDice, isCrit).total;
        if (extraDmg > 0) {
          this.applyDamage(
            attacker,
            target,
            extraDmg,
            attacker.extraWeaponDmgType ?? 'fire',
            isCrit,
            'Weapon Enchant',
          );
        }
      }

      // Dire Wolf Bite knockdown save
      if (ab.effect === 'wolf_bite' && isConscious(target)) {
        const dc = ab.saveDc ?? 13;
        const save = rollSave(this.rng, target, 'str', dc);
        this.events.push({
          t: this.time,
          type: 'SAVE_ROLLED',
          unitId: target.id,
          unitName: target.name,
          ability: 'str',
          roll: save.roll,
          blessBonus: save.blessBonus,
          bonus: save.bonus,
          total: save.total,
          dc,
          success: save.success,
          sourceName: 'Wolf Knockdown',
        });
        if (!save.success) {
          this.addStatus(target, 'prone', attacker.id, 1.5);
          this.events.push({
            t: this.time,
            type: 'CALLOUT',
            unitId: target.id,
            team: target.team,
            text: 'PRONE!',
            style: 'danger',
          });
        }
      }
    }
  }

  private emitAttackEvent(
    attacker: Unit,
    target: Unit,
    weaponName: string,
    atk: ReturnType<typeof rollAttack>,
  ): void {
    this.events.push({
      t: this.time,
      type: 'ATTACK_ROLLED',
      attackerId: attacker.id,
      attackerName: attacker.name,
      targetId: target.id,
      targetName: target.name,
      weaponName,
      rolls: atk.rolls,
      kept: atk.kept,
      blessBonus: atk.blessBonus,
      bonus: atk.bonus,
      total: atk.total,
      ac: atk.ac,
      advState: atk.advState,
      result: atk.result,
    });
    if (atk.result === 'crit') {
      this.events.push({
        t: this.time,
        type: 'CALLOUT',
        unitId: attacker.id,
        team: attacker.team,
        text: 'NAT 20! CRIT!',
        style: 'crit',
      });
    }
  }

  private applyDamage(
    source: Unit,
    target: Unit,
    amount: number,
    damageType: DamageType,
    isCrit: boolean,
    extraNote?: string,
  ): void {
    if (target.state === 'dead') return;
    if (source.team === 'enemy' && amount > 0 && this.difficultyConfig.enemyDamageMult !== 1) {
      amount = Math.max(1, Math.round(amount * this.difficultyConfig.enemyDamageMult));
    }
    if (target.resistances?.includes(damageType) && amount > 0) {
      amount = Math.floor(amount / 2);
    }
    if (this.fatigueStacks > 0 && amount > 0) {
      amount = Math.round(amount * (1 + 0.25 * this.fatigueStacks));
    }

    const prevHp = target.hp;
    target.hp = Math.max(0, target.hp - amount);

    this.events.push({
      t: this.time,
      type: 'DAMAGE_DEALT',
      sourceId: source.id,
      sourceName: source.name,
      targetId: target.id,
      targetName: target.name,
      amount,
      damageType,
      isCrit,
      extraNote,
    });

    // If downed hero takes damage -> death save failure
    if (prevHp === 0 && target.team === 'hero' && target.state === 'downed') {
      target.deathSaves.f = Math.min(3, target.deathSaves.f + (isCrit ? 2 : 1));
      if (target.deathSaves.f >= 3) {
        target.state = 'dead';
        this.events.push({
          t: this.time,
          type: 'UNIT_DIED',
          unitId: target.id,
          unitName: target.name,
          team: target.team,
        });
      }
      return;
    }

    // Concentration check
    if (target.hp > 0 && target.concentration) {
      const dc = Math.max(10, Math.floor(amount / 2));
      const save = rollSave(this.rng, target, 'con', dc);
      this.events.push({
        t: this.time,
        type: 'SAVE_ROLLED',
        unitId: target.id,
        unitName: target.name,
        ability: 'con',
        roll: save.roll,
        blessBonus: save.blessBonus,
        bonus: save.bonus,
        total: save.total,
        dc,
        success: save.success,
        sourceName: 'Concentration',
      });
      if (!save.success) {
        this.breakConcentration(target, `Failed CON save (${save.total} vs DC ${dc})`);
      }
    }

    // Phase 2 Enrage check for Boss
    if (
      target.isBoss &&
      target.legendary &&
      !target.legendary.phase2Triggered &&
      target.hp > 0 &&
      target.hp <= target.maxHp * 0.5
    ) {
      target.legendary.phase2Triggered = true;
      this.addStatus(target, 'enraged', target.id, 999);
      this.events.push({
        t: this.time,
        type: 'PHASE_CHANGE',
        unitId: target.id,
        unitName: target.name,
        phaseName: 'Phase 2: Enraged',
      });
      this.events.push({
        t: this.time,
        type: 'CALLOUT',
        unitId: target.id,
        team: target.team,
        text: 'WAR-CHIEF ENRAGES!',
        style: 'gold',
        isBanner: true,
      });
    }

    // Drop to 0 HP
    if (target.hp === 0 && prevHp > 0) {
      if (target.concentration) {
        this.breakConcentration(target, 'Dropped to 0 HP');
      }
      target.pendingAction = null;
      target.windupRemaining = 0;
      target.timer = 0;

      if (target.team === 'hero') {
        target.state = 'downed';
        target.deathSaves = { s: 0, f: 0 };
        this.events.push({
          t: this.time,
          type: 'UNIT_DOWNED',
          unitId: target.id,
          unitName: target.name,
          team: target.team,
        });
        this.events.push({
          t: this.time,
          type: 'CALLOUT',
          unitId: target.id,
          team: target.team,
          text: 'DOWNED!',
          style: 'danger',
        });
      } else {
        target.state = 'dead';
        this.events.push({
          t: this.time,
          type: 'UNIT_DIED',
          unitId: target.id,
          unitName: target.name,
          team: target.team,
        });
      }
    }
  }

  private applyHealing(source: Unit, target: Unit, amount: number, spellName: string): void {
    if (target.state === 'dead' || target.state === 'stable') return;
    if (source.team === 'hero' && this.hasBlessing('blessing_mercy')) {
      amount = Math.ceil(amount * 1.3);
    }
    if (target.alignment?.moral === 'good') {
      amount = Math.ceil(amount * 1.1);
    }
    if (this.fatigueStacks > 0) {
      amount = Math.floor(amount * Math.max(0, 1 - 0.25 * this.fatigueStacks));
    }
    const wasDowned = target.state === 'downed';

    if (wasDowned) {
      const mercyRelief =
        target.team === 'hero' &&
        this.hasBlessing('blessing_mercy') &&
        !this.mercyUsedByUnit.has(target.id);

      let stacks = target.statuses.find((s) => s.kind === 'wounded')?.stacks ?? 0;
      if (mercyRelief) {
        this.mercyUsedByUnit.add(target.id);
        target.state = 'idle';
        target.deathSaves = { s: 0, f: 0 };
        target.woundedSkipBonus = false;
        target.hp = Math.min(target.maxHp, amount);
      } else {
        // Anti-yo-yo: +1 Wounded stack (-10% maxHp) & skip next Bonus Action
        const existingWounded = target.statuses.find((s) => s.kind === 'wounded');
        stacks = (existingWounded?.stacks ?? 0) + 1;
        if (existingWounded) {
          existingWounded.stacks = stacks;
        } else {
          target.statuses.push({
            id: uid('st'),
            kind: 'wounded',
            sourceId: source.id,
            expiresAt: 9999,
            stacks,
          });
        }
        target.maxHp = Math.max(1, Math.floor(target.baseMaxHp * (1 - 0.1 * stacks)));
        target.state = 'idle';
        target.deathSaves = { s: 0, f: 0 };
        target.woundedSkipBonus = true;
        target.hp = Math.min(target.maxHp, amount);
      }

      this.events.push({
        t: this.time,
        type: 'UNIT_REVIVED',
        unitId: target.id,
        unitName: target.name,
        hp: target.hp,
        woundedStacks: stacks,
      });
      this.events.push({
        t: this.time,
        type: 'CALLOUT',
        unitId: target.id,
        team: target.team,
        text: mercyRelief ? 'MERCY GRACE!' : 'BACK UP!',
        style: mercyRelief ? 'gold' : 'normal',
      });
    } else {
      target.hp = Math.min(target.maxHp, target.hp + amount);
    }

    this.events.push({
      t: this.time,
      type: 'HEALED',
      sourceId: source.id,
      sourceName: source.name,
      targetId: target.id,
      targetName: target.name,
      amount,
      spellName,
    });
  }

  private rollDeathSave(unit: Unit): void {
    const roll = this.rng.d(20);
    let outcome: 'success' | 'fail' | 'crit_fail' | 'nat20';

    if (roll === 20) {
      outcome = 'nat20';
      unit.hp = 1;
      unit.state = 'idle';
      unit.deathSaves = { s: 0, f: 0 };
      this.events.push({
        t: this.time,
        type: 'DEATH_SAVE_ROLLED',
        unitId: unit.id,
        unitName: unit.name,
        roll,
        outcome,
        successes: 0,
        failures: 0,
      });
      this.events.push({
        t: this.time,
        type: 'UNIT_REVIVED',
        unitId: unit.id,
        unitName: unit.name,
        hp: 1,
        woundedStacks: unit.statuses.find((s) => s.kind === 'wounded')?.stacks ?? 0,
      });
      this.events.push({
        t: this.time,
        type: 'CALLOUT',
        unitId: unit.id,
        team: unit.team,
        text: 'NAT 20! BACK UP!',
        style: 'crit',
      });
      return;
    }

    if (roll === 1) {
      outcome = 'crit_fail';
      unit.deathSaves.f = Math.min(3, unit.deathSaves.f + 2);
    } else if (roll >= 10) {
      outcome = 'success';
      unit.deathSaves.s = Math.min(3, unit.deathSaves.s + 1);
    } else {
      outcome = 'fail';
      unit.deathSaves.f = Math.min(3, unit.deathSaves.f + 1);
    }

    this.events.push({
      t: this.time,
      type: 'DEATH_SAVE_ROLLED',
      unitId: unit.id,
      unitName: unit.name,
      roll,
      outcome,
      successes: unit.deathSaves.s,
      failures: unit.deathSaves.f,
    });

    if (unit.deathSaves.f >= 3) {
      unit.state = 'dead';
      this.events.push({
        t: this.time,
        type: 'UNIT_DIED',
        unitId: unit.id,
        unitName: unit.name,
        team: unit.team,
      });
      this.events.push({
        t: this.time,
        type: 'CALLOUT',
        unitId: unit.id,
        team: unit.team,
        text: 'FALLEN!',
        style: 'danger',
      });
    } else if (unit.deathSaves.s >= 3) {
      unit.state = 'stable';
      this.events.push({
        t: this.time,
        type: 'CALLOUT',
        unitId: unit.id,
        team: unit.team,
        text: 'STABLE',
        style: 'normal',
      });
    }
  }

  private triggerLegendaryWarHowl(boss: Unit): void {
    const wolves = this.units.filter(
      (u) => u.team === boss.team && u.visualKind === 'dire_wolf' && isConscious(u),
    );
    for (const w of wolves) {
      w.timer = Math.min(0.98, w.timer + 0.4);
    }

    const heroes = this.units.filter((u) => u.team === 'hero' && isConscious(u));
    if (heroes.length > 0) {
      heroes.sort((a, b) => edgeDistance(boss, a) - edgeDistance(boss, b));
      const nearest = heroes[0];
      const dx = nearest.pos.x - boss.pos.x;
      const dy = nearest.pos.y - boss.pos.y;
      const d = Math.hypot(dx, dy) || 1;
      const stepDist = Math.min(10, Math.max(0, d - boss.radius - nearest.radius - 2));
      boss.pos.x = clamp(boss.pos.x + (dx / d) * stepDist, -56, 56);
      boss.pos.y = clamp(boss.pos.y + (dy / d) * stepDist, -27, 27);
    }

    this.events.push({
      t: this.time,
      type: 'LEGENDARY_ACTION',
      unitId: boss.id,
      unitName: boss.name,
      actionName: 'War Howl',
      detail: 'Wolves surge (+40% timer) & War-Chief advances 10 ft!',
    });
    this.events.push({
      t: this.time,
      type: 'CALLOUT',
      unitId: boss.id,
      team: boss.team,
      text: 'LEGENDARY ACTION: WAR HOWL!',
      style: 'gold',
      isBanner: true,
    });
  }

  private checkWebZones(): void {
    for (const u of this.units) {
      if (!isConscious(u)) continue;
      let insideZone: Zone | null = null;
      for (const z of this.zones) {
        if (dist(u.pos, z.pos) <= z.radius + u.radius * 0.4) {
          insideZone = z;
          break;
        }
      }
      const key = `${u.id}:${insideZone?.id ?? ''}`;
      if (insideZone && !this.unitInWeb.has(key)) {
        this.unitInWeb.add(key);
        if (!hasStatus(u, 'restrained')) {
          const save = rollSave(this.rng, u, 'dex', insideZone.saveDc);
          this.events.push({
            t: this.time,
            type: 'SAVE_ROLLED',
            unitId: u.id,
            unitName: u.name,
            ability: 'dex',
            roll: save.roll,
            blessBonus: save.blessBonus,
            bonus: save.bonus,
            total: save.total,
            dc: insideZone.saveDc,
            success: save.success,
            sourceName: 'Web',
          });
          if (!save.success) {
            if (u.isBoss && u.legendary && u.legendary.resist > 0) {
              u.legendary.resist -= 1;
              this.events.push({
                t: this.time,
                type: 'LEGENDARY_RESISTANCE',
                unitId: u.id,
                unitName: u.name,
                sourceName: 'Web',
                remaining: u.legendary.resist,
              });
              this.events.push({
                t: this.time,
                type: 'CALLOUT',
                unitId: u.id,
                team: u.team,
                text: 'LEGENDARY RESISTANCE!',
                style: 'gold',
              });
            } else {
              this.addStatus(u, 'restrained', insideZone.ownerId, 4.5);
              this.events.push({
                t: this.time,
                type: 'CALLOUT',
                unitId: u.id,
                team: u.team,
                text: 'RESTRAINED!',
                style: 'danger',
              });
            }
          }
        }
      }
    }
  }

  private isInsideAnyWeb(unit: Unit): boolean {
    return this.zones.some((z) => dist(unit.pos, z.pos) <= z.radius);
  }

  private stepMovement(dt: number): void {
    for (const u of this.units) {
      if (!isConscious(u)) continue;
      if (u.state === 'casting') continue;
      if (hasStatus(u, 'restrained') || hasStatus(u, 'prone')) {
        if (u.state === 'moving') u.state = 'idle';
        continue;
      }

      u.desiredPoint = computeDesiredPoint(u, this.units);
      const dx = u.desiredPoint.x - u.pos.x;
      const dy = u.desiredPoint.y - u.pos.y;
      const d = Math.hypot(dx, dy);

      // Stop if already close enough to desired target
      const stopThreshold = u.pendingAction?.targetId ? 2.5 : 1.0;
      if (d <= stopThreshold) {
        if (u.state === 'moving') u.state = 'idle';
        continue;
      }

      let dirX = dx / d;
      let dirY = dy / d;

      // Tangential sidestepping if direct path crosses another conscious unit's circle
      for (const other of this.units) {
        if (other.id === u.id || !isConscious(other)) continue;
        if (u.pendingAction?.targetId === other.id) continue;
        const ox = other.pos.x - u.pos.x;
        const oy = other.pos.y - u.pos.y;
        const proj = ox * dirX + oy * dirY;
        const lookAhead = u.radius + other.radius + 3.0;
        if (proj > 0 && proj < lookAhead) {
          const perpDist = Math.abs(ox * -dirY + oy * dirX);
          const minSep = u.radius + other.radius + 0.5;
          if (perpDist < minSep) {
            const cross = ox * dirY - oy * dirX;
            const sign = cross >= 0 ? -1 : 1;
            const tx = -dirY * sign;
            const ty = dirX * sign;
            dirX = dirX * 0.45 + tx * 0.89;
            dirY = dirY * 0.45 + ty * 0.89;
            const norm = Math.hypot(dirX, dirY) || 1;
            dirX /= norm;
            dirY /= norm;
            break;
          }
        }
      }

      // Zone of Control: moving away while within an enemy's reach halves speed
      let zocSlow = 1;
      for (const enemy of this.units) {
        if (enemy.team !== u.team && isConscious(enemy)) {
          const reach = getUnitMeleeReach(enemy);
          if (edgeDistance(u, enemy) <= reach) {
            const toEnemyX = enemy.pos.x - u.pos.x;
            const toEnemyY = enemy.pos.y - u.pos.y;
            if (toEnemyX * dirX + toEnemyY * dirY < 0) {
              zocSlow = 0.5;
              break;
            }
          }
        }
      }

      const hastedMult = hasStatus(u, 'hasted') ? 2.0 : 1.0;
      const webMult = this.isInsideAnyWeb(u) ? 0.33 : 1.0;
      const speedFtPerSec = (u.speedFt / 4) * hastedMult * webMult * zocSlow;
      const moveAmt = Math.min(d, speedFtPerSec * dt);

      u.pos.x = clamp(u.pos.x + dirX * moveAmt, -58, 58);
      u.pos.y = clamp(u.pos.y + dirY * moveAmt, -28, 28);
      u.facing = Math.atan2(dirY, dirX);

      if (u.state === 'idle' && moveAmt > 0.01) {
        u.state = 'moving';
      }
    }
  }

  private separateCollisions(): void {
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < this.units.length; i++) {
        const a = this.units[i];
        if (!isConscious(a)) continue;

        for (let j = i + 1; j < this.units.length; j++) {
          const b = this.units[j];
          if (!isConscious(b)) continue;

          const dx = b.pos.x - a.pos.x;
          const dy = b.pos.y - a.pos.y;
          const d = Math.hypot(dx, dy);
          const minD = a.radius + b.radius;
          if (d < minD) {
            const overlap = minD - d;
            const ux = d > 0.001 ? dx / d : 1;
            const uy = d > 0.001 ? dy / d : 0;
            const half = overlap * 0.5;
            a.pos.x = clamp(a.pos.x - ux * half, -58, 58);
            a.pos.y = clamp(a.pos.y - uy * half, -28, 28);
            b.pos.x = clamp(b.pos.x + ux * half, -58, 58);
            b.pos.y = clamp(b.pos.y + uy * half, -28, 28);
          }
        }
      }
    }
  }

  private computeWithinReachSet(): Set<string> {
    const set = new Set<string>();
    for (const watcher of this.units) {
      if (!isConscious(watcher)) continue;
      const reach = getUnitMeleeReach(watcher);
      for (const mover of this.units) {
        if (mover.team === watcher.team || !isConscious(mover)) continue;
        if (edgeDistance(watcher, mover) <= reach) {
          set.add(`${watcher.id}->${mover.id}`);
        }
      }
    }
    return set;
  }

  private checkOpportunityAttacks(): void {
    const nowSet = this.computeWithinReachSet();

    for (const pair of this.prevWithinReach) {
      if (nowSet.has(pair)) continue;
      const [watcherId, moverId] = pair.split('->');
      const watcher = this.units.find((u) => u.id === watcherId);
      const mover = this.units.find((u) => u.id === moverId);
      if (!watcher || !mover) continue;
      if (!isConscious(watcher) || !isConscious(mover)) continue;
      if (!watcher.reactionAvailable || watcher.state === 'casting') continue;
      if (hasStatus(mover, 'disengaged') || hasStatus(watcher, 'restrained') || hasStatus(watcher, 'prone')) {
        continue;
      }

      const meleeWeapon = watcher.abilities.find((a) => a.kind === 'weapon' && !a.isRanged);
      if (!meleeWeapon) continue;

      watcher.reactionAvailable = false;
      this.events.push({
        t: this.time,
        type: 'REACTION_TRIGGERED',
        unitId: watcher.id,
        unitName: watcher.name,
        reactionName: 'Opportunity Attack',
        triggerDesc: `${mover.name} left melee reach`,
      });
      this.events.push({
        t: this.time,
        type: 'CALLOUT',
        unitId: watcher.id,
        team: watcher.team,
        text: 'OPPORTUNITY ATTACK!',
        style: 'gold',
      });
      this.resolveWeaponAttack(watcher, meleeWeapon, mover, false);
    }

    this.prevWithinReach = nowSet;
  }

  private stepTelegraphs(): void {
    const remaining: Telegraph[] = [];
    for (const tg of this.telegraphs) {
      if (this.time >= tg.resolveAt) {
        const owner = this.units.find((u) => u.id === tg.ownerId);
        this.events.push({
          t: this.time,
          type: 'TELEGRAPH_RESOLVE',
          telegraphId: tg.id,
          ownerId: tg.ownerId,
          name: tg.name,
        });
        if (owner && isConscious(owner)) {
          const baseDmg = this.rng.roll(tg.damageDice).total;
          for (const u of this.units) {
            if (u.team === owner.team || !isConscious(u)) continue;
            if (pointInCone(tg.origin, tg.dir, tg.radius, tg.angleDeg, u.pos, u.radius)) {
              const save = rollSave(this.rng, u, tg.saveAbility, tg.saveDc);
              this.events.push({
                t: this.time,
                type: 'SAVE_ROLLED',
                unitId: u.id,
                unitName: u.name,
                ability: tg.saveAbility,
                roll: save.roll,
                blessBonus: save.blessBonus,
                bonus: save.bonus,
                total: save.total,
                dc: tg.saveDc,
                success: save.success,
                sourceName: tg.name,
              });
              const dmg = save.success ? Math.floor(baseDmg / 2) : baseDmg;
              if (dmg > 0) {
                this.applyDamage(owner, u, dmg, tg.damageType, false, tg.name);
              }
            }
          }
        }
      } else {
        remaining.push(tg);
      }
    }
    this.telegraphs = remaining;
  }

  private checkCombatEnd(): void {
    const livingEnemies = this.units.some((u) => u.team === 'enemy' && u.state !== 'dead');
    if (!livingEnemies) {
      this.phase = 'victory';
      this.events.push({
        t: this.time,
        type: 'COMBAT_END',
        result: 'victory',
        duration: this.time,
      });
      return;
    }

    const consciousHeroes = this.units.some((u) => u.team === 'hero' && isConscious(u));
    if (!consciousHeroes) {
      this.phase = 'defeat';
      this.events.push({
        t: this.time,
        type: 'CALLOUT',
        text: 'PARTY WIPED',
        style: 'danger',
        isBanner: true,
      });
      this.events.push({
        t: this.time,
        type: 'COMBAT_END',
        result: 'defeat',
        duration: this.time,
      });
    }
  }
}
