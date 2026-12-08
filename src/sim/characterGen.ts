import { HERO_TEMPLATES, buildHeroUnit, createSandboxParty } from '../data/classes';
import type { AbilityScores, FormationPresetId, HeroClassId, UnitState } from './types';
import { SeededRng, roll4d6DropLowest } from './dice';
import { abilityMod, getAlignmentAcBonus, proficiencyBonusForLevel } from './rules5e';
import { TRAITS } from '../data/traits';

export { createSandboxParty };

export function rollAbilityScores4d6(rng: SeededRng): AbilityScores {
  return {
    str: roll4d6DropLowest(rng).total,
    dex: roll4d6DropLowest(rng).total,
    con: roll4d6DropLowest(rng).total,
    int: roll4d6DropLowest(rng).total,
    wis: roll4d6DropLowest(rng).total,
    cha: roll4d6DropLowest(rng).total,
  };
}

/**
 * Generates a procedural hero unit using 4d6-drop-lowest ability scores.
 * Useful for future Tavern Draft / Recruitment and verifying character math.
 */
export function generateHeroCandidate(
  rng: SeededRng,
  classId: HeroClassId,
  slotIndex: number,
  level = 3,
): UnitState {
  const baseTemplate = HERO_TEMPLATES.find((t) => t.classId === classId) ?? HERO_TEMPLATES[0]!;
  const rolled = [
    roll4d6DropLowest(rng).total,
    roll4d6DropLowest(rng).total,
    roll4d6DropLowest(rng).total,
    roll4d6DropLowest(rng).total,
    roll4d6DropLowest(rng).total,
    roll4d6DropLowest(rng).total,
  ].sort((a, b) => b - a);

  const priorityOrder: Record<HeroClassId, Array<keyof AbilityScores>> = {
    fighter: ['str', 'con', 'dex', 'wis', 'cha', 'int'],
    cleric: ['wis', 'con', 'str', 'cha', 'dex', 'int'],
    rogue: ['dex', 'con', 'cha', 'int', 'wis', 'str'],
    wizard: ['int', 'con', 'dex', 'wis', 'cha', 'str'],
  };

  const abilities: AbilityScores = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
  priorityOrder[classId].forEach((stat, idx) => {
    abilities[stat] = rolled[idx] ?? 10;
  });

  const base = buildHeroUnit(baseTemplate, '2f2b');
  const hitDieAvg: Record<HeroClassId, number> = {
    fighter: 6,
    cleric: 5,
    rogue: 5,
    wizard: 4,
  };
  const hitDieMax: Record<HeroClassId, number> = {
    fighter: 10,
    cleric: 8,
    rogue: 8,
    wizard: 6,
  };
  const conMod = abilityMod(abilities.con);
  const hp = Math.max(
    6,
    hitDieMax[classId] + conMod + Math.max(0, level - 1) * (hitDieAvg[classId] + conMod),
  );

  const acBase =
    classId === 'fighter'
      ? 18
      : classId === 'cleric'
        ? 17
        : classId === 'rogue'
          ? 12 + abilityMod(abilities.dex)
          : 13 + abilityMod(abilities.dex);

  return {
    ...base,
    id: `gen_${classId}_${slotIndex}_${rng.int(100, 999)}`,
    slotIndex,
    level,
    hp,
    maxHp: hp,
    ac: acBase + getAlignmentAcBonus(base.alignment),
    proficiencyBonus: proficiencyBonusForLevel(level),
    abilities,
    trait: { ...TRAITS[baseTemplate.traitId] },
  };
}

export function createFormationParty(formation: FormationPresetId = '2f2b'): UnitState[] {
  return createSandboxParty(formation);
}
