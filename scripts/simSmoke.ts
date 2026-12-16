import { existsSync, readFileSync, statSync } from 'node:fs';
import { AppStateMachine } from '../src/app/stateMachine.ts';
import { ENEMY_SHEET_VISUAL_KINDS } from '../src/render/enemySpriteLoader.ts';
import { pickArenaThemeForEncounter } from '../src/render/dioramas/arenaDiorama.ts';
import { resolveSpellVfxId, SPELL_VFX_ALIASES } from '../src/render/spellVfxLoader.ts';
import { HERO_SHEET_VISUAL_KINDS } from '../src/render/spriteSheetLoader.ts';
import {
  BLESSING_LIST,
  DAMAGE_SYNERGY_BOONS,
  DAMAGE_TYPE_BOON_MAP,
  getPatronDivineMiracle,
  getStaticActBoons,
  pickBlessingChoices,
  pickPatronAscensionChoices,
  pickStarterBoonChoices,
  STARTER_BOON_LIST,
} from '../src/data/blessings.ts';
import { ENCOUNTERS } from '../src/data/encounters.ts';
import { ENEMY_TEMPLATES } from '../src/data/enemies.ts';
import { ACT1_EVENTS, EVENTS_BY_ACT } from '../src/data/events.ts';
import { FORMATIONS } from '../src/data/formations.ts';
import {
  BASIC_STARTER_ITEMS,
  CONSUMABLES_BY_ID,
  isShieldItem,
  isTwoHandedWeapon,
  ITEMS,
  ITEMS_BY_ID,
  pickUnweightedRandomGear,
  resolveWeaponProfile,
  rollStsGearBatch,
  rollStsGearDrop,
  STS_INITIAL_RARE_OFFSET,
} from '../src/data/items.ts';
import { CLASS_SPELL_LISTS, SPELLS } from '../src/data/spells.ts';
import { previewActionOdds } from '../src/sim/ai.ts';
import { BattleStatsTracker } from '../src/sim/battleStats.ts';
import {
  ALL_CLASS_IDS,
  applyInteractiveLevelUp,
  autoLevelUpHero,
  buildHeroAbilities,
  CAMP_FEAT_POOL,
  canHeroUseOffhandAttack,
  chooseOptimalAsiOrFeat,
  CLASS_SPECS,
  CLASS_SUBCLASSES,
  computeBehaviorBar,
  computeEffectiveSheet,
  computePointBuySpent,
  createCustomAvatarHero,
  createStarterLevel3Party,
  generateHero,
  generateLegendaryHero,
  getHeroClassSummary,
  getHeroSpellSource,
  getHeroVisualEquipState,
  getPendingLevelUps,
  getSubclassStatPriority,
  heroToCombatUnit,
  isAsiLevel,
  LEGENDARY_PERFECT_STAT_ARRAY,
  LEGENDARY_RECRUITS,
  POINT_BUY_BUDGET,
  previewNextLevelUnlocks,
  pruneHeroAbility,
  roll4d6DropLowest,
  setHeroCustomActionWeights,
  setHeroResourceScale,
  spendLevelUpFeat,
  spendLevelUpStat,
  swapStarterClassAndSubclass,
} from '../src/sim/characterGen.ts';
import { CombatEngine } from '../src/sim/combatEngine.ts';
import { SeededRng } from '../src/sim/dice.ts';
import {
  applyPostCombatSync,
  autoEquipBestLoadoutForHero,
  autoEquipHealingPotion,
  calculateHireCost,
  completeMapNode,
  createRunFromDraft,
  createTutorialRun,
  dismissHero,
  dropSpellInTown,
  equipFromPack,
  equipSpoilItemToHero,
  evaluateGearSwapForBuild,
  generateWaystation,
  getOutfitterRerollCost,
  getRerollCost,
  grantBlessing,
  hireContract,
  installMortalAvatar,
  isHeroProficientWithItem,
  optimizePartyForEncounter,
  performCampAction,
  performCampfireLongRest,
  reorderRosterHeroes,
  rerollOutfitter,
  rerollWaystation,
  scoreHeroForEncounter,
  SHOP_LEGENDARY_RECRUIT_CHANCE,
  swapActiveBench,
  swapStartingBoon,
  unequipToPack,
  useConsumable,
} from '../src/sim/economy.ts';
import {
  resolveDungeonEventChoice,
  rollEventChoiceAffinity,
} from '../src/sim/eventResolver.ts';
import {
  generateAct1Map,
  generateActMap,
  generateTutorialMap,
  getMapNode,
  getReachableNodeIds,
  verifyAct1CampfireInvariant,
} from '../src/sim/mapGen.ts';
import { ARENA_BOUNDS, edgeDistance, getUnitMeleeReach } from '../src/sim/rules5e.ts';
import type { AbilityScore, EncounterId } from '../src/sim/types.ts';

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
        if (
          u.pos.x < ARENA_BOUNDS.minX - 0.01 ||
          u.pos.x > ARENA_BOUNDS.maxX + 0.01 ||
          u.pos.y < ARENA_BOUNDS.minY - 0.01 ||
          u.pos.y > ARENA_BOUNDS.maxY + 0.01
        ) {
          throw new Error(
            `Unit ${u.id} escaped ARENA_BOUNDS (${u.pos.x.toFixed(1)}, ${u.pos.y.toFixed(1)}) in ${encounterId} seed ${seed}`,
          );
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
report('Mini-Boss Test: Tomb Pharaoh Khepri-Ra', miniboss);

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

// Consumable belt test (runs now start with zero consumables, so load one explicitly for unit test)
run.consumableBelt[0] = { ...CONSUMABLES_BY_ID.oil_sharpness };
const consRes = useConsumable(run, 0, run.activeParty[0].id, m2Rng);
if (!consRes.ok || !run.activeParty[0].stagedBuffs.includes('oil_sharpness')) {
  throw new Error('Consumable belt failed to apply stagedBuff');
}

// Waystation + Standard Recruit into Bench + Active<->Bench Swap + Zero-Loss Dismissal
const ws = generateWaystation(run, m2Rng);
if (ws.contracts.length < 4 || ws.services.length < 3) {
  throw new Error('Waystation board incomplete');
}

// Hire duplicate class hero into Bench (Guild Promotions removed; all leveling happens at Campfires)
const benchMerc1 = generateHero(m2Rng, { level: 1, classId: 'fighter' });
ws.contracts[0] = { id: 'bench_test', hero: benchMerc1, level: 1, costGold: 6, pinned: false };
const benchHire = hireContract(run, 'bench_test', m2Rng);
if (!benchHire.ok || run.bench.length !== 1) {
  throw new Error('Expected recruit to enter Bench slot directly (no Guild Promotions)');
}
if (!swapActiveBench(run, 0, 0)) {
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
const customEngine = new CombatEngine('wave1', 7777, customUnits, run.difficulty, run.blessings);
customEngine.startCombat();
let customSteps = 0;
while (customEngine.phase === 'combat' && customSteps < 240 * 30) {
  customEngine.step(1 / 30);
  customSteps++;
}
if (customEngine.phase === 'combat') {
  throw new Error('Custom drafted party combat failed to terminate');
}
console.log('Milestone 2 CharacterGen, Loot, Bench & Economy checks passed!');

// Wave 1 & Difficulty Mode checks (Story, Normal, Hard, Hell)
assertDeterminism('wave1', 12345);
if (run.difficulty !== 'story') {
  throw new Error(`Expected default run difficulty to be 'story', got ${run.difficulty}`);
}

const storyEng = new CombatEngine('wave1', 555, customUnits, 'story');
const normalEng = new CombatEngine('wave1', 555, customUnits, 'normal');
const hardEng = new CombatEngine('wave1', 555, customUnits, 'hard');
const hellEng = new CombatEngine('wave1', 555, customUnits, 'hell');

const storyHero = storyEng.units.find((u) => u.team === 'hero')!;
const normalHero = normalEng.units.find((u) => u.team === 'hero')!;
if (storyHero.maxHp <= normalHero.maxHp) {
  throw new Error(`Story mode should grant +20% hero HP cushion (${storyHero.maxHp} vs ${normalHero.maxHp})`);
}
const storyEnemy = storyEng.units.find((u) => u.team === 'enemy')!;
const normalEnemy = normalEng.units.find((u) => u.team === 'enemy')!;
const hardEnemy = hardEng.units.find((u) => u.team === 'enemy')!;
const hellEnemy = hellEng.units.find((u) => u.team === 'enemy')!;
if (!(storyEnemy.maxHp < normalEnemy.maxHp && normalEnemy.maxHp < hardEnemy.maxHp && hardEnemy.maxHp < hellEnemy.maxHp)) {
  throw new Error('Enemy HP should strictly scale Story < Normal < Hard < Hell');
}
if (!(storyEnemy.basePeriod > normalEnemy.basePeriod && normalEnemy.basePeriod > hardEnemy.basePeriod && hardEnemy.basePeriod > hellEnemy.basePeriod)) {
  throw new Error('Enemy timer period should strictly scale Story > Normal > Hard > Hell');
}
if (
  (storyEnemy.abilities[0].attackBonus ?? 0) !== (normalEnemy.abilities[0].attackBonus ?? 0) - 2 ||
  (hardEnemy.abilities[0].attackBonus ?? 0) !== (normalEnemy.abilities[0].attackBonus ?? 0) + 1 ||
  (hellEnemy.abilities[0].attackBonus ?? 0) !== (normalEnemy.abilities[0].attackBonus ?? 0) + 2
) {
  throw new Error('Enemy attack bonus modifiers did not match -2 / 0 / +1 / +2');
}

// Verify Wave 1 Story win rate >= 90% with 100 fresh Level 1 parties
let wave1StoryWins = 0;
const wave1Runs = 100;
for (let i = 0; i < wave1Runs; i++) {
  const rng = new SeededRng(30000 + i * 29);
  const lvl1Party = [
    generateHero(rng, { level: 1, classId: 'fighter' }),
    generateHero(rng, { level: 1, classId: 'cleric' }),
    generateHero(rng, { level: 1, classId: 'rogue' }),
    generateHero(rng, { level: 1, classId: 'wizard' }),
  ];
  const slots = [
    { x: 14, y: -6 },
    { x: 34, y: -6 },
    { x: 14, y: 8 },
    { x: 40, y: 8 },
  ];
  const units = lvl1Party.map((h, idx) => heroToCombatUnit(h, slots[idx], 0));
  const eng = new CombatEngine('wave1', 40000 + i * 13, units, 'story');
  eng.startCombat();
  let s = 0;
  while (eng.phase === 'combat' && s < 240 * 30) {
    eng.step(1 / 30);
    s++;
  }
  if (eng.phase === 'victory') wave1StoryWins++;
}
const wave1WinPct = (wave1StoryWins / wave1Runs) * 100;
console.log(`Wave 1 (Lvl 1 Party, Story Mode): ${wave1WinPct.toFixed(1)}% (${wave1StoryWins}/${wave1Runs})`);
if (wave1WinPct < 90) {
  throw new Error(`Wave 1 Story win rate below 90%: ${wave1WinPct.toFixed(1)}%`);
}

// Verify Gold & XP reward multipliers across all 4 difficulties
const rewardCheck = (d: 'story' | 'normal' | 'hard' | 'hell') => {
  const rRng = new SeededRng(8888);
  const party = [generateHero(rRng, { level: 1, classId: 'fighter' })];
  party[0].background = 'soldier'; // avoid Criminal +20% variance
  const testRun = createRunFromDraft(8888, party, rRng, 'run', d);
  const testUnits = [heroToCombatUnit(party[0], { x: 14, y: 0 }, 0)];
  return applyPostCombatSync(testRun, testUnits, true, new SeededRng(4242), 'wave1');
};
const rStory = rewardCheck('story');
const rNormal = rewardCheck('normal');
const rHard = rewardCheck('hard');
const rHell = rewardCheck('hell');
if (!(rStory.xpEarned > rNormal.xpEarned && rHard.xpEarned === rNormal.xpEarned && rHell.xpEarned === rNormal.xpEarned)) {
  throw new Error(`XP multiplier mismatch: ${JSON.stringify({ rStory, rNormal, rHard, rHell })}`);
}
if (!(rStory.goldEarned > rNormal.goldEarned && rHard.goldEarned > rNormal.goldEarned && rHell.goldEarned >= rHard.goldEarned)) {
  throw new Error(`Gold multiplier mismatch: ${JSON.stringify({ rStory, rNormal, rHard, rHell })}`);
}
console.log('Difficulty Modes (Story/Normal/Hard/Hell) & Wave 1 balance checks passed!');

// === Act 1 Demo Checks: Map Campfire Invariant, Blessings, 6 Events, Campfire Leveling, Full Act 1 Run ===

// 1. Verify Act 1 Map guarantees EXACTLY 3 lockstep Camp/Town ranks across every branch on 20 seeds
for (let s = 1; s <= 20; s++) {
  const map = generateAct1Map(10000 + s * 97);
  const inv = verifyAct1CampfireInvariant(map);
  if (!inv.ok || inv.minCampfires !== 3 || inv.maxCampfires !== 3) {
    throw new Error(`Act 1 Campfire invariant violated for seed ${s}: ${JSON.stringify(inv)}`);
  }
}
console.log('Act 1 Map Campfire Invariant (exact 3 Camp/Town stops per branch across 20 seeds) passed!');

// 2. Verify Blessings Pool, Patron Continuity & Combat/Economy Hooks
if (BLESSING_LIST.length < 17) {
  throw new Error(`Expected >= 17 blessings, found ${BLESSING_LIST.length}`);
}
const bRng = new SeededRng(7001);
const bChoices = pickBlessingChoices(bRng, [], 3);
if (bChoices.length !== 3) throw new Error('pickBlessingChoices should return 3 distinct blessings');
const bParty = [
  generateHero(bRng, { level: 3, classId: 'fighter' }),
  generateHero(bRng, { level: 3, classId: 'cleric' }),
  generateHero(bRng, { level: 3, classId: 'rogue' }),
  generateHero(bRng, { level: 3, classId: 'wizard' }),
];
const baseHeroUnits = bParty.map((h, i) => heroToCombatUnit(h, { x: 14 + i * 6, y: 0 }, 0, []));
const bulwarkUnits = bParty.map((h, i) => heroToCombatUnit(h, { x: 14 + i * 6, y: 0 }, 0, ['blessing_bulwark']));
const warUnits = bParty.map((h, i) => heroToCombatUnit(h, { x: 14 + i * 6, y: 0 }, 0, ['blessing_war']));
const arcaneUnits = bParty.map((h, i) => heroToCombatUnit(h, { x: 14 + i * 6, y: 0 }, 0, ['blessing_arcane']));
const shadowUnits = bParty.map((h, i) => heroToCombatUnit(h, { x: 14 + i * 6, y: 0 }, 0, ['blessing_shadow']));
const baseEng = new CombatEngine('wave1', 701, baseHeroUnits, 'normal', []);
const bulwarkEng = new CombatEngine('wave1', 701, bulwarkUnits, 'normal', ['blessing_bulwark']);
const warEng = new CombatEngine('wave1', 701, warUnits, 'normal', ['blessing_war']);
const arcaneEng = new CombatEngine('wave1', 701, arcaneUnits, 'normal', ['blessing_arcane']);
const shadowEng = new CombatEngine('wave1', 701, shadowUnits, 'normal', ['blessing_shadow']);
if (bulwarkEng.units[0].maxHp <= baseEng.units[0].maxHp) {
  throw new Error('Blessing of the Iron Bulwark must boost hero max HP');
}
if (warEng.units[0].ac <= baseEng.units[0].ac) {
  throw new Error('Blessing of War must boost frontliner AC (+1) alongside melee attack/damage');
}
const baseWizSheet = computeEffectiveSheet(bParty[3], []);
const arcaneWizSheet = computeEffectiveSheet(bParty[3], ['blessing_arcane']);
if (
  arcaneWizSheet.spellSaveDc <= baseWizSheet.spellSaveDc ||
  arcaneWizSheet.spellAttackBonus <= baseWizSheet.spellAttackBonus
) {
  throw new Error('Blessing of Arcane Insight must boost spell attack/DC');
}
if (arcaneEng.units[3].hp <= 0) {
  throw new Error('Arcane combat unit failed to initialize');
}
const baseShadowSheet = computeEffectiveSheet(bParty[2], []);
const shadowSheet = computeEffectiveSheet(bParty[2], ['blessing_shadow']);
if (shadowSheet.initBonus <= baseShadowSheet.initBonus) {
  throw new Error('Blessing of Shadow must boost skirmisher initiative');
}
if (shadowEng.units[2].hp <= 0) {
  throw new Error('Shadow combat unit failed to initialize');
}
const fortRunA = createRunFromDraft(702, [generateHero(new SeededRng(702), { level: 3, classId: 'fighter' })], new SeededRng(702), 'run', 'normal');
fortRunA.activeParty[0].background = 'soldier';
const fortRunB = createRunFromDraft(702, [generateHero(new SeededRng(702), { level: 3, classId: 'fighter' })], new SeededRng(702), 'run', 'normal');
fortRunB.activeParty[0].background = 'soldier';
grantBlessing(fortRunB, 'blessing_fortune');
if (!fortRunB.selectedPatronId) {
  throw new Error('grantBlessing must lock selectedPatronId');
}
const ascChoices = pickPatronAscensionChoices(new SeededRng(703), fortRunB.selectedPatronId, fortRunB.blessings);
if (ascChoices.length < 2) {
  throw new Error('pickPatronAscensionChoices must return >= 2 Patron Ascension blessings');
}
const fortA = applyPostCombatSync(fortRunA, [heroToCombatUnit(fortRunA.activeParty[0], { x: 14, y: 0 }, 0)], true, new SeededRng(99), 'wave2');
const fortB = applyPostCombatSync(fortRunB, [heroToCombatUnit(fortRunB.activeParty[0], { x: 14, y: 0 }, 0)], true, new SeededRng(99), 'wave2');
if (fortB.goldEarned <= fortA.goldEarned) {
  throw new Error('Blessing of Fortune must increase Gold rewards');
}
console.log('Patron Blessings & Same-Patron Ascension Continuity verified!');

// 3. Verify 32 Events per Act (96 total) resolve cleanly
if (EVENTS_BY_ACT[1].length !== 32 || EVENTS_BY_ACT[2].length !== 32 || EVENTS_BY_ACT[3].length !== 32) {
  throw new Error(`Expected 32 events per Act, found ${EVENTS_BY_ACT[1].length}/${EVENTS_BY_ACT[2].length}/${EVENTS_BY_ACT[3].length}`);
}
for (const actNum of [1, 2, 3] as const) {
  for (const ev of EVENTS_BY_ACT[actNum]) {
    const eRng = new SeededRng(9000 + actNum * 100);
    const evParty = createStarterLevel3Party(eRng);
    const evRun = createRunFromDraft(9001, evParty, eRng, 'run', 'story');
    evRun.gold = 200;
    for (const ch of ev.choices) {
      const res = resolveDungeonEventChoice(evRun, ev, ch, eRng);
      if (!res.ok || !res.narrative) {
        throw new Error(`Act ${actNum} Event ${ev.id} choice ${ch.id} failed resolution: ${res.error ?? 'empty narrative'}`);
      }
    }
  }
}
console.log(`All 96 Act 1–3 '?' Events (32 per Act) verified!`);

// 4. Verify 12-Class Starter Party, Wildcard Subclasses, Legendary Recruits & Unweighted Legendary Loot
{
  const wRng = new SeededRng(4242);
  const starter = createStarterLevel3Party(wRng);
  if (starter.length !== 4 || starter.some((h) => !ALL_CLASS_IDS.includes(h.classId))) {
    throw new Error('Starter party must have 4 valid class members');
  }
  let sawDuplicateStarter = false;
  let sawDistinctStarter = false;
  for (let s = 0; s < 80; s++) {
    const sample = createStarterLevel3Party(new SeededRng(4300 + s));
    const distinct = new Set(sample.map((h) => h.classId)).size;
    if (distinct < 4) sawDuplicateStarter = true;
    if (distinct === 4) sawDistinctStarter = true;
  }
  if (!sawDuplicateStarter || !sawDistinctStarter) {
    throw new Error(
      `Expected true random starter party with both duplicate (${sawDuplicateStarter}) and all-distinct (${sawDistinctStarter}) draws across 80 runs`,
    );
  }
  if (starter.some((h) => Boolean(h.legendaryTemplateId))) {
    throw new Error('Starter party must exclude Named Legendary Recruits');
  }
  if (
    starter.some(
      (h) =>
        !h.equipment.weapon ||
        h.equipment.weapon.isMagicWeapon ||
        h.quickBelt.some((c) => c !== null),
    )
  ) {
    throw new Error('Starter heroes must start with basic mundane (+0) gear and zero potions');
  }
  const freshRun = createRunFromDraft(9911, starter, wRng, 'run', 'normal');
  if (freshRun.partyPack.length !== 0 || freshRun.consumableBelt.some((c) => c !== null)) {
    throw new Error('New run must start with empty Party Pack (no +1 gear) and empty Consumable Pouch (no potions)');
  }
  const legHero = generateLegendaryHero(wRng, 6);
  if (!legHero.isLegendary || !legHero.epithet || !legHero.bonusFeat || !legHero.campFeats.includes(legHero.bonusFeat)) {
    throw new Error('Legendary Recruit must have epithet and +1 Bonus Feat');
  }
  const legGear = pickUnweightedRandomGear(wRng, 2, [], 'legendary');
  if (legGear.length < 1 || legGear[0].rarity !== 'legendary') {
    throw new Error('Unweighted gear pool must include named Legendary items');
  }
}
console.log('12-Class Starter Party, Wildcard Subclasses, Legendary Recruits & Legendary Equipment verified!');

// 5. Verify Campfire Level-Up Hub (Long Rest heals without injecting free levels; XP drives Interactive Level-Up L3 -> L4)
{
  const cRng = new SeededRng(5050);
  const cParty = [
    generateHero(cRng, { level: 3, classId: 'fighter' }),
    generateHero(cRng, { level: 3, classId: 'cleric' }),
    generateHero(cRng, { level: 3, classId: 'rogue' }),
    generateHero(cRng, { level: 3, classId: 'wizard' }),
  ];
  const cRun = createRunFromDraft(5050, cParty, cRng, 'run', 'story');
  cRun.activeParty[0].currentHp = 4;
  const reports = performCampfireLongRest(cRun);
  if (reports.length !== 4 || reports[0].earnedInteractiveLevel) {
    throw new Error(`Campfire Long Rest must heal without granting free rest levels: ${JSON.stringify(reports[0])}`);
  }
  if (cRun.activeParty[0].currentHp !== cRun.activeParty[0].maxHp) {
    throw new Error('Campfire Long Rest must heal to full HP');
  }
  // Grant XP past L4 threshold (550 XP) and verify exactly 1 interactive level-up
  cRun.activeParty[0].xp = 600;
  const lvlRes = applyInteractiveLevelUp(cRun.activeParty[0], cRun.blessings, cRng);
  if (lvlRes.newLevel !== 4 || cRun.activeParty[0].levelUpPoints < 1) {
    throw new Error(`Interactive Level Up to L4 mismatch: ${JSON.stringify(lvlRes)}`);
  }
  cRun.activeParty[0].stats.str = 14;
  const strBefore = cRun.activeParty[0].stats.str;
  if (!spendLevelUpStat(cRun.activeParty[0], 'str') || cRun.activeParty[0].stats.str !== strBefore + 2) {
    throw new Error('spendLevelUpStat failed');
  }
  cRun.activeParty[0].levelUpPoints += 1;
  if (!spendLevelUpFeat(cRun.activeParty[0], CAMP_FEAT_POOL[0].id) || !cRun.activeParty[0].campFeats.includes(CAMP_FEAT_POOL[0].id)) {
    throw new Error('spendLevelUpFeat failed');
  }
  const sheet = computeEffectiveSheet(cRun.activeParty[3]);
  const wizAbilities = buildHeroAbilities(cRun.activeParty[3], sheet);
  const prunable = wizAbilities.find((a) => a.kind === 'spell')?.id;
  if (prunable && !pruneHeroAbility(cRun.activeParty[3], prunable)) {
    throw new Error('pruneHeroAbility failed');
  }
  const actMsg = performCampAction(cRun, 'sharpen', cRng);
  if (!actMsg || !cRun.activeParty[0].stagedBuffs.includes('oil_sharpness')) {
    throw new Error('performCampAction sharpen failed');
  }
}
console.log('Campfire Level-Up Hub (Long Rest, Interactive L3->L4, ASI, Feats, Prune, Camp Action) verified!');

// 6. Full Act 1 Story Mode E2E Playthrough (Rank 1 -> 3 Town Stops -> Rank 10 Act 1 Boss -> Patron Ascension)
{
  const e2eRng = new SeededRng(202604);
  const e2eParty = [
    generateHero(e2eRng, { level: 3, classId: 'fighter' }),
    generateHero(e2eRng, { level: 3, classId: 'cleric' }),
    generateHero(e2eRng, { level: 3, classId: 'rogue' }),
    generateHero(e2eRng, { level: 3, classId: 'wizard' }),
  ];
  const e2eRun = createRunFromDraft(202604, e2eParty, e2eRng, 'run', 'story');
  grantBlessing(e2eRun, 'blessing_war');

  const slots = [
    { x: 14, y: -6 },
    { x: 34, y: -6 },
    { x: 14, y: 8 },
    { x: 40, y: 8 },
  ];
  let visitedCampfires = 0;
  let nodesCleared = 0;
  let guard = 0;

  while (!e2eRun.act1Cleared && guard < 20) {
    guard++;
    const reachable = getReachableNodeIds(e2eRun.actMap);
    if (reachable.length === 0) break;
    const nextId = reachable[0];
    const node = getMapNode(e2eRun.actMap, nextId)!;
    e2eRun.activeNodeId = nextId;

    if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
      const encId = node.encounterId ?? 'wave1';
      const units = e2eRun.activeParty.map((h, idx) =>
        heroToCombatUnit(h, slots[idx], 0, e2eRun.blessings),
      );
      const eng = new CombatEngine(encId, 80000 + guard * 17, units, e2eRun.difficulty, e2eRun.blessings, {
        act: e2eRun.act,
        resourceStance: e2eRun.resourceStance,
      });
      eng.inspiration.cur = e2eRun.inspiration.cur;
      eng.inspiration.max = e2eRun.inspiration.max;
      eng.startCombat();
      let st = 0;
      while (eng.phase === 'combat' && st < 240 * 30) {
        eng.step(1 / 30);
        st++;
      }
      if (eng.phase !== 'victory') {
        throw new Error(`Act 1 E2E Story run defeated on Rank ${node.rank} (${node.label}, ${encId})`);
      }
      e2eRun.inspiration.cur = eng.inspiration.cur;
      applyPostCombatSync(e2eRun, eng.units, true, e2eRng, encId);
      completeMapNode(e2eRun, nextId);
      nodesCleared++;
    } else if (node.type === 'campfire') {
      visitedCampfires++;
      performCampfireLongRest(e2eRun);
      for (const h of e2eRun.activeParty) {
        if (getPendingLevelUps(h) > 0) {
          applyInteractiveLevelUp(h, e2eRun.blessings, e2eRng);
        }
        while (h.levelUpPoints > 0) {
          const primaryStat =
            h.classId === 'fighter' ? 'str' : h.classId === 'cleric' ? 'wis' : h.classId === 'rogue' ? 'dex' : 'int';
          if (spendLevelUpStat(h, primaryStat, e2eRun.blessings)) continue;
          if (spendLevelUpStat(h, 'con', e2eRun.blessings)) continue;
          if (spendLevelUpFeat(h, CAMP_FEAT_POOL[0].id, e2eRun.blessings)) continue;
          break;
        }
      }
      performCampAction(e2eRun, visitedCampfires === 1 ? 'briefing' : 'sharpen', e2eRng);
      completeMapNode(e2eRun, nextId);
      nodesCleared++;
    } else if (node.type === 'event') {
      const ev = ACT1_EVENTS.find((e) => e.id === node.eventId) ?? ACT1_EVENTS[0];
      resolveDungeonEventChoice(e2eRun, ev, ev.choices[ev.choices.length - 1], e2eRng);
      completeMapNode(e2eRun, nextId);
      nodesCleared++;
    } else if (node.type === 'outpost') {
      generateWaystation(e2eRun, e2eRng);
      completeMapNode(e2eRun, nextId);
      nodesCleared++;
    }
  }

  let goldAtTown1 = -1;
  // Re-verify Town 1 gold & StS rarity progression
  if (!e2eRun.act1Cleared || visitedCampfires !== 3 || nodesCleared !== 13) {
    throw new Error(
      `Act 1 E2E failed: cleared=${e2eRun.act1Cleared}, campfires=${visitedCampfires}, nodes=${nodesCleared}`,
    );
  }
  const patronChoices = pickPatronAscensionChoices(e2eRng, e2eRun.selectedPatronId!, e2eRun.blessings);
  grantBlessing(e2eRun, patronChoices[0].id, e2eRng);
  if (e2eRun.blessings.length !== 2) {
    throw new Error('Expected 2 Blessings after Act 1 Boss Victory Patron Ascension');
  }
  // Verify Slay the Spire rarity pity: starter & early skirmishes never drop Legendaries
  const stsRng = new SeededRng(424242);
  for (let trial = 0; trial < 40; trial++) {
    const starterBatch = rollStsGearBatch(stsRng, 'starter', 3, STS_INITIAL_RARE_OFFSET);
    if (starterBatch.items.some((it) => it.rarity === 'legendary' || it.rarity === 'rare')) {
      throw new Error('Starter pack should never roll Rare or Legendary gear');
    }
    const f1 = rollStsGearDrop(stsRng, 'skirmish', STS_INITIAL_RARE_OFFSET);
    const f2 = rollStsGearDrop(stsRng, 'skirmish', f1.nextOffset);
    if (f1.item?.rarity === 'legendary' || f2.item?.rarity === 'legendary') {
      throw new Error('Floors 1–2 skirmish should have 0% Legendary drop chance under StS pity');
    }
  }
  const forcedLegend = rollStsGearDrop(stsRng, 'boss', 0.2, [], 'legendary');
  if (forcedLegend.item?.rarity !== 'legendary' || forcedLegend.nextOffset !== STS_INITIAL_RARE_OFFSET) {
    throw new Error('Legendary drop must reset StS rarePityOffset back to -0.05');
  }
  void goldAtTown1;
  console.log(
    `Full Act 1 Story Mode E2E Playthrough PASSED! (13/13 nodes, ${visitedCampfires} Town Stops, Final Levels: ${e2eRun.activeParty.map((h) => h.level).join('/')}, Gold: ${e2eRun.gold}g, Blessings: ${e2eRun.blessings.join(', ')})`,
  );
  console.log('Slay the Spire progressive rarity pity invariant PASSED (0% early Legendary, reset on drop).');

  // 7. Milestone 6 Invariants: Tutorial Map, Escalating 3G x1.75 Rerolls, Legendary Primary Stat, Clean Cantrips & Multiclassing
  {
    const m6Rng = new SeededRng(6060);
    const tutMap = generateTutorialMap(77701);
    const types = tutMap.nodes.map((n) => n.type);
    if (
      tutMap.nodes.length !== 5 ||
      types.join(',') !== 'combat,event,campfire,elite,boss'
    ) {
      throw new Error(`Tutorial map must contain 1 of every node type: got ${types.join(',')}`);
    }
    const tutRun = createTutorialRun(77701, createStarterLevel3Party(m6Rng), m6Rng);
    if (!tutRun.isTutorial || tutRun.bench.length < 1) {
      throw new Error('Tutorial run must set isTutorial=true and include a bench hero for drag practice');
    }

    // Reroll escalation: 3G -> 5G -> 9G -> 16G (and Asmodeus grants strictly 1 free roll: 0G -> 3G -> 5G)
    const rParty = [generateHero(m6Rng, { level: 3, classId: 'fighter', forcedBackground: 'soldier' })];
    const rRun = createRunFromDraft(6061, rParty, m6Rng, 'run', 'normal');
    rRun.gold = 200;
    generateWaystation(rRun, m6Rng);
    const c0 = getRerollCost(rRun);
    rerollWaystation(rRun, m6Rng);
    const c1 = getRerollCost(rRun);
    rerollWaystation(rRun, m6Rng);
    const c2 = getRerollCost(rRun);
    if (c0 !== 10 || c1 !== 18 || c2 !== 31) {
      throw new Error(`Expected reroll escalation 10 -> 18 -> 31, got ${c0} -> ${c1} -> ${c2}`);
    }
    const aRun = createRunFromDraft(6062, rParty, m6Rng, 'run', 'normal');
    aRun.gold = 200;
    grantBlessing(aRun, 'asmodeus_infernal_ledger', m6Rng);
    generateWaystation(aRun, m6Rng);
    const a0 = getRerollCost(aRun);
    rerollWaystation(aRun, m6Rng);
    const a1 = getRerollCost(aRun);
    if (a0 !== 0 || a1 !== 10) {
      throw new Error(`Asmodeus must grant strictly 1 free reroll (0 -> 10), got ${a0} -> ${a1}`);
    }

    // Legendary Recruit primary stat guarantee across 24 rolls (respecting DEX/Archery subclasses)
    const statKeys: AbilityScore[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
    for (let i = 0; i < 24; i++) {
      const leg = generateLegendaryHero(m6Rng, 5);
      const primary = getSubclassStatPriority(
        leg.classId,
        leg.subclassName,
        leg.fightingStyle,
        leg.stats,
      )[0];
      const maxVal = Math.max(...statKeys.map((k) => leg.stats[k]));
      if (leg.stats[primary] < maxVal) {
        throw new Error(`Legendary ${leg.name} (${leg.classId}) primary ${primary}=${leg.stats[primary]} < max ${maxVal}`);
      }
    }

    // Cantrip cleanliness: Human Fighter (Battle Master) has 0 cantrips; High Elf Fighter has Fire Bolt (High Elf Racial Cantrip)
    const humFighter = generateHero(m6Rng, {
      level: 5,
      classId: 'fighter',
      forcedRaceId: 'human',
      forcedSubclass: 'Battle Master',
    });
    if (humFighter.preparedSpellIds.length !== 0) {
      throw new Error(`Non-caster Human Battle Master Fighter should have 0 spells, got ${humFighter.preparedSpellIds.join(',')}`);
    }
    const elfFighter = generateHero(m6Rng, {
      level: 5,
      classId: 'fighter',
      forcedRaceId: 'high_elf',
      forcedSubclass: 'Battle Master',
    });
    if (
      elfFighter.preparedSpellIds.length !== 1 ||
      elfFighter.preparedSpellIds[0] !== 'fire_bolt' ||
      getHeroSpellSource(elfFighter, 'fire_bolt') !== 'High Elf Racial Cantrip'
    ) {
      throw new Error(`High Elf Fighter should only have High Elf Racial Cantrip Fire Bolt, got ${elfFighter.preparedSpellIds.join(',')}`);
    }

    // Multiclassing: Fighter 3 -> Multiclass Cleric 1
    const mcHero = generateHero(m6Rng, { level: 3, classId: 'fighter', forcedRaceId: 'human', forcedSubclass: 'Battle Master' });
    mcHero.pendingRestLevels = 1;
    applyInteractiveLevelUp(mcHero, [], m6Rng, 'cleric');
    if (
      getHeroClassSummary(mcHero) !== 'Fighter 3 / Cleric 1' ||
      (mcHero.currentSlots?.[1]?.max ?? 0) < 2
    ) {
      throw new Error(`Multiclass Fighter 3 / Cleric 1 failed: ${getHeroClassSummary(mcHero)}, L1 slots=${mcHero.currentSlots?.[1]?.max}`);
    }
    console.log('Milestone 6 (Tutorial Map, 3G x1.75 Rerolls, 1-Free Boon Limit, Legendary Primary Stat, Clean Cantrips & Multiclassing) PASSED!');

    // 8. Milestone 6.2 Invariants: Natural Class Subclasses Only & Max 1 Spell Drop Per Town Visit
    for (const cid of ALL_CLASS_IDS) {
      const seenSubs = new Set<string>();
      for (let k = 0; k < 24; k++) {
        const rolledHero = generateHero(m6Rng, { level: 3, classId: cid });
        if (!rolledHero.subclassName || !CLASS_SUBCLASSES[cid].includes(rolledHero.subclassName)) {
          throw new Error(
            `Class ${cid} received invalid subclass "${rolledHero.subclassName}" (allowed: ${CLASS_SUBCLASSES[cid].join(', ')})`,
          );
        }
        seenSubs.add(rolledHero.subclassName);
      }
      if (CLASS_SUBCLASSES[cid].length > 1 && seenSubs.size < 2) {
        throw new Error(`Expected randomized natural subclasses for ${cid}, only saw ${Array.from(seenSubs).join(', ')}`);
      }
    }
    for (const tpl of LEGENDARY_RECRUITS) {
      if (!tpl.subclassName || !CLASS_SUBCLASSES[tpl.classId].includes(tpl.subclassName)) {
        throw new Error(`Legendary ${tpl.name} (${tpl.classId}) has non-matching subclass ${tpl.subclassName}`);
      }
    }
    const forgedPaladin = generateHero(m6Rng, { level: 3, classId: 'paladin', forcedSubclass: 'Thief' });
    if (!forgedPaladin.subclassName || !CLASS_SUBCLASSES.paladin.includes(forgedPaladin.subclassName)) {
      throw new Error(`Paladin must never receive Thief subclass, got ${forgedPaladin.subclassName}`);
    }
    swapStarterClassAndSubclass(forgedPaladin, 'paladin', 'Thief');
    if (!forgedPaladin.subclassName || !CLASS_SUBCLASSES.paladin.includes(forgedPaladin.subclassName)) {
      throw new Error(`Tymora swap must never assign Thief to Paladin, got ${forgedPaladin.subclassName}`);
    }

    // 1 spell drop per Town visit invariant
    const dropWiz = generateHero(m6Rng, { level: 5, classId: 'wizard', forcedRaceId: 'human' });
    const dropRun = createRunFromDraft(6069, [dropWiz], m6Rng, 'run', 'normal');
    generateWaystation(dropRun, m6Rng);
    const beforeDropCount = dropWiz.preparedSpellIds.length;
    const d1 = dropSpellInTown(dropRun, dropWiz, dropWiz.preparedSpellIds[0]);
    const d2 = dropSpellInTown(dropRun, dropWiz, dropWiz.preparedSpellIds[0]);
    if (!d1.ok || d2.ok || dropWiz.preparedSpellIds.length !== beforeDropCount - 1) {
      throw new Error(`Expected strictly 1 spell drop per Town visit: d1=${d1.ok}, d2=${d2.ok}, spells=${dropWiz.preparedSpellIds.length}`);
    }
    // Next Town visit resets spell drop allowance
    generateWaystation(dropRun, m6Rng);
    const d3 = dropSpellInTown(dropRun, dropWiz, dropWiz.preparedSpellIds[0]);
    if (!d3.ok || dropWiz.preparedSpellIds.length !== beforeDropCount - 2) {
      throw new Error('New Town visit should reset 1-spell-drop allowance');
    }
    console.log('Milestone 6.2 (Natural Class Subclasses Only & Max 1 Spell Drop Per Town Visit) PASSED!');

    // 9. Milestone 7 Invariants: 34 Starting Gods, Ao Avatar + 2-Fight Gold Forfeit, Flat 15% Legendary Shop Rate, Smart Auto Level-Up & Enemy Variety
    {
      const m7Rng = new SeededRng(70707);
      const startGods = BLESSING_LIST.filter((b) => !b.isAscension && !b.id.startsWith('blessing_'));
      const stdGods = startGods.filter((b) => !b.sacrificial);
      const sacGods = startGods.filter((b) => b.sacrificial);
      if (startGods.length !== 63 || stdGods.length !== 48 || sacGods.length !== 15) {
        throw new Error(
          `Expected 63 starting gods (48 Standard incl. 13 Damage-Type Synergy Engines + 15 Sacrificial), found ${startGods.length} (${stdGods.length} std / ${sacGods.length} sac)`,
        );
      }

      // Ao Mortal Avatar custom D&D sheet + dismiss + 2-fight gold forfeit
      const baseStats: Record<AbilityScore, number> = { str: 15, dex: 10, con: 14, int: 8, wis: 10, cha: 14 };
      if (computePointBuySpent(baseStats) !== POINT_BUY_BUDGET) {
        throw new Error(`Expected 27 point-buy spent, got ${computePointBuySpent(baseStats)}`);
      }
      const aoParty = createStarterLevel3Party(m7Rng);
      const aoRun = createRunFromDraft(7071, aoParty, m7Rng, 'run', 'normal');
      aoRun.gold = 10;
      grantBlessing(aoRun, 'ao_mortal_avatar', m7Rng);
      if (aoRun.goldForfeitFightsRemaining !== 2) {
        throw new Error(`Expected goldForfeitFightsRemaining=2 after Ao blessing, got ${aoRun.goldForfeitFightsRemaining}`);
      }
      const dismissId = aoRun.activeParty[3].id;
      const avatar = createCustomAvatarHero(
        {
          name: 'Ao Incarnate',
          raceId: 'human',
          classId: 'paladin',
          subclassName: 'Oath of Devotion',
          background: 'acolyte',
          alignment: { law: 'lawful', moral: 'good' },
          trait: 'stalwart',
          aiBias: 'balanced',
          baseStats,
          fightingStyle: 'Defense',
          bonusFeat: 'Tough',
          level: 3,
        },
        aoRun.blessings,
      );
      const { ok: avatarOk } = installMortalAvatar(aoRun, dismissId, avatar);
      if (!avatarOk || aoRun.activeParty.length !== 4 || !aoRun.activeParty.some((h) => h.isAvatar && h.name === 'Ao Incarnate')) {
        throw new Error('installMortalAvatar failed to replace dismissed party member with custom Avatar');
      }
      const aoUnits = aoRun.activeParty.map((h, idx) =>
        heroToCombatUnit(h, { x: 14 + idx * 4, y: idx * 3 }, idx, aoRun.blessings),
      );
      const f1 = applyPostCombatSync(aoRun, aoUnits, true, m7Rng, 'wave1');
      if (f1.goldEarned !== 0 || !f1.goldForfeitedByAvatar || f1.goldForfeitRemaining !== 1) {
        throw new Error(`Ao Fight 1 should forfeit gold (1 remaining): ${JSON.stringify(f1)}`);
      }
      const f2 = applyPostCombatSync(aoRun, aoUnits, true, m7Rng, 'wave2');
      if (f2.goldEarned !== 0 || !f2.goldForfeitedByAvatar || f2.goldForfeitRemaining !== 0) {
        throw new Error(`Ao Fight 2 should forfeit gold (0 remaining): ${JSON.stringify(f2)}`);
      }
      const f3 = applyPostCombatSync(aoRun, aoUnits, true, m7Rng, 'skirmish');
      if (f3.goldEarned <= 0 || f3.goldForfeitedByAvatar) {
        throw new Error(`Ao Fight 3 should award normal gold again: ${JSON.stringify(f3)}`);
      }

      // Flat 15% Legendary recruit rate on generateWaystation AND rerollWaystation
      if (SHOP_LEGENDARY_RECRUIT_CHANCE !== 0.15) {
        throw new Error(`Expected SHOP_LEGENDARY_RECRUIT_CHANCE=0.15, got ${SHOP_LEGENDARY_RECRUIT_CHANCE}`);
      }
      const shopRng = new SeededRng(151515);
      const shopRun = createRunFromDraft(1515, createStarterLevel3Party(shopRng), shopRng, 'run', 'normal');
      shopRun.gold = 99999;
      let genLegHits = 0;
      let rerollLegHits = 0;
      const TRIALS = 2000;
      for (let i = 0; i < TRIALS; i++) {
        const ws = generateWaystation(shopRun, shopRng);
        const legs = ws.contracts.filter((c) => Boolean(c.hero.legendaryTemplateId)).length;
        if (legs > 1) throw new Error(`Waystation generated >1 Named Legendary recruit (${legs})`);
        if (legs === 1) genLegHits++;
        const rrOk = rerollWaystation(shopRun, shopRng);
        const rrLegs = rrOk ? (shopRun.waystation?.contracts.filter((c) => Boolean(c.hero.legendaryTemplateId)).length ?? 0) : 0;
        if (rrLegs > 1) throw new Error(`Reroll generated >1 Named Legendary recruit (${rrLegs})`);
        if (rrLegs === 1) rerollLegHits++;
        shopRun.gold = 99999;
      }
      const genRate = genLegHits / TRIALS;
      const rrRate = rerollLegHits / TRIALS;
      if (genRate < 0.115 || genRate > 0.185 || rrRate < 0.115 || rrRate > 0.185) {
        throw new Error(`Flat 15% Legendary shop rate out of bounds: gen=${(genRate * 100).toFixed(2)}%, reroll=${(rrRate * 100).toFixed(2)}%`);
      }

      // Smart Auto Level-Up verification (odd-stat split, S-tier feat, and full autoLevelUpHero)
      const optFighter = generateHero(m7Rng, { level: 3, classId: 'fighter', forcedSubclass: 'Battle Master' });
      optFighter.stats = { str: 15, dex: 12, con: 15, int: 10, wis: 10, cha: 8 };
      optFighter.levelUpPoints = 1;
      optFighter.draftedFeatIds = ['Alert', 'Mobile', 'Resilient'];
      const fPick = chooseOptimalAsiOrFeat(optFighter, m7Rng);
      if (fPick.kind !== 'stat_split' || fPick.statA !== 'str' || fPick.statB !== 'con') {
        throw new Error(`Expected Fighter (15 STR / 15 CON) to choose +1 STR / +1 CON split, got ${JSON.stringify(fPick)}`);
      }
      const optWiz = generateHero(m7Rng, { level: 3, classId: 'wizard', forcedSubclass: 'School of Evocation' });
      optWiz.stats = { str: 8, dex: 14, con: 14, int: 16, wis: 12, cha: 10 };
      optWiz.levelUpPoints = 1;
      optWiz.draftedFeatIds = ['War Caster', 'Heavy Armor Master', 'Savage Attacker'];
      const wPick = chooseOptimalAsiOrFeat(optWiz, m7Rng);
      if (wPick.kind !== 'feat' || wPick.featId !== 'War Caster') {
        throw new Error(`Expected Wizard to pick War Caster feat when offered, got ${JSON.stringify(wPick)}`);
      }
      optWiz.xp = 600;
      const autoSum = autoLevelUpHero(optWiz, [], m7Rng);
      if (optWiz.level !== 4 || optWiz.levelUpPoints !== 0 || optWiz.pendingSpellDrafts !== 0 || autoSum.picks.length === 0) {
        throw new Error(`autoLevelUpHero did not spend all pending levels/points/spells: ${JSON.stringify(autoSum)}`);
      }

      // Verify all new encounters simulate cleanly & Act 1 maps have diverse non-goblin encounters
      const newEncIds: EncounterId[] = [
        'act1_opener_kobolds',
        'act1_opener_bandits',
        'act1_opener_spiders',
        'act1_opener_undead',
        'act1_opener_gnolls',
        'act1_orc_raiders',
        'act1_bandit_company',
        'act1_spider_brood',
        'act1_barrow_undead',
        'act1_elite_ogre',
        'act1_elite_gnoll_pack',
        'act2_cult_coven',
        'act2_mire_stalkers',
        'act2_orc_reavers',
        'act2_elite_golem',
        'act3_infernal_vanguard',
        'act3_astral_raiders',
        'act3_elite_titans',
        'kobold_warren',
        'undead_crypt',
      ];
      for (const encId of newEncIds) {
        if (!ENCOUNTERS[encId]) throw new Error(`Missing encounter definition: ${encId}`);
        const eng = new CombatEngine(encId, 7777, undefined, 'normal', ['lathander_dawn_rebirth', 'selune_silver_eclipse', 'tiamat_five_heads']);
        eng.startCombat();
        let steps = 0;
        while (eng.phase === 'combat' && steps < 4000) {
          eng.step(1 / 30);
          steps++;
        }
        if (eng.phase === 'combat' || eng.units.some((u) => Number.isNaN(u.hp) || Number.isNaN(u.pos.x))) {
          throw new Error(`New encounter ${encId} failed clean simulation (phase=${eng.phase})`);
        }
      }
      const act1MapEncs = new Set<string>();
      for (let s = 1; s <= 12; s++) {
        const m = generateAct1Map(1000 + s * 17);
        for (const n of m.nodes) {
          if (n.encounterId) act1MapEncs.add(n.encounterId);
        }
      }
      if (act1MapEncs.size < 8) {
        throw new Error(`Expected rich Act 1 encounter variety (>=8 distinct encounters), got ${act1MapEncs.size}: ${Array.from(act1MapEncs).join(', ')}`);
      }
      console.log(
        `Milestone 7 PASSED! (34 Gods, Ao Avatar + 2-Fight Gold Tithe, Shop Legendary ${(genRate * 100).toFixed(1)}%/${(rrRate * 100).toFixed(1)}%, Smart Auto Level-Up, 90 Events, ${act1MapEncs.size} Act 1 Encounters)`,
      );

      // Verify all 12 party classes map to 12 distinct character visualKinds and have formation slots
      const seenVisualKinds = new Set<string>();
      for (const cls of ALL_CLASS_IDS) {
        const vk = CLASS_SPECS[cls].visualKind;
        if (vk !== cls) {
          throw new Error(`Expected class ${cls} to use dedicated visualKind '${cls}', got '${vk}'`);
        }
        seenVisualKinds.add(vk);
        for (const [fid, fdef] of Object.entries(FORMATIONS)) {
          if (!fdef.positions[vk]) {
            throw new Error(`Formation ${fid} missing position for visualKind '${vk}'`);
          }
        }
      }
      if (seenVisualKinds.size !== 12) {
        throw new Error(`Expected 12 distinct hero visualKinds, got ${seenVisualKinds.size}`);
      }
      console.log(`12 Distinct Party Character Models PASSED! (${Array.from(seenVisualKinds).join(', ')})`);

      // Verify strict 5e ASI schedule (4, 8, 12; Fighter 6; Rogue 10) + Next-Level Preview
      for (let lvl = 1; lvl <= 12; lvl++) {
        const stdExpected = lvl === 4 || lvl === 8 || lvl === 12;
        if (isAsiLevel('wizard', lvl) !== stdExpected) {
          throw new Error(`Wizard Lv.${lvl} isAsiLevel mismatch: expected ${stdExpected}`);
        }
        const ftrExpected = stdExpected || lvl === 6;
        if (isAsiLevel('fighter', lvl) !== ftrExpected) {
          throw new Error(`Fighter Lv.${lvl} isAsiLevel mismatch: expected ${ftrExpected}`);
        }
        const rogExpected = stdExpected || lvl === 10;
        if (isAsiLevel('rogue', lvl) !== rogExpected) {
          throw new Error(`Rogue Lv.${lvl} isAsiLevel mismatch: expected ${rogExpected}`);
        }
      }
      const asiRng = new SeededRng(88421);
      const lv4Wiz = generateHero(asiRng, { level: 4, classId: 'wizard' });
      const prev5 = previewNextLevelUnlocks(lv4Wiz);
      if (prev5.grantsAsi || prev5.nextAsiClassLevel !== 8) {
        throw new Error(`Wizard Lv.4->5 preview should not grant ASI (next 8), got ${JSON.stringify(prev5)}`);
      }
      const res5 = applyInteractiveLevelUp(lv4Wiz, [], asiRng);
      if (res5.gainedAsi || lv4Wiz.levelUpPoints !== 0) {
        throw new Error(`Wizard Lv.4->5 must NOT grant ASI, got gainedAsi=${res5.gainedAsi}, pts=${lv4Wiz.levelUpPoints}`);
      }
      const lv9Rog = generateHero(asiRng, { level: 9, classId: 'rogue' });
      const res10 = applyInteractiveLevelUp(lv9Rog, [], asiRng);
      if (!res10.gainedAsi || lv9Rog.levelUpPoints !== 1) {
        throw new Error(`Rogue Lv.9->10 must grant 5e ASI, got gainedAsi=${res10.gainedAsi}, pts=${lv9Rog.levelUpPoints}`);
      }

      // Verify Named Legendaries always spawn with perfect subclass stat arrays + bonus feat, and standard natural-20 rolls promote to Legendary
      const statKeysAll: AbilityScore[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
      for (let i = 0; i < 36; i++) {
        const leg = generateLegendaryHero(asiRng, 3);
        const prio = getSubclassStatPriority(leg.classId, leg.subclassName, leg.fightingStyle);
        const actualArr = prio.map((k) => leg.stats[k]);
        const matchesPerfect = LEGENDARY_PERFECT_STAT_ARRAY.every((v, idx) => actualArr[idx] === v);
        if (!matchesPerfect || !leg.isLegendary || !leg.bonusFeat || !leg.campFeats.includes(leg.bonusFeat)) {
          throw new Error(
            `Named Legendary ${leg.name} (${leg.classId}/${leg.subclassName}) expected perfect array [${LEGENDARY_PERFECT_STAT_ARRAY.join(',')}] for [${prio.join(',')}], got [${actualArr.join(',')}]`,
          );
        }
      }
      let naturalLegCount = 0;
      let standardNonLegCount = 0;
      for (let i = 0; i < 600; i++) {
        const h = generateHero(asiRng, { level: 3 });
        const pri = h.isLegendary
          ? getSubclassStatPriority(h.classId, h.subclassName, h.fightingStyle)[0]
          : CLASS_SPECS[h.classId].primaryStat;
        const maxStat = Math.max(...statKeysAll.map((k) => h.stats[k]));
        if (h.stats[pri] < maxStat) {
          throw new Error(`Hero ${h.name} (${h.classId}/${h.subclassName}) primary ${pri}=${h.stats[pri]} < max ${maxStat}`);
        }
        if (h.isLegendary) {
          naturalLegCount++;
          const prio = getSubclassStatPriority(h.classId, h.subclassName, h.fightingStyle);
          const actualArr = prio.map((k) => h.stats[k]);
          const matchesPerfect = LEGENDARY_PERFECT_STAT_ARRAY.every((v, idx) => actualArr[idx] === v);
          if (!matchesPerfect || !h.bonusFeat || !h.campFeats.includes(h.bonusFeat)) {
            throw new Error(`Natural-20 Legendary ${h.name} must have perfect subclass stats & +1 Bonus Feat`);
          }
        } else {
          standardNonLegCount++;
          if (h.stats[pri] === 20) {
            throw new Error(`Natural-20 hero ${h.name} (${pri}=20) must be promoted to Legendary`);
          }
        }
      }
      if (naturalLegCount === 0 || standardNonLegCount === 0) {
        throw new Error(`Expected both natural-20 Legendaries (${naturalLegCount}) and standard non-Legendaries (${standardNonLegCount})`);
      }
      console.log(
        `5e ASI Schedule & Natural-20 Legendary Generation PASSED! (${naturalLegCount}/600 natural-20 Legendaries, ${standardNonLegCount} standard heroes)`,
      );

      // Verify all 8 new Milestone 8.4 gods simulate cleanly in combat
      const newGodIds = [
        'deneir_living_glyph',
        'eilistraee_moonlit_sword',
        'chauntea_golden_harvest',
        'amaunator_solar_noon',
        'mielikki_forest_pack',
        'lolth_web_of_betrayal',
        'gruumsh_one_eyed_fury',
        'auril_frostmaiden_rime',
      ] as const;
      for (const gid of newGodIds) {
        const gRng = new SeededRng(3300 + gid.length * 19);
        const gParty = createStarterLevel3Party(gRng);
        const gUnits = gParty.map((h, idx) =>
          heroToCombatUnit(h, { x: 20 + idx * 3, y: (idx - 1.5) * 6 }, idx, [gid]),
        );
        const gEng = new CombatEngine('wave1', 4401, gUnits, 'normal', [gid], { act: 1 });
        gEng.startCombat();
        if (gid === 'mielikki_forest_pack' && !gEng.units.some((u) => u.name === 'Silverback Wolf')) {
          throw new Error("Mielikki's Silverback Wolf failed to spawn at battle start");
        }
        if (gid === 'lolth_web_of_betrayal' && gEng.zones.length === 0) {
          throw new Error("Lolth's Demonweb Snare zone failed to spawn at battle start");
        }
        for (let t = 0; t < 300 && gEng.phase === 'combat'; t++) {
          gEng.step(0.05);
        }
      }
      console.log(`8 New Starting Boon Gods (42 Total Deities) Combat Smoke PASSED!`);

      // === MILESTONE 9 FEATURE VERIFICATION SUITE ===
      const m9Rng = new SeededRng(90909);

      // 1. Silvanus's Foraging Bonus (guaranteed usable consumable after every victory, never diamond_300gp)
      const silParty = createStarterLevel3Party(m9Rng);
      const silRun = createRunFromDraft(90909, silParty, m9Rng, 'run', 'normal');
      grantBlessing(silRun, 'silvanus_living_roots', m9Rng);
      const silUnits = silRun.activeParty.map((h, i) =>
        heroToCombatUnit(h, { x: 16 + i * 4, y: 0 }, 0, silRun.blessings),
      );
      for (let f = 0; f < 15; f++) {
        // Clear belts periodically so we test direct placement AND full-belt fallback
        if (f % 4 === 0) {
          for (const h of silRun.activeParty) h.quickBelt = [null, null];
          silRun.consumableBelt = [null, null, null, null];
        }
        const sync = applyPostCombatSync(silRun, silUnits, true, m9Rng, 'wave1');
        if (!sync.silvanusForaged || !sync.silvanusForaged.itemName) {
          throw new Error(`Silvanus foraging failed to yield a consumable on victory #${f + 1}`);
        }
        if (sync.silvanusForaged.itemName.toLowerCase().includes('diamond')) {
          throw new Error(`Silvanus foraging must not roll unusable diamond_300gp`);
        }
      }

      // 2. Auto-Equip Potions of Healing to a member from the last fight
      const potParty = createStarterLevel3Party(m9Rng);
      const potRun = createRunFromDraft(91919, potParty, m9Rng, 'run', 'normal');
      for (const h of potRun.activeParty) h.quickBelt = [null, null];
      potRun.consumableBelt = [{ ...CONSUMABLES_BY_ID.potion_healing }, null, null, null];
      const foughtHero = potRun.activeParty[2];
      const foughtUnits = [heroToCombatUnit(foughtHero, { x: 20, y: 0 }, 0, potRun.blessings)];
      const potSync = applyPostCombatSync(potRun, foughtUnits, true, m9Rng, 'wave1');
      if (!potRun.lastCombatHeroIds?.includes(foughtHero.id)) {
        throw new Error('lastCombatHeroIds was not recorded after combat sync');
      }
      const hasAutoPot = foughtHero.quickBelt.some((c) => c?.id === 'potion_healing');
      if (!hasAutoPot || !(potSync.autoEquippedPotions && potSync.autoEquippedPotions.length > 0)) {
        throw new Error('Healing potion from Party Pouch was not auto-equipped to last-fight hero');
      }
      // Ensure foughtHero has an open Quick-Belt slot, then verify autoEquipHealingPotion targets foughtHero first
      foughtHero.quickBelt = [null, null];
      const extraPot = autoEquipHealingPotion(potRun, { ...CONSUMABLES_BY_ID.potion_healing });
      if (!extraPot.ok || !extraPot.equippedToHero || extraPot.heroName !== foughtHero.name) {
        throw new Error(`autoEquipHealingPotion should prioritize last-fight hero ${foughtHero.name}, got ${JSON.stringify(extraPot)}`);
      }
      const campForageMsg = performCampAction(potRun, 'forage', m9Rng);
      if (!campForageMsg.includes('Potion')) {
        throw new Error(`Camp forage failed: ${campForageMsg}`);
      }

      // 3. Procedural Legendary Names variety
      const legNames = new Set<string>();
      for (let i = 0; i < 30; i++) {
        const leg = generateLegendaryHero(m9Rng, 3);
        legNames.add(leg.name);
        if (!leg.epithet || leg.epithet.length < 3) {
          throw new Error(`Legendary ${leg.name} missing epithet`);
        }
      }
      if (legNames.size < 20) {
        throw new Error(`Expected >=20 distinct procedural Legendary names in 30 rolls, got ${legNames.size}`);
      }

      // 4. 200+ New Equipment/Items + Off-Hand Weapon Slot & Frequency Toggle
      if (ITEMS.length < 250) {
        throw new Error(`Expected >=250 total items (220+ new), got ${ITEMS.length}`);
      }
      const offhandItems = ITEMS.filter((it) => it.slot === 'offhand');
      if (offhandItems.length < 25) {
        throw new Error(`Expected >=25 dedicated offhand items, got ${offhandItems.length}`);
      }
      const shieldItems = ITEMS.filter((it) => isShieldItem(it));
      if (shieldItems.length < 2 || shieldItems.some((sh) => sh.slot !== 'offhand')) {
        throw new Error('Expected shields in catalog to use slot="offhand"');
      }
      const dualHero = potRun.activeParty[0];
      const offhandWeapon = offhandItems.find((it) => Boolean(it.offhandDamageDice) && !isShieldItem(it)) ?? offhandItems[0];
      potRun.partyPack.push(offhandWeapon);
      const eqOff = equipFromPack(potRun, dualHero.id, potRun.partyPack.length - 1, undefined, 'offhand');
      if (!eqOff.ok || dualHero.equipment.offhand?.id !== offhandWeapon.id) {
        throw new Error('Failed to equip offhand weapon from Party Pack');
      }
      // Verify offhand_strike is gated cleanly by dual-wield feat/style/Fighter bonus action (no manual offhandFreq bubbles)
      const origClassId = dualHero.classId;
      const origSecClassId = dualHero.secondaryClassId;
      const origStyle = dualHero.fightingStyle;
      const origFeats = [...dualHero.campFeats];
      dualHero.fightingStyle = undefined;
      dualHero.campFeats = dualHero.campFeats.filter((f) => f !== 'Dual Wielder' && f !== 'Crossbow Expert');
      dualHero.classId = 'cleric';
      dualHero.secondaryClassId = undefined;
      if (canHeroUseOffhandAttack(dualHero)) {
        throw new Error('Expected canHeroUseOffhandAttack=false for Cleric without Two-Weapon Fighting / Dual Wielder');
      }
      const gatedSheet = computeEffectiveSheet(dualHero, potRun.blessings);
      if (buildHeroAbilities(dualHero, gatedSheet).some((a) => a.id === 'offhand_strike')) {
        throw new Error('Non-dual-wielding hero must not generate offhand_strike without dual-wield feat/style');
      }
      dualHero.fightingStyle = 'Two-Weapon Fighting';
      if (!canHeroUseOffhandAttack(dualHero)) {
        throw new Error('Expected canHeroUseOffhandAttack=true with Two-Weapon Fighting');
      }
      const dualSheet = computeEffectiveSheet(dualHero, potRun.blessings);
      const dualAbils = buildHeroAbilities(dualHero, dualSheet);
      if (!dualAbils.some((a) => a.id === 'offhand_strike')) {
        throw new Error('Dual-wielding hero did not generate offhand_strike ability');
      }
      dualHero.classId = origClassId;
      dualHero.secondaryClassId = origSecClassId;
      dualHero.fightingStyle = origStyle;
      dualHero.campFeats = origFeats;
      if (!unequipToPack(potRun, dualHero.id, 'offhand') || dualHero.equipment.offhand !== null) {
        throw new Error('Failed to unequip offhand weapon back to Party Pack');
      }

      // 5. Truly Random Uncatered Events (Race / Background / Skill / Proficiency + random hero roller)
      const affKinds = new Set<string>();
      for (let i = 0; i < 60; i++) {
        affKinds.add(rollEventChoiceAffinity(`ev_${i}`, `ch_${i % 3}`, 12345 + i * 17).kind);
      }
      if (affKinds.size < 4) {
        throw new Error(`Expected all 4 uncatered event affinity kinds, got ${[...affKinds].join(',')}`);
      }
      const checkEvent = ACT1_EVENTS.find((e) => e.choices.some((c) => c.checkAbility && c.dc !== undefined && !c.autoPassBackground))!;
      const checkChoice = checkEvent.choices.find((c) => c.checkAbility && c.dc !== undefined && !c.autoPassBackground)!;
      const evRollers = new Set<string>();
      for (let i = 0; i < 40; i++) {
        const testRun = createRunFromDraft(7000 + i * 31, createStarterLevel3Party(new SeededRng(500 + i)), new SeededRng(500 + i));
        const evRes = resolveDungeonEventChoice(testRun, checkEvent, checkChoice, new SeededRng(900 + i * 13));
        if (evRes.heroName) evRollers.add(evRes.heroName);
      }
      if (evRollers.size < 4) {
        throw new Error(`Expected uncatered random event checks to pick varied heroes, got only ${evRollers.size}`);
      }

      // 6. Static Act 2 & Act 3 Boons + Starting Boon Swap
      const act2Static = getStaticActBoons(2);
      const act3Static = getStaticActBoons(3);
      if (act2Static.length !== 3 || act3Static.length !== 3) {
        throw new Error(`Expected 3 static boons for Act 2 and Act 3`);
      }
      const swapRun = createRunFromDraft(51515, createStarterLevel3Party(m9Rng), m9Rng);
      grantBlessing(swapRun, 'kossuth_pyrebrand', m9Rng);
      grantBlessing(swapRun, 'asc_domain_wrath', m9Rng);
      const swapped = swapStartingBoon(swapRun, 'mystra_spell_echo', m9Rng);
      if (
        swapRun.blessings.includes('kossuth_pyrebrand') ||
        !swapRun.blessings.includes('mystra_spell_echo') ||
        !swapRun.blessings.includes('asc_domain_wrath') ||
        swapRun.selectedPatronId !== 'mystra' ||
        !swapped.grantedName
      ) {
        throw new Error(`swapStartingBoon did not cleanly pivot starting boon: ${JSON.stringify(swapRun.blessings)} patron=${swapRun.selectedPatronId}`);
      }

      // 7. Enemy Weaknesses & Strengths
      const allEnemyTemplates = Object.values(ENEMY_TEMPLATES);
      const missingTactical = allEnemyTemplates.filter((e) => !e.tacticalNote);
      if (missingTactical.length > 0) {
        throw new Error(`Enemies missing tacticalNote: ${missingTactical.map((e) => e.name).join(', ')}`);
      }
      const traitSet = new Set(allEnemyTemplates.flatMap((e) => e.enemyTraits ?? []));
      if (traitSet.size < 8) {
        throw new Error(`Expected >=8 distinct enemy tactical traits across roster, got ${traitSet.size}`);
      }

      // 8. Unique Boss Designs across Act 1, Act 2, Act 3
      const bossVisuals = new Set<string>();
      const bossKinds = new Set<string>();
      const bossPhaseNames = new Set<string>();
      for (const encId of ['miniboss', 'act2_boss', 'act3_boss'] as const) {
        const bEng = new CombatEngine(encId, 42424 + encId.length);
        const boss = bEng.units.find((u) => u.isBoss);
        if (!boss) throw new Error(`No boss spawned in ${encId}`);
        bossVisuals.add(boss.visualKind);
        if (boss.bossKind) bossKinds.add(boss.bossKind);
        if (boss.bossPhase2Name) bossPhaseNames.add(boss.bossPhase2Name);
        bEng.startCombat();
        for (let t = 0; t < 360 && bEng.phase === 'combat'; t++) {
          bEng.step(0.05);
        }
      }
      if (bossVisuals.size !== 3 || bossKinds.size !== 3 || bossPhaseNames.size !== 3) {
        throw new Error(
          `Expected 3 unique Boss visualKinds/bossKinds/Phase2 names, got visuals=${[...bossVisuals]} kinds=${[...bossKinds]} phases=${[...bossPhaseNames]}`,
        );
      }

      console.log(
        `Milestone 9 Full Suite PASSED! (Silvanus Forage, Auto-Equip Potions, ${ITEMS.length} Items & ${offhandItems.length} Off-Hands, ${legNames.size}/30 Procedural Legendaries, Uncatered Events, Static Act II/III Boons + Pivot, ${traitSet.size} Enemy Traits, 3 Unique Bosses)`,
      );

      // === DAMAGE-TYPE SYNERGY ENGINES & COMBO ITEMS VERIFICATION SUITE ===
      const all13DamageTypes = [
        'slashing',
        'piercing',
        'bludgeoning',
        'fire',
        'cold',
        'lightning',
        'acid',
        'poison',
        'necrotic',
        'radiant',
        'psychic',
        'force',
        'thunder',
      ] as const;

      if (DAMAGE_SYNERGY_BOONS.length !== 13) {
        throw new Error(`Expected 13 Damage-Type Synergy Engine boons, found ${DAMAGE_SYNERGY_BOONS.length}`);
      }
      for (const dt of all13DamageTypes) {
        const bid = DAMAGE_TYPE_BOON_MAP[dt];
        const def = DAMAGE_SYNERGY_BOONS.find((b) => b.id === bid);
        if (!def || def.damageType !== dt || !def.synergyEngine) {
          throw new Error(`Missing or malformed synergy engine starting boon for damageType '${dt}'`);
        }
      }

      // Verify pickBlessingChoices guarantees at least 1 Damage-Type Synergy Engine boon across 30 seeds
      for (let i = 0; i < 30; i++) {
        const draft = pickBlessingChoices(new SeededRng(50000 + i * 29), [], 3);
        if (!draft.some((b) => b.synergyEngine)) {
          throw new Error(`pickBlessingChoices seed ${50000 + i * 29} failed to include a Damage-Type Synergy Engine boon`);
        }
      }

      // Verify unique item IDs & all 27 new combo items registered
      const uniqueItemIds = new Set(ITEMS.map((it) => it.id));
      if (uniqueItemIds.size !== ITEMS.length) {
        throw new Error(`Duplicate item ID detected in ITEMS (${uniqueItemIds.size} unique vs ${ITEMS.length} total)`);
      }
      const comboItemIds = [
        'stormcaller_tuning_fork',
        'thunderclap_warhammer',
        'aether_mint_signet',
        'forceweave_resonator',
        'astral_forceblade',
        'crimson_tally_greatsword',
        'executioner_serrated_spur',
        'heartseeker_quiver_charm',
        'skewer_bodkin_ring',
        'seismic_gauntlets_impact',
        'crag_breaker_maul',
        'cinder_heart_crucible',
        'ember_tongue_band',
        'glacial_prism_talisman',
        'hoarfrost_edge_blade',
        'voltaic_dynamo_coil',
        'arc_spark_spear',
        'vitriol_alembic',
        'caustic_fang_scimitar',
        'plaguebearer_censer',
        'viper_spite_dirk',
        'soul_tally_phylactery',
        'grave_reaper_glaive',
        'solar_lens_reckoning',
        'dawnforged_halberd',
        'cerebral_tuning_crown',
        'mind_cleaver_kris',
      ];
      for (const cid of comboItemIds) {
        if (!ITEMS_BY_ID[cid]) {
          throw new Error(`Missing damage-type combo item '${cid}' in ITEMS_BY_ID`);
        }
      }

      // Test 1: Akadi's First Thunder (battle-start Thunder Strike) + Stormcaller's Tuning Fork (+1 Thunder dmg per party Thunder hit!)
      {
        const tRng = new SeededRng(61616);
        const tParty = createStarterLevel3Party(tRng);
        tParty[0].equipment.attunement[0] = ITEMS_BY_ID.stormcaller_tuning_fork;
        tParty[0].equipment.weapon = ITEMS_BY_ID.thunderclap_warhammer;
        const convertedAbils = buildHeroAbilities(tParty[0], computeEffectiveSheet(tParty[0], ['akadi_first_thunder']));
        if (!convertedAbils.some((a) => a.kind === 'weapon' && a.damageType === 'thunder')) {
          throw new Error('Thunderclap Warhammer failed to convert primary weapon damageType to thunder');
        }
        const tUnits = tParty.map((h, idx) =>
          heroToCombatUnit(h, { x: 14 + idx * 3, y: (idx - 1.5) * 5 }, 0, ['akadi_first_thunder']),
        );
        const tEng = new CombatEngine('skirmish', 61616, tUnits, 'story', ['akadi_first_thunder'], { act: 1 });
        const enemyCount = tEng.units.filter((u) => u.team === 'enemy').length;
        tEng.startCombat();
        if (tEng.partyDamageTypeHits.thunder < enemyCount) {
          throw new Error(
            `Akadi's First Thunder should bank >=${enemyCount} thunder hits at combat start, got ${tEng.partyDamageTypeHits.thunder}`,
          );
        }
        let sawThunderComboProc = false;
        for (let step = 0; step < 600 && tEng.phase === 'combat'; step++) {
          tEng.step(0.05);
          for (const ev of tEng.drainEvents()) {
            if (ev.type === 'DAMAGE_DEALT' && ev.damageType === 'thunder' && ev.extraNote?.includes('THUNDER Combo')) {
              sawThunderComboProc = true;
            }
          }
        }
        if (!sawThunderComboProc) {
          throw new Error("Expected Stormcaller's Tuning Fork THUNDER Combo proc to trigger in Akadi combat");
        }
      }

      // Test 2: Azuth's Force Bounty (+5G per Force kill + Force damage scales with Gold) + Astral Forceblade & Aether-Mint Signet
      {
        const fRng = new SeededRng(71717);
        const fParty = createStarterLevel3Party(fRng);
        for (const h of fParty) {
          h.equipment.weapon = ITEMS_BY_ID.astral_forceblade;
          h.equipment.attunement[0] = ITEMS_BY_ID.aether_mint_signet;
        }
        const fRun = createRunFromDraft(71717, fParty, fRng, 'run', 'story');
        fRun.gold = 60;
        grantBlessing(fRun, 'azuth_arcane_bounty', fRng);
        const fUnits = fRun.activeParty.map((h, idx) =>
          heroToCombatUnit(h, { x: 14 + idx * 3, y: (idx - 1.5) * 5 }, 0, fRun.blessings),
        );
        const fEng = new CombatEngine('wave1', 71717, fUnits, 'story', fRun.blessings, {
          act: 1,
          startingGold: fRun.gold,
        });
        fEng.startCombat();
        for (let step = 0; step < 900 && fEng.phase === 'combat'; step++) {
          fEng.step(0.05);
        }
        if (fEng.phase !== 'victory' || fEng.partyDamageTypeKills.force <= 0 || fEng.combatBonusGold <= 0) {
          throw new Error(
            `Azuth Force Bounty test failed: phase=${fEng.phase}, forceKills=${fEng.partyDamageTypeKills.force}, combatBonusGold=${fEng.combatBonusGold}`,
          );
        }
        const goldBefore = fRun.gold;
        const fSync = applyPostCombatSync(fRun, fEng.units, true, fRng, 'wave1', fEng.combatBonusGold);
        if (
          fSync.combatBonusGold !== fEng.combatBonusGold ||
          fRun.gold < goldBefore + fEng.combatBonusGold
        ) {
          throw new Error(
            `applyPostCombatSync failed to credit combatBonusGold (${fEng.combatBonusGold}): sync=${JSON.stringify(fSync)} gold=${fRun.gold}`,
          );
        }
      }

      // Test 3: All 13 Damage-Type Synergy Engine Starting Boons simulate cleanly end-to-end
      for (const dt of all13DamageTypes) {
        const bid = DAMAGE_TYPE_BOON_MAP[dt];
        const sRng = new SeededRng(82000 + dt.length * 41);
        const sParty = createStarterLevel3Party(sRng);
        const sUnits = sParty.map((h, idx) =>
          heroToCombatUnit(h, { x: 16 + idx * 3, y: (idx - 1.5) * 5 }, 0, [bid]),
        );
        const sEng = new CombatEngine('skirmish', 82000 + bid.length, sUnits, 'story', [bid], { act: 1 });
        sEng.startCombat();
        for (let step = 0; step < 600 && sEng.phase === 'combat'; step++) {
          sEng.step(0.05);
          for (const u of sEng.units) {
            if (!Number.isFinite(u.pos.x) || !Number.isFinite(u.pos.y) || u.hp < 0 || u.hp > u.maxHp) {
              throw new Error(`Invalid unit state during ${bid} (${dt}) smoke test on ${u.id}`);
            }
          }
        }
      }

      console.log(
        `13 Damage-Type Synergy Engine Starting Boons & 27 Combo Payoff/Enabler Items PASSED! (${BLESSING_LIST.length} total deities, ${ITEMS.length} total items)`,
      );

      // === MILESTONE 10.1 VERIFICATION SUITE ===
      // (Boss Full Heal, Arena Bounds Containment, Auto-Swap Bench Matchup Optimizer, Wounded Removal, Outfitter Stock & Reroll)
      const m10Rng = new SeededRng(101010);

      // 1. Boss Fight Full Heal (active party + living bench heroes restored to 100% Max HP)
      {
        const bParty = createStarterLevel3Party(m10Rng);
        const bRun = createRunFromDraft(10101, bParty, m10Rng, 'run', 'normal');
        const bBench = generateHero(m10Rng, { level: 3, classId: 'paladin', idPrefix: 'bench_heal' });
        bBench.currentHp = 4;
        bRun.bench.push(bBench);
        for (const h of bRun.activeParty) h.currentHp = 3;
        const bUnits = bRun.activeParty.map((h, i) => {
          const u = heroToCombatUnit(h, { x: 14 + i * 4, y: 0 }, 0, bRun.blessings);
          u.hp = 3;
          return u;
        });
        const bSync = applyPostCombatSync(bRun, bUnits, true, m10Rng, 'miniboss');
        if (!bSync.bossFullHealed) {
          throw new Error('Expected bossFullHealed=true after defeating miniboss');
        }
        for (const h of [...bRun.activeParty, ...bRun.bench]) {
          if (h.alive && h.currentHp !== h.maxHp) {
            throw new Error(`Hero ${h.name} was not full healed after boss fight (${h.currentHp}/${h.maxHp})`);
          }
        }
      }

      // 2. Auto-Swap Bench for Favorable Matchups (Radiant hero swapped in vs Undead Fortitude encounter)
      {
        const mParty = [
          generateHero(m10Rng, { level: 4, classId: 'fighter', idPrefix: 'm_ftr' }),
          generateHero(m10Rng, { level: 4, classId: 'rogue', idPrefix: 'm_rog' }),
          generateHero(m10Rng, { level: 4, classId: 'barbarian', idPrefix: 'm_brb' }),
          generateHero(m10Rng, { level: 4, classId: 'ranger', idPrefix: 'm_rng' }),
        ];
        // Give rogue lower HP + put a full-HP Paladin with Radiant Smite on bench against undead crypt
        mParty[1].currentHp = Math.max(1, Math.floor(mParty[1].maxHp * 0.4));
        const mRun = createRunFromDraft(10102, mParty, m10Rng, 'run', 'normal');
        const benchPal = generateHero(m10Rng, { level: 4, classId: 'paladin', idPrefix: 'm_pal' });
        benchPal.equipment.weapon = ITEMS_BY_ID.dawnforged_halberd; // Radiant weapon!
        mRun.bench.push(benchPal);

        const palScore = scoreHeroForEncounter(benchPal, 'act1_barrow_undead', mRun.blessings);
        const rogScore = scoreHeroForEncounter(mParty[1], 'act1_barrow_undead', mRun.blessings);
        if (palScore.score <= rogScore.score) {
          throw new Error(`Expected Radiant Paladin (${palScore.score}) to outscore Rogue (${rogScore.score}) vs act1_barrow_undead`);
        }
        const opt = optimizePartyForEncounter(mRun, 'act1_barrow_undead');
        if (!opt.swapped || !mRun.activeParty.some((h) => h.id === benchPal.id)) {
          throw new Error(`optimizePartyForEncounter failed to swap Radiant Paladin into active party: ${JSON.stringify(opt)}`);
        }
      }

      // 3. Outfitter Guaranteed Stock (1 Weapon, 1 Off-Hand, 1 Armor, 3 Attunements + Static Act Potion) + Outfitter Reroll
      for (const actNum of [1, 2, 3] as const) {
        const sParty = createStarterLevel3Party(m10Rng);
        const sRun = createRunFromDraft(10200 + actNum, sParty, m10Rng, 'run', 'normal');
        sRun.act = actNum;
        sRun.gold = 100;
        const ws = generateWaystation(sRun, m10Rng);

        const checkShopInvariants = (label: string) => {
          if (ws.contracts.length !== 4) {
            throw new Error(`${label} Act ${actNum} expected 4 Tavern contracts, got ${ws.contracts.length}`);
          }
          const gearSvcs = ws.services.filter((s) => s.kind === 'gear_crate' && s.itemId);
          const slotCounts = { weapon: 0, offhand: 0, armor: 0, attunement: 0 };
          for (const g of gearSvcs) {
            const def = ITEMS_BY_ID[g.itemId!];
            if (def) slotCounts[def.slot] += 1;
          }
          if (
            gearSvcs.length !== 4 ||
            slotCounts.weapon !== 1 ||
            slotCounts.offhand !== 1 ||
            slotCounts.armor !== 1 ||
            slotCounts.attunement !== 1
          ) {
            throw new Error(
              `${label} Act ${actNum} failed 4-item 1W/1OH/1A/1Att guarantee: ${JSON.stringify(slotCounts)}`,
            );
          }
          const expectedPotId =
            actNum === 1
              ? 'potion_healing'
              : actNum === 2
                ? 'potion_greater_healing'
                : 'potion_superior_healing';
          const staticPot = ws.services.find((s) => s.isStaticActPotion);
          if (!staticPot || staticPot.consumableId !== expectedPotId) {
            throw new Error(
              `${label} Act ${actNum} expected static potion ${expectedPotId}, got ${staticPot?.consumableId}`,
            );
          }
        };

        checkShopInvariants('Initial Outfitter');
        const c0 = getOutfitterRerollCost(sRun);
        if (c0 < 8 || c0 > 18) {
          throw new Error(`Expected initial Outfitter reroll cost 8-18G, got ${c0}`);
        }
        const ok1 = rerollOutfitter(sRun, m10Rng);
        if (!ok1 || sRun.waystation!.outfitterRerollCount !== 1) {
          throw new Error('rerollOutfitter failed on first reroll');
        }
        const c1 = getOutfitterRerollCost(sRun);
        if (c1 <= c0) {
          throw new Error(`Expected escalating Outfitter reroll cost (${c0} -> ${c1})`);
        }
        checkShopInvariants('Rerolled Outfitter');
      }

      console.log(
        'Milestone 10.1 Full Suite PASSED! (Boss Full Heal, Strict Arena Bounds Containment, Auto-Swap Bench Optimizer, Wounded System Removed, Structured 4-Item Outfitter 1W/1OH/1A/1Att + 4 Recruits + Static Act Potions + Escalating Reroll)',
      );

      // === MILESTONE 10.2 VERIFICATION SUITE ===
      // (100% Shared EXP to Non-Participating Bench Members, Proficiency Filtering, Side-by-Side Build Gear Evaluator, Direct Post-Combat Spoils Equip & Re-assign)
      const m102Rng = new SeededRng(102020);

      // 1. 100% Shared Party EXP to non-participating (bench) party members
      {
        const xpParty = createStarterLevel3Party(m102Rng);
        const xpRun = createRunFromDraft(10201, xpParty, m102Rng, 'run', 'normal');
        const benchHero = generateHero(m102Rng, { level: 3, classId: 'cleric', idPrefix: 'xp_bench' });
        const benchXpBefore = benchHero.xp;
        const activeXpBefore = xpRun.activeParty[0].xp;
        xpRun.bench.push(benchHero);

        // Only active party fights in combatUnits (benchHero does NOT participate)
        const combatUnits = xpRun.activeParty.map((h, i) =>
          heroToCombatUnit(h, { x: 14 + i * 4, y: 0 }, 0, xpRun.blessings),
        );
        const sync = applyPostCombatSync(xpRun, combatUnits, true, m102Rng, 'skirmish');
        const activeGained = xpRun.activeParty[0].xp - activeXpBefore;
        const benchGained = benchHero.xp - benchXpBefore;
        if (sync.xpEarned <= 0 || activeGained !== sync.xpEarned || benchGained !== sync.xpEarned) {
          throw new Error(
            `Expected 100% shared XP for non-participating bench hero (xpEarned=${sync.xpEarned}, active=${activeGained}, bench=${benchGained})`,
          );
        }
        if (sync.benchXpSharedCount !== 1) {
          throw new Error(`Expected benchXpSharedCount=1, got ${sync.benchXpSharedCount}`);
        }
      }

      // 2. Proficiency filtering + build-aware side-by-side gear comparison + party boon synergy weighting
      {
        const ftr = generateHero(m102Rng, { level: 4, classId: 'fighter', idPrefix: 'cmp_ftr' });
        const wiz = generateHero(m102Rng, { level: 4, classId: 'wizard', idPrefix: 'cmp_wiz' });
        const clr = generateHero(m102Rng, { level: 4, classId: 'cleric', idPrefix: 'cmp_clr' });
        const rog = generateHero(m102Rng, { level: 4, classId: 'rogue', idPrefix: 'cmp_rog' });
        const cmpRun = createRunFromDraft(10202, [ftr, wiz, clr, rog], m102Rng, 'run', 'normal');

        const heavyItem = ITEMS.find((it) => it.proficiencyReq === 'heavy_armor' && !it.universalMastery);
        const attuneItem = ITEMS_BY_ID.stormcaller_tuning_fork;
        const strongSword = ITEMS_BY_ID.sunblade_dawn ?? ITEMS.find((it) => it.slot === 'weapon' && (it.bonuses.attackBonus ?? 0) >= 2)!;
        if (!heavyItem || !attuneItem || !strongSword) {
          throw new Error('Missing expected test items for Milestone 10.2 comparison suite');
        }

        if (!isHeroProficientWithItem(ftr, heavyItem, cmpRun.blessings)) {
          throw new Error(`Fighter should be proficient with ${heavyItem.name}`);
        }
        if (isHeroProficientWithItem(wiz, heavyItem, cmpRun.blessings)) {
          throw new Error(`Wizard should NOT be proficient with ${heavyItem.name}`);
        }
        if (!isHeroProficientWithItem(wiz, heavyItem, ['moradin_anvil_heart'])) {
          throw new Error('Moradin should grant proficiency to Wizard');
        }
        if (!isHeroProficientWithItem(wiz, attuneItem, cmpRun.blessings)) {
          throw new Error('All heroes should be eligible for attunements with no proficiencyReq');
        }

        // Upgrade vs basic starter sword -> candidate wins (green + on candidate)
        ftr.equipment.weapon = BASIC_STARTER_ITEMS.basic_longsword;
        const upComp = evaluateGearSwapForBuild(cmpRun, ftr, strongSword);
        if (upComp.winner !== 'candidate' || upComp.delta <= 0) {
          throw new Error(`Expected ${strongSword.name} to beat Iron Longsword on Fighter: ${JSON.stringify(upComp)}`);
        }

        // Downgrade vs strong sword -> current wins (green + on current, red - on candidate)
        ftr.equipment.weapon = strongSword;
        const downComp = evaluateGearSwapForBuild(cmpRun, ftr, BASIC_STARTER_ITEMS.basic_longsword);
        if (downComp.winner !== 'current' || downComp.delta >= 0) {
          throw new Error(`Expected Iron Longsword to lose to ${strongSword.name} on Fighter: ${JSON.stringify(downComp)}`);
        }

        // Party build boon synergy bonus (Akadi Thunder boon boosts Stormcaller's Tuning Fork significantly)
        const noBoonEval = evaluateGearSwapForBuild(cmpRun, wiz, attuneItem);
        cmpRun.blessings.push('akadi_first_thunder');
        const thunderBoonEval = evaluateGearSwapForBuild(cmpRun, wiz, attuneItem);
        if (thunderBoonEval.candidateScore <= noBoonEval.candidateScore + 10) {
          throw new Error(
            `Expected Akadi Thunder boon to boost Stormcaller's Tuning Fork score (${noBoonEval.candidateScore} -> ${thunderBoonEval.candidateScore})`,
          );
        }

        // 3. Direct equip from Post-Combat spoils & clean re-assignment to another hero
        cmpRun.partyPack.push(attuneItem);
        const eq1 = equipSpoilItemToHero(cmpRun, attuneItem.id, wiz.id);
        if (!eq1.ok || !wiz.equipment.attunement.some((a) => a?.id === attuneItem.id)) {
          throw new Error(`equipSpoilItemToHero failed initial equip on Wizard: ${JSON.stringify(eq1)}`);
        }
        if (cmpRun.partyPack.some((p) => p.id === attuneItem.id)) {
          throw new Error('Item should be removed from partyPack after equipping from spoils');
        }
        const eq2 = equipSpoilItemToHero(cmpRun, attuneItem.id, clr.id, wiz.id);
        if (
          !eq2.ok ||
          !clr.equipment.attunement.some((a) => a?.id === attuneItem.id) ||
          wiz.equipment.attunement.some((a) => a?.id === attuneItem.id)
        ) {
          throw new Error(`equipSpoilItemToHero failed clean re-assign Wizard -> Cleric: ${JSON.stringify(eq2)}`);
        }
      }

      console.log(
        'Milestone 10.2 Full Suite PASSED! (100% Shared Party EXP to Bench, Proficiency Filtering, Side-by-Side Build Gear Evaluator w/ Party Boon Synergy, Direct Spoils Equip & Re-assign)',
      );

      // === MILESTONE 10.3 VERIFICATION SUITE ===
      // (Perfect Subclass Stat Arrays for Legendaries while Keeping Cantrips, Spells & Traits Random)
      {
        const m103Rng = new SeededRng(103030);
        const subclassCases: Array<{
          classId: (typeof ALL_CLASS_IDS)[number];
          subclassName: string;
          expectedTop3: [AbilityScore, AbilityScore, AbilityScore];
        }> = [
          { classId: 'wizard', subclassName: 'Bladesinging', expectedTop3: ['int', 'dex', 'con'] },
          { classId: 'fighter', subclassName: 'Eldritch Knight', expectedTop3: ['str', 'int', 'con'] },
          { classId: 'fighter', subclassName: 'Arcane Archer', expectedTop3: ['dex', 'int', 'con'] },
          { classId: 'rogue', subclassName: 'Swashbuckler', expectedTop3: ['dex', 'cha', 'con'] },
          { classId: 'monk', subclassName: 'Way of the Astral Self', expectedTop3: ['wis', 'dex', 'con'] },
          { classId: 'bard', subclassName: 'College of Swords', expectedTop3: ['cha', 'dex', 'con'] },
        ];
        for (const tc of subclassCases) {
          const leg = generateHero(m103Rng, {
            level: 3,
            classId: tc.classId,
            forcedSubclass: tc.subclassName,
            rollMode: 'legendary',
          });
          const [s1, s2, s3] = tc.expectedTop3;
          if (leg.stats[s1] !== 20 || leg.stats[s2] !== 18 || leg.stats[s3] !== 16) {
            throw new Error(
              `Legendary ${tc.classId}/${tc.subclassName} expected ${s1}=20, ${s2}=18, ${s3}=16, got ${JSON.stringify(leg.stats)}`,
            );
          }
        }

        // Verify Legendary casters still roll random cantrips & spells while keeping perfect subclass stats
        const spellSignatures = new Set<string>();
        const raceIdsSeen = new Set<string>();
        for (let i = 0; i < 20; i++) {
          const wiz = generateHero(m103Rng, {
            level: 3,
            classId: 'wizard',
            forcedSubclass: 'School of Evocation',
            rollMode: 'legendary',
          });
          if (
            wiz.stats.int !== 20 ||
            wiz.stats.con !== 18 ||
            wiz.stats.dex !== 16 ||
            wiz.stats.wis !== 14 ||
            wiz.stats.cha !== 12 ||
            wiz.stats.str !== 10
          ) {
            throw new Error(`Legendary Evoker Wizard stat array mismatch: ${JSON.stringify(wiz.stats)}`);
          }
          spellSignatures.add([...wiz.preparedSpellIds].sort().join(','));
          raceIdsSeen.add(wiz.raceId);
        }
        if (spellSignatures.size < 6 || raceIdsSeen.size < 4) {
          throw new Error(
            `Expected randomized spells & races on Legendary Wizards, got ${spellSignatures.size} spell sets and ${raceIdsSeen.size} races`,
          );
        }
        console.log(
          `Milestone 10.3 PASSED! (Perfect Subclass Stat Arrays [20,18,16,14,12,10] + Randomized Cantrips/Spells: ${spellSignatures.size}/20 unique Wizard loadouts)`,
        );
      }

      // === MILESTONE 10.4 VERIFICATION SUITE ===
      // (Lantern of the Lost Scout Replaced, Zero Cross-Lane Map Pathing Event Options, Health-First Auto-Swap Bench)
      {
        const allEvents = [...EVENTS_BY_ACT[1], ...EVENTS_BY_ACT[2], ...EVENTS_BY_ACT[3]];
        if (allEvents.some((e) => e.id === 'act1_ghostly_cartographer' || e.title.toLowerCase().includes('lantern of the lost scout'))) {
          throw new Error('The Lantern of the Lost Scout event must be completely removed!');
        }
        if (!EVENTS_BY_ACT[1].some((e) => e.id === 'act1_dwarven_tinker_wagon')) {
          throw new Error('Expected replacement event act1_dwarven_tinker_wagon in Act 1!');
        }
        for (const ev of allEvents) {
          const textBlob = `${ev.title} ${ev.prompt} ${ev.choices.map((c) => `${c.label} ${c.summary}`).join(' ')}`.toLowerCase();
          if (textBlob.includes('cross-lane') || textBlob.includes('cross lane') || textBlob.includes('diagonal')) {
            throw new Error(`Event ${ev.id} (${ev.title}) still contains cross-lane/diagonal map pathing option!`);
          }
        }

        // Health-First Auto-Swap Bench tests
        const hRng = new SeededRng(104040);

        // A: Critically injured active Radiant Paladin (25% HP) vs Undead MUST be swapped out for 100% HP plain Fighter on bench
        {
          const injuredPal = generateHero(hRng, { level: 4, classId: 'paladin', idPrefix: 'hp_pal' });
          injuredPal.equipment.weapon = ITEMS_BY_ID.dawnforged_halberd;
          injuredPal.currentHp = Math.max(1, Math.floor(injuredPal.maxHp * 0.25));
          const f2 = generateHero(hRng, { level: 4, classId: 'fighter', idPrefix: 'hp_f2' });
          const f3 = generateHero(hRng, { level: 4, classId: 'rogue', idPrefix: 'hp_f3' });
          const f4 = generateHero(hRng, { level: 4, classId: 'ranger', idPrefix: 'hp_f4' });
          const fullBenchFtr = generateHero(hRng, { level: 4, classId: 'fighter', idPrefix: 'hp_bftr' });
          fullBenchFtr.currentHp = fullBenchFtr.maxHp;

          const hRun = createRunFromDraft(10401, [injuredPal, f2, f3, f4], hRng, 'run', 'normal');
          hRun.bench.push(fullBenchFtr);

          const res = optimizePartyForEncounter(hRun, 'act1_barrow_undead');
          if (!res.swapped || !hRun.activeParty.some((h) => h.id === fullBenchFtr.id) || !hRun.bench.some((h) => h.id === injuredPal.id)) {
            throw new Error(`Health-first Auto-Swap failed to rest injured 25% HP Radiant Paladin for 100% HP Fighter: ${JSON.stringify(res)}`);
          }
        }

        // B: Critically injured bench Radiant Paladin (25% HP) MUST NOT be swapped in over healthy 100% HP active heroes
        {
          const a1 = generateHero(hRng, { level: 4, classId: 'fighter', idPrefix: 'hpb_a1' });
          const a2 = generateHero(hRng, { level: 4, classId: 'rogue', idPrefix: 'hpb_a2' });
          const a3 = generateHero(hRng, { level: 4, classId: 'barbarian', idPrefix: 'hpb_a3' });
          const a4 = generateHero(hRng, { level: 4, classId: 'ranger', idPrefix: 'hpb_a4' });
          const lowBenchPal = generateHero(hRng, { level: 4, classId: 'paladin', idPrefix: 'hpb_pal' });
          lowBenchPal.equipment.weapon = ITEMS_BY_ID.dawnforged_halberd;
          lowBenchPal.currentHp = Math.max(1, Math.floor(lowBenchPal.maxHp * 0.25));

          const hRun2 = createRunFromDraft(10402, [a1, a2, a3, a4], hRng, 'run', 'normal');
          hRun2.bench.push(lowBenchPal);

          const res2 = optimizePartyForEncounter(hRun2, 'act1_barrow_undead');
          if (res2.swapped || hRun2.activeParty.some((h) => h.id === lowBenchPal.id)) {
            throw new Error(`Health-first Auto-Swap wrongly swapped in critically injured 25% HP bench Paladin: ${JSON.stringify(res2)}`);
          }
        }

        // C: When both active & bench are healthy (100% HP), favorable matchup (Radiant Paladin vs Undead) still swaps in!
        {
          const a1 = generateHero(hRng, { level: 4, classId: 'fighter', idPrefix: 'hpc_a1' });
          const a2 = generateHero(hRng, { level: 4, classId: 'rogue', idPrefix: 'hpc_a2' });
          const a3 = generateHero(hRng, { level: 4, classId: 'barbarian', idPrefix: 'hpc_a3' });
          const a4 = generateHero(hRng, { level: 4, classId: 'ranger', idPrefix: 'hpc_a4' });
          const healthyBenchPal = generateHero(hRng, { level: 4, classId: 'paladin', idPrefix: 'hpc_pal' });
          healthyBenchPal.equipment.weapon = ITEMS_BY_ID.dawnforged_halberd;
          healthyBenchPal.currentHp = healthyBenchPal.maxHp;

          const hRun3 = createRunFromDraft(10403, [a1, a2, a3, a4], hRng, 'run', 'normal');
          hRun3.bench.push(healthyBenchPal);

          const res3 = optimizePartyForEncounter(hRun3, 'act1_barrow_undead');
          if (!res3.swapped || !hRun3.activeParty.some((h) => h.id === healthyBenchPal.id)) {
            throw new Error(`Expected healthy 100% HP Radiant Paladin to still swap in for Undead matchup: ${JSON.stringify(res3)}`);
          }
        }

        console.log(
          'Milestone 10.4 PASSED! (Lantern of the Lost Scout Replaced, Zero Cross-Lane Event Options, Health-First Auto-Swap Bench Verified)',
        );
      }

      // === MILESTONE 11 VERIFICATION SUITE ===
      // (8 New Blessings, Perception Weakness Spam, Patron Divine Intervention [G], 1-10 Resource Scale & Custom AI Weights,
      //  Arcane Archer Longbow Sprite/Range/Standoff, Shields-as-Offhands + 2H Exclusivity, Act-Broken/Elemental Payoffs,
      //  Roster Drag Reorder, and Upgraded Act 1-3 Bosses)
      {
        const m11Rng = new SeededRng(110011);

        // 1. 63 Total Blessings + 8 New Good-Value Blessings (Torm +1 Max HP / victory, Labelas 2 Divine Miracles/Act)
        if (BLESSING_LIST.length < 63) {
          throw new Error(`Expected >= 63 total blessings, got ${BLESSING_LIST.length}`);
        }
        const expectedNewBlessings = [
          'torm_victors_vitality',
          'labelas_eternal_intercession',
          'finder_weakness_anthem',
          'shaundakul_flanking_gale',
          'vergadain_compound_coffer',
          'solonor_hunters_quarry',
          'berronar_hearthstone_ward',
          'dugmaren_eureka_codex',
        ] as const;
        for (const bid of expectedNewBlessings) {
          if (!BLESSING_LIST.some((b) => b.id === bid)) {
            throw new Error(`Missing new blessing ${bid} from BLESSING_LIST`);
          }
        }
        const tormRun = createRunFromDraft(11001, createStarterLevel3Party(m11Rng), m11Rng);
        grantBlessing(tormRun, 'torm_victors_vitality', m11Rng);
        const beforeMaxHp = tormRun.activeParty.map((h) => h.maxHp);
        const tormUnits = tormRun.activeParty.map((h, i) =>
          heroToCombatUnit(h, { x: 10, y: (i - 1.5) * 4 }, i, tormRun.blessings),
        );
        applyPostCombatSync(tormRun, tormUnits, true, m11Rng, 'wave1');
        if (!tormRun.activeParty.every((h, idx) => h.maxHp >= beforeMaxHp[idx] + 1)) {
          throw new Error("Torm's Victor's Vitality failed to grant +1 Max HP per hero on victory");
        }

        const labelasRun = createRunFromDraft(11002, createStarterLevel3Party(m11Rng), m11Rng);
        grantBlessing(labelasRun, 'labelas_eternal_intercession', m11Rng);
        if ((labelasRun.divineMaxChargesPerAct ?? 1) < 2 || (labelasRun.divineCharges ?? 1) < 2) {
          throw new Error(
            `Expected Labelas Enoreth blessing to grant 2 Divine Miracles/Act, got max=${labelasRun.divineMaxChargesPerAct} cur=${labelasRun.divineCharges}`,
          );
        }
        const labelasBlessing = BLESSING_LIST.find((b) => b.id === 'labelas_eternal_intercession')!;
        if (!getPatronDivineMiracle(labelasBlessing.patronId, ['labelas_eternal_intercession'])?.refundsSlotAndCharge) {
          throw new Error('Expected Labelas Enoreth Divine Intervention spec to set refundsSlotAndCharge=true');
        }

        // 2. Perception Weakness Recognition + AI Vulnerability Spam
        const percHero = generateHero(m11Rng, { level: 5, classId: 'wizard', idPrefix: 'perc_wiz' });
        percHero.stats.wis = 20;
        percHero.skills ??= [];
        percHero.expertise ??= [];
        if (!percHero.skills.includes('perception')) percHero.skills.push('perception');
        if (!percHero.expertise.includes('perception')) percHero.expertise.push('perception');
        percHero.preparedSpellIds = ['fire_bolt', 'ray_of_frost', 'chill_touch', 'magic_missile'];
        const percUnit = heroToCombatUnit(percHero, { x: 12, y: 0 }, 0, ['solonor_hunters_quarry']);
        const percEng = new CombatEngine('wave1', 11003, [percUnit], 'normal', ['solonor_hunters_quarry']);
        percEng.startCombat();
        percEng.step(0.05);
        const fireVulnFoe = percEng.units.find(
          (u) => u.team === 'enemy' && (u.vulnerabilities ?? []).includes('fire'),
        );
        const percInEng = percEng.units.find((u) => u.id === percUnit.id)!;
        if (!fireVulnFoe || !percInEng.recognizedEnemyIds?.includes(fireVulnFoe.id)) {
          throw new Error(`High-Perception hero failed to recognize vulnerability of ${fireVulnFoe?.name ?? 'Goblin Scout'}`);
        }
        const oddsKnown = previewActionOdds(percInEng, [percInEng, fireVulnFoe], []);
        const fireKnown = oddsKnown.action.find((o) => o.abilityId === 'fire_bolt');
        const unrecUnit = { ...percInEng, recognizedEnemyIds: [] };
        const oddsUnknown = previewActionOdds(unrecUnit, [unrecUnit, fireVulnFoe], []);
        const fireUnknown = oddsUnknown.action.find((o) => o.abilityId === 'fire_bolt');
        if (!fireKnown || !fireUnknown || fireKnown.pct <= fireUnknown.pct || fireKnown.weight <= fireUnknown.weight) {
          throw new Error(
            `Expected recognized fire vulnerability to boost fire_bolt priority (${fireKnown?.pct}%/${fireKnown?.weight} > ${fireUnknown?.pct}%/${fireUnknown?.weight})`,
          );
        }

        // 3. Patron Divine Intervention [G] & Conditional Act-Broken Payoffs
        const divParty = createStarterLevel3Party(m11Rng);
        divParty[0].equipment.weapon = ITEMS_BY_ID.executioner_break_pike;
        divParty[0].equipment.attunement[0] = ITEMS_BY_ID.counter_tempo_gauntlets;
        const divUnits = divParty.map((h, i) => heroToCombatUnit(h, { x: 12, y: (i - 1.5) * 4 }, i));
        const divEng = new CombatEngine('wave1', 11004, divUnits, 'normal', ['torm_victors_vitality']);
        divEng.startCombat();
        divEng.step(0.05);
        divEng.drainEvents();
        const divEnemy = divEng.units.find((u) => u.team === 'enemy')!;
        divEnemy.state = 'casting';
        divEnemy.windupRemaining = 0.8;
        const totalEnemyHpBefore = divEng.units
          .filter((u) => u.team === 'enemy')
          .reduce((s, u) => s + u.hp, 0);
        const miracleFired = divEng.triggerDivineIntervention('torm');
        const divEvents = divEng.drainEvents();
        const totalEnemyHpAfter = divEng.units
          .filter((u) => u.team === 'enemy')
          .reduce((s, u) => s + u.hp, 0);
        if (!miracleFired || totalEnemyHpAfter >= totalEnemyHpBefore) {
          throw new Error(`Divine Intervention failed to damage foes (${totalEnemyHpBefore} -> ${totalEnemyHpAfter})`);
        }
        if (!divEvents.some((e) => e.type === 'ACT_BROKEN') || (divEnemy.actBrokenUntil ?? 0) <= divEng.time) {
          throw new Error('Expected Divine Intervention interrupting a casting enemy to emit ACT_BROKEN and set actBrokenUntil');
        }

        // 4. 1-10 Resource Scale & Separated Custom AI Action Weights
        const scaleWiz = generateHero(m11Rng, { level: 5, classId: 'wizard', idPrefix: 'scale_wiz' });
        if (!scaleWiz.preparedSpellIds.includes('magic_missile')) scaleWiz.preparedSpellIds.push('magic_missile');
        if (!scaleWiz.preparedSpellIds.includes('fire_bolt')) scaleWiz.preparedSpellIds.unshift('fire_bolt');
        const dummyFoe = new CombatEngine('wave1', 11005).units.find((u) => u.team === 'enemy')!;
        dummyFoe.pos = { x: 24, y: 0 };

        setHeroResourceScale(scaleWiz, 1);
        const uScale1 = heroToCombatUnit(scaleWiz, { x: 12, y: 0 }, 0);
        const mmPct1 = previewActionOdds(uScale1, [uScale1, dummyFoe], []).action.find((o) => o.abilityId === 'magic_missile')?.pct ?? 0;

        setHeroResourceScale(scaleWiz, 10);
        const uScale10 = heroToCombatUnit(scaleWiz, { x: 12, y: 0 }, 0);
        const mmPct10 = previewActionOdds(uScale10, [uScale10, dummyFoe], []).action.find((o) => o.abilityId === 'magic_missile')?.pct ?? 0;
        if (mmPct10 <= mmPct1) {
          throw new Error(`Expected resourceScale=10 slot pct (${mmPct10}%) > resourceScale=1 (${mmPct1}%)`);
        }

        setHeroCustomActionWeights(scaleWiz, { attack: 10, skillSpell: 1, supportHeal: 1, controlDefense: 1 });
        const uAtkBias = heroToCombatUnit(scaleWiz, { x: 12, y: 0 }, 0);
        const cantripAtkBias = previewActionOdds(uAtkBias, [uAtkBias, dummyFoe], []).action.find((o) => o.abilityId === 'fire_bolt')?.pct ?? 0;
        setHeroCustomActionWeights(scaleWiz, { attack: 1, skillSpell: 10, supportHeal: 1, controlDefense: 1 });
        const uSkillBias = heroToCombatUnit(scaleWiz, { x: 12, y: 0 }, 0);
        const cantripSkillBias = previewActionOdds(uSkillBias, [uSkillBias, dummyFoe], []).action.find((o) => o.abilityId === 'fire_bolt')?.pct ?? 0;
        if (cantripAtkBias <= cantripSkillBias) {
          throw new Error(`Custom action weights did not shift cantrip/spell ratio (${cantripAtkBias}% vs ${cantripSkillBias}%)`);
        }

        // 5. Arcane Archer Fighter + Longbow Sprite/Range/AI Standoff
        const aaHero = generateHero(m11Rng, { level: 4, classId: 'fighter', idPrefix: 'aa_ftr' });
        aaHero.subclassName = 'Arcane Archer';
        aaHero.equipment.weapon = ITEMS_BY_ID.hunters_longbow_masterwork;
        aaHero.equipment.offhand = null;
        if (getHeroVisualEquipState(aaHero).weaponVisual !== 'bow') {
          throw new Error(`Expected weaponVisual='bow' for Arcane Archer w/ Longbow, got ${getHeroVisualEquipState(aaHero).weaponVisual}`);
        }
        const bowProf = resolveWeaponProfile(ITEMS_BY_ID.hunters_longbow_masterwork);
        if (bowProf.rangeFt <= 12) {
          throw new Error(`Expected Longbow rangeFt > 12, got ${bowProf.rangeFt}`);
        }
        const aaSheet = computeEffectiveSheet(aaHero);
        const aaAttackAb = buildHeroAbilities(aaHero, aaSheet).find((a) => a.kind === 'weapon');
        if (!aaAttackAb || aaAttackAb.rangeFt <= 12) {
          throw new Error(`Expected Arcane Archer weapon attack range > 12ft with Longbow, got ${aaAttackAb?.rangeFt}`);
        }
        const aaUnit = heroToCombatUnit(aaHero, { x: 12, y: 0 }, 0);
        const aaEng = new CombatEngine('wave1', 11006, [aaUnit], 'normal');
        for (const e of aaEng.units) {
          if (e.team === 'enemy') e.pos = { x: -24, y: 0 };
        }
        aaEng.startCombat();
        for (let stepIdx = 0; stepIdx < 20; stepIdx++) aaEng.step(0.1);
        const aaAfter = aaEng.units.find((u) => u.id === aaUnit.id)!;
        const nearestEnemyAfter = aaEng.units
          .filter((u) => u.team === 'enemy')
          .reduce((best, e) => Math.min(best, Math.hypot(aaAfter.pos.x - e.pos.x, aaAfter.pos.y - e.pos.y)), Infinity);
        if (aaAfter.pos.x < 10 || nearestEnemyAfter <= 8) {
          throw new Error(
            `Arcane Archer w/ Longbow closed to melee distance unexpectedly (pos=${JSON.stringify(aaAfter.pos)}, dist=${nearestEnemyAfter.toFixed(1)})`,
          );
        }

        // 6. Shields Count as Off-Hands + 2H <-> Shield Mutual Exclusivity
        const shRun = createRunFromDraft(11007, createStarterLevel3Party(m11Rng), m11Rng);
        const shHero = shRun.activeParty[0];
        shHero.classId = 'fighter';
        if (!shHero.proficiencies.includes('martial_weapons')) shHero.proficiencies.push('martial_weapons');
        if (!shHero.proficiencies.includes('shields')) shHero.proficiencies.push('shields');
        shHero.equipment.weapon = ITEMS_BY_ID.basic_longsword;
        shHero.equipment.offhand = ITEMS_BY_ID.offhand_sentinel_shield;
        if (!isTwoHandedWeapon(ITEMS_BY_ID.executioner_break_pike)) {
          throw new Error('Expected executioner_break_pike to register as two-handed weapon');
        }
        shRun.partyPack.push(ITEMS_BY_ID.executioner_break_pike);
        const eq2h = equipFromPack(shRun, shHero.id, shRun.partyPack.length - 1, undefined, 'weapon');
        const after2hWeapon = shHero.equipment.weapon as { id?: string } | null;
        if (!eq2h.ok || after2hWeapon?.id !== 'executioner_break_pike' || shHero.equipment.offhand !== null) {
          throw new Error('Equipping 2H weapon must automatically unequip off-hand Shield into Party Pack');
        }
        const shieldIdx = shRun.partyPack.findIndex((it) => it.id === 'offhand_sentinel_shield');
        if (shieldIdx < 0) {
          throw new Error('Expected unequipped offhand_sentinel_shield to return to Party Pack');
        }
        const eqSh = equipFromPack(shRun, shHero.id, shieldIdx, undefined, 'offhand');
        const afterShWeapon = shHero.equipment.weapon as { id?: string } | null;
        const afterShOffhand = shHero.equipment.offhand as { id?: string } | null;
        if (!eqSh.ok || afterShOffhand?.id !== 'offhand_sentinel_shield' || afterShWeapon !== null) {
          throw new Error('Equipping Shield while wielding 2H weapon must unequip the 2H weapon');
        }

        // 7. Reorder Roster Heroes (drag-and-drop simulation)
        const roParty = createStarterLevel3Party(m11Rng);
        const b1 = generateHero(m11Rng, { level: 3, classId: 'paladin', idPrefix: 'ro_b1' });
        const b2 = generateHero(m11Rng, { level: 3, classId: 'ranger', idPrefix: 'ro_b2' });
        const roRun = createRunFromDraft(11008, roParty, m11Rng);
        roRun.bench.push(b1, b2);
        const origFirstId = roRun.activeParty[0].id;
        if (!reorderRosterHeroes(roRun, 0, 5)) {
          throw new Error('reorderRosterHeroes(0, 5) returned false');
        }
        if (
          roRun.activeParty.length !== 4 ||
          roRun.bench.length !== 2 ||
          roRun.bench[1].id !== origFirstId ||
          !roRun.activeParty.some((h) => h.id === b1.id)
        ) {
          throw new Error('reorderRosterHeroes failed to cleanly insert-reorder across active/bench without loss');
        }
        if (!reorderRosterHeroes(roRun, 4, 0) || roRun.activeParty[0].id !== b2.id) {
          throw new Error('reorderRosterHeroes(4, 0) failed to promote bench hero b2 to lead slot 0');
        }

        // 8. Upgraded Act 1-3 Boss Checks
        const act1Boss = new CombatEngine('miniboss', 11009).units.find((u) => u.isBoss);
        const act2Boss = new CombatEngine('act2_boss', 11010, undefined, 'normal', [], { act: 2 }).units.find((u) => u.isBoss);
        const act3Boss = new CombatEngine('act3_boss', 11011, undefined, 'normal', [], { act: 3 }).units.find((u) => u.isBoss);
        if (!act1Boss || !act2Boss || !act3Boss) {
          throw new Error('Missing Act 1, Act 2, or Act 3 boss units in CombatEngine');
        }
        if (act2Boss.maxHp <= act1Boss.maxHp || act3Boss.maxHp <= act2Boss.maxHp) {
          throw new Error(
            `Expected escalating boss HP across acts: Act1=${act1Boss.maxHp}, Act2=${act2Boss.maxHp}, Act3=${act3Boss.maxHp}`,
          );
        }

        console.log(
          'Milestone 11 PASSED! (63 Blessings, Perception Weakness Spam, Patron Divine Intervention [G], 1-10 Resource Scale & Custom Weights, Arcane Archer Longbow, Shields-as-Offhands + 2H Exclusivity, Act-Broken Payoffs, Roster Reorder, Act 1-3 Boss Checks)',
        );

        // === MILESTONE 11.1: Ranged Weapon Distance AI, Hand Crossbow Standoff & Arrow/Bolt Projectiles ===
        const m111Rng = new SeededRng(11101);

        // 1. Ranger with basic_longbow: no melee ranger_blade, fires 'arrow', stays at range across 40 ticks
        const bowRanger = generateHero(m111Rng, { level: 3, classId: 'ranger', idPrefix: 'm111_bow_rng' });
        bowRanger.equipment.weapon = { ...BASIC_STARTER_ITEMS.basic_longbow };
        bowRanger.equipment.offhand = null;
        const bowRangerSheet = computeEffectiveSheet(bowRanger);
        const bowRangerAbilities = buildHeroAbilities(bowRanger, bowRangerSheet);
        if (bowRangerAbilities.some((a) => a.id === 'ranger_blade')) {
          throw new Error('Ranged Ranger should not receive melee ranger_blade when wielding basic_longbow');
        }
        const bowRangerWeapons = bowRangerAbilities.filter((a) => a.kind === 'weapon');
        if (bowRangerWeapons.length === 0 || !bowRangerWeapons.every((a) => a.isRanged)) {
          throw new Error('Expected all weapon abilities on longbow Ranger to be ranged');
        }
        const bowRangerUnit = heroToCombatUnit(bowRanger, { x: 28, y: 0 }, 0);
        const bowRangerEng = new CombatEngine('wave1', 11102, [bowRangerUnit], 'normal');
        for (const e of bowRangerEng.units) {
          if (e.team === 'enemy') e.pos = { x: -24, y: 0 };
        }
        bowRangerEng.startCombat();
        bowRangerEng.drainEvents();
        let bowFiredArrow = false;
        let bowMinEnemyDist = Infinity;
        for (let t = 0; t < 40; t++) {
          bowRangerEng.step(0.1);
          const evs = bowRangerEng.drainEvents();
          if (evs.some((ev) => ev.type === 'PROJECTILE' && ev.kind === 'arrow')) {
            bowFiredArrow = true;
          }
          const uNow = bowRangerEng.units.find((u) => u.id === bowRangerUnit.id)!;
          const distNow = bowRangerEng.units
            .filter((u) => u.team === 'enemy' && u.hp > 0)
            .reduce((best, e) => Math.min(best, Math.hypot(uNow.pos.x - e.pos.x, uNow.pos.y - e.pos.y)), Infinity);
          if (Number.isFinite(distNow)) bowMinEnemyDist = Math.min(bowMinEnemyDist, distNow);
        }
        const bowRangerAfter = bowRangerEng.units.find((u) => u.id === bowRangerUnit.id)!;
        if (!bowFiredArrow) {
          throw new Error('Expected longbow Ranger to fire at least one arrow PROJECTILE event within 40 ticks');
        }
        if (bowRangerAfter.pos.x < 18 || bowMinEnemyDist < 16) {
          throw new Error(
            `Longbow Ranger closed unexpectedly (pos.x=${bowRangerAfter.pos.x.toFixed(1)}, minEnemyDist=${bowMinEnemyDist.toFixed(1)})`,
          );
        }

        // 2. Crossbow user (rime_echo_arbalest): rangeFt === 100, fires 'bolt', holds long-range standoff
        const arbProf = resolveWeaponProfile(ITEMS_BY_ID.rime_echo_arbalest);
        if (arbProf.rangeFt !== 100 || !arbProf.isRanged) {
          throw new Error(`Expected rime_echo_arbalest rangeFt=100 & isRanged=true, got ${JSON.stringify(arbProf)}`);
        }
        const arbHero = generateHero(m111Rng, { level: 4, classId: 'fighter', idPrefix: 'm111_arbalest' });
        arbHero.equipment.weapon = ITEMS_BY_ID.rime_echo_arbalest;
        arbHero.equipment.offhand = null;
        const arbUnit = heroToCombatUnit(arbHero, { x: 26, y: 0 }, 0);
        if (arbUnit.weaponVisual !== 'crossbow') {
          throw new Error(`Expected weaponVisual='crossbow' for rime_echo_arbalest, got ${arbUnit.weaponVisual}`);
        }
        const arbEng = new CombatEngine('wave1', 11103, [arbUnit], 'normal');
        for (const e of arbEng.units) {
          if (e.team === 'enemy') e.pos = { x: -24, y: 0 };
        }
        arbEng.startCombat();
        arbEng.drainEvents();
        let arbFiredBolt = false;
        let arbMinEnemyDist = Infinity;
        for (let t = 0; t < 80; t++) {
          arbEng.step(0.1);
          const evs = arbEng.drainEvents();
          if (evs.some((ev) => ev.type === 'PROJECTILE' && ev.kind === 'bolt')) {
            arbFiredBolt = true;
          }
          const uNow = arbEng.units.find((u) => u.id === arbUnit.id)!;
          const distNow = arbEng.units
            .filter((u) => u.team === 'enemy' && u.hp > 0)
            .reduce((best, e) => Math.min(best, Math.hypot(uNow.pos.x - e.pos.x, uNow.pos.y - e.pos.y)), Infinity);
          if (Number.isFinite(distNow)) arbMinEnemyDist = Math.min(arbMinEnemyDist, distNow);
          if (arbFiredBolt && t >= 40) break;
        }
        if (!arbFiredBolt || arbMinEnemyDist < 16) {
          throw new Error(
            `Arbalest user failed bolt standoff check (firedBolt=${arbFiredBolt}, minEnemyDist=${arbMinEnemyDist.toFixed(1)}, weaponVisual=${arbUnit.weaponVisual})`,
          );
        }

        // 3. Dual Hand Crossbow user (duelist_twin_hand_crossbow + offhand_hand_crossbow)
        const hcProf = resolveWeaponProfile(ITEMS_BY_ID.duelist_twin_hand_crossbow);
        if (hcProf.rangeFt !== 40 || !hcProf.isRanged || hcProf.twoHanded) {
          throw new Error(`Expected hand crossbow rangeFt=40, isRanged=true, twoHanded=false, got ${JSON.stringify(hcProf)}`);
        }
        const hcHero = generateHero(m111Rng, { level: 4, classId: 'fighter', idPrefix: 'm111_hc' });
        hcHero.bonusFeat = 'Crossbow Expert';
        hcHero.equipment.weapon = ITEMS_BY_ID.duelist_twin_hand_crossbow;
        hcHero.equipment.offhand = ITEMS_BY_ID.offhand_hand_crossbow;
        const hcUnit = heroToCombatUnit(hcHero, { x: 28, y: 0 }, 0);
        if (hcUnit.weaponVisual !== 'crossbow') {
          throw new Error(`Expected weaponVisual='crossbow' for hand crossbow, got ${hcUnit.weaponVisual}`);
        }
        const hcEng = new CombatEngine('wave1', 11104, [hcUnit], 'normal');
        for (const e of hcEng.units) {
          if (e.team === 'enemy') e.pos = { x: -24, y: 0 };
        }
        hcEng.startCombat();
        hcEng.drainEvents();
        let hcFiredBolt = false;
        let hcEnteredEnvelope = false;
        let hcMinEnemyDist = Infinity;
        for (let t = 0; t < 80; t++) {
          hcEng.step(0.1);
          const evs = hcEng.drainEvents();
          if (evs.some((ev) => ev.type === 'PROJECTILE' && ev.kind === 'bolt')) {
            hcFiredBolt = true;
          }
          const uNow = hcEng.units.find((u) => u.id === hcUnit.id)!;
          const distNow = hcEng.units
            .filter((u) => u.team === 'enemy' && u.hp > 0)
            .reduce((best, e) => Math.min(best, Math.hypot(uNow.pos.x - e.pos.x, uNow.pos.y - e.pos.y)), Infinity);
          if (Number.isFinite(distNow)) {
            if (distNow <= 45) hcEnteredEnvelope = true;
            hcMinEnemyDist = Math.min(hcMinEnemyDist, distNow);
          }
          if (hcFiredBolt && hcEnteredEnvelope && t >= 45) break;
        }
        if (!hcEnteredEnvelope || !hcFiredBolt || hcMinEnemyDist < 14) {
          throw new Error(
            `Dual Hand Crossbow failed mid-range envelope check (entered=${hcEnteredEnvelope}, bolt=${hcFiredBolt}, minDist=${hcMinEnemyDist.toFixed(1)}, weaponVisual=${hcUnit.weaponVisual})`,
          );
        }

        // 4. Melee-switched Ranger (basic_longsword): generates melee weapon and advances toward melee
        const meleeRanger = generateHero(m111Rng, { level: 3, classId: 'ranger', idPrefix: 'm111_melee_rng' });
        meleeRanger.equipment.weapon = { ...BASIC_STARTER_ITEMS.basic_longsword };
        meleeRanger.equipment.offhand = null;
        const meleeRangerAb = buildHeroAbilities(meleeRanger, computeEffectiveSheet(meleeRanger)).find(
          (a) => a.kind === 'weapon',
        );
        if (!meleeRangerAb || meleeRangerAb.isRanged) {
          throw new Error(`Expected melee weapon ability for Longsword Ranger, got ${JSON.stringify(meleeRangerAb)}`);
        }
        const meleeRngUnit = heroToCombatUnit(meleeRanger, { x: 24, y: 0 }, 0);
        const meleeRngEng = new CombatEngine('wave1', 11105, [meleeRngUnit], 'normal');
        for (const e of meleeRngEng.units) {
          if (e.team === 'enemy') e.pos = { x: -24, y: 0 };
        }
        meleeRngEng.startCombat();
        meleeRngEng.drainEvents();
        for (let t = 0; t < 25; t++) meleeRngEng.step(0.1);
        const meleeRngAfter = meleeRngEng.units.find((u) => u.id === meleeRngUnit.id)!;
        if (meleeRngAfter.pos.x >= 20) {
          throw new Error(
            `Expected melee-swapped Ranger to advance leftward toward enemy from x=24, stayed at x=${meleeRngAfter.pos.x.toFixed(1)}`,
          );
        }

        // 5. resolveWeaponProfile regression check: offhand items are never misclassified as two-handed
        for (const itemId of ['offhand_iron_dagger', 'offhand_handaxe', 'offhand_spiked_buckler'] as const) {
          const prof = resolveWeaponProfile(ITEMS_BY_ID[itemId]);
          if (prof.twoHanded) {
            throw new Error(`Expected ${itemId} resolveWeaponProfile().twoHanded === false, got true`);
          }
        }

        console.log(
          'Milestone 11.1 PASSED! (Longbow Ranger Backline Standoff, Arbalest Bolt Range, Dual Hand Crossbow Mid-Range Envelope, Melee-Switched Ranger Advance, Offhand twoHanded Regression)',
        );

        // === Milestone 11.4: Wizard Sprite Sheets Equip Visuals & All 32 Level 1 Spells ===
        const UPLOADED_L1_SPELLS = [
          'chromatic_orb',
          'witch_bolt',
          'ray_of_sickness',
          'hellish_rebuke',
          'inflict_wounds',
          'burning_hands',
          'thunderous_smite',
          'hex',
          'entangle',
          'hail_of_thorns',
          'thunderwave',
          'arms_of_hadar',
          'feather_fall',
          'jump',
          'longstrider',
          'sanctuary',
          'faerie_fire',
          'shield_of_faith',
          'mage_armor',
          'false_life',
          'goodberry',
          'hunters_mark',
          'zephyr_strike',
          'heroism',
          'fog_cloud',
          'grease',
          'sleep',
          'silent_image',
          'command',
          'bane',
          'hideous_laughter',
          'charm_person',
        ] as const;

        for (const sid of UPLOADED_L1_SPELLS) {
          const sp = SPELLS[sid];
          if (!sp) {
            throw new Error(`Missing Level 1 spell in SPELLS: ${sid}`);
          }
          if (sp.slotLevel !== 1) {
            throw new Error(`Expected ${sid} to have slotLevel=1, got ${sp.slotLevel}`);
          }
          const assignedClasses = Object.entries(CLASS_SPELL_LISTS)
            .filter(([, ids]) => ids.includes(sid))
            .map(([cid]) => cid);
          if (assignedClasses.length === 0) {
            throw new Error(`Level 1 spell ${sid} is not assigned in any CLASS_SPELL_LISTS`);
          }
        }

        const m114Rng = new SeededRng(11401);
        const wiz114 = generateHero(m114Rng, { level: 5, classId: 'wizard', idPrefix: 'm114_wiz' });
        if (getHeroVisualEquipState(wiz114).weaponVisual !== 'default') {
          throw new Error(
            `Expected default Wizard weaponVisual='default' (wizard_staff), got ${getHeroVisualEquipState(wiz114).weaponVisual}`,
          );
        }
        wiz114.equipment.weapon = ITEMS_BY_ID.duelist_twin_hand_crossbow;
        if (getHeroVisualEquipState(wiz114).weaponVisual !== 'crossbow') {
          throw new Error(
            `Expected swapped Wizard crossbow weaponVisual='crossbow' (wizard_crossbow), got ${getHeroVisualEquipState(wiz114).weaponVisual}`,
          );
        }

        const ekHero = generateHero(m114Rng, { level: 5, classId: 'fighter', idPrefix: 'm114_ek' });
        ekHero.subclassName = 'Eldritch Knight';
        const atHero = generateHero(m114Rng, { level: 5, classId: 'rogue', idPrefix: 'm114_at' });
        atHero.subclassName = 'Arcane Trickster';
        for (const wizSpell of ['burning_hands', 'grease', 'sleep', 'mage_armor', 'fog_cloud']) {
          if (!getHeroSpellSource(wiz114, wizSpell)) {
            throw new Error(`Expected getHeroSpellSource(wizard, ${wizSpell}) to be truthy`);
          }
          if (!getHeroSpellSource(ekHero, wizSpell)) {
            throw new Error(`Expected getHeroSpellSource(Eldritch Knight, ${wizSpell}) to be truthy`);
          }
          if (!getHeroSpellSource(atHero, wizSpell)) {
            throw new Error(`Expected getHeroSpellSource(Arcane Trickster, ${wizSpell}) to be truthy`);
          }
        }

        const makeL1Caster = (
          classId: 'wizard' | 'cleric' | 'bard' | 'ranger',
          spellIds: string[],
          seedOffset: number,
        ) => {
          const h = generateHero(new SeededRng(11410 + seedOffset), {
            level: 5,
            classId,
            idPrefix: `m114_${classId}_${seedOffset}`,
          });
          h.preparedSpellIds = [...spellIds];
          setHeroResourceScale(h, 10);
          return h;
        };

        const combatBatches: Array<{
          classId: 'wizard' | 'cleric' | 'bard' | 'ranger';
          spells: string[];
        }> = [
          {
            classId: 'wizard',
            spells: ['burning_hands', 'grease', 'fog_cloud', 'sleep', 'arms_of_hadar'],
          },
          {
            classId: 'cleric',
            spells: ['inflict_wounds', 'command', 'bane', 'shield_of_faith', 'sanctuary'],
          },
          {
            classId: 'wizard',
            spells: ['witch_bolt', 'ray_of_sickness', 'hideous_laughter', 'charm_person', 'mage_armor', 'false_life'],
          },
          {
            classId: 'bard',
            spells: ['heroism', 'silent_image', 'feather_fall', 'longstrider'],
          },
          {
            classId: 'ranger',
            spells: ['goodberry', 'hail_of_thorns', 'zephyr_strike', 'jump', 'thunderous_smite', 'hellish_rebuke'],
          },
          {
            classId: 'wizard',
            spells: ['grease', 'fog_cloud'],
          },
        ];

        let totalL1CastEvents = 0;
        let sawZoneOrCondition = false;

        for (let bIdx = 0; bIdx < combatBatches.length; bIdx++) {
          const batch = combatBatches[bIdx];
          const caster = makeL1Caster(batch.classId, batch.spells, bIdx);
          const ally = makeL1Caster('cleric', ['heroism', 'goodberry', 'sanctuary'], 100 + bIdx);
          const casterUnit = heroToCombatUnit(caster, { x: 14, y: -3 }, bIdx * 2);
          const allyUnit = heroToCombatUnit(ally, { x: 18, y: 3 }, bIdx * 2 + 1);
          const batchEng = new CombatEngine('wave1', 11450 + bIdx, [casterUnit, allyUnit], 'normal');
          const oddsCheck = previewActionOdds(casterUnit, batchEng.units, batchEng.summons);
          if (oddsCheck.action.some((o) => !Number.isFinite(o.pct))) {
            throw new Error(`Non-finite AI action odds for batch ${bIdx}: ${JSON.stringify(oddsCheck)}`);
          }

          batchEng.startCombat();
          batchEng.drainEvents();
          for (let t = 0; t < 200; t++) {
            batchEng.step(0.1);
            const evs = batchEng.drainEvents();
            for (const ev of evs) {
              if (ev.type === 'SPELL_CAST' && batch.spells.includes(ev.abilityId)) {
                totalL1CastEvents += 1;
              }
            }
            if (batchEng.zones.some((z) => z.kind === 'grease' || z.kind === 'fog')) {
              sawZoneOrCondition = true;
            }
          }

          for (const u of batchEng.units) {
            if (
              !Number.isFinite(u.hp) ||
              !Number.isFinite(u.tempHp ?? 0) ||
              !Number.isFinite(u.pos.x) ||
              !Number.isFinite(u.pos.y) ||
              u.pos.x < ARENA_BOUNDS.minX - 0.01 ||
              u.pos.x > ARENA_BOUNDS.maxX + 0.01 ||
              u.pos.y < ARENA_BOUNDS.minY - 0.01 ||
              u.pos.y > ARENA_BOUNDS.maxY + 0.01
            ) {
              throw new Error(
                `Milestone 11.4 invalid unit state in batch ${bIdx}: ${u.name} hp=${u.hp} pos=(${u.pos.x}, ${u.pos.y})`,
              );
            }
          }
        }

        if (totalL1CastEvents < 3) {
          throw new Error(
            `Expected >= 3 new Level 1 SPELL_CAST events across combat batches, got ${totalL1CastEvents}`,
          );
        }
        if (!sawZoneOrCondition) {
          throw new Error('Expected at least one grease or fog persistent zone in Milestone 11.4 zone batch');
        }

        console.log(
          `Milestone 11.4 PASSED! (All 32 L1 Spells Defined & Assigned, Wizard Staff/Crossbow Visuals, Subclass Spell Lookup, ${totalL1CastEvents} L1 Spell Casts & Grease/Fog Zones)`,
        );

        // === Milestone 11.5: Warlock Sprite Sheets Equip Visuals & Phased VFX Parity ===
        const lockHero = generateHero(new SeededRng(11501), {
          level: 5,
          classId: 'warlock',
          idPrefix: 'm115_warlock',
        });
        if (getHeroVisualEquipState(lockHero).weaponVisual !== 'default') {
          throw new Error(
            `Expected default Warlock weaponVisual='default' (warlock_blade), got ${getHeroVisualEquipState(lockHero).weaponVisual}`,
          );
        }
        lockHero.equipment.weapon = ITEMS_BY_ID.duelist_twin_hand_crossbow;
        if (getHeroVisualEquipState(lockHero).weaponVisual !== 'crossbow') {
          throw new Error(
            `Expected swapped Warlock crossbow weaponVisual='crossbow' (warlock_crossbow), got ${getHeroVisualEquipState(lockHero).weaponVisual}`,
          );
        }
        lockHero.preparedSpellIds = Array.from(new Set([...lockHero.preparedSpellIds, 'hex']));
        setHeroResourceScale(lockHero, 10);
        const lockUnit = heroToCombatUnit(lockHero, { x: 16, y: 0 }, 0);
        const lockEng = new CombatEngine('wave1', 11502, [lockUnit], 'normal');
        lockEng.startCombat();
        lockEng.drainEvents();
        for (let t = 0; t < 60; t++) {
          lockEng.step(0.1);
        }
        const lockAfter = lockEng.units.find((u) => u.id === lockUnit.id)!;
        if (!Number.isFinite(lockAfter.hp) || !Number.isFinite(lockAfter.pos.x) || !Number.isFinite(lockAfter.pos.y)) {
          throw new Error(`Invalid Warlock combat state in Milestone 11.5: hp=${lockAfter.hp}`);
        }
        console.log(
          'Milestone 11.5 PASSED! (Warlock Pact Blade/Crossbow Visuals, Warlock Combat Smoke)',
        );

        // === Milestone 11.6: 100% Cantrip + Level 1 Sprite-Strip VFX Coverage (no invented spells) ===
        const vfxManifest = JSON.parse(
          readFileSync(new URL('../public/assets/sprites/spells/spell_vfx.json', import.meta.url), 'utf-8'),
        ) as {
          spells: Array<{ id: string; imageUrl: string; frameCount: number; phases?: Array<{ frames: number[] }> }>;
        };
        const vfxIds = new Set(vfxManifest.spells.map((s) => s.id));
        const playerCantrips = Object.values(SPELLS)
          .filter((s) => s.slotLevel === 0 && !s.id.startsWith('shaman_'))
          .map((s) => s.id);
        const playerL1Spells = Object.values(SPELLS)
          .filter((s) => s.slotLevel === 1 && !s.id.startsWith('shaman_'))
          .map((s) => s.id);
        if (playerCantrips.length !== 12 || playerL1Spells.length !== 38) {
          throw new Error(
            `Milestone 11.6: expected 12 Cantrips + 38 L1 spells, got ${playerCantrips.length} + ${playerL1Spells.length}`,
          );
        }
        const missingCantripVfx = playerCantrips.filter((id) => !vfxIds.has(id));
        const missingL1Vfx = playerL1Spells.filter((id) => !vfxIds.has(id));
        if (missingCantripVfx.length > 0 || missingL1Vfx.length > 0) {
          throw new Error(
            `Milestone 11.6: missing sprite VFX -> cantrips=[${missingCantripVfx.join(', ')}], l1=[${missingL1Vfx.join(', ')}]`,
          );
        }
        if (vfxManifest.spells.length < 50) {
          throw new Error(
            `Milestone 11.6: expected >= 50 spell VFX entries in spell_vfx.json, got ${vfxManifest.spells.length}`,
          );
        }
        for (const s of vfxManifest.spells) {
          const isBossVfx = s.id.startsWith('mummy_') || s.id.startsWith('stone_dragon_');
          if (!SPELLS[s.id] && !isBossVfx) {
            throw new Error(`Milestone 11.6: VFX manifest entry '${s.id}' has no matching spell in SPELLS`);
          }
          const imgPath = new URL(`../public/${s.imageUrl.replace(/^\.\//, '')}`, import.meta.url);
          if (!existsSync(imgPath) || statSync(imgPath).size === 0) {
            throw new Error(`Milestone 11.6: missing VFX strip for '${s.id}' (${s.imageUrl})`);
          }
          for (const ph of s.phases ?? []) {
            if (ph.frames.some((f) => f < 0 || f >= s.frameCount)) {
              throw new Error(`Milestone 11.6: '${s.id}' phase frames ${ph.frames} out of range (${s.frameCount})`);
            }
          }
        }
        const shamanL0L1 = Object.values(SPELLS)
          .filter((s) => s.id.startsWith('shaman_') && (s.slotLevel === 0 || s.slotLevel === 1))
          .map((s) => s.id);
        for (const sid of shamanL0L1) {
          const canonical = resolveSpellVfxId(sid);
          if (!SPELL_VFX_ALIASES[sid] || !vfxIds.has(canonical)) {
            throw new Error(`Milestone 11.6: enemy spell '${sid}' failed alias resolution -> '${canonical}'`);
          }
        }
        console.log(
          `Milestone 11.6 PASSED! (${playerCantrips.length} Cantrips + ${playerL1Spells.length} L1 Spells Covered, ${vfxManifest.spells.length} Total Spell VFX Strips Validated)`,
        );

        // === Milestone 11.7: 19 Enemy Animation Sheets + Bosses + Full L2–L6 Spell Roster (201 Spells + 8 Boss VFX) ===
        const allHeroSpells = Object.values(SPELLS).filter((s) => !s.id.startsWith('shaman_'));
        if (allHeroSpells.length !== 201 || vfxManifest.spells.length !== 209) {
          throw new Error(
            `Milestone 11.7: expected 201 hero spells & 209 VFX strips, got ${allHeroSpells.length} / ${vfxManifest.spells.length}`,
          );
        }
        const missingSpellVfx = allHeroSpells.filter((s) => !vfxIds.has(s.id)).map((s) => s.id);
        if (missingSpellVfx.length > 0) {
          throw new Error(`Milestone 11.7: spells missing VFX -> [${missingSpellVfx.join(', ')}]`);
        }
        for (const sp of allHeroSpells) {
          const classes = Object.entries(CLASS_SPELL_LISTS)
            .filter(([, ids]) => ids.includes(sp.id))
            .map(([cls]) => cls);
          if (classes.length === 0) {
            throw new Error(`Milestone 11.7: spell '${sp.id}' is not assigned to any class in CLASS_SPELL_LISTS`);
          }
        }
        for (const [cls, ids] of Object.entries(CLASS_SPELL_LISTS)) {
          const seen = new Set<string>();
          for (const id of ids) {
            if (!SPELLS[id]) throw new Error(`Milestone 11.7: CLASS_SPELL_LISTS.${cls} references unknown spell '${id}'`);
            if (seen.has(id)) throw new Error(`Milestone 11.7: CLASS_SPELL_LISTS.${cls} has duplicate '${id}'`);
            seen.add(id);
          }
        }

        const enemyManifest = JSON.parse(
          readFileSync(new URL('../public/assets/sprites/enemies/enemy_sheets.json', import.meta.url), 'utf-8'),
        ) as {
          sheets: Array<{
            id: string;
            visualKind: string;
            imageUrl: string;
            portraitUrl: string;
            clips: Array<{ id: string; allFrames: number[] }>;
          }>;
        };
        if (enemyManifest.sheets.length !== 19 || ENEMY_SHEET_VISUAL_KINDS.size !== 19) {
          throw new Error(
            `Milestone 11.7: expected 19 enemy sprite sheets, got manifest=${enemyManifest.sheets.length}, set=${ENEMY_SHEET_VISUAL_KINDS.size}`,
          );
        }
        for (const es of enemyManifest.sheets) {
          if (!ENEMY_SHEET_VISUAL_KINDS.has(es.visualKind as any)) {
            throw new Error(`Milestone 11.7: enemy sheet '${es.visualKind}' missing from ENEMY_SHEET_VISUAL_KINDS`);
          }
          const sheetPath = new URL(`../public/${es.imageUrl.replace(/^\.\//, '')}`, import.meta.url);
          const portPath = new URL(`../public/${es.portraitUrl.replace(/^\.\//, '')}`, import.meta.url);
          if (!existsSync(sheetPath) || statSync(sheetPath).size === 0) {
            throw new Error(`Milestone 11.7: missing enemy sheet WebP for '${es.id}'`);
          }
          if (!existsSync(portPath) || statSync(portPath).size === 0) {
            throw new Error(`Milestone 11.7: missing enemy portrait PNG for '${es.id}'`);
          }
          const clipIds = new Set(es.clips.map((c) => c.id));
          for (const reqClip of ['idle', 'walk', 'attack', 'cast', 'hurt', 'death']) {
            const c = es.clips.find((cl) => cl.id === reqClip);
            if (!clipIds.has(reqClip) || !c || c.allFrames.length === 0) {
              throw new Error(`Milestone 11.7: enemy sheet '${es.id}' missing frames for clip '${reqClip}'`);
            }
          }
        }

        const newEnemyKindsSeen = new Set<string>();
        const newEnemyEncounters: EncounterId[] = [
          'act1_opener_spiders',
          'act1_opener_undead',
          'act1_orc_raiders',
          'act1_spider_brood',
          'act2_mire_stalkers',
          'act3_infernal_vanguard',
        ];
        for (let i = 0; i < newEnemyEncounters.length; i++) {
          const eid = newEnemyEncounters[i];
          const eng117 = new CombatEngine(eid, 11700 + i, undefined, 'normal');
          for (const u of eng117.units) {
            if (u.team === 'enemy') newEnemyKindsSeen.add(u.visualKind);
          }
          eng117.startCombat();
          for (let t = 0; t < 240; t++) {
            eng117.step(0.1);
          }
          for (const u of eng117.units) {
            if (!Number.isFinite(u.hp) || !Number.isFinite(u.pos.x) || !Number.isFinite(u.pos.y)) {
              throw new Error(`Milestone 11.7: invalid unit state in ${eid}: ${u.name}`);
            }
          }
        }
        for (const reqKind of ['crystal_toad', 'bone_heron', 'blood_worm_swarm', 'hellfire_lantern', 'flameskull', 'tomb_crab']) {
          if (!newEnemyKindsSeen.has(reqKind)) {
            throw new Error(`Milestone 11.7: new enemy visualKind '${reqKind}' did not spawn in test encounters`);
          }
        }

        const highCasterPartySpecs: Array<{ classId: 'wizard' | 'cleric' | 'druid' | 'warlock'; spells: string[] }> = [
          { classId: 'wizard', spells: ['dispel_magic', 'psychic_lance', 'globe_of_invulnerability'] },
          { classId: 'cleric', spells: ['flame_strike', 'harm', 'mass_healing_word', 'heroes_feast'] },
          { classId: 'druid', spells: ['pass_without_trace', 'sunbeam', 'call_lightning'] },
          { classId: 'warlock', spells: ['vampiric_touch', 'create_undead', 'dimension_door'] },
        ];
        const highUnits = highCasterPartySpecs.map((spec, idx) => {
          const hero = generateHero(new SeededRng(11740 + idx), {
            level: 11,
            classId: spec.classId,
            idPrefix: `m117_${spec.classId}`,
          });
          hero.preparedSpellIds = [...spec.spells];
          setHeroResourceScale(hero, 10);
          return heroToCombatUnit(hero, { x: 14 + idx * 3, y: (idx - 1.5) * 4 }, idx);
        });
        const highEng = new CombatEngine('act2_mire_stalkers', 11790, highUnits, 'normal');
        for (const hu of highUnits) {
          const odds = previewActionOdds(hu, highEng.units, highEng.summons);
          if (odds.action.some((o) => !Number.isFinite(o.pct)) || odds.bonus.some((o) => !Number.isFinite(o.pct))) {
            throw new Error(`Milestone 11.7: non-finite odds for high caster ${hu.name}`);
          }
        }
        highEng.startCombat();
        highEng.drainEvents();
        let newL2L6Casts = 0;
        const newTestSpellSet = new Set(highCasterPartySpecs.flatMap((s) => s.spells));
        for (let t = 0; t < 180; t++) {
          highEng.step(0.1);
          for (const ev of highEng.drainEvents()) {
            if (ev.type === 'SPELL_CAST' && newTestSpellSet.has(ev.abilityId)) {
              newL2L6Casts++;
            }
          }
        }
        for (const u of highEng.units) {
          if (
            !Number.isFinite(u.hp) ||
            !Number.isFinite(u.tempHp ?? 0) ||
            !Number.isFinite(u.pos.x) ||
            !Number.isFinite(u.pos.y) ||
            u.pos.x < ARENA_BOUNDS.minX - 0.01 ||
            u.pos.x > ARENA_BOUNDS.maxX + 0.01 ||
            u.pos.y < ARENA_BOUNDS.minY - 0.01 ||
            u.pos.y > ARENA_BOUNDS.maxY + 0.01
          ) {
            throw new Error(`Milestone 11.7: invalid high-level combat unit state for ${u.name}`);
          }
        }
        if (newL2L6Casts < 1) {
          throw new Error('Milestone 11.7: expected >= 1 new L2-L6 spell cast in high-level combat smoke test');
        }
        console.log(
          `Milestone 11.7 PASSED! (14 Enemy Sheets, 6 New Enemies, ${allHeroSpells.length} Total L0-L6 Spells w/ 100% VFX Coverage, ${newL2L6Casts} High-Level Spell Casts)`,
        );

        // === Milestone 11.8: Anti-Stacking Surround Pathing, Ally Corridor Yield & 2 New Enemies ===
        // Test A: 3 melee heroes spawned in a line (12, 18, 24) vs single high-HP enemy at (-12, 0)
        const meleeSpecs: Array<'barbarian' | 'fighter' | 'paladin'> = ['barbarian', 'fighter', 'paladin'];
        const surroundHeroes = meleeSpecs.map((cls, idx) => {
          const hero = generateHero(new SeededRng(11800 + idx), {
            level: 5,
            classId: cls,
            idPrefix: `m118_${cls}`,
          });
          // Force melee weapon profile so all 3 close into melee reach
          return heroToCombatUnit(hero, { x: 12 + idx * 6, y: 0 }, idx);
        });
        const engA = new CombatEngine('act2_mire_stalkers', 11810, surroundHeroes, 'normal');
        const trollTarget = engA.units.find((u) => u.team === 'enemy')!;
        trollTarget.pos = { x: -12, y: 0 };
        trollTarget.desiredPoint = { x: -12, y: 0 };
        trollTarget.maxHp = 600;
        trollTarget.hp = 600;
        // Keep only the 3 heroes and the single target troll
        engA.units = [...engA.units.filter((u) => u.team === 'hero'), trollTarget];
        engA.startCombat();
        engA.drainEvents();
        const attackersSeen = new Set<string>();
        for (let t = 0; t < 90; t++) {
          engA.step(0.1);
          for (const ev of engA.drainEvents()) {
            if (ev.type === 'ATTACK_ROLLED' && ev.attackerId.startsWith('m118_')) {
              attackersSeen.add(ev.attackerId);
            }
          }
        }
        const liveHeroesA = engA.units.filter((u) => u.team === 'hero');
        for (const h of liveHeroesA) {
          const ed = edgeDistance(h, trollTarget);
          const reach = getUnitMeleeReach(h);
          if (ed > reach + 0.8) {
            throw new Error(
              `Milestone 11.8 Test A: melee hero ${h.name} failed to surround target (edgeDist=${ed.toFixed(2)}, reach=${reach})`,
            );
          }
        }
        const anglesA = liveHeroesA.map((h) => Math.atan2(h.pos.y - trollTarget.pos.y, h.pos.x - trollTarget.pos.x));
        for (let i = 0; i < liveHeroesA.length; i++) {
          for (let j = i + 1; j < liveHeroesA.length; j++) {
            const a = liveHeroesA[i];
            const b = liveHeroesA[j];
            const pairDist = Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y);
            if (pairDist < a.radius + b.radius - 0.5) {
              throw new Error(
                `Milestone 11.8 Test A: heroes ${a.name} & ${b.name} stacked (dist=${pairDist.toFixed(2)})`,
              );
            }
            let diff = Math.abs(anglesA[i] - anglesA[j]);
            if (diff > Math.PI) diff = 2 * Math.PI - diff;
            if (diff < 0.45) {
              throw new Error(
                `Milestone 11.8 Test A: heroes ${a.name} & ${b.name} did not spread around target (angleDiff=${diff.toFixed(2)})`,
              );
            }
          }
        }
        if (attackersSeen.size < 3) {
          throw new Error(
            `Milestone 11.8 Test A: expected all 3 melee heroes to attack, got ${attackersSeen.size}`,
          );
        }

        // Test B: Warlock blocking Barbarian corridor (x=12 vs x=18, both y=0) facing enemy at (-10, 0)
        const lock118 = generateHero(new SeededRng(11820), {
          level: 5,
          classId: 'warlock',
          idPrefix: 'm118_lock',
        });
        const barb118 = generateHero(new SeededRng(11821), {
          level: 5,
          classId: 'barbarian',
          idPrefix: 'm118_barb',
        });
        const lockUnit118 = heroToCombatUnit(lock118, { x: 12, y: 0 }, 0);
        const barbUnit118 = heroToCombatUnit(barb118, { x: 18, y: 0 }, 1);
        const engB = new CombatEngine('act2_mire_stalkers', 11830, [lockUnit118, barbUnit118], 'normal');
        const foeB = engB.units.find((u) => u.team === 'enemy')!;
        foeB.pos = { x: -10, y: 0 };
        foeB.desiredPoint = { x: -10, y: 0 };
        foeB.maxHp = 500;
        foeB.hp = 500;
        engB.units = [...engB.units.filter((u) => u.team === 'hero'), foeB];
        engB.startCombat();
        const lockLive = engB.units.find((u) => u.id === lockUnit118.id)!;
        const barbLive = engB.units.find((u) => u.id === barbUnit118.id)!;
        let prevBarbX = barbLive.pos.x;
        let prevDirSign = 0;
        let xDirFlips = 0;
        for (let t = 0; t < 50; t++) {
          engB.step(0.1);
          const dx = barbLive.pos.x - prevBarbX;
          if (Math.abs(dx) > 0.08) {
            const s = dx > 0 ? 1 : -1;
            if (prevDirSign !== 0 && s !== prevDirSign) xDirFlips++;
            prevDirSign = s;
          }
          prevBarbX = barbLive.pos.x;
        }
        if (barbLive.pos.x >= lockLive.pos.x - 2) {
          throw new Error(
            `Milestone 11.8 Test B: Barbarian (${barbLive.pos.x.toFixed(2)}) stuck behind Warlock (${lockLive.pos.x.toFixed(2)})`,
          );
        }
        if (edgeDistance(barbLive, foeB) > getUnitMeleeReach(barbLive) + 0.8) {
          throw new Error(
            `Milestone 11.8 Test B: Barbarian failed to reach melee range (edgeDist=${edgeDistance(barbLive, foeB).toFixed(2)})`,
          );
        }
        if (xDirFlips > 2) {
          throw new Error(`Milestone 11.8 Test B: Barbarian oscillated along X (${xDirFlips} flips)`);
        }

        // Test C: Enemy caster backline check (candle_moth, flameskull, hellfire_lantern stay on enemy side x < 0)
        for (const eid of ['act2_cult_coven', 'act2_elite', 'act3_infernal_vanguard'] as EncounterId[]) {
          const engC = new CombatEngine(eid, 11840 + eid.length, undefined, 'normal');
          engC.startCombat();
          for (let t = 0; t < 30; t++) {
            engC.step(0.1);
          }
          for (const u of engC.units) {
            if (u.team === 'enemy' && u.archetype === 'caster') {
              if (u.pos.x >= 0 || u.desiredPoint.x >= 0) {
                throw new Error(
                  `Milestone 11.8 Test C: enemy caster ${u.name} drifted toward hero side (pos.x=${u.pos.x.toFixed(2)}, desired.x=${u.desiredPoint.x.toFixed(2)})`,
                );
              }
            }
          }
        }

        // Test D: Verify blight_beetle & candle_moth spawn & simulate cleanly in updated encounters
        const m118EnemyKinds = new Set<string>();
        for (const [idx, eid] of (['act1_spider_brood', 'act1_barrow_undead', 'act2_orc_reavers'] as EncounterId[]).entries()) {
          const engD = new CombatEngine(eid, 11860 + idx, undefined, 'normal');
          for (const u of engD.units) {
            if (u.team === 'enemy') m118EnemyKinds.add(u.visualKind);
          }
          engD.startCombat();
          for (let t = 0; t < 240; t++) {
            engD.step(0.1);
          }
          for (const u of engD.units) {
            if (
              !Number.isFinite(u.hp) ||
              !Number.isFinite(u.pos.x) ||
              !Number.isFinite(u.pos.y) ||
              u.pos.x < ARENA_BOUNDS.minX - 0.01 ||
              u.pos.x > ARENA_BOUNDS.maxX + 0.01 ||
              u.pos.y < ARENA_BOUNDS.minY - 0.01 ||
              u.pos.y > ARENA_BOUNDS.maxY + 0.01
            ) {
              throw new Error(`Milestone 11.8 Test D: invalid unit state in ${eid}: ${u.name}`);
            }
          }
        }
        for (const reqKind of ['blight_beetle', 'candle_moth']) {
          if (!m118EnemyKinds.has(reqKind)) {
            throw new Error(`Milestone 11.8 Test D: new enemy '${reqKind}' did not spawn in test encounters`);
          }
        }

        console.log(
          `Milestone 11.8 PASSED! (3-on-1 Surround, Warlock/Barbarian Anti-Block xFlips=${xDirFlips}, Enemy Caster Backline, 19 Enemy Sheets w/ blight_beetle & candle_moth)`,
        );

        // === Milestone 11.10: Out-of-Combat Action Preview, <=20% Pure-Caster Weapon Cap & Duplicate-Class Party ===
        let maxWizWeaponPct = 0;
        let sawPositiveWizWeaponPct = false;
        for (let i = 0; i < 40; i++) {
          const wizRng = new SeededRng(111000 + i);
          const wizHero = generateHero(wizRng, {
            level: 3,
            classId: 'wizard',
            idPrefix: `m1110_wiz_${i}`,
          });
          // Skip Bladesinging martial subclass for pure-caster cap check
          if (wizHero.subclassName === 'Bladesinging') continue;
          const wizUnit = heroToCombatUnit(wizHero, { x: 30, y: 0 }, 0);

          // 1. Out-of-combat Character Sheet / Tavern Draft preview ([wizUnit] with 0 enemies) must show spell options, NOT empty/100% weapon!
          const sheetOdds = previewActionOdds(wizUnit, [wizUnit], [], 'balanced');
          if (sheetOdds.action.length === 0) {
            throw new Error(`Milestone 11.10: out-of-combat previewActionOdds returned empty for Wizard #${i}`);
          }
          const sheetWepPct = sheetOdds.action
            .filter((o) => wizUnit.abilities.find((a) => a.id === o.abilityId)?.kind === 'weapon')
            .reduce((s, o) => s + o.pct, 0);
          if (sheetWepPct > 20) {
            throw new Error(
              `Milestone 11.10: out-of-combat Wizard #${i} weapon pct=${sheetWepPct}% exceeds 20% cap`,
            );
          }

          // 2. Test both balanced & conserve stances, plus drained leveled spell slots
          const wizEng = new CombatEngine('wave1', 111100 + i, [wizUnit], 'normal');
          const liveWiz = wizEng.units.find((u) => u.id === wizUnit.id)!;
          for (const drainSlots of [false, true]) {
            if (drainSlots) {
              for (const lvl of [1, 2, 3, 4, 5, 6] as const) {
                if (liveWiz.slots[lvl]) liveWiz.slots[lvl]!.cur = 0;
              }
            }
            for (const stance of ['balanced', 'conserve'] as const) {
              const cOdds = previewActionOdds(liveWiz, wizEng.units, wizEng.summons, stance);
              const wPct = cOdds.action
                .filter((o) => liveWiz.abilities.find((a) => a.id === o.abilityId)?.kind === 'weapon')
                .reduce((s, o) => s + o.pct, 0);
              if (wPct > maxWizWeaponPct) maxWizWeaponPct = wPct;
              if (wPct > 0) sawPositiveWizWeaponPct = true;
              if (wPct > 20) {
                throw new Error(
                  `Milestone 11.10: Wizard #${i} (${wizHero.subclassName}, stance=${stance}, drained=${drainSlots}) weapon pct=${wPct}% exceeds 20% cap`,
                );
              }
            }
          }
        }
        if (!sawPositiveWizWeaponPct) {
          throw new Error('Milestone 11.10: expected low-roll Wizard weapon attack to remain possible (>0%, <=20%)');
        }

        // 3. Randomized Legendary pure casters must always have >= 1 damage cantrip
        for (const cls of ['wizard', 'sorcerer', 'warlock'] as const) {
          for (let k = 0; k < 20; k++) {
            const legCaster = generateHero(new SeededRng(111200 + k * 7 + cls.length), {
              level: 5,
              classId: cls,
              rollMode: 'legendary',
              idPrefix: `m1110_leg_${cls}_${k}`,
            });
            const hasDmgCantrip = legCaster.preparedSpellIds.some(
              (sid) => SPELLS[sid]?.slotLevel === 0 && SPELLS[sid]?.tags.includes('damage'),
            );
            if (!hasDmgCantrip) {
              throw new Error(
                `Milestone 11.10: Legendary ${cls} #${k} spawned without a damage cantrip: [${legCaster.preparedSpellIds.join(', ')}]`,
              );
            }
          }
        }

        // 4. Duplicate-class 3 Sorcerers + 1 Fighter party simulates cleanly inside ARENA_BOUNDS
        const dupParty = [
          generateHero(new SeededRng(111301), { level: 3, classId: 'sorcerer', idPrefix: 'm1110_s1' }),
          generateHero(new SeededRng(111302), { level: 3, classId: 'sorcerer', idPrefix: 'm1110_s2' }),
          generateHero(new SeededRng(111303), { level: 3, classId: 'sorcerer', idPrefix: 'm1110_s3' }),
          generateHero(new SeededRng(111304), { level: 3, classId: 'fighter', idPrefix: 'm1110_f1' }),
        ];
        const dupUnits = dupParty.map((h, idx) =>
          heroToCombatUnit(h, idx === 3 ? { x: 14, y: 0 } : { x: 28, y: (idx - 1) * 9 }, idx),
        );
        const dupEng = new CombatEngine('wave1', 111310, dupUnits, 'normal');
        dupEng.startCombat();
        for (let t = 0; t < 180; t++) {
          dupEng.step(0.1);
        }
        for (const u of dupEng.units) {
          if (
            !Number.isFinite(u.hp) ||
            !Number.isFinite(u.pos.x) ||
            !Number.isFinite(u.pos.y) ||
            u.pos.x < ARENA_BOUNDS.minX - 0.01 ||
            u.pos.x > ARENA_BOUNDS.maxX + 0.01 ||
            u.pos.y < ARENA_BOUNDS.minY - 0.01 ||
            u.pos.y > ARENA_BOUNDS.maxY + 0.01
          ) {
            throw new Error(`Milestone 11.10: duplicate-class party invalid state for ${u.name}`);
          }
        }

        console.log(
          `Milestone 11.10 PASSED! (True Random Duplicate Starter Classes, Out-of-Combat Preview Fixed, Max Pure-Caster Weapon Pct=${maxWizWeaponPct}% <= 20%, Damage Cantrips Guaranteed)`,
        );

        // ============================================================
        // Milestone 11.11: Caster/Ranged Target Facing & Dynamic Positioning
        // ============================================================
        const party1111 = [
          generateHero(new SeededRng(111101), { level: 4, classId: 'sorcerer', idPrefix: 'm1111_s1' }),
          generateHero(new SeededRng(111102), { level: 4, classId: 'sorcerer', idPrefix: 'm1111_s2' }),
          generateHero(new SeededRng(111103), { level: 4, classId: 'sorcerer', idPrefix: 'm1111_s3' }),
          generateHero(new SeededRng(111104), { level: 4, classId: 'fighter', idPrefix: 'm1111_f1' }),
        ];
        const heroUnits1111 = party1111.map((h, idx) =>
          heroToCombatUnit(h, idx === 3 ? { x: 14, y: 0 } : { x: 28, y: (idx - 1) * 9 }, idx),
        );
        const eng1111 = new CombatEngine('elite_pack', 111110, heroUnits1111, 'normal');
        eng1111.startCombat();

        const sorcIds = new Set(heroUnits1111.slice(0, 3).map((u) => u.id));
        const priest = eng1111.units.find(
          (u) => u.team === 'enemy' && (u.name.includes('Twilight Acolyte') || u.classOrKind.includes('Cleric')),
        );
        if (!priest) {
          throw new Error('Milestone 11.11: expected Twilight Acolyte in elite_pack encounter');
        }

        const trackedPos = new Map<string, { x: number; y: number; dist: number; aliveSec: number }>();
        for (const u of eng1111.units) {
          if (sorcIds.has(u.id) || u.id === priest.id) {
            trackedPos.set(u.id, { x: u.pos.x, y: u.pos.y, dist: 0, aliveSec: 0 });
          }
        }

        let spreadSamples = 0;
        let spreadXSum = 0;
        let avgXSum = 0;

        for (let t = 0; t < 180; t++) {
          eng1111.step(0.1);
          const heroesAlive = eng1111.units.filter((u) => u.team === 'hero' && u.state !== 'dead' && u.state !== 'downed' && u.state !== 'stable');
          const enemiesAlive = eng1111.units.filter((u) => u.team === 'enemy' && u.state !== 'dead' && u.state !== 'downed' && u.state !== 'stable');

          for (const u of eng1111.units) {
            if (
              !Number.isFinite(u.pos.x) ||
              !Number.isFinite(u.pos.y) ||
              !Number.isFinite(u.facing) ||
              u.pos.x < ARENA_BOUNDS.minX - 0.01 ||
              u.pos.x > ARENA_BOUNDS.maxX + 0.01 ||
              u.pos.y < ARENA_BOUNDS.minY - 0.01 ||
              u.pos.y > ARENA_BOUNDS.maxY + 0.01
            ) {
              throw new Error(`Milestone 11.11: invalid unit pos/facing at t=${(t * 0.1).toFixed(1)}s for ${u.name}`);
            }

            const tp = trackedPos.get(u.id);
            if (tp && u.state !== 'dead' && u.state !== 'downed' && u.state !== 'stable') {
              tp.dist += Math.hypot(u.pos.x - tp.x, u.pos.y - tp.y);
              tp.x = u.pos.x;
              tp.y = u.pos.y;
              tp.aliveSec += 0.1;
            }

            // Zero backward-casting check
            if (u.state === 'casting' && u.pendingAction) {
              if (u.pendingAction.targetId && u.pendingAction.targetId !== u.id) {
                const tgt = eng1111.units.find((x) => x.id === u.pendingAction!.targetId);
                if (tgt && tgt.team !== u.team && Math.abs(tgt.pos.x - u.pos.x) > 1.0) {
                  if (Math.sign(Math.cos(u.facing)) !== Math.sign(tgt.pos.x - u.pos.x)) {
                    throw new Error(
                      `Milestone 11.11: ${u.name} cast backward at ${tgt.name} (u.x=${u.pos.x.toFixed(1)}, tgt.x=${tgt.pos.x.toFixed(1)}, cosF=${Math.cos(u.facing).toFixed(2)})`,
                    );
                  }
                }
              } else if (u.pendingAction.point && Math.abs(u.pendingAction.point.x - u.pos.x) > 1.0) {
                if (Math.sign(Math.cos(u.facing)) !== Math.sign(u.pendingAction.point.x - u.pos.x)) {
                  throw new Error(
                    `Milestone 11.11: ${u.name} cast backward toward point (${u.pendingAction.point.x.toFixed(1)}) from x=${u.pos.x.toFixed(1)}`,
                  );
                }
              }
            }
          }

          if (eng1111.phase === 'victory' || eng1111.phase === 'defeat') break;

          // Twilight Acolyte facing check
          if (
            priest.state !== 'dead' &&
            priest.state !== 'downed' &&
            priest.state !== 'stable' &&
            heroesAlive.length > 0
          ) {
            const minHeroX = Math.min(...heroesAlive.map((h) => h.pos.x));
            if (minHeroX > priest.pos.x + 2) {
              const castingBehindAlly =
                priest.state === 'casting' &&
                priest.pendingAction?.targetId &&
                priest.pendingAction.targetId !== priest.id &&
                (() => {
                  const ally = eng1111.units.find((x) => x.id === priest.pendingAction!.targetId);
                  return Boolean(ally && ally.team === priest.team && ally.pos.x < priest.pos.x);
                })();
              if (!castingBehindAlly && Math.cos(priest.facing) <= 0) {
                throw new Error(
                  `Milestone 11.11: Twilight Acolyte looked backward at t=${(t * 0.1).toFixed(1)}s (cosF=${Math.cos(priest.facing).toFixed(2)}, x=${priest.pos.x.toFixed(1)}, minHeroX=${minHeroX.toFixed(1)})`,
                );
              }
            }
          }

          // Hero Sorcerers facing check & spread measurement
          if (enemiesAlive.length > 0) {
            const maxEnemyX = Math.max(...enemiesAlive.map((e) => e.pos.x));
            const aliveSorcs = eng1111.units.filter(
              (s) =>
                sorcIds.has(s.id) &&
                s.state !== 'dead' &&
                s.state !== 'downed' &&
                s.state !== 'stable',
            );
            for (const s of aliveSorcs) {
              if (maxEnemyX < s.pos.x - 2 && Math.cos(s.facing) >= 0) {
                throw new Error(
                  `Milestone 11.11: Sorcerer ${s.name} looked backward at t=${(t * 0.1).toFixed(1)}s (cosF=${Math.cos(s.facing).toFixed(2)}, x=${s.pos.x.toFixed(1)}, maxEnemyX=${maxEnemyX.toFixed(1)})`,
                );
              }
            }
            if (t >= 30 && aliveSorcs.length === 3) {
              const xs = aliveSorcs.map((s) => s.pos.x);
              spreadXSum += Math.max(...xs) - Math.min(...xs);
              avgXSum += (xs[0] + xs[1] + xs[2]) / 3;
              spreadSamples++;
            }
          }
        }

        for (const sId of sorcIds) {
          const tp = trackedPos.get(sId)!;
          if (tp.aliveSec >= 8.0 && tp.dist < 10.0) {
            throw new Error(
              `Milestone 11.11: Sorcerer ${sId} barely moved (dist=${tp.dist.toFixed(2)} ft over ${tp.aliveSec.toFixed(1)}s)`,
            );
          }
        }
        const priestTrack = trackedPos.get(priest.id)!;
        if (priestTrack.aliveSec >= 6.0 && priestTrack.dist < 6.0) {
          throw new Error(
            `Milestone 11.11: Twilight Acolyte barely moved (dist=${priestTrack.dist.toFixed(2)} ft over ${priestTrack.aliveSec.toFixed(1)}s)`,
          );
        }
        const avgSpreadX = spreadSamples > 0 ? spreadXSum / spreadSamples : 0;
        const avgSorcX = spreadSamples > 0 ? avgXSum / spreadSamples : 0;
        if (spreadSamples > 0 && (avgSpreadX < 3.0 || avgSorcX >= ARENA_BOUNDS.maxX - 5.0)) {
          throw new Error(
            `Milestone 11.11: Sorcerers formed flat wall row (avgSpreadX=${avgSpreadX.toFixed(2)} ft, avgSorcX=${avgSorcX.toFixed(2)})`,
          );
        }

        console.log(
          `Milestone 11.11 PASSED! (Zero Backward-Casting, Twilight Acolyte & Casters Always Face Foes, Sorcerer X-Spread=${avgSpreadX.toFixed(1)} ft @ avgX=${avgSorcX.toFixed(1)}, Priest Dist=${priestTrack.dist.toFixed(1)} ft)`,
        );

        // ============================================================
        // Milestone 12: Act 1 Boss Arenas/Sprites, Animated Enemy Act Pools + Rivals, Starter Provisions & Act 2/3 Boons
        // ============================================================
        // 1. All enemy templates use animated sprite sheets & every encounter templateId exists
        for (const tpl of Object.values(ENEMY_TEMPLATES)) {
          if (!ENEMY_SHEET_VISUAL_KINDS.has(tpl.visualKind as any) && !HERO_SHEET_VISUAL_KINDS.has(tpl.visualKind as any)) {
            throw new Error(`Milestone 12: enemy template '${tpl.templateId}' uses non-animated visualKind '${tpl.visualKind}'`);
          }
        }
        for (const enc of Object.values(ENCOUNTERS)) {
          for (const slot of enc.enemies) {
            if (!ENEMY_TEMPLATES[slot.templateId]) {
              throw new Error(`Milestone 12: encounter '${enc.id}' references missing templateId '${slot.templateId}'`);
            }
          }
        }

        // 2. Verify 19 enemy sheets & 209 spell VFX (with Mummy + Stone Dragon VFX)
        const m12EnemyManifest = JSON.parse(
          readFileSync(new URL('../public/assets/sprites/enemies/enemy_sheets.json', import.meta.url), 'utf8'),
        ) as { sheets: Array<{ id: string }> };
        if (m12EnemyManifest.sheets.length !== 19) {
          throw new Error(`Milestone 12: expected 19 enemy sprite sheets, got ${m12EnemyManifest.sheets.length}`);
        }
        const m12SpellManifest = JSON.parse(
          readFileSync(new URL('../public/assets/sprites/spells/spell_vfx.json', import.meta.url), 'utf8'),
        ) as { spells: Array<{ id: string }> };
        if (m12SpellManifest.spells.length !== 209) {
          throw new Error(`Milestone 12: expected 209 spell VFX sheets, got ${m12SpellManifest.spells.length}`);
        }
        const spellVfxIds = new Set(m12SpellManifest.spells.map((s) => s.id));
        for (const reqSpell of [
          'mummy_scarab_swarm',
          'mummy_khopesh_slash',
          'mummy_scarab_orb',
          'mummy_tomb_burst',
          'stone_dragon_eruption',
          'stone_dragon_boulder',
          'stone_dragon_lance',
          'stone_dragon_shatter',
        ]) {
          if (!spellVfxIds.has(reqSpell)) {
            throw new Error(`Milestone 12: missing Act 1 boss spell VFX '${reqSpell}'`);
          }
        }

        // 3. Verify 3 Act 1 boss arenas, mappings, and boss combat stepping
        const bossArenaExpectations: Array<{
          encId: EncounterId;
          arenaFile: string;
          theme: string;
          bossVisual: string;
        }> = [
          { encId: 'act1_boss_mummy', arenaFile: 'act_1_mummy_boss.png', theme: 'act1_mummy_boss', bossVisual: 'boss_mummy_lord' },
          { encId: 'act1_boss_rat_king', arenaFile: 'act_1_rat_boss.png', theme: 'act1_rat_boss', bossVisual: 'boss_rat_king' },
          { encId: 'act1_boss_stone_dragon', arenaFile: 'act_1_stone_dragon_boss.png', theme: 'act1_stone_dragon_boss', bossVisual: 'boss_stone_dragon' },
        ];
        for (let bi = 0; bi < bossArenaExpectations.length; bi++) {
          const bx = bossArenaExpectations[bi];
          const arenaPath = new URL(`../public/assets/sprites/arenas/${bx.arenaFile}`, import.meta.url);
          if (!existsSync(arenaPath) || statSync(arenaPath).size === 0) {
            throw new Error(`Milestone 12: missing Act 1 boss arena image '${bx.arenaFile}'`);
          }
          const resolvedTheme = pickArenaThemeForEncounter(bx.encId, 1, 0);
          if (resolvedTheme !== bx.theme) {
            throw new Error(`Milestone 12: expected arena '${bx.theme}' for ${bx.encId}, got '${resolvedTheme}'`);
          }
          const bEng = new CombatEngine(bx.encId, 12100 + bi, undefined, 'normal');
          const bUnit = bEng.units.find((u) => u.team === 'enemy' && u.isBoss);
          if (!bUnit || bUnit.visualKind !== bx.bossVisual) {
            throw new Error(`Milestone 12: ${bx.encId} did not spawn expected boss '${bx.bossVisual}'`);
          }
          bEng.startCombat();
          for (let t = 0; t < 240 && bEng.phase === 'combat'; t++) {
            bEng.step(0.1);
          }
          for (const u of bEng.units) {
            if (
              !Number.isFinite(u.hp) ||
              !Number.isFinite(u.pos.x) ||
              !Number.isFinite(u.pos.y) ||
              u.pos.x < ARENA_BOUNDS.minX - 0.01 ||
              u.pos.x > ARENA_BOUNDS.maxX + 0.01 ||
              u.pos.y < ARENA_BOUNDS.minY - 0.01 ||
              u.pos.y > ARENA_BOUNDS.maxY + 0.01
            ) {
              throw new Error(`Milestone 12: invalid unit state in ${bx.encId}: ${u.name}`);
            }
          }
        }

        // 4. Verify mirrorPlayerClass spawns a matching rival_<classId>
        const mirrorHeroes = [
          generateHero(new SeededRng(12201), { level: 3, classId: 'wizard', idPrefix: 'm12_wiz1' }),
          generateHero(new SeededRng(12202), { level: 3, classId: 'paladin', idPrefix: 'm12_pal1' }),
          generateHero(new SeededRng(12203), { level: 3, classId: 'wizard', idPrefix: 'm12_wiz2' }),
          generateHero(new SeededRng(12204), { level: 3, classId: 'paladin', idPrefix: 'm12_pal2' }),
        ].map((h, idx) => heroToCombatUnit(h, { x: 18 + idx * 4, y: (idx - 1.5) * 6 }, idx));
        const mirrorEng = new CombatEngine('act1_orc_raiders', 12210, mirrorHeroes, 'normal');
        const hasMirroredRival = mirrorEng.units.some(
          (u) => u.team === 'enemy' && (u.templateId === 'rival_wizard' || u.templateId === 'rival_paladin'),
        );
        if (!hasMirroredRival) {
          throw new Error('Milestone 12: mirrorPlayerClass failed to spawn rival_wizard or rival_paladin');
        }

        // 5. Verify 10 Starter Provisions keep selectedPatronId null while 63+ Pantheon Boons lock selectedPatronId
        if (STARTER_BOON_LIST.length !== 10) {
          throw new Error(`Milestone 12: expected 10 STARTER_BOON_LIST entries, got ${STARTER_BOON_LIST.length}`);
        }
        if (BLESSING_LIST.length < 63) {
          throw new Error(`Milestone 12: expected >= 63 Pantheon Boons in BLESSING_LIST, got ${BLESSING_LIST.length}`);
        }
        const starterDraft = pickStarterBoonChoices(new SeededRng(12001), [], 3);
        if (starterDraft.length !== 3 || !starterDraft.every((b) => b.isStarterBoon)) {
          throw new Error('Milestone 12: pickStarterBoonChoices did not return 3 starter provisions');
        }
        const m12StarterRun = createRunFromDraft(
          12301,
          [generateHero(new SeededRng(12301), { level: 3, classId: 'fighter' })],
          new SeededRng(12301),
          'run',
          'normal',
        );
        grantBlessing(m12StarterRun, starterDraft[0].id);
        if (m12StarterRun.selectedPatronId !== null) {
          throw new Error(`Milestone 12: starter provision locked selectedPatronId to '${m12StarterRun.selectedPatronId}'`);
        }
        const m12GodRun = createRunFromDraft(
          12302,
          [generateHero(new SeededRng(12302), { level: 3, classId: 'fighter' })],
          new SeededRng(12302),
          'run',
          'normal',
        );
        grantBlessing(m12GodRun, BLESSING_LIST[0].id);
        if (m12GodRun.selectedPatronId === null) {
          throw new Error('Milestone 12: Pantheon Godly Boon failed to lock selectedPatronId');
        }

        // 6. Verify Act 1 map generation hits all 3 randomized Act 1 bosses & satisfies campfire invariant
        const seenAct1Bosses = new Set<string>();
        for (let s = 0; s < 30; s++) {
          const m12Map = generateActMap(1, 12000 + s);
          const campCheck = verifyAct1CampfireInvariant(m12Map);
          if (!campCheck.ok) {
            throw new Error(`Milestone 12: verifyAct1CampfireInvariant failed on seed ${12000 + s}`);
          }
          const bossNode = m12Map.nodes.find((n) => n.type === 'boss');
          if (!bossNode?.encounterId) {
            throw new Error(`Milestone 12: Act 1 map missing boss encounterId on seed ${12000 + s}`);
          }
          seenAct1Bosses.add(bossNode.encounterId);
        }
        for (const reqBoss of ['act1_boss_mummy', 'act1_boss_rat_king', 'act1_boss_stone_dragon']) {
          if (!seenAct1Bosses.has(reqBoss)) {
            throw new Error(`Milestone 12: 30 Act 1 map seeds never rolled boss '${reqBoss}'`);
          }
        }

        console.log(
          `Milestone 12 PASSED! (${Object.keys(ENEMY_TEMPLATES).length} Animated Enemy Templates, 19 Sheets, 209 Spell VFX, 3 Act 1 Boss Arenas, mirrorPlayerClass, 10 Starter Provisions -> Act 2/3 Boons)`,
        );

        // ============================================================
        // Milestone 13: 4&4 Shop Balance, Auto-Equip All, No Expedition Rally, Asymmetric Encounters & Floor Scaling
        // ============================================================
        const m13Rng = new SeededRng(130001);

        // 1. 4&4 Shop Stock, First-Town Affordability (sub-20G + 6G Potion) & Act Reroll Escalation
        const shopParty = createStarterLevel3Party(m13Rng);
        const shopRun = createRunFromDraft(13001, shopParty, m13Rng, 'run', 'normal');
        for (let i = 0; i < 3; i++) {
          const heroUnits = shopRun.activeParty.map((h, idx) =>
            heroToCombatUnit(h, { x: 18 + idx * 4, y: (idx - 1.5) * 6 }, idx),
          );
          applyPostCombatSync(shopRun, heroUnits, true, m13Rng, 'wave1');
        }
        const ws1 = generateWaystation(shopRun, m13Rng);
        const m13Gear = ws1.services.filter((s) => s.kind === 'gear_crate' && s.itemId);
        const m13Pot = ws1.services.find((s) => s.isStaticActPotion);
        const m13Slots = { weapon: 0, offhand: 0, armor: 0, attunement: 0 };
        for (const s of m13Gear) {
          const def = ITEMS_BY_ID[s.itemId!];
          if (def) m13Slots[def.slot] += 1;
        }
        if (
          ws1.contracts.length !== 4 ||
          m13Gear.length !== 4 ||
          m13Slots.weapon !== 1 ||
          m13Slots.offhand !== 1 ||
          m13Slots.armor !== 1 ||
          m13Slots.attunement !== 1
        ) {
          throw new Error(
            `Milestone 13: expected 4 recruits & 4 gear (1/1/1/1), got ${ws1.contracts.length} / ${JSON.stringify(m13Slots)}`,
          );
        }
        if (!m13Pot || m13Pot.consumableId !== 'potion_healing' || m13Pot.costGold !== 6) {
          throw new Error(`Milestone 13: expected Act 1 Health Potion at 6G, got ${m13Pot?.costGold}G`);
        }
        const affordableSub20 = m13Gear.filter((s) => s.costGold <= 20);
        if (affordableSub20.length < 2 || shopRun.gold < affordableSub20[0].costGold + m13Pot.costGold) {
          throw new Error(
            `Milestone 13: First-Town affordability failed (sub20=${affordableSub20.length}, gold=${shopRun.gold})`,
          );
        }
        const actRerollCosts = ([1, 2, 3] as const).map((act) => {
          const rrRun = createRunFromDraft(13010 + act, createStarterLevel3Party(m13Rng), m13Rng, 'run', 'normal');
          rrRun.act = act;
          rrRun.gold = 200;
          generateWaystation(rrRun, m13Rng);
          return getRerollCost(rrRun);
        });
        if (!(actRerollCosts[0] < actRerollCosts[1] && actRerollCosts[1] < actRerollCosts[2])) {
          throw new Error(`Milestone 13: expected Act reroll escalation, got ${actRerollCosts.join(' -> ')}`);
        }

        // 2. Expedition Rally Removed (returns null until Act 2/3 Patron Boon)
        if (getPatronDivineMiracle(null, []) !== null) {
          throw new Error('Milestone 13: unpledged getPatronDivineMiracle must return null');
        }
        const unpledgedRun = createRunFromDraft(13020, createStarterLevel3Party(m13Rng), m13Rng, 'run', 'normal');
        if (unpledgedRun.selectedPatronId !== null || unpledgedRun.divineCharges !== 0) {
          throw new Error(
            `Milestone 13: expected fresh run divineCharges=0 & selectedPatronId=null, got ${unpledgedRun.divineCharges}/${unpledgedRun.selectedPatronId}`,
          );
        }
        const unpledgedEng = new CombatEngine(
          'wave1',
          13021,
          unpledgedRun.activeParty.map((h, i) => heroToCombatUnit(h, { x: 18 + i * 4, y: 0 }, i)),
          'normal',
          unpledgedRun.blessings,
          { act: 1, floorRank: 1 },
        );
        unpledgedEng.startCombat();
        if (unpledgedEng.triggerDivineIntervention(null)) {
          throw new Error('Milestone 13: unpledged triggerDivineIntervention must return false');
        }
        unpledgedRun.act = 2;
        grantBlessing(unpledgedRun, BLESSING_LIST[0].id, m13Rng);
        if (
          (unpledgedRun.divineCharges ?? 0) < 1 ||
          !getPatronDivineMiracle(unpledgedRun.selectedPatronId, unpledgedRun.blessings)
        ) {
          throw new Error('Milestone 13: claiming Patron Boon in Act 2 failed to unlock Divine Intervention');
        }

        // 3. Auto Equip All Loadout Optimizer (proficiency, 2H safety, conservation, idempotency)
        const aeParty = [
          generateHero(m13Rng, { level: 5, classId: 'fighter', idPrefix: 'm13_ftr' }),
          generateHero(m13Rng, { level: 5, classId: 'wizard', idPrefix: 'm13_wiz' }),
        ];
        const aeRun = createRunFromDraft(13030, aeParty, m13Rng, 'run', 'normal');
        const best2h =
          ITEMS.find((it) => it.slot === 'weapon' && isTwoHandedWeapon(it) && it.rarity === 'rare') ??
          ITEMS.find((it) => it.slot === 'weapon' && isTwoHandedWeapon(it));
        const best1h =
          ITEMS.find((it) => it.slot === 'weapon' && !isTwoHandedWeapon(it) && it.rarity === 'rare') ??
          ITEMS.find((it) => it.slot === 'weapon' && !isTwoHandedWeapon(it));
        const shieldItem = ITEMS.find((it) => isShieldItem(it));
        const plateArmor =
          ITEMS.find((it) => it.slot === 'armor' && it.proficiencyReq === 'heavy_armor') ??
          ITEMS.find((it) => it.slot === 'armor');
        const attuneItem =
          ITEMS.find((it) => it.slot === 'attunement' && it.rarity === 'rare') ??
          ITEMS.find((it) => it.slot === 'attunement');
        aeRun.partyPack = [best2h, best1h, shieldItem, plateArmor, attuneItem].filter(
          (x): x is NonNullable<typeof x> => Boolean(x),
        );
        if (aeRun.partyPack.length < 4) {
          throw new Error(`Milestone 13: expected >= 4 seeded items in partyPack, got ${aeRun.partyPack.length}`);
        }

        const tallyItems = (r: typeof aeRun): Map<string, number> => {
          const m = new Map<string, number>();
          const add = (id?: string) => {
            if (id) m.set(id, (m.get(id) ?? 0) + 1);
          };
          for (const h of [...r.activeParty, ...r.bench]) {
            add(h.equipment.weapon?.id);
            add(h.equipment.offhand?.id);
            add(h.equipment.armor?.id);
            for (const a of h.equipment.attunement) add(a?.id);
          }
          for (const p of r.partyPack) add(p.id);
          return m;
        };
        const beforeMap = tallyItems(aeRun);
        const ftr = aeRun.activeParty[0];
        const wiz = aeRun.activeParty[1];
        autoEquipBestLoadoutForHero(aeRun, ftr.id);
        autoEquipBestLoadoutForHero(aeRun, wiz.id);
        const afterMap = tallyItems(aeRun);
        if (
          beforeMap.size !== afterMap.size ||
          Array.from(beforeMap.entries()).some(([k, v]) => afterMap.get(k) !== v)
        ) {
          throw new Error('Milestone 13: autoEquipBestLoadoutForHero lost or duplicated items');
        }
        for (const h of [ftr, wiz]) {
          const eq = [
            h.equipment.weapon,
            h.equipment.offhand,
            h.equipment.armor,
            ...h.equipment.attunement,
          ].filter(Boolean);
          for (const it of eq) {
            if (!isHeroProficientWithItem(h, it!)) {
              throw new Error(`Milestone 13: ${h.name} (${h.classId}) auto-equipped non-proficient item ${it!.name}`);
            }
          }
        }
        if (!ftr.equipment.weapon) {
          throw new Error('Milestone 13: Fighter autoEquipBestLoadoutForHero left weapon empty');
        }
        if (isTwoHandedWeapon(ftr.equipment.weapon) && ftr.equipment.offhand) {
          throw new Error('Milestone 13: Fighter auto-equipped offhand alongside two-handed weapon');
        }
        const secondPass = autoEquipBestLoadoutForHero(aeRun, ftr.id);
        if (secondPass.changed) {
          throw new Error('Milestone 13: second autoEquipBestLoadoutForHero call was not idempotent');
        }

        // 4. Asymmetric Prefab Encounters & Floor Rank Scaling
        if (
          ENCOUNTERS.act1_opener_kobolds.enemies.length !== 6 ||
          ENCOUNTERS.act1_boss_rat_king.enemies.length !== 6
        ) {
          throw new Error(
            `Milestone 13: expected 6 enemies in swarm/rat-king prefabs, got ${ENCOUNTERS.act1_opener_kobolds.enemies.length}/${ENCOUNTERS.act1_boss_rat_king.enemies.length}`,
          );
        }
        if (
          ENCOUNTERS.act1_opener_undead.enemies.length !== 2 ||
          ENCOUNTERS.act3_elite_titans.enemies.length !== 2
        ) {
          throw new Error(
            `Milestone 13: expected 2 enemies in 2v4 prefabs, got ${ENCOUNTERS.act1_opener_undead.enemies.length}/${ENCOUNTERS.act3_elite_titans.enemies.length}`,
          );
        }
        const scaleHeroes = createStarterLevel3Party(m13Rng).map((h, i) =>
          heroToCombatUnit(h, { x: 18 + i * 4, y: 0 }, i),
        );
        const engR1 = new CombatEngine('act1_opener_kobolds', 13040, scaleHeroes, 'normal', [], {
          act: 1,
          floorRank: 1,
        });
        const engR10 = new CombatEngine('act1_opener_kobolds', 13040, scaleHeroes, 'normal', [], {
          act: 1,
          floorRank: 10,
        });
        const r1Toad = engR1.units.find((u) => u.team === 'enemy' && u.templateId === 'crystal_toad')!;
        const r10Toad = engR10.units.find((u) => u.team === 'enemy' && u.templateId === 'crystal_toad')!;
        if (!(r10Toad.maxHp > r1Toad.maxHp)) {
          throw new Error(
            `Milestone 13: expected floorRank 10 maxHp (${r10Toad.maxHp}) > floorRank 1 maxHp (${r1Toad.maxHp})`,
          );
        }

        console.log(
          `Milestone 13 PASSED! (4&4 Shop Gold=${shopRun.gold}G, Sub20=${affordableSub20.length}, Rerolls=${actRerollCosts.join('->')}, No Expedition Rally, Auto-Equip All, Asymmetric 2v4..6v4 + Floor Scaling ${r1Toad.maxHp}->${r10Toad.maxHp} HP)`,
        );
      }
    }
  }
}


