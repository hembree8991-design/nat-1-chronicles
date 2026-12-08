import { describe, expect, it } from 'vitest';
import {
  BOSS_TELEGRAPH_SECONDS,
  HERO_ZONE,
  INSPIRATION_FREEZE_SECONDS,
  SANDBOX_INSPIRATION_MAX,
  SUDDEN_DEATH_START_SECONDS,
  UNIT_COLLISION_RADIUS,
} from '../src/app/config';
import { evaluateUnitActions } from '../src/sim/ai';
import { CombatEngine } from '../src/sim/combatEngine';
import { SeededRng, roll4d6DropLowest, rollD20, rollDice } from '../src/sim/dice';
import {
  applyHealToUnit,
  computeMaxHpWithWounded,
  getConcentrationDc,
  getInitiativeModifier,
  getSavingThrowModifier,
  hasStatus,
  resolveDeathSave,
} from '../src/sim/rules5e';
import type { UnitState } from '../src/sim/types';

function getInternalUnits(engine: CombatEngine): UnitState[] {
  return (engine as unknown as { units: UnitState[] }).units;
}

describe('Dice & 5e Rules', () => {
  it('SeededRng, rollD20, rollDice, and roll4d6DropLowest are deterministic and bounded', () => {
    const rngA = new SeededRng(42);
    const rngB = new SeededRng(42);

    const rollA = rollD20(rngA, 5, 'advantage');
    const rollB = rollD20(rngB, 5, 'advantage');
    expect(rollA).toEqual(rollB);
    expect(rollA.rawRolls).toHaveLength(2);
    expect(rollA.d20).toBe(Math.max(rollA.rawRolls[0], rollA.rawRolls[1]!));
    expect(rollA.total).toBe(rollA.d20 + 5);

    const diceRes = rollDice(rngA, '2d6+3');
    expect(diceRes.rolls).toHaveLength(2);
    expect(diceRes.total).toBe(diceRes.rolls[0]! + diceRes.rolls[1]! + 3);

    const statRoll = roll4d6DropLowest(rngA);
    expect(statRoll.rolls).toHaveLength(4);
    expect(statRoll.total).toBeGreaterThanOrEqual(3);
    expect(statRoll.total).toBeLessThanOrEqual(18);
    expect(statRoll.dropped).toBe(Math.min(...statRoll.rolls));
  });

  it('computes 5e Concentration DC, alignment perks, and Wounded HP penalties', () => {
    expect(getConcentrationDc(12)).toBe(10);
    expect(getConcentrationDc(28)).toBe(14);
    expect(computeMaxHpWithWounded(30, 1)).toBe(27);
    expect(computeMaxHpWithWounded(30, 2)).toBe(24);

    const engine = new CombatEngine(100);
    const state = engine.getState();
    const fighter = state.units.find((u) => u.classId === 'fighter')!;
    const cleric = state.units.find((u) => u.classId === 'cleric')!;
    const rogue = state.units.find((u) => u.classId === 'rogue')!;

    // Fighter is Lawful Good: +1 to all saves (STR +3, prof +2, Lawful +1 = +6)
    expect(getSavingThrowModifier(fighter, 'str')).toBe(6);
    // Cleric is Chaotic Good: +1 Initiative (DEX +0 + Chaotic +1 = +1)
    expect(getInitiativeModifier(cleric)).toBe(1);
    // Rogue is True Neutral: base 16 (Studded Leather 12 + DEX 4) + 1 Neutral = 17 AC
    expect(rogue.ac).toBe(17);
  });
});

