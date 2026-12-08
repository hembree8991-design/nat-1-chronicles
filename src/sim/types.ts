export type AbilityName = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';

export type AbilityScores = Record<AbilityName, number>;

export type LawChaos = 'Lawful' | 'Neutral' | 'Chaotic';
export type GoodEvil = 'Good' | 'Neutral' | 'Evil';

export interface Alignment {
  lawChaos: LawChaos;
  goodEvil: GoodEvil;
  label: string;
}

export type DamageType =
  | 'slashing'
  | 'piercing'
  | 'bludgeoning'
  | 'fire'
  | 'radiant'
  | 'necrotic'
  | 'poison'
  | 'psychic'
  | 'force';

export type UnitTeam = 'hero' | 'enemy';

export type HeroClassId = 'fighter' | 'cleric' | 'rogue' | 'wizard';

export type EnemyArchetype =
  | 'frontline_bruiser'
  | 'backline_sniper'
  | 'flanker_diver'
  | 'support_shaman'
  | 'area_controller'
  | 'boss_juggernaut';

export type TraitId =
  | 'stalwart'
  | 'glory_hound'
  | 'opportunist'
  | 'trigger_happy'
  | 'over_preparer'
  | 'self_preservationist'
  | 'protector'
  | 'methodical';

export type ActionCategory = 'heal' | 'offense' | 'buff' | 'control' | 'defense';

export type AoeShape = 'none' | 'circle' | 'cone' | 'line';

export type EncounterId = 'goblin_warband' | 'bugbear_miniboss';

export type FormationPresetId = '2f2b' | '1t3b' | 'spread' | 'reset';

export type CombatPhase = 'staging' | 'combat' | 'victory' | 'defeat';

export type ScreenId =
  | 'MAIN_MENU'
  | 'TAVERN_DRAFT'
  | 'ACT_MAP'
  | 'STAGING'
  | 'COMBAT'
  | 'POST_COMBAT'
  | 'RECRUITMENT'
  | 'CAMPFIRE'
  | 'EVENT'
  | 'RELIC_DRAFT'
  | 'ROSTER_DRAWER'
  | 'GUILD_HUB'
  | 'BESTIARY'
  | 'RUN_SUMMARY';

export interface Vec2 {
  x: number;
  z: number;
}

export interface SpellOrActionDef {
  id: string;
  name: string;
  category: ActionCategory;
  economy: 'action' | 'bonus' | 'reaction';
  spellLevel: number; // 0 = cantrip or weapon/feature
  isSpell: boolean;
  isConcentration: boolean;
  range: number; // world units (1 unit ~ 5ft, melee ~ 1.35, touch ~ 1.45, ranged ~ 6.5-10)
  aoeShape: AoeShape;
  aoeRadius: number;
  aoeAngleDeg?: number;
  friendlyFire: boolean;
  damageDice?: string;
  damageType?: DamageType;
  healDice?: string;
  saveAbility?: AbilityName;
  saveHalfDamage?: boolean;
  requiresAttackRoll: boolean;
  attackAbility?: AbilityName;
  targetSide: 'enemy' | 'ally' | 'self' | 'ground';
  windupSeconds?: number;
  baseWeight: number;
  description: string;
  statusApplied?: {
    id: ActiveStatus['id'];
    durationSeconds: number;
    label: string;
  };
}

export interface TraitDef {
  id: TraitId;
  name: string;
  summary: string;
  flawNote: string;
}

export interface ActiveStatus {
  id:
    | 'blessed'
    | 'hasted'
    | 'lethargy'
    | 'webbed'
    | 'shielded'
    | 'dodging'
    | 'enraged'
    | 'second_wind_used'
    | 'spiritual_weapon';
  label: string;
  remainingSeconds: number;
  sourceUnitId: string;
}

export interface ActiveCastWindup {
  unitId: string;
  unitName: string;
  team: UnitTeam;
  slotIndex: number; // 0..3 for heroes, -1 for enemies
  actionId: string;
  actionName: string;
  category: ActionCategory;
  targetUnitId: string | null;
  targetPos: Vec2;
  aoeShape: AoeShape;
  aoeRadius: number;
  aoeAngleDeg: number;
  isBossTelegraph: boolean;
  isLegendary: boolean;
  elapsedSeconds: number;
  totalSeconds: number;
}

export interface ActiveZone {
  id: string;
  name: string;
  sourceUnitId: string;
  team: UnitTeam;
  kind: 'web' | 'hazard';
  center: Vec2;
  radius: number;
  remainingSeconds: number;
}

