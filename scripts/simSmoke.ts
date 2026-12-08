import { AppStateMachine } from '../src/app/stateMachine.ts';
import { ITEMS_BY_ID } from '../src/data/items.ts';
import { BattleStatsTracker } from '../src/sim/battleStats.ts';
import {
  computeBehaviorBar,
  computeEffectiveSheet,
  generateHero,
  heroToCombatUnit,
  roll4d6DropLowest,
} from '../src/sim/characterGen.ts';
import { CombatEngine } from '../src/sim/combatEngine.ts';
import { SeededRng } from '../src/sim/dice.ts';
import {
  calculateHireCost,
  createRunFromDraft,
  dismissHero,
  equipFromPack,
  generateWaystation,
  hireContract,
  swapActiveBench,
  useConsumable,
} from '../src/sim/economy.ts';
import type { EncounterId } from '../src/sim/types.ts';

interface Metrics {
  runs: number;
  wins: number;
  totalDuration: number;
  hildeLowAllyTurns: number;
  hildeGloryPicks: number;
  hasteBrokenCount: number;
  fireballFriendlyFireCount: number;
  fatigueFights: number;
  blundersBySeverity: Record<number, number>;
  mvpCounts: Record<string, number>;
}

function runEncounterBatch(encounterId: EncounterId, runs: number): Metrics {
  const m: Metrics = {
    runs,
    wins: 0,
    totalDuration: 0,
    hildeLowAllyTurns: 0,
    hildeGloryPicks: 0,
    hasteBrokenCount: 0,
    fireballFriendlyFireCount: 0,
    fatigueFights: 0,
    blundersBySeverity: {},
    mvpCounts: {},
  };

  for (let i = 0; i < runs; i++) {
    const seed = 1000 + i * 37 + (encounterId === 'miniboss' ? 50000 : 0);
    const engine = new CombatEngine(encounterId, seed);
    const tracker = new BattleStatsTracker();
    tracker.seedUnits(engine.units);
    engine.startCombat();
    engine.drainEvents();

    const dt = 1 / 30;
    let steps = 0;
    const maxSteps = 240 * 30;

    while (engine.phase === 'combat' && steps < maxSteps) {
      engine.step(dt);
      steps++;

      for (const u of engine.units) {
        if (!Number.isFinite(u.pos.x) || !Number.isFinite(u.pos.y)) {
          throw new Error(`NaN position detected on ${u.id} in ${encounterId} seed ${seed}`);
        }
        if (u.hp < 0 || u.hp > u.maxHp) {
          throw new Error(`HP out of bounds (${u.hp}/${u.maxHp}) on ${u.id} in ${encounterId} seed ${seed}`);
        }
      }

      const events = engine.drainEvents();
      for (const ev of events) {
        tracker.ingest(ev);
        if (ev.type === 'AI_DECISION' && ev.unitId === 'hero_cleric') {
          const anyAllyLow = engine.units.some(
            (u) => u.team === 'hero' && u.state !== 'dead' && u.hp < u.maxHp * 0.4,
          );
          if (anyAllyLow) {
            m.hildeLowAllyTurns++;
            if (
              ev.chosenAbilityId === 'spiritual_weapon' ||
              ev.chosenAbilityId === 'mace' ||
              ev.chosenAbilityId === 'sacred_flame'
            ) {
              m.hildeGloryPicks++;
            }
          }
        }
        if (ev.type === 'CONCENTRATION_BROKEN' && ev.spellId === 'haste') {
          m.hasteBrokenCount++;
        }
        if (ev.type === 'DAMAGE_DEALT' && ev.extraNote?.includes('Friendly Fire')) {
          m.fireballFriendlyFireCount++;
        }
        if (ev.type === 'AI_BLUNDER') {
          m.blundersBySeverity[ev.severity] = (m.blundersBySeverity[ev.severity] ?? 0) + 1;
        }
      }
    }

    if (engine.phase === 'combat') {
      throw new Error(`Fight failed to terminate within 240s (${encounterId} seed ${seed})`);
    }
    if (engine.fatigueStacks > 0) m.fatigueFights++;
    if (engine.phase === 'victory') m.wins++;
    m.totalDuration += engine.time;

    const mvp = tracker.mvp();
    if (mvp) {
      m.mvpCounts[mvp.name] = (m.mvpCounts[mvp.name] ?? 0) + 1;
    }
  }

  return m;
}