describe('Staging Zone Clamping, Separation & Formations', () => {
  it('clamps hero positions strictly inside HERO_ZONE and prevents unit overlap', () => {
    const engine = new CombatEngine(101);

    // Attempt to drag Fighter outside left/top bounds
    const clampedPos = engine.setUnitPosition('hero_fighter', -5.0, -9.0);
    expect(clampedPos.x).toBeGreaterThanOrEqual(HERO_ZONE.minX);
    expect(clampedPos.x).toBeLessThanOrEqual(HERO_ZONE.maxX);
    expect(clampedPos.z).toBeGreaterThanOrEqual(HERO_ZONE.minZ);
    expect(clampedPos.z).toBeLessThanOrEqual(HERO_ZONE.maxZ);

    // Attempt to stack Rogue right onto Fighter's coordinates
    engine.setUnitPosition('hero_rogue', clampedPos.x, clampedPos.z);
    const heroes = engine.getState().units.filter((u) => u.team === 'hero');
    for (let i = 0; i < heroes.length; i += 1) {
      for (let j = i + 1; j < heroes.length; j += 1) {
        const a = heroes[i]!;
        const b = heroes[j]!;
        const dist = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
        expect(dist).toBeGreaterThanOrEqual(UNIT_COLLISION_RADIUS * 1.9);
      }
    }
  });

  it('applies all formation presets cleanly inside HERO_ZONE', () => {
    const engine = new CombatEngine(102);
    for (const preset of ['1t3b', 'spread', '2f2b', 'reset'] as const) {
      const snap = engine.applyFormation(preset);
      const heroes = snap.units.filter((u) => u.team === 'hero');
      expect(heroes).toHaveLength(4);
      for (const h of heroes) {
        expect(h.pos.x).toBeGreaterThanOrEqual(HERO_ZONE.minX);
        expect(h.pos.x).toBeLessThanOrEqual(HERO_ZONE.maxX);
        expect(h.pos.z).toBeGreaterThanOrEqual(HERO_ZONE.minZ);
        expect(h.pos.z).toBeLessThanOrEqual(HERO_ZONE.maxZ);
      }
    }
  });
});

describe('AI Probability Weights & Glory Hound Blunders', () => {
  it('normalizes action probabilities to ~1.0 and gives Glory Hound Cleric 35-55% offense chance when ally is hurt', () => {
    const engine = new CombatEngine(202);
    const internalUnits = getInternalUnits(engine);
    const fighter = internalUnits.find((u) => u.classId === 'fighter')!;
    const cleric = internalUnits.find((u) => u.classId === 'cleric')!;

    // Injure Fighter to 33% HP (<45%)
    fighter.hp = 10;
    // Mark Bless already active so we evaluate pure heal vs offense trade-off cleanly too
    cleric.concentratingOn = 'cleric_bless';

    const probs = engine.getActionProbabilities(cleric.id);
    const totalProb = probs.reduce((s, p) => s + p.probability, 0);
    expect(totalProb).toBeCloseTo(1.0, 5);

    const offenseProb = probs
      .filter((p) => p.category === 'offense')
      .reduce((s, p) => s + p.probability, 0);
    expect(offenseProb).toBeGreaterThanOrEqual(0.35);
    expect(offenseProb).toBeLessThanOrEqual(0.55);

    // Check enemy intent target returns a valid hero ID
    const archerIntent = engine.getEnemyIntentTarget('enemy_goblin_archer');
    expect(archerIntent).toBeTruthy();
  });

  it('records AI_BLUNDER_RECORDED when Glory Hound Cleric casts offense while an ally is below 40% HP', () => {
    const engine = new CombatEngine(203);
    engine.startCombat();
    const internalUnits = getInternalUnits(engine);
    const fighter = internalUnits.find((u) => u.classId === 'fighter')!;
    const cleric = internalUnits.find((u) => u.classId === 'cleric')!;

    fighter.hp = 8; // < 40% HP
    // Trigger Cleric's Spiritual Weapon windup directly and resolve it via step()
    const activeWindups = (engine as unknown as { activeWindups: unknown[] }).activeWindups;
    activeWindups.push({
      unitId: cleric.id,
      unitName: cleric.name,
      team: 'hero',
      slotIndex: 1,
      actionId: 'cleric_spiritual_weapon',
      actionName: 'Spiritual Weapon',
      category: 'offense',
      targetUnitId: 'enemy_goblin_bruiser_1',
      targetPos: { x: -1.6, z: -1.3 },
      aoeShape: 'none',
      aoeRadius: 0,
      aoeAngleDeg: 0,
      isBossTelegraph: false,
      isLegendary: false,
      elapsedSeconds: 0.55,
      totalSeconds: 0.6,
    });

    const events = engine.step(0.1);
    const blunderEvt = events.find((e) => e.type === 'AI_BLUNDER_RECORDED');
    expect(blunderEvt).toBeDefined();
    expect(engine.getState().blunders.length).toBeGreaterThan(0);
  });
});

