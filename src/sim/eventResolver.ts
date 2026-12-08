import type { DungeonEventChoice, DungeonEventDef, EventOutcomeSpec } from '../data/events.ts';
import { CONSUMABLES_BY_ID, pickRandomGear } from '../data/items.ts';
import { computeEffectiveSheet, type HeroCharacter } from './characterGen.ts';
import { SeededRng } from './dice.ts';
import { getDifficultyConfig } from './difficulty.ts';
import type { RunState } from './economy.ts';
import { mod } from './rules5e.ts';
import type { AbilityScore } from './types.ts';

export interface EventResolutionResult {
  ok: boolean;
  error?: string;
  passed: boolean;
  autoPassed: boolean;
  heroName?: string;
  roll?: number;
  bonus?: number;
  total?: number;
  dc?: number;
  skillLabel?: string;
  narrative: string;
  effectsSummary: string[];
}

function findBestHeroForAbility(
  party: HeroCharacter[],
  ability: AbilityScore,
): { hero: HeroCharacter; bonus: number } | null {
  const living = party.filter((h) => h.alive);
  if (living.length === 0) return null;
  let best = living[0];
  let bestBonus = -99;
  for (const h of living) {
    const sheet = computeEffectiveSheet(h);
    const prof = h.saveProfs.includes(ability) ? sheet.profBonus : 0;
    const b = mod(sheet.stats[ability]) + prof;
    if (b > bestBonus) {
      bestBonus = b;
      best = h;
    }
  }
  return { hero: best, bonus: bestBonus };
}

export function resolveDungeonEventChoice(
  run: RunState,
  _event: DungeonEventDef,
  choice: DungeonEventChoice,
  rng: SeededRng,
): EventResolutionResult {
  if (choice.costGold && run.gold < choice.costGold) {
    return {
      ok: false,
      error: `Requires ${choice.costGold} Gold.`,
      passed: false,
      autoPassed: false,
      narrative: '',
      effectsSummary: [],
    };
  }

  if (choice.costGold) {
    run.gold -= choice.costGold;
  }

  let passed = true;
  let autoPassed = false;
  let heroName: string | undefined;
  let roll: number | undefined;
  let bonus: number | undefined;
  let total: number | undefined;

  if (choice.checkAbility && choice.dc !== undefined) {
    const autoHero = choice.autoPassBackground
      ? run.activeParty.find((h) => h.alive && h.background === choice.autoPassBackground)
      : undefined;

    if (autoHero) {
      passed = true;
      autoPassed = true;
      heroName = autoHero.name;
    } else {
      const best = findBestHeroForAbility(run.activeParty, choice.checkAbility);
      heroName = best?.hero.name ?? 'Party';
      bonus = best?.bonus ?? 0;
      roll = rng.d(20);
      total = roll + bonus;
      passed = roll === 20 || (roll !== 1 && total >= choice.dc);
    }
  }

  const spec: EventOutcomeSpec =
    passed || !choice.onFailure ? choice.onSuccess : choice.onFailure;
  const effects: string[] = [];
  const diff = getDifficultyConfig(run.difficulty);

  if (choice.costGold) {
    effects.push(`-${choice.costGold} Gold`);
  }

  if (spec.goldDelta) {
    const amt =
      spec.goldDelta > 0
        ? Math.round(spec.goldDelta * diff.goldMult)
        : spec.goldDelta;
    run.gold = Math.max(0, run.gold + amt);
    effects.push(amt > 0 ? `+${amt} Gold` : `${amt} Gold`);
  }

  if (spec.xpGrant && spec.xpGrant > 0) {
    const xp = Math.round(spec.xpGrant * diff.xpMult);
    for (const h of [...run.activeParty, ...run.bench]) {
      if (h.alive) h.xp += xp;
    }
    effects.push(`+${xp} Roster XP`);
  }

  if (spec.maxHpBonusAll && spec.maxHpBonusAll > 0) {
    for (const h of [...run.activeParty, ...run.bench]) {
      if (!h.alive) continue;
      h.baseMaxHp += spec.maxHpBonusAll;
      h.maxHp += spec.maxHpBonusAll;
      h.currentHp = Math.min(h.maxHp, h.currentHp + spec.maxHpBonusAll);
    }
    effects.push(`+${spec.maxHpBonusAll} Max HP (All Heroes)`);
  }

  if (spec.healPct && spec.healPct > 0) {
    for (const h of [...run.activeParty, ...run.bench]) {
      if (!h.alive) continue;
      const amt = Math.max(1, Math.round(h.maxHp * spec.healPct));
      h.currentHp = Math.min(h.maxHp, h.currentHp + amt);
    }
    effects.push(`Healed ${Math.round(spec.healPct * 100)}% HP`);
  }

  if (spec.damageAll && spec.damageAll > 0) {
    for (const h of run.activeParty) {
      if (!h.alive) continue;
      h.currentHp = Math.max(1, h.currentHp - spec.damageAll);
    }
    effects.push(`-${spec.damageAll} HP (Active Party)`);
  }

  if (spec.inspirationDelta && spec.inspirationDelta > 0) {
    run.inspiration.cur = Math.min(
      run.inspiration.max,
      run.inspiration.cur + spec.inspirationDelta,
    );
    effects.push(`+${spec.inspirationDelta} DM Inspiration`);
  }

  if (spec.grantGearRarity && spec.grantGearRarity.length > 0) {
    const item = pickRandomGear(
      rng,
      spec.grantGearRarity,
      1,
      run.partyPack.map((i) => i.id),
    )[0];
    if (item) {
      run.partyPack.push(item);
      effects.push(`Found ${item.name} (${item.rarity})`);
    }
  }

  if (spec.grantConsumableId) {
    const cons = CONSUMABLES_BY_ID[spec.grantConsumableId];
    if (cons) {
      const emptyIdx = run.consumableBelt.findIndex((c) => c === null);
      if (emptyIdx >= 0) {
        run.consumableBelt[emptyIdx] = { ...cons };
        effects.push(`Belt: +${cons.name}`);
      } else {
        run.gold += 6;
        effects.push(`Belt full (+6 Gold instead of ${cons.name})`);
      }
    }
  }

  return {
    ok: true,
    passed,
    autoPassed,
    heroName,
    roll,
    bonus,
    total,
    dc: choice.dc,
    skillLabel: choice.skillLabel,
    narrative: spec.narrative,
    effectsSummary: effects,
  };
}