function assertDeterminism(encounterId: EncounterId, seed: number): void {
  const runOnce = () => {
    const engine = new CombatEngine(encounterId, seed);
    engine.startCombat();
    let steps = 0;
    while (engine.phase === 'combat' && steps < 240 * 30) {
      engine.step(1 / 30);
      steps++;
    }
    return engine.units.map((u) => `${u.id}:${u.hp}:${u.state}`);
  };
  const a = runOnce();
  const b = runOnce();
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    throw new Error(`Determinism mismatch for ${encounterId} seed ${seed}`);
  }
}

function report(name: string, m: Metrics): void {
  const winRate = ((m.wins / m.runs) * 100).toFixed(1);
  const avgDur = (m.totalDuration / m.runs).toFixed(1);
  const gloryRate =
    m.hildeLowAllyTurns > 0
      ? ((m.hildeGloryPicks / m.hildeLowAllyTurns) * 100).toFixed(1)
      : 'N/A';

  console.log(`\n=== ${name} (${m.runs} runs, inspiration unused) ===`);
  console.log(`Win Rate: ${winRate}% (${m.wins}/${m.runs})`);
  console.log(`Avg Duration: ${avgDur}s | Sudden Death Fights: ${m.fatigueFights}`);
  console.log(
    `Glory Hound (Hilde chose damage/summon while ally <40%): ${gloryRate}% (${m.hildeGloryPicks}/${m.hildeLowAllyTurns})`,
  );
  console.log(`Haste Broken: ${m.hasteBrokenCount} | Fireball Friendly-Fire: ${m.fireballFriendlyFireCount}`);
  console.log(`AI Blunders by Severity: ${JSON.stringify(m.blundersBySeverity)}`);
  console.log(`MVP Distribution: ${JSON.stringify(m.mvpCounts)}`);
}

const skirmish = runEncounterBatch('skirmish', 200);
report('Standard Skirmish: Goblin Warband', skirmish);

const miniboss = runEncounterBatch('miniboss', 200);
report('Mini-Boss Test: Bugbear War-Chief', miniboss);

assertDeterminism('skirmish', 42424);
assertDeterminism('miniboss', 98989);

const totalBlunders =
  Object.values(skirmish.blundersBySeverity).reduce((a, b) => a + b, 0) +
  Object.values(miniboss.blundersBySeverity).reduce((a, b) => a + b, 0);
if (totalBlunders === 0) {
  throw new Error('Expected at least one AI_BLUNDER across smoke test runs');
}

console.log('\nAll smoke test invariants & determinism checks passed!');

// Lightweight AppStateMachine unit check (DOM-free)
const sm = new AppStateMachine('MAIN_MENU');
const cur = () => sm.current;
const top = () => sm.topOverlay;
sm.goTo('STAGING');
if (cur() !== 'STAGING' || sm.history[0] !== 'MAIN_MENU') {
  throw new Error('StateMachine goTo failed');
}
sm.openOverlay('PAUSE_MODAL');
sm.openOverlay('SETTINGS_MODAL');
if (top() !== 'SETTINGS_MODAL') {
  throw new Error('StateMachine overlay stack failed');
}
sm.closeOverlay();
if (top() !== 'PAUSE_MODAL') {
  throw new Error('StateMachine closeOverlay failed');
}
sm.goTo('COMBAT');
if (top() !== null) {
  throw new Error('StateMachine goTo should clear overlays');
}
sm.back();
if (cur() !== 'STAGING') {
  throw new Error('StateMachine back failed');
}
console.log('AppStateMachine unit checks passed!');

// Milestone 2 unit checks (CharacterGen, Loot, Bench, Recruitment, Custom Party Combat)
const m2Rng = new SeededRng(2026);
for (let i = 0; i < 50; i++) {
  const s = roll4d6DropLowest(m2Rng);
  if (s < 3 || s > 18) throw new Error(`4d6 drop lowest out of range: ${s}`);
}