export interface UnitBattleStats {
  damageDealt: number;
  healingDone: number;
  damageMitigated: number;
  spellsCast: number;
  kills: number;
  crits: number;
  natOnes: number;
}

export interface UnitState {
  id: string;
  name: string;
  team: UnitTeam;
  slotIndex: number; // 0..3 for heroes
  spriteKey: string;
  classId?: HeroClassId;
  archetype?: EnemyArchetype;
  level: number;
  isBoss: boolean;
  isElite: boolean;
  pos: Vec2;
  facing: 1 | -1; // -1 faces left (heroes), +1 faces right (enemies)
  hp: number;
  maxHp: number;
  ac: number;
  moveSpeed: number;
  attackReach: number;
  spellRange: number;
  proficiencyBonus: number;
  abilities: AbilityScores;
  saveProficiencies: AbilityName[];
  alignment: Alignment;
  trait: TraitDef;
  background?: string;
  initiativeRoll: number;
  actionTimer: number;
  actionInterval: number;
  reactionAvailable: boolean;
  reactionCooldown: number;
  spellSlots: Record<number, number>;
  maxSpellSlots: Record<number, number>;
  knownActionIds: string[];
  concentratingOn: string | null;
  activeStatuses: ActiveStatus[];
  isDowned: boolean;
  isDead: boolean;
  isStabilized: boolean;
  deathSaveSuccesses: number;
  deathSaveFailures: number;
  woundedStacks: number;
  skipNextBonusAction: boolean;
  legendaryResistances: number;
  maxLegendaryResistances: number;
  legendaryTimer: number;
  legendaryInterval: number;
  phase2Triggered: boolean;
  currentTargetId: string | null;
  stats: UnitBattleStats;
}

export interface ActionProbabilityEntry {
  actionId: string;
  actionName: string;
  category: ActionCategory;
  rawWeight: number;
  probability: number; // 0..1
  targetName: string | null;
  reason: string;
}

export interface BattleBlunder {
  unitId: string;
  unitName: string;
  actionName: string;
  summary: string;
  severity: number;
  timestamp: number;
}

