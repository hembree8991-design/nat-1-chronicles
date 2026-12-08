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
  isMagicWeapon?: boolean;
  summary: string;
  bonuses: GearBonuses;
}

export const ITEMS: GearItemDef[] = [
  // Common / Outfitter +1 Simple & Martial Weapons, Armor, Shields & Foci
  {
    id: 'plus1_longsword',
    name: '+1 Longsword',
    slot: 'weapon',
    rarity: 'common',
    requiresAttunement: false,
    costGold: 12,
    proficiencyReq: 'martial_weapons',
    isMagicWeapon: true,
    summary: '+1 Martial weapon attack and damage rolls.',
    bonuses: { attackBonus: 1, damageBonus: 1 },
  },
  {
    id: 'plus1_greataxe',
    name: '+1 Greataxe',
    slot: 'weapon',
    rarity: 'common',
    requiresAttunement: false,
    costGold: 14,
    proficiencyReq: 'martial_weapons',
    isMagicWeapon: true,
    summary: '+1 attack and +2 slashing damage (heavy martial weapon).',
    bonuses: { attackBonus: 1, damageBonus: 2 },
  },
  {
    id: 'plus1_longbow',
    name: '+1 Longbow',
    slot: 'weapon',
    rarity: 'common',
    requiresAttunement: false,
    costGold: 14,
    proficiencyReq: 'martial_weapons',
    isMagicWeapon: true,
    summary: '+1 attack and +2 piercing damage for archers.',
    bonuses: { attackBonus: 1, damageBonus: 2 },
  },
  {
    id: 'silvered_shortsword',
    name: '+1 Silvered Shortsword',
    slot: 'weapon',
    rarity: 'common',
    requiresAttunement: false,
    costGold: 11,
    proficiencyReq: 'simple_weapons',
    isMagicWeapon: true,
    summary: '+1 simple weapon attack/damage; bypasses undead/lycanthrope resistance.',
    bonuses: { attackBonus: 1, damageBonus: 1 },
  },
  {
    id: 'plus1_quarterstaff',
    name: '+1 Arcane Quarterstaff',
    slot: 'weapon',
    rarity: 'common',
    requiresAttunement: false,
    costGold: 12,
    proficiencyReq: 'simple_weapons',
    isMagicWeapon: true,
    summary: 'Simple arcane focus: +1 Spell Attack & +1 Spell Save DC.',
    bonuses: { attackBonus: 1, spellDcBonus: 1 },
  },
  {
    id: 'steel_buckler_plus1',
    name: '+1 Kite Shield',
    slot: 'attunement',
    rarity: 'common',
    requiresAttunement: false,
    costGold: 12,
    proficiencyReq: 'shields',
    summary: 'Shield: +2 AC (requires Shield proficiency).',
    bonuses: { acBonus: 2 },
  },
  {
    id: 'boots_of_striding',
    name: 'Boots of Striding',
    slot: 'attunement',
    rarity: 'common',
    requiresAttunement: true,
    costGold: 10,
    summary: '+1 Initiative and +5 ft movement speed.',
    bonuses: { initBonus: 1 },
  },
  {
    id: 'cloak_of_billowing',
    name: 'Cloak of Billowing',
    slot: 'attunement',
    rarity: 'common',
    requiresAttunement: true,
    costGold: 8,
    summary: '+1 Initiative from dramatic tabletop entrance.',
    bonuses: { initBonus: 1 },
  },
  {
    id: 'studded_leather_plus1',
    name: 'Studded Leather +1',
    slot: 'armor',
    rarity: 'common',
    requiresAttunement: false,
    costGold: 12,
    proficiencyReq: 'light_armor',
    summary: 'Light Armor: AC 13 + DEX modifier.',
    bonuses: { baseAc: 13 },
  },
  // Uncommon
  {
    id: 'plus2_longsword',
    name: '+2 Frostbrand Blade',
    slot: 'weapon',
    rarity: 'uncommon',
    requiresAttunement: false,
    costGold: 22,
    proficiencyReq: 'martial_weapons',
    isMagicWeapon: true,
    summary: '+2 attack/damage & +1d6 Cold damage on hits.',
    bonuses: { attackBonus: 2, damageBonus: 2, extraDamageDice: '1d6', extraDamageType: 'cold' },
  },
  {
    id: 'plus2_dagger_venom',
    name: '+2 Venomfang Dagger',
    slot: 'weapon',
    rarity: 'uncommon',
    requiresAttunement: false,
    costGold: 20,
    proficiencyReq: 'simple_weapons',
    isMagicWeapon: true,
    summary: '+2 attack/damage & +1d6 Poison damage on hits.',
    bonuses: { attackBonus: 2, damageBonus: 2, extraDamageDice: '1d6', extraDamageType: 'poison' },
  },
  {
    id: 'plus2_arcane_focus',
    name: '+2 Archmage Focus',
    slot: 'attunement',
    rarity: 'uncommon',
    requiresAttunement: true,
    costGold: 22,
    summary: '+2 Spell Attack, +2 Spell Save DC; suppresses basic melee strikes.',
    bonuses: { attackBonus: 2, spellDcBonus: 2, suppressMelee: true },
  },
  {
    id: 'bastion_shield_plus2',
    name: '+2 Bastion Shield',
    slot: 'attunement',
    rarity: 'uncommon',
    requiresAttunement: false,
    costGold: 20,
    proficiencyReq: 'shields',
    summary: 'Shield: +3 AC & +1 Saving Throws (requires Shield proficiency).',
    bonuses: { acBonus: 3, saveBonus: 1 },
  },
  {
    id: 'cloak_of_protection',
    name: 'Cloak of Protection',
    slot: 'attunement',
    rarity: 'uncommon',
    requiresAttunement: true,
    costGold: 16,
    summary: '+1 AC and +1 to all Saving Throws.',
    bonuses: { acBonus: 1, saveBonus: 1 },
  },
  {
    id: 'amulet_of_the_devout',
    name: 'Amulet of the Devout',
    slot: 'attunement',
    rarity: 'uncommon',
    requiresAttunement: true,
    costGold: 16,
    summary: '+30% Healing AI weight and +1 Spell Save DC.',
    bonuses: { healWeightMult: 1.3, spellDcBonus: 1 },
  },
  {
    id: 'wand_of_the_war_mage',
    name: 'Wand of the War Mage',
    slot: 'attunement',
    rarity: 'uncommon',
    requiresAttunement: true,
    costGold: 18,
    summary: '+1 Spell Attack & DC; suppresses basic melee weapon attacks on casters.',
    bonuses: { attackBonus: 1, spellDcBonus: 1, suppressMelee: true },
  },
  {
    id: 'gauntlets_of_ogre_power',
    name: 'Gauntlets of Ogre Power',
    slot: 'attunement',
    rarity: 'uncommon',
    requiresAttunement: true,
    costGold: 18,
    summary: 'Sets STR to 19 while attuned.',
    bonuses: { setStat: { stat: 'str', value: 19 } },
  },
  {
    id: 'mithral_breastplate',
    name: 'Mithral Breastplate +1',
    slot: 'armor',
    rarity: 'uncommon',
    requiresAttunement: false,
    costGold: 18,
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
    costGold: 19,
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
    costGold: 28,
    proficiencyReq: 'martial_weapons',
    isMagicWeapon: true,
    summary: '+1 attack and +2d6 Fire damage on every melee hit.',
    bonuses: { attackBonus: 1, extraDamageDice: '2d6', extraDamageType: 'fire' },
  },
  {
    id: 'stormcaller_halberd',
    name: '+2 Stormcaller Halberd',
    slot: 'weapon',
    rarity: 'rare',
    requiresAttunement: true,
    costGold: 30,
    proficiencyReq: 'martial_weapons',
    isMagicWeapon: true,
    summary: '+2 attack/damage & +1d8 Lightning damage on every hit.',
    bonuses: { attackBonus: 2, damageBonus: 2, extraDamageDice: '1d8', extraDamageType: 'lightning' },
  },
  {
    id: 'studded_leather_plus2',
    name: 'Shadowweave Leather +2',
    slot: 'armor',
    rarity: 'rare',
    requiresAttunement: false,
    costGold: 24,
    proficiencyReq: 'light_armor',
    summary: 'Light Armor: AC 14 + DEX modifier & +1 Initiative.',
    bonuses: { baseAc: 14, initBonus: 1 },
  },
  {
    id: 'plate_armor_plus2',
    name: 'Citadel Full Plate +2',
    slot: 'armor',
    rarity: 'rare',
    requiresAttunement: false,
    costGold: 30,
    proficiencyReq: 'heavy_armor',
    summary: 'Heavy Armor: Flat AC 20 (requires Heavy Armor proficiency).',
    bonuses: { baseAc: 20, maxDexBonus: 0 },
  },
  {
    id: 'headband_of_intellect',
    name: 'Headband of Intellect',
    slot: 'attunement',
    rarity: 'rare',
    requiresAttunement: true,
    costGold: 24,
    summary: 'Sets INT to 19 while attuned.',
    bonuses: { setStat: { stat: 'int', value: 19 } },
  },
  {
    id: 'amulet_of_health',
    name: 'Amulet of Health',
    slot: 'attunement',
    rarity: 'rare',
    requiresAttunement: true,
    costGold: 24,
    summary: 'Sets CON to 19 while attuned (+HP!).',
    bonuses: { setStat: { stat: 'con', value: 19 } },
  },
  {
    id: 'cloak_of_displacement',
    name: 'Cloak of Displacement',
    slot: 'attunement',
    rarity: 'rare',
    requiresAttunement: true,
    costGold: 28,
    summary: 'Attackers suffer Disadvantage on attack rolls against the wearer.',
    bonuses: { attackersDisadvantage: true },
  },
  {
    id: 'staff_of_healing',
    name: 'Staff of Healing',
    slot: 'weapon',
    rarity: 'rare',
    requiresAttunement: true,
    costGold: 26,
    proficiencyReq: 'simple_weapons',
    isMagicWeapon: true,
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
    costGold: 14,
    proficiencyReq: 'martial_weapons',
    isMagicWeapon: true,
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