describe('Concentration Mechanics (Damage Break & Haste->Web Shatter)', () => {
  it('breaks Concentration on damage when CON save fails', () => {
    const engine = new CombatEngine(301);
    engine.startCombat();
    const internalUnits = getInternalUnits(engine);
    const wizard = internalUnits.find((u) => u.classId === 'wizard')!;
    const fighter = internalUnits.find((u) => u.classId === 'fighter')!;
    const goblin = internalUnits.find((u) => u.id === 'enemy_goblin_bruiser_1')!;

    // Wizard concentrates on Haste on Fighter
    wizard.concentratingOn = 'wizard_haste';
    fighter.activeStatuses.push({
      id: 'hasted',
      label: 'Hasted',
      remainingSeconds: 15,
      sourceUnitId: wizard.id,
    });

    const events: ReturnType<CombatEngine['step']> = [];
    // Apply massive damage (DC = max(10, floor(60/2)) = 30, impossible for CON +1)
    wizard.hp = 80;
    wizard.maxHp = 80;
    (
      engine as unknown as {
        applyDamageToUnit: (
          s: UnitState,
          t: UnitState,
          amt: number,
          dt: string,
          c: boolean,
          ff: boolean,
          ev: unknown[],
        ) => void;
      }
    ).applyDamageToUnit(goblin, wizard, 60, 'slashing', false, false, events);

    const broken = events.find((e) => e.type === 'CONCENTRATION_BROKEN');
    expect(broken).toBeDefined();
    if (broken?.type === 'CONCENTRATION_BROKEN') {
      expect(broken.reason).toBe('damage');
      expect(broken.dc).toBe(30);
    }
    expect(wizard.concentratingOn).toBeNull();
    expect(hasStatus(fighter, 'hasted')).toBe(false);
    expect(hasStatus(fighter, 'lethargy')).toBe(true);
  });

  it('Trigger-Happy Wizard can cast Web while concentrating on Haste, shattering Haste and inflicting lethargy', () => {
    const engine = new CombatEngine(302);
    engine.startCombat();
    const internalUnits = getInternalUnits(engine);
    const wizard = internalUnits.find((u) => u.classId === 'wizard')!;
    const fighter = internalUnits.find((u) => u.classId === 'fighter')!;

    wizard.concentratingOn = 'wizard_haste';
    fighter.activeStatuses.push({
      id: 'hasted',
      label: 'Hasted',
      remainingSeconds: 18,
      sourceUnitId: wizard.id,
    });

    // Verify Web retains meaningful AI probability despite active Haste
    const evaluated = evaluateUnitActions(wizard, internalUnits);
    const webOption = evaluated.find((e) => e.action.id === 'wizard_web');
    expect(webOption).toBeDefined();
    expect(webOption!.probability).toBeGreaterThan(0.15);

    // Execute Web windup
    const activeWindups = (engine as unknown as { activeWindups: unknown[] }).activeWindups;
    activeWindups.push({
      unitId: wizard.id,
      unitName: wizard.name,
      team: 'hero',
      slotIndex: 3,
      actionId: 'wizard_web',
      actionName: 'Web',
      category: 'control',
      targetUnitId: 'enemy_hobgoblin_captain',
      targetPos: { x: -2.0, z: 0.0 },
      aoeShape: 'circle',
      aoeRadius: 2.1,
      aoeAngleDeg: 0,
      isBossTelegraph: false,
      isLegendary: false,
      elapsedSeconds: 0.55,
      totalSeconds: 0.6,
    });

    const events = engine.step(0.1);
    const broken = events.find((e) => e.type === 'CONCENTRATION_BROKEN');
    const zoneCreated = events.find((e) => e.type === 'ZONE_CREATED');
    const blunder = events.find((e) => e.type === 'AI_BLUNDER_RECORDED');

    expect(broken).toBeDefined();
    if (broken?.type === 'CONCENTRATION_BROKEN') {
      expect(broken.reason).toBe('replaced');
      expect(broken.spellName).toBe('Haste');
    }
    expect(zoneCreated).toBeDefined();
    expect(blunder).toBeDefined();
    expect(wizard.concentratingOn).toBe('wizard_web');
    expect(hasStatus(fighter, 'hasted')).toBe(false);
    expect(hasStatus(fighter, 'lethargy')).toBe(true);
    expect(engine.getState().activeZones.some((z) => z.kind === 'web')).toBe(true);
  });
});