export type CombatEvent =
  | {
      type: 'INITIATIVE_ROLLED';
      timestamp: number;
      rolls: Array<{
        unitId: string;
        unitName: string;
        team: UnitTeam;
        d20: number;
        modifier: number;
        total: number;
      }>;
    }
  | {
      type: 'CAST_WINDUP_START';
      timestamp: number;
      windup: ActiveCastWindup;
    }
  | {
      type: 'CAST_WINDUP_CANCELLED';
      timestamp: number;
      unitId: string;
      unitName: string;
      actionName: string;
      reason: 'vetoed' | 'downed' | 'interrupted';
    }
  | {
      type: 'SPELL_CAST';
      timestamp: number;
      unitId: string;
      unitName: string;
      team: UnitTeam;
      actionId: string;
      actionName: string;
      category: ActionCategory;
      targetPos: Vec2;
      targetUnitId: string | null;
      aoeShape: AoeShape;
      aoeRadius: number;
      isSpell: boolean;
    }
  | {
      type: 'ATTACK_ROLLED';
      timestamp: number;
      attackerId: string;
      attackerName: string;
      targetId: string;
      targetName: string;
      actionName: string;
      d20: number;
      modifier: number;
      total: number;
      targetAc: number;
      hit: boolean;
      isCrit: boolean;
      isNatOne: boolean;
      advantageState: 'normal' | 'advantage' | 'disadvantage';
    }
  | {
      type: 'DAMAGE_DEALT';
      timestamp: number;
      sourceId: string;
      sourceName: string;
      targetId: string;
      targetName: string;
      amount: number;
      damageType: DamageType;
      isCrit: boolean;
      isFriendlyFire: boolean;
      pos: Vec2;
    }
  | {
      type: 'HEAL_APPLIED';
      timestamp: number;
      sourceId: string;
      sourceName: string;
      targetId: string;
      targetName: string;
      amount: number;
      pos: Vec2;
    }
  | {
      type: 'CONCENTRATION_STARTED';
      timestamp: number;
      unitId: string;
      unitName: string;
      spellName: string;
    }
  | {
      type: 'CONCENTRATION_BROKEN';
      timestamp: number;
      unitId: string;
      unitName: string;
      spellName: string;
      reason: 'damage' | 'replaced' | 'downed';
      dc?: number;
      rollTotal?: number;
      pos: Vec2;
    }
  | {
      type: 'REACTION_TRIGGERED';
      timestamp: number;
      unitId: string;
      unitName: string;
      reactionName: string;
      targetId?: string;
      targetName?: string;
      detail: string;
      pos: Vec2;
    }
  | {
      type: 'LEGENDARY_ACTION';
      timestamp: number;
      unitId: string;
      unitName: string;
      actionName: string;
      pos: Vec2;
    }
  | {
      type: 'BOSS_PHASE_CHANGE';
      timestamp: number;
      unitId: string;
      unitName: string;
      phase: 2;
      pos: Vec2;
    }
  | {
      type: 'BOSS_LEGENDARY_RESISTANCE';
      timestamp: number;
      unitId: string;
      unitName: string;
      spellName: string;
      remaining: number;
      d20: number;
      total: number;
      dc: number;
      pos: Vec2;
    }
  | {
      type: 'DEATH_SAVE_ROLLED';
      timestamp: number;
      unitId: string;
      unitName: string;
      d20: number;
      modifier: number;
      total: number;
      success: boolean;
      successes: number;
      failures: number;
      pos: Vec2;
    }
  | {
      type: 'UNIT_DOWNED';
      timestamp: number;
      unitId: string;
      unitName: string;
      team: UnitTeam;
      pos: Vec2;
    }
  | {
      type: 'UNIT_REVIVED';
      timestamp: number;
      unitId: string;
      unitName: string;
      woundedStacks: number;
      pos: Vec2;
    }
  | {
      type: 'UNIT_DIED';
      timestamp: number;
      unitId: string;
      unitName: string;
      team: UnitTeam;
      pos: Vec2;
    }
  | {
      type: 'INSPIRATION_REROLL';
      timestamp: number;
      unitId: string;
      unitName: string;
      vetoedActionName: string;
      newActionName: string;
      d20: number;
      chargesLeft: number;
      pos: Vec2;
    }
  | {
      type: 'SUDDEN_DEATH_TICK';
      timestamp: number;
      stacks: number;
      bonusDamagePct: number;
      healingReductionPct: number;
    }
  | {
      type: 'ZONE_CREATED';
      timestamp: number;
      zone: ActiveZone;
    }
  | {
      type: 'AI_BLUNDER_RECORDED';
      timestamp: number;
      blunder: BattleBlunder;
    }
  | {
      type: 'COMBAT_ENDED';
      timestamp: number;
      outcome: 'victory' | 'defeat';
      elapsedSeconds: number;
    };

export interface CombatStateSnapshot {
  encounterId: EncounterId;
  encounterTitle: string;
  threatLabel: string;
  phase: CombatPhase;
  elapsedSeconds: number;
  suddenDeathStacks: number;
  inspirationCharges: number;
  maxInspirationCharges: number;
  freezeSecondsRemaining: number;
  units: UnitState[];
  activeWindups: ActiveCastWindup[];
  activeZones: ActiveZone[];
  blunders: BattleBlunder[];
  worstBlunder: BattleBlunder | null;
  goldReward: number;
  xpReward: number;
}

export interface SettingsState {
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  ambientVolume: number;
  muted: boolean;
  uiScale: number; // 0.8 .. 1.4
  screenShake: boolean;
  damageFlash: boolean;
  defaultSpeed: 0.5 | 1 | 2 | 3;
  autoPauseOnDowned: boolean;
  autoPauseOnBossPhase2: boolean;
  autoPauseOnNat1: boolean;
  showFloatingNumbers: boolean;
  showDiceMath: boolean;
  showRangeRings: boolean;
  showIntentTethers: boolean;
  hintDismissed: boolean;
}

export interface SaveData {
  version: number;
  settings: SettingsState;
  lastEncounterId: EncounterId;
}

export interface UnitReachAndRanges {
  meleeReach: number;
  touchRange: number;
  spellRange: number;
}

export interface ICombatEngine {
  loadEncounter(encounterId: EncounterId): CombatStateSnapshot;
  resetEncounter(): CombatStateSnapshot;
  setUnitPosition(unitId: string, x: number, z: number): Vec2;
  applyFormation(preset: FormationPresetId): CombatStateSnapshot;
  startCombat(): CombatEvent[];
  step(dtSeconds: number): CombatEvent[];
  vetoWindup(unitId: string): CombatEvent[];
  getActionProbabilities(unitId: string): ActionProbabilityEntry[];
  getEnemyIntentTarget(enemyId: string): string | null;
  getUnitReachAndRanges(unitId: string): UnitReachAndRanges;
  getState(): CombatStateSnapshot;
}
