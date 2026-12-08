import type { AbilityScore, DamageType, RngLike } from '../sim/types.ts';

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'very-rare' | 'legendary' | 'cursed';
export type GearSlot = 'weapon' | 'armor' | 'attunement';
export type ProficiencyId =
  | 'simple_weapons'
  | 'martial_weapons'
  | 'light_armor'
  | 'medium_armor'
  | 'heavy_armor'
  | 'shields';

export interface GearBonuses {
  attackBonus?: number;
  damageBonus?: number;
  extraDamageDice?: string;
  extraDamageType?: DamageType;
  acBonus?: number;
  baseAc?: number;
  maxDexBonus?: number;
  saveBonus?: number;
  initBonus?: number;
  spellDcBonus?: number;
  healWeightMult?: number;
  setStat?: { stat: AbilityScore; value: number };
  suppressMelee?: boolean;
  cursedLockMelee?: boolean;
  attackersDisadvantage?: boolean;
}

export interface GearItemDef {
  id: string;
  name: string;
  slot: GearSlot;
  rarity: ItemRarity;
  requiresAttunement: boolean;
  costGold: number;
  proficiencyReq?: ProficiencyId;
  summary: string;
  bonuses: GearBonuses;
}

export const ITEMS: GearItemDef[] = [
  // Common (Act 1 Drops / Starter Pack)
  {
    id: 'plus1_longsword',
    name: '+1 Longsword',
    slot: 'weapon',
    rarity: 'common',
    requiresAttunement: false,
    costGold: 8,
    proficiencyReq: 'martial_weapons',
    summary: '+1 to weapon attack and damage rolls.',
    bonuses: { attackBonus: 1, damageBonus: 1 },
  },
  {
    id: 'silvered_shortsword',
    name: 'Silvered Shortsword',
    slot: 'weapon',
    rarity: 'common',
    requiresAttunement: false,
    costGold: 7,
    proficiencyReq: 'simple_weapons',
    summary: '+1 attack/damage; bypasses mundane undead/lycanthrope resistance.',
    bonuses: { attackBonus: 1, damageBonus: 1 },
  },
  {
    id: 'boots_of_striding',
    name: 'Boots of Striding',
    slot: 'attunement',
    rarity: 'common',
    requiresAttunement: true,
    costGold: 6,
    summary: '+1 Initiative and +5 ft movement speed.',
    bonuses: { initBonus: 1 },
  },
  {
    id: 'cloak_of_billowing',
    name: 'Cloak of Billowing',
    slot: 'attunement',
    rarity: 'common',
    requiresAttunement: true,
    costGold: 5,
    summary: '+1 Initiative from dramatic tabletop entrance.',
    bonuses: { initBonus: 1 },
  },
  {
    id: 'studded_leather_plus1',
    name: 'Studded Leather +1',
    slot: 'armor',
    rarity: 'common',
    requiresAttunement: false,
    costGold: 9,
    proficiencyReq: 'light_armor',
    summary: 'Light Armor: AC 13 + DEX modifier.',
    bonuses: { baseAc: 13 },
  },
  // Uncommon
  {
    id: 'cloak_of_protection',
    name: 'Cloak of Protection',
    slot: 'attunement',
    rarity: 'uncommon',
    requiresAttunement: true,
    costGold: 13,
    summary: '+1 AC and +1 to all Saving Throws.',
    bonuses: { acBonus: 1, saveBonus: 1 },
  },
  {
    id: 'amulet_of_the_devout',
    name: 'Amulet of the Devout',
    slot: 'attunement',
    rarity: 'uncommon',
    requiresAttunement: true,
    costGold: 13,
    summary: '+30% Healing AI weight and +1 Spell Save DC.',
    bonuses: { healWeightMult: 1.3, spellDcBonus: 1 },
  },
  {
    id: 'wand_of_the_war_mage',
    name: 'Wand of the War Mage',
    slot: 'attunement',
    rarity: 'uncommon',
    requiresAttunement: true,
    costGold: 14,
    summary: '+1 Spell Attack & DC; suppresses basic melee weapon attacks on casters.',
    bonuses: { attackBonus: 1, spellDcBonus: 1, suppressMelee: true },
  },
  {
    id: 'gauntlets_of_ogre_power',
    name: 'Gauntlets of Ogre Power',
    slot: 'attunement',
    rarity: 'uncommon',
    requiresAttunement: true,
    costGold: 14,
    summary: 'Sets STR to 19 while attuned.',
    bonuses: { setStat: { stat: 'str', value: 19 } },
  },
  {
    id: 'mithral_breastplate',
    name: 'Mithral Breastplate',
    slot: 'armor',
    rarity: 'uncommon',
    requiresAttunement: false,
    costGold: 14,
    proficiencyReq: 'medium_armor',
    summary: 'Medium Armor: AC 15 + DEX (max +2).',
    bonuses: { baseAc: 15, maxDexBonus: 2 },
  },
  {
    id: 'chain_mail_plus1',
    name: 'Chain Mail +1',
    slot: 'armor',
    rarity: 'uncommon',
    requiresAttunement: false,
    costGold: 15,
    proficiencyReq: 'heavy_armor',
    summary: 'Heavy Armor: Flat AC 17 (requires Heavy Armor proficiency).',
    bonuses: { baseAc: 17, maxDexBonus: 0 },
  },
  // Rare
  {
    id: 'flame_tongue_blade',
    name: 'Flame Tongue Blade',
    slot: 'weapon',
    rarity: 'rare',
    requiresAttunement: true,
    costGold: 22,
    proficiencyReq: 'martial_weapons',
    summary: '+1 attack and +2d6 Fire damage on every melee hit.',
    bonuses: { attackBonus: 1, extraDamageDice: '2d6', extraDamageType: 'fire' },
  },
  {
    id: 'headband_of_intellect',
    name: 'Headband of Intellect',
    slot: 'attunement',
    rarity: 'rare',
    requiresAttunement: true,
    costGold: 20,
    summary: 'Sets INT to 19 while attuned.',
    bonuses: { setStat: { stat: 'int', value: 19 } },
  },
  {
    id: 'amulet_of_health',
    name: 'Amulet of Health',
    slot: 'attunement',
    rarity: 'rare',
    requiresAttunement: true,
    costGold: 20,
    summary: 'Sets CON to 19 while attuned (+HP!).',
    bonuses: { setStat: { stat: 'con', value: 19 } },
  },
  {
    id: 'cloak_of_displacement',
    name: 'Cloak of Displacement',
    slot: 'attunement',
    rarity: 'rare',
    requiresAttunement: true,
    costGold: 22,
    summary: 'Attackers suffer Disadvantage on attack rolls against the wearer.',
    bonuses: { attackersDisadvantage: true },
  },
  {
    id: 'staff_of_healing',
    name: 'Staff of Healing',
    slot: 'weapon',
    rarity: 'rare',
    requiresAttunement: true,
    costGold: 21,
    proficiencyReq: 'simple_weapons',
    summary: '+45% Healing AI priority and +1 Spell Save DC.',
    bonuses: { healWeightMult: 1.45, spellDcBonus: 1 },
  },
  // Cursed
  {
    id: 'berserker_axe',
    name: 'Berserker Axe (Cursed)',
    slot: 'weapon',
    rarity: 'cursed',
    requiresAttunement: true,
    costGold: 12,
    proficiencyReq: 'martial_weapons',
    summary: '+2 attack & +3 damage, but curses AI to lock onto basic melee attacks!',
    bonuses: { attackBonus: 2, damageBonus: 3, cursedLockMelee: true },
  },
];