const drafted = [
  generateHero(m2Rng, { level: 1, classId: 'fighter' }),
  generateHero(m2Rng, { level: 1, classId: 'cleric' }),
  generateHero(m2Rng, { level: 1, classId: 'rogue' }),
  generateHero(m2Rng, { level: 1, classId: 'wizard' }),
];
for (const h of drafted) {
  const b = computeBehaviorBar(h);
  if (b.offensePct + b.supportPct + b.defensePct !== 100) {
    throw new Error(`Behavior bar must sum to 100, got ${JSON.stringify(b)}`);
  }
}

// Strict Level + Guild Tier pricing invariance
if (calculateHireCost(2, 1, false) !== calculateHireCost(2, 1, false)) {
  throw new Error('Hire cost must be deterministic');
}

const run = createRunFromDraft(2026, drafted, m2Rng);
run.gold = 100;
run.partyPack.push(ITEMS_BY_ID.cloak_of_protection, ITEMS_BY_ID.chain_mail_plus1);
const wizId = run.activeParty[3].id;
const equipRes = equipFromPack(run, wizId, run.partyPack.length - 1); // Heavy Armor on Wizard
if (!equipRes.ok || !equipRes.warning) {
  throw new Error('Expected non-proficient armor warning on Wizard');
}
const wizSheet = computeEffectiveSheet(run.activeParty[3]);
if (wizSheet.proficiencyWarnings.length === 0) {
  throw new Error('Expected proficiencyWarnings in effective sheet');
}

// Consumable belt test
const consRes = useConsumable(run, 2, run.activeParty[0].id, m2Rng); // Oil of Sharpness
if (!consRes.ok || !run.activeParty[0].stagedBuffs.includes('oil_sharpness')) {
  throw new Error('Consumable belt failed to apply stagedBuff');
}

// Waystation + Hire + Promotion + Zero-Loss Dismissal
const ws = generateWaystation(run, m2Rng);
if (ws.contracts.length < 4 || ws.services.length < 3) {
  throw new Error('Waystation board incomplete');
}

// Force a duplicate class contract to verify Promotion + 1-of-3 Magic Item draft
const promoMerc = generateHero(m2Rng, { level: 1, classId: 'fighter' });
ws.contracts[0] = { id: 'promo_test', hero: promoMerc, level: 1, costGold: 6, pinned: false };
const promoOutcome = hireContract(run, 'promo_test', m2Rng);
if (!promoOutcome.ok || !promoOutcome.promotedHero || (promoOutcome.promotionDraftItems?.length ?? 0) !== 3) {
  throw new Error('Guild Promotion or 1-of-3 draft failed');
}

// Hire non-duplicate into Bench, swap Active <-> Bench, then dismiss with zero-loss gear strip
const benchMerc1 = generateHero(m2Rng, { level: 1, classId: 'rogue' });
benchMerc1.promotionTier = 0;
// Replace active rogue promotionTier to 2 temporarily to force standard recruit into bench
run.activeParty[2].promotionTier = 2;
ws.contracts.push({ id: 'bench_test', hero: benchMerc1, level: 1, costGold: 6, pinned: false });
const benchHire = hireContract(run, 'bench_test', m2Rng);
if (!benchHire.ok || run.bench.length !== 1) {
  throw new Error('Expected recruit to enter Bench slot');
}
if (!swapActiveBench(run, 2, 0)) {
  throw new Error('Active <-> Bench swap failed');
}

// Equip Wizard and dismiss Wizard -> zero-loss gear return + 50% refund
const packBefore = run.partyPack.length;
const goldBefore = run.gold;
const dis = dismissHero(run, wizId);
if (!dis.ok || dis.strippedCount < 1 || run.partyPack.length !== packBefore + dis.strippedCount || run.gold <= goldBefore) {
  throw new Error('Zero-loss dismissal gear strip or severance refund failed');
}

// Run a combat with custom HeroCharacter[] converted to Combat Units
const customUnits = run.activeParty.map((h, i) => heroToCombatUnit(h, { x: 15 + i * 7, y: (i - 1.5) * 8 }, 0));
const customEngine = new CombatEngine('skirmish', 7777, customUnits);
customEngine.startCombat();
let customSteps = 0;
while (customEngine.phase === 'combat' && customSteps < 240 * 30) {
  customEngine.step(1 / 30);
  customSteps++;
}
if (customEngine.phase === 'combat') {
  throw new Error('Custom drafted party combat failed to terminate');
}
console.log('Milestone 2 CharacterGen, Loot, Bench, Promotion & Economy checks passed!');