describe('DM Inspiration Veto & Reroll', () => {
  it('vetoes an active hero windup, freezes time, rolls d20, and forces an alternate AI action', () => {
    const engine = new CombatEngine(401);
    engine.startCombat();
    const internalUnits = getInternalUnits(engine);
    const fighter = internalUnits.find((u) => u.classId === 'fighter')!;
    const cleric = internalUnits.find((u) => u.classId === 'cleric')!;
    fighter.hp = 8; // Give Cleric healing alternatives

    const activeWindups = (engine as unknown as { activeWindups: unknown[] }).activeWindups;
    activeWindups.push({
      unitId: cleric.id,
      unitName: cleric.name,
      team: 'hero',
      slotIndex: 1,
      actionId: 'cleric_spiritual_weapon',
      actionName: 'Spiritual Weapon',
      category: 'offense',
      targetUnitId: 'enemy_goblin_bruiser_1',
      targetPos: { x: -1.6, z: -1.3 },
      aoeShape: 'none',
      aoeRadius: 0,
      aoeAngleDeg: 0,
      isBossTelegraph: false,
      isLegendary: false,
      elapsedSeconds: 0.2,
      totalSeconds: 0.6,
    });

    const vetoEvents = engine.vetoWindup(cleric.id);
    const cancelled = vetoEvents.find((e) => e.type === 'CAST_WINDUP_CANCELLED');
    const reroll = vetoEvents.find((e) => e.type === 'INSPIRATION_REROLL');
    const newWindup = vetoEvents.find((e) => e.type === 'CAST_WINDUP_START');

    expect(cancelled).toBeDefined();
    expect(reroll).toBeDefined();
    expect(newWindup).toBeDefined();

    if (reroll?.type === 'INSPIRATION_REROLL') {
      expect(reroll.vetoedActionName).toBe('Spiritual Weapon');
      expect(reroll.newActionName).not.toBe('Spiritual Weapon');
      expect(reroll.chargesLeft).toBe(SANDBOX_INSPIRATION_MAX - 1);
      expect(reroll.d20).toBeGreaterThanOrEqual(1);
      expect(reroll.d20).toBeLessThanOrEqual(20);
    }

    const snapAfterVeto = engine.getState();
    expect(snapAfterVeto.inspirationCharges).toBe(SANDBOX_INSPIRATION_MAX - 1);
    expect(snapAfterVeto.freezeSecondsRemaining).toBeCloseTo(INSPIRATION_FREEZE_SECONDS, 3);

    // Stepping during freeze decrements freeze timer without advancing combat elapsedSeconds
    engine.step(0.2);
    const snapMidFreeze = engine.getState();
    expect(snapMidFreeze.elapsedSeconds).toBe(0);
    expect(snapMidFreeze.freezeSecondsRemaining).toBeCloseTo(0.2, 3);
  });
});