export const ITEMS_BY_ID: Record<string, GearItemDef> = Object.fromEntries(
  ITEMS.map((it) => [it.id, it]),
);

// Keep compatibility export name from M1 stub
export const SAMPLE_ITEMS = ITEMS;

export type ConsumableEffect =
  | 'heal'
  | 'greater_heal'
  | 'speed'
  | 'oil_sharpness'
  | 'resist_fire'
  | 'diamond';

export interface ConsumableDef {
  id: string;
  name: string;
  costGold: number;
  effect: ConsumableEffect;
  summary: string;
}

export const CONSUMABLES: ConsumableDef[] = [
  {
    id: 'potion_healing',
    name: 'Potion of Healing',
    costGold: 5,
    effect: 'heal',
    summary: 'Staging: Immediately restores 2d4+2 HP (avg 7) to a hero.',
  },
  {
    id: 'potion_greater_healing',
    name: 'Greater Healing Potion',
    costGold: 9,
    effect: 'greater_heal',
    summary: 'Staging: Immediately restores 4d4+4 HP (avg 14) to a hero.',
  },
  {
    id: 'potion_speed',
    name: 'Potion of Speed',
    costGold: 10,
    effect: 'speed',
    summary: 'Staging: Grants non-Concentration Haste for the next fight.',
  },
  {
    id: 'oil_sharpness',
    name: 'Oil of Sharpness',
    costGold: 8,
    effect: 'oil_sharpness',
    summary: 'Staging: +2 weapon attack & damage for the next fight.',
  },
  {
    id: 'elixir_resist_fire',
    name: 'Elixir of Fire Resistance',
    costGold: 8,
    effect: 'resist_fire',
    summary: 'Staging: Grants Fire Resistance (half Fireball/breath damage) next fight.',
  },
  {
    id: 'diamond_300gp',
    name: '300gp Diamond',
    costGold: 12,
    effect: 'diamond',
    summary: 'Narrative Revivify catalyst (used automatically on Temple/Revivify events).',
  },
];

export const CONSUMABLES_BY_ID: Record<string, ConsumableDef> = Object.fromEntries(
  CONSUMABLES.map((c) => [c.id, c]),
);

export function pickRandomGear(
  rng: RngLike,
  rarities: ItemRarity[],
  count: number,
  excludeIds: string[] = [],
): GearItemDef[] {
  const pool = ITEMS.filter(
    (it) => rarities.includes(it.rarity) && !excludeIds.includes(it.id),
  );
  const copy = [...pool];
  const out: GearItemDef[] = [];
  while (out.length < count && copy.length > 0) {
    const idx = Math.floor(rng.chance() * copy.length);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}