describe('Death Saves, Wounded Stacks & Bonus Action Skip', () => {
  it('handles Death Saves (Good +1, Nat 1 = 2 failures, 3 failures = death) and Wounded revival', () => {
    const engine = new CombatEngine(501);
    const internalUnits = getInternalUnits(engine);
    const fighter = internalUnits.find((u) => u.classId === 'fighter')!;

    // Down Fighter
    fighter.hp = 0;
    fighter.isDowned = true;

    // Heal Fighter from 0 HP -> revives, adds 1 Wounded stack (-10% maxHp: 30 -> 27), skips next Bonus Action
    const reviveRes = applyHealToUnit(fighter, 6, 30, 0);
    expect(reviveRes.revived).toBe(true);
    expect(fighter.isDowned).toBe(false);
    expect(fighter.woundedStacks).toBe(1);
    expect(fighter.maxHp).toBe(27);
    expect(fighter.skipNextBonusAction).toBe(true);

    // While skipNextBonusAction is true, Second Wind (bonus action) must not appear in AI table
    const probs = engine.getActionProbabilities(fighter.id);
    expect(probs.some((p) => p.actionId === 'fighter_second_wind')).toBe(false);

    // Test Death Save Nat 1 -> 2 failures and eventual death at 3 failures
    fighter.hp = 0;
    fighter.isDowned = true;
    fighter.deathSaveFailures = 0;
    const nat1Rng = {
      int: () => 1,
    } as unknown as SeededRng;
    const nat1Res = resolveDeathSave(nat1Rng, fighter, 30);
    expect(nat1Res.failures).toBe(2);
    expect(nat1Res.died).toBe(false);

    const failRng = {
      int: () => 5,
    } as unknown as SeededRng;
    const deathRes = resolveDeathSave(failRng, fighter, 30);
    expect(deathRes.failures).toBe(3);
    expect(deathRes.died).toBe(true);
    expect(fighter.isDead).toBe(true);
  });
});

describe('Bugbear War-Chief Boss Mechanics & Sudden Death', () => {
  it('triggers Phase 2 at 50% HP, Legendary Resistance against Web, and Legendary Action at 12s', () => {
    const engine = new CombatEngine(601);
    const snap = engine.loadEncounter('bugbear_miniboss');
    const bossSnap = snap.units.find((u) => u.isBoss);
    expect(bossSnap).toBeDefined();
    expect(bossSnap!.maxLegendaryResistances).toBe(1);

    engine.startCombat();
    const internalUnits = getInternalUnits(engine);
    const boss = internalUnits.find((u) => u.isBoss)!;
    const wizard = internalUnits.find((u) => u.classId === 'wizard')!;

    // Drop Boss below 50% HP to test Phase 2 trigger
    boss.hp = Math.floor(boss.maxHp * 0.45);
    // Advance legendaryTimer near 12s
    boss.legendaryTimer = 11.8;

    const phaseEvents = engine.step(0.3);
    expect(phaseEvents.some((e) => e.type === 'BOSS_PHASE_CHANGE')).toBe(true);
    expect(phaseEvents.some((e) => e.type === 'LEGENDARY_ACTION')).toBe(true);

    const bossWindup = phaseEvents.find(
      (e) => e.type === 'CAST_WINDUP_START' && e.windup.unitId === boss.id,
    );
    expect(bossWindup).toBeDefined();
    if (bossWindup?.type === 'CAST_WINDUP_START') {
      expect(bossWindup.windup.totalSeconds).toBe(BOSS_TELEGRAPH_SECONDS);
    }

    // Force Boss DEX save failure on Wizard Web to verify Legendary Resistance auto-success
    boss.abilities.dex = 1; // -5 DEX mod so save vs Wizard DC 13 always fails unless Nat 20
    // Pick a deterministic seed where Boss doesn't roll Nat 20
    (engine as unknown as { rng: SeededRng }).rng.setSeed(777);
    const activeWindups = (engine as unknown as { activeWindups: unknown[] }).activeWindups;
    activeWindups.push({
      unitId: wizard.id,
      unitName: wizard.name,
      team: 'hero',
      slotIndex: 3,
      actionId: 'wizard_web',
      actionName: 'Web',
      category: 'control',
      targetUnitId: boss.id,
      targetPos: { x: boss.pos.x, z: boss.pos.z },
      aoeShape: 'circle',
      aoeRadius: 2.1,
      aoeAngleDeg: 0,
      isBossTelegraph: false,
      isLegendary: false,
      elapsedSeconds: 0.55,
      totalSeconds: 0.6,
    });

    const webEvents = engine.step(0.1);
    const legResEvt = webEvents.find((e) => e.type === 'BOSS_LEGENDARY_RESISTANCE');
    expect(legResEvt).toBeDefined();
    expect(boss.legendaryResistances).toBe(0);
    expect(hasStatus(boss, 'webbed')).toBe(false);
  });

  it('activates Sudden Death at 75s and simulates Goblin Warband cleanly', () => {
    const engine = new CombatEngine(701);
    engine.loadEncounter('goblin_warband');
    engine.startCombat();

    let suddenDeathSeen = false;
    // Simulate up to 90s in 0.2s increments (make Fighter immortal briefly if testing 75s tick, or check if fight ends naturally)
    const internalUnits = getInternalUnits(engine);
    const fighter = internalUnits.find((u) => u.classId === 'fighter')!;
    const goblin = internalUnits.find((u) => u.id === 'enemy_goblin_bruiser_1')!;
    fighter.hp = 500;
    fighter.maxHp = 500;
    goblin.hp = 500;
    goblin.maxHp = 500;

    for (let t = 0; t < SUDDEN_DEATH_START_SECONDS + 12; t += 0.5) {
      const evts = engine.step(0.5);
      if (evts.some((e) => e.type === 'SUDDEN_DEATH_TICK')) {
        suddenDeathSeen = true;
      }
      for (const u of engine.getState().units) {
        expect(Number.isNaN(u.pos.x)).toBe(false);
        expect(Number.isNaN(u.pos.z)).toBe(false);
        expect(Number.isNaN(u.hp)).toBe(false);
      }
    }

    expect(suddenDeathSeen).toBe(true);
    expect(engine.getState().suddenDeathStacks).toBeGreaterThanOrEqual(2);
  });

  it('Fireball applies friendlyFire damage to nearby allies inside aoeRadius and logs blunder', () => {
    const engine = new CombatEngine(801);
    engine.startCombat();
    const internalUnits = getInternalUnits(engine);
    const fighter = internalUnits.find((u) => u.classId === 'fighter')!;
    const wizard = internalUnits.find((u) => u.classId === 'wizard')!;
    const goblin = internalUnits.find((u) => u.id === 'enemy_goblin_bruiser_1')!;

    // Place Fighter right next to Goblin inside Fireball 2.3m radius
    fighter.pos = { x: goblin.pos.x + 1.0, z: goblin.pos.z };
    const startFighterHp = fighter.hp;

    const activeWindups = (engine as unknown as { activeWindups: unknown[] }).activeWindups;
    activeWindups.push({
      unitId: wizard.id,
      unitName: wizard.name,
      team: 'hero',
      slotIndex: 3,
      actionId: 'wizard_fireball',
      actionName: 'Fireball',
      category: 'offense',
      targetUnitId: goblin.id,
      targetPos: { x: goblin.pos.x, z: goblin.pos.z },
      aoeShape: 'circle',
      aoeRadius: 2.3,
      aoeAngleDeg: 0,
      isBossTelegraph: false,
      isLegendary: false,
      elapsedSeconds: 0.55,
      totalSeconds: 0.6,
    });

    const events = engine.step(0.1);
    const ffDamage = events.find(
      (e) => e.type === 'DAMAGE_DEALT' && e.targetId === fighter.id && e.isFriendlyFire,
    );
    expect(ffDamage).toBeDefined();
    expect(fighter.hp).toBeLessThan(startFighterHp);
    expect(events.some((e) => e.type === 'AI_BLUNDER_RECORDED')).toBe(true);
  });
});
