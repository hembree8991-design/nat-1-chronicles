import type { RngLike } from '../sim/types.ts';

export type PatronId =
  | 'tymora'
  | 'beshaba'
  | 'oghma'
  | 'talona'
  | 'kossuth'
  | 'umberlee'
  | 'myrkul'
  | 'mask'
  | 'helm'
  | 'tempus'
  | 'mystra'
  | 'bhaal'
  | 'loviatar'
  | 'vecna'
  | 'asmodeus'
  | 'ilmater'
  | 'cyric';

export type BlessingId =
  // Standard Rule-Bending Godly Boons (11)
  | 'tymora_wild_reroll'
  | 'beshaba_loaded_dice'
  | 'oghma_forbidden_grimoire'
  | 'talona_virulent_plague'
  | 'kossuth_pyrebrand'
  | 'umberlee_crashing_tide'
  | 'myrkul_death_harvest'
  | 'mask_shadow_twin'
  | 'helm_bastion_tether'
  | 'tempus_bloodrush'
  | 'mystra_spell_echo'
  // Sacrificial Dark-God Pacts (6)
  | 'bhaal_crimson_tithe'
  | 'loviatar_agony_pact'
  | 'vecna_severed_eye'
  | 'asmodeus_infernal_ledger'
  | 'ilmater_martyrdom'
  | 'cyric_fractured_mind'
  // Patron Ascension Blessings (Post-Boss Act 1 / Act 2 / Act 3 escalations)
  | 'asc_domain_wrath'
  | 'asc_domain_aegis'
  | 'asc_domain_relic'
  | 'asc_domain_champion'
  | 'asc_pact_overload'
  | 'asc_pact_dominion'
  | 'asc_pact_treasury'
  // Legacy compatibility IDs (kept for older tests/saves)
  | 'blessing_shadow'
  | 'blessing_mercy'
  | 'blessing_war'
  | 'blessing_arcane'
  | 'blessing_bulwark'
  | 'blessing_fortune';

export interface BlessingDef {
  id: BlessingId;
  patronId: PatronId;
  name: string;
  patron: string;
  domain: string;
  sigil: string;
  accent: string;
  sacrificial: boolean;
  isAscension?: boolean;
  boonText: string;
  priceText?: string;
  summary: string;
  lore: string;
}

export interface PatronProfile {
  id: PatronId;
  name: string;
  domain: string;
  sigil: string;
  accent: string;
  sacrificial: boolean;
  startingBoonId: BlessingId;
  ascensionFlavor: {
    wrathName: string;
    aegisName: string;
    relicName: string;
    championName: string;
    lore: string;
  };
}

export const PATRON_PROFILES: Record<PatronId, PatronProfile> = {
  tymora: {
    id: 'tymora',
    name: 'Tymora, Lady Luck',
    domain: 'FORTUNE',
    sigil: '❂',
    accent: '#fbbf24',
    sacrificial: false,
    startingBoonId: 'tymora_wild_reroll',
    ascensionFlavor: {
      wrathName: "Tymora's Golden Cascade",
      aegisName: "Tymora's Charmed Ward",
      relicName: "Tymora's Jackpot Vault",
      championName: "Tymora's Fated Champion",
      lore: 'Luck favors the bold who keep rolling after the boss falls.',
    },
  },
  beshaba: {
    id: 'beshaba',
    name: 'Beshaba, Maid of Misfortune',
    domain: 'MISFORTUNE',
    sigil: '⚅',
    accent: '#c084fc',
    sacrificial: false,
    startingBoonId: 'beshaba_loaded_dice',
    ascensionFlavor: {
      wrathName: "Beshaba's Jinxed Ruin",
      aegisName: "Beshaba's Hex Barrier",
      relicName: "Beshaba's Stolen Reliquary",
      championName: "Beshaba's Cursed Outcast",
      lore: 'Every shattered boss crown invites deeper misfortune upon your next foes.',
    },
  },
  oghma: {
    id: 'oghma',
    name: 'Oghma, Lord of Knowledge',
    domain: 'KNOWLEDGE',
    sigil: '✦',
    accent: '#38bdf8',
    sacrificial: false,
    startingBoonId: 'oghma_forbidden_grimoire',
    ascensionFlavor: {
      wrathName: "Oghma's Runic Mastery",
      aegisName: "Oghma's Foresight Bulwark",
      relicName: "Oghma's Vaulted Codex",
      championName: "Oghma's Lorekeeper Champion",
      lore: 'With each conquered Act, another sealed folio opens in starlight.',
    },
  },
  talona: {
    id: 'talona',
    name: 'Talona, Lady of Poison',
    domain: 'PLAGUE',
    sigil: '☣',
    accent: '#4ade80',
    sacrificial: false,
    startingBoonId: 'talona_virulent_plague',
    ascensionFlavor: {
      wrathName: "Talona's Pandemic Surge",
      aegisName: "Talona's Venom-Hardened Carapace",
      relicName: "Talona's Blighted Reliquary",
      championName: "Talona's Plague-Bearer",
      lore: 'The contagion mutates and sharpens as the march deepens.',
    },
  },
  kossuth: {
    id: 'kossuth',
    name: 'Kossuth, Lord of Flames',
    domain: 'PYRE',
    sigil: '🔥',
    accent: '#f97316',
    sacrificial: false,
    startingBoonId: 'kossuth_pyrebrand',
    ascensionFlavor: {
      wrathName: "Kossuth's Conflagration",
      aegisName: "Kossuth's Cinder Aegis",
      relicName: "Kossuth's Crucible Spoils",
      championName: "Kossuth's Ashborn Champion",
      lore: 'Purified in bossfire, your flames burn hotter than obsidian.',
    },
  },
  umberlee: {
    id: 'umberlee',
    name: 'Umberlee, Bitch Queen',
    domain: 'TEMPEST',
    sigil: '〰',
    accent: '#22d3ee',
    sacrificial: false,
    startingBoonId: 'umberlee_crashing_tide',
    ascensionFlavor: {
      wrathName: "Umberlee's Maelstrom",
      aegisName: "Umberlee's Abyssal Undertow",
      relicName: "Umberlee's Sunken Hoard",
      championName: "Umberlee's Storm-Crowned Herald",
      lore: 'The storm swells into a hurricane as you breach the next Act.',
    },
  },
  myrkul: {
    id: 'myrkul',
    name: 'Myrkul, Lord of Bones',
    domain: 'HARVEST',
    sigil: '☠',
    accent: '#a78bfa',
    sacrificial: false,
    startingBoonId: 'myrkul_death_harvest',
    ascensionFlavor: {
      wrathName: "Myrkul's Scythe Ascension",
      aegisName: "Myrkul's Ossuary Shell",
      relicName: "Myrkul's Tomb Reliquary",
      championName: "Myrkul's Pale Revenant",
      lore: 'Every fallen warlord feeds the ledger of the pale crown.',
    },
  },
  mask: {
    id: 'mask',
    name: 'Mask, Lord of Shadows',
    domain: 'SHADOW',
    sigil: '◈',
    accent: '#818cf8',
    sacrificial: false,
    startingBoonId: 'mask_shadow_twin',
    ascensionFlavor: {
      wrathName: "Mask's Nightblade Ascension",
      aegisName: "Mask's Umbral Shroud",
      relicName: "Mask's Vault Heist",
      championName: "Mask's Phantom Operative",
      lore: 'Step through the boss’s falling shadow into the next Act unseen.',
    },
  },
  helm: {
    id: 'helm',
    name: 'Helm, The Vigilant One',
    domain: 'BASTION',
    sigil: '⛨',
    accent: '#facc15',
    sacrificial: false,
    startingBoonId: 'helm_bastion_tether',
    ascensionFlavor: {
      wrathName: "Helm's Righteous Smite",
      aegisName: "Helm's Unyielding Citadel",
      relicName: "Helm's Armory Decree",
      championName: "Helm's Sworn Sentinel",
      lore: 'The Watchful Eye elevates those who never yielded the line.',
    },
  },
  tempus: {
    id: 'tempus',
    name: 'Tempus, Lord of Battles',
    domain: 'WAR',
    sigil: '⚔',
    accent: '#ef4444',
    sacrificial: false,
    startingBoonId: 'tempus_bloodrush',
    ascensionFlavor: {
      wrathName: "Tempus's Warlord Ascendancy",
      aegisName: "Tempus's Iron Vanguard",
      relicName: "Tempus's Spoils of Victory",
      championName: "Tempus's Battle-Born Legend",
      lore: 'Honorable blood spilled in conquest demands sharper steel ahead.',
    },
  },
  mystra: {
    id: 'mystra',
    name: 'Mystra, Mother of All Magic',
    domain: 'WEAVE',
    sigil: '✧',
    accent: '#60a5fa',
    sacrificial: false,
    startingBoonId: 'mystra_spell_echo',
    ascensionFlavor: {
      wrathName: "Mystra's Grand Resonance",
      aegisName: "Mystra's Silver Mantle",
      relicName: "Mystra's Mythallar Relic",
      championName: "Mystra's Chosen Arcanist",
      lore: 'The Weave sings in higher octaves for those who shatter Act Wardens.',
    },
  },
  bhaal: {
    id: 'bhaal',
    name: 'Bhaal, Lord of Murder',
    domain: 'MURDER PACT',
    sigil: '🩸',
    accent: '#dc2626',
    sacrificial: true,
    startingBoonId: 'bhaal_crimson_tithe',
    ascensionFlavor: {
      wrathName: "Bhaal's Slaughter Ascension",
      aegisName: "Bhaal's Blood-Drink Dominion",
      relicName: "Bhaal's Red Offering",
      championName: "Bhaal's Murder-Born Legend",
      lore: 'The Lord of Murder rewards a boss’s skull with hungrier blades.',
    },
  },
  loviatar: {
    id: 'loviatar',
    name: 'Loviatar, Maiden of Pain',
    domain: 'AGONY PACT',
    sigil: '⛓',
    accent: '#be123c',
    sacrificial: true,
    startingBoonId: 'loviatar_agony_pact',
    ascensionFlavor: {
      wrathName: "Loviatar's Ecstasy of Ruin",
      aegisName: "Loviatar's Scourge Ward",
      relicName: "Loviatar's Iron Reliquary",
      championName: "Loviatar's Flagellant Legend",
      lore: 'Endure the lash of one Act to wield sharper agony in the next.',
    },
  },
  vecna: {
    id: 'vecna',
    name: 'Vecna, The Whispered One',
    domain: 'LICH PACT',
    sigil: '◉',
    accent: '#9333ea',
    sacrificial: true,
    startingBoonId: 'vecna_severed_eye',
    ascensionFlavor: {
      wrathName: "Vecna's Whispered Dominion",
      aegisName: "Vecna's Phylactery Veil",
      relicName: "Vecna's Forbidden Artifact",
      championName: "Vecna's Undying Scholar",
      lore: 'Secrets torn from fallen Act Lords empower the Whispered One’s chosen.',
    },
  },
  asmodeus: {
    id: 'asmodeus',
    name: 'Asmodeus, Archduke of Nessus',
    domain: 'INFERNAL PACT',
    sigil: '⚖',
    accent: '#b91c1c',
    sacrificial: true,
    startingBoonId: 'asmodeus_infernal_ledger',
    ascensionFlavor: {
      wrathName: "Asmodeus's Hellfire Clause",
      aegisName: "Asmodeus's Iron Contract",
      relicName: "Asmodeus's Sovereign Vault",
      championName: "Asmodeus's Infernal Contractor",
      lore: 'Every conquered Act compounds your infernal dividend.',
    },
  },
  ilmater: {
    id: 'ilmater',
    name: 'Ilmater, The Crying God',
    domain: 'MARTYR PACT',
    sigil: '✚',
    accent: '#e11d48',
    sacrificial: true,
    startingBoonId: 'ilmater_martyrdom',
    ascensionFlavor: {
      wrathName: "Ilmater's Burden of Grace",
      aegisName: "Ilmater's Unbreakable Vow",
      relicName: "Ilmater's Sacred Reliquary",
      championName: "Ilmater's Sworn Martyr",
      lore: 'Those who bear the wounds of an Act receive deeper grace.',
    },
  },
  cyric: {
    id: 'cyric',
    name: 'Cyric, Prince of Lies',
    domain: 'MADNESS PACT',
    sigil: '✺',
    accent: '#991b1b',
    sacrificial: true,
    startingBoonId: 'cyric_fractured_mind',
    ascensionFlavor: {
      wrathName: "Cyric's Delirium Spike",
      aegisName: "Cyric's Mirror Illusion",
      relicName: "Cyric's Stolen Crown-Spoil",
      championName: "Cyric's Unhinged Prodigy",
      lore: 'Sanity fractures further—and strikes twice as fast.',
    },
  },
};

export const BLESSINGS: Record<BlessingId, BlessingDef> = {
  // === 11 STANDARD RULE-BENDING GODLY BOONS ===
  tymora_wild_reroll: {
    id: 'tymora_wild_reroll',
    patronId: 'tymora',
    name: "Tymora's Wild Re-Roll",
    patron: 'Tymora, Lady Luck',
    domain: 'FORTUNE',
    sigil: '❂',
    accent: '#fbbf24',
    sacrificial: false,
    boonText:
      'Immediately rerolls party spells, fighting styles, and traits across an expanded cross-class pool, grants +1 Max DM Inspiration, AND unlocks a one-time free Pre-Fight-1 Class & Subclass Swap on every hero sheet [I].',
    summary:
      'Rerolls party spells/styles/traits, +1 Max DM Inspiration, & unlocks a one-time free Pre-Fight-1 Class/Subclass Swap [I].',
    lore: 'Toss the silver coin high enough and even destiny forgets its script.',
  },
  beshaba_loaded_dice: {
    id: 'beshaba_loaded_dice',
    patronId: 'beshaba',
    name: "Beshaba's Loaded Dice",
    patron: 'Beshaba, Maid of Misfortune',
    domain: 'MISFORTUNE',
    sigil: '⚅',
    accent: '#c084fc',
    sacrificial: false,
    boonText:
      'Rolling a Nat 1 triggers an immediate free counter-attack or cantrip; every enemy Nat 20 backfires for 2d6 Psychic backlash.',
    summary:
      'Hero Nat 1 triggers free counter-attack/cantrip; enemy Nat 20 deals 2d6 Psychic backlash.',
    lore: 'When the die betrays you, let the antlered shadow bite back.',
  },
  oghma_forbidden_grimoire: {
    id: 'oghma_forbidden_grimoire',
    patronId: 'oghma',
    name: "Oghma's Forbidden Grimoire",
    patron: 'Oghma, Lord of Knowledge',
    domain: 'KNOWLEDGE',
    sigil: '✦',
    accent: '#38bdf8',
    sacrificial: false,
    boonText:
      '+2 prepared spell slots and 2 bonus cross-class spells per caster; non-cantrip casts have a 20% chance to trigger a Wild Magic Surge.',
    summary:
      '+2 prepared slots & 2 bonus spells; 20% Wild Magic Surge on non-cantrip casts.',
    lore: 'Pages inked in starlight rarely stay neatly inside their margins.',
  },
  talona_virulent_plague: {
    id: 'talona_virulent_plague',
    patronId: 'talona',
    name: "Talona's Virulent Plague",
    patron: 'Talona, Lady of Poison',
    domain: 'PLAGUE',
    sigil: '☣',
    accent: '#4ade80',
    sacrificial: false,
    boonText:
      'Poison/Acid damage or Poisoned spreads to the nearest foe within 15 ft; Poisoned enemies suffer 1d6 Necrotic rot whenever they act.',
    summary:
      'Poison/Acid & Poisoned spread within 15 ft; Poisoned foes take 1d6 Necrotic rot when acting.',
    lore: 'A single drop on the blade turns a shield wall into a fever ward.',
  },
  kossuth_pyrebrand: {
    id: 'kossuth_pyrebrand',
    patronId: 'kossuth',
    name: "Kossuth's Pyrebrand",
    patron: 'Kossuth, Lord of Flames',
    domain: 'PYRE',
    sigil: '🔥',
    accent: '#f97316',
    sacrificial: false,
    boonText:
      'Fire damage ignites targets with Burning; melee hits against Burning foes detonate a 10 ft 1d8 Fire Cinder Blast.',
    summary:
      'Fire damage applies Burning; melee hits vs Burning targets detonate a 10 ft 1d8 Fire Cinder Blast.',
    lore: 'Strike the ember hard enough and the whole line catches.',
  },
  umberlee_crashing_tide: {
    id: 'umberlee_crashing_tide',
    patronId: 'umberlee',
    name: "Umberlee's Crashing Tide",
    patron: 'Umberlee, Bitch Queen',
    domain: 'TEMPEST',
    sigil: '〰',
    accent: '#22d3ee',
    sacrificial: false,
    boonText:
      'Cold and Lightning hits hurl foes back 10 ft; slamming into arena borders or another unit deals 2d6 Bludgeoning damage and knocks them Prone.',
    summary:
      'Cold/Lightning hits knock back 10 ft; slamming into walls/units deals 2d6 Bludgeoning + Prone.',
    lore: 'The breaker drags iron and bone alike across the reef.',
  },
  myrkul_death_harvest: {
    id: 'myrkul_death_harvest',
    patronId: 'myrkul',
    name: "Myrkul's Death Harvest",
    patron: 'Myrkul, Lord of Bones',
    domain: 'HARVEST',
    sigil: '☠',
    accent: '#a78bfa',
    sacrificial: false,
    boonText:
      'Whenever any unit dies, the lowest-HP hero gains 1d8+3 Temp HP and the next party hit deals +1d6 Necrotic damage (stacks up to 3x).',
    summary:
      'Any death grants lowest-HP hero 1d8+3 Temp HP and +1d6 Necrotic on next party hit (up to 3x).',
    lore: 'Nothing falls in vain while the pale scythe keeps tally.',
  },
  mask_shadow_twin: {
    id: 'mask_shadow_twin',
    patronId: 'mask',
    name: "Mask's Shadow Twin",
    patron: 'Mask, Lord of Shadows',
    domain: 'SHADOW',
    sigil: '◈',
    accent: '#818cf8',
    sacrificial: false,
    boonText:
      'Spawns a front-line Shadow Decoy at battle start that bursts into blinding smoke on death; Sneak Attack works without an adjacent ally.',
    summary:
      'Spawns front-line Shadow Decoy that bursts into smoke on death; Sneak Attack works solo.',
    lore: 'Why trade blows in the light when your shadow can take the first blade?',
  },
  helm_bastion_tether: {
    id: 'helm_bastion_tether',
    patronId: 'helm',
    name: "Helm's Bastion Tether",
    patron: 'Helm, The Vigilant One',
    domain: 'BASTION',
    sigil: '⛨',
    accent: '#facc15',
    sacrificial: false,
    boonText:
      'Projects a radiant Force tether between your two frontmost heroes, damaging/slowing crossing foes and granting +2 AC Half Cover to backliners.',
    summary:
      'Force tether between frontmost heroes damages/slows crossing foes & gives backliners +2 AC.',
    lore: 'None pass the gauntlet unmeasured.',
  },
  tempus_bloodrush: {
    id: 'tempus_bloodrush',
    patronId: 'tempus',
    name: "Tempus's Bloodrush",
    patron: 'Tempus, Lord of Battles',
    domain: 'WAR',
    sigil: '⚔',
    accent: '#ef4444',
    sacrificial: false,
    boonText:
      'Once per battle per hero, dropping below 50% HP immediately resets 50% of their Action timer and grants +15 ft movement speed.',
    summary:
      'Dropping below 50% HP (1/fight) resets 50% Action cooldown and grants +15 ft speed.',
    lore: 'The horn sounds loudest when the shield cracks.',
  },
  mystra_spell_echo: {
    id: 'mystra_spell_echo',
    patronId: 'mystra',
    name: "Mystra's Spell-Echo",
    patron: 'Mystra, Mother of All Magic',
    domain: 'WEAVE',
    sigil: '✧',
    accent: '#60a5fa',
    sacrificial: false,
    boonText:
      'Every 3rd spell cast by a hero automatically echoes for free at 60% power without consuming an additional spell slot.',
    summary:
      'Every 3rd spell cast echoes automatically at 60% power for free.',
    lore: 'Pluck one silver thread of the Weave and a harmonic answers.',
  },

  // === 6 SACRIFICIAL DARK-GOD PACTS ===
  bhaal_crimson_tithe: {
    id: 'bhaal_crimson_tithe',
    patronId: 'bhaal',
    name: "Bhaal's Crimson Tithe",
    patron: 'Bhaal, Lord of Murder',
    domain: 'MURDER PACT',
    sigil: '🩸',
    accent: '#dc2626',
    sacrificial: true,
    boonText:
      '+1d8 Necrotic damage on single-target/melee hits, expanded 19–20 Crit range, and full Action reset on kill.',
    priceText:
      'All heroes suffer 2 bleed damage every combat cycle and receive -50% healing.',
    summary:
      'BOON: +1d8 Necrotic on hits, 19–20 Crit, action reset on kill | PRICE: 2 bleed/cycle & -50% healing.',
    lore: 'He asks only that the floor stay wet—whose blood matters little.',
  },
  loviatar_agony_pact: {
    id: 'loviatar_agony_pact',
    patronId: 'loviatar',
    name: "Loviatar's Agony Pact",
    patron: 'Loviatar, Maiden of Pain',
    domain: 'AGONY PACT',
    sigil: '⛓',
    accent: '#be123c',
    sacrificial: true,
    boonText:
      'Taking damage grants +2 Attack & Spell Save DC (stacking up to +6) and reflects 50% of melee damage taken as Psychic.',
    priceText:
      'No Medium or Heavy armor AC bonus, and -15% Max HP across the party.',
    summary:
      'BOON: Taking damage grants +2 Atk/DC (max +6) & 50% melee Psychic reflect | PRICE: No Med/Heavy armor AC & -15% Max HP.',
    lore: 'Shed the plate. Feel the edge. Return every lash twofold.',
  },
  vecna_severed_eye: {
    id: 'vecna_severed_eye',
    patronId: 'vecna',
    name: "Vecna's Severed Eye",
    patron: 'Vecna, The Whispered One',
    domain: 'LICH PACT',
    sigil: '◉',
    accent: '#9333ea',
    sacrificial: true,
    boonText:
      '+2 Spell Save DC, 2 bonus higher-tier spells per caster, and an instant ready Action timer on the opening cast of battle.',
    priceText:
      'Party loses Darkvision and heroes perish after only 2 failed Death Saves instead of 3.',
    summary:
      'BOON: +2 Spell DC, 2 bonus higher-tier spells, instant first cast | PRICE: Lose Darkvision & die at 2 failed Death Saves.',
    lore: 'Trade one mortal eye for the whispered secrets of the tomb.',
  },
  asmodeus_infernal_ledger: {
    id: 'asmodeus_infernal_ledger',
    patronId: 'asmodeus',
    name: "Asmodeus's Infernal Ledger",
    patron: 'Asmodeus, Archduke of Nessus',
    domain: 'INFERNAL PACT',
    sigil: '⚖',
    accent: '#b91c1c',
    sacrificial: true,
    boonText:
      '+120 starting Gold immediately, +1 Attunement slot per hero (4 max), and free Town Tavern board rerolls.',
    priceText:
      'Lose 15% of current Gold after every fight; entering combat with 0 Gold inflicts Frightened for 1 cycle.',
    summary:
      'BOON: +120 Gold, +1 Attunement slot, free Town rerolls | PRICE: -15% Gold after every fight (0 Gold = Frightened).',
    lore: 'Sign on the brimstone line—interest compounds after every clash.',
  },
  ilmater_martyrdom: {
    id: 'ilmater_martyrdom',
    patronId: 'ilmater',
    name: "Ilmater's Martyrdom",
    patron: 'Ilmater, The Crying God',
    domain: 'MARTYR PACT',
    sigil: '✚',
    accent: '#e11d48',
    sacrificial: true,
    boonText:
      'Healthiest ally intercepts lethal blows meant for companions, +3 to all Saving Throws, and 1d6 HP regeneration per cycle.',
    priceText:
      'Heroes cannot equip Magic Weapons and deal -25% damage to targets above 75% HP.',
    summary:
      'BOON: Healthiest ally intercepts lethal blows, +3 Saves, 1d6 regen/cycle | PRICE: No Magic Weapons & -25% dmg vs >75% HP foes.',
    lore: 'Bear the lash for your kin; let plain iron suffice.',
  },
  cyric_fractured_mind: {
    id: 'cyric_fractured_mind',
    patronId: 'cyric',
    name: "Cyric's Fractured Mind",
    patron: 'Cyric, Prince of Lies',
    domain: 'MADNESS PACT',
    sigil: '✺',
    accent: '#991b1b',
    sacrificial: true,
    boonText:
      '35% faster action cycles (0.65x cooldowns) and every 3rd action unleashes a free bonus attack or cantrip.',
    priceText:
      'Every action has a 15% chance to target a random valid unit—including allies.',
    summary:
      'BOON: 35% faster actions & free bonus attack/cantrip every 3rd action | PRICE: 15% chance to target any random unit (allies included).',
    lore: 'Speed beyond reason—and reason is the first casualty.',
  },

  // === PATRON ASCENSION BLESSINGS (Post-Boss Same-Patron Escalations) ===
  asc_domain_wrath: {
    id: 'asc_domain_wrath',
    patronId: 'tempus',
    name: 'Patron Ascension: Domain Wrath',
    patron: 'Chosen Patron',
    domain: 'ASCENSION · WRATH',
    sigil: '✦',
    accent: '#f59e0b',
    sacrificial: false,
    isAscension: true,
    boonText:
      'Party permanently gains +2 Weapon & Spell Attack, +2 Spell Save DC, and +1d6 bonus damage on every attack & offensive spell.',
    summary: '+2 Atk/Spell DC and +1d6 damage across the party.',
    lore: 'Your Patron’s domain swells to overwhelm the next Act.',
  },
  asc_domain_aegis: {
    id: 'asc_domain_aegis',
    patronId: 'helm',
    name: 'Patron Ascension: Sanctified Aegis',
    patron: 'Chosen Patron',
    domain: 'ASCENSION · AEGIS',
    sigil: '⛨',
    accent: '#38bdf8',
    sacrificial: false,
    isAscension: true,
    boonText:
      'All heroes gain +15% Max HP, +2 AC, +2 to all Saving Throws, +1 Max DM Inspiration, and begin every fight with +12 Temporary HP.',
    summary: '+15% Max HP, +2 AC/Saves, +1 Max Inspiration & +12 Temp HP each fight.',
    lore: 'Your Patron wraps your champions in an unyielding Mantle of Ascension.',
  },
  asc_domain_relic: {
    id: 'asc_domain_relic',
    patronId: 'tymora',
    name: 'Patron Ascension: Vault of Legend',
    patron: 'Chosen Patron',
    domain: 'ASCENSION · RELIC',
    sigil: '👑',
    accent: '#f5c443',
    sacrificial: false,
    isAscension: true,
    boonText:
      'Immediately bestows 1 guaranteed Golden Legendary Equipment relic into your Party Pack, +85 Gold, and refills all Spell Slots & Class Charges.',
    summary: 'Grants 1 Legendary Equipment item, +85 Gold, and full resource recovery.',
    lore: 'A relic forged at your Patron’s altar drops into your hands.',
  },
  asc_domain_champion: {
    id: 'asc_domain_champion',
    patronId: 'oghma',
    name: 'Patron Ascension: Herald of Legend',
    patron: 'Chosen Patron',
    domain: 'ASCENSION · HERALD',
    sigil: '★',
    accent: '#fbbf24',
    sacrificial: false,
    isAscension: true,
    boonText:
      'Summons a named Legendary Recruit (with a Bonus Feat) directly to your roster (or grants +1 Bonus Feat to every living hero if roster is full) & heals 100% HP.',
    summary: 'Recruits a Legendary Champion (or grants +1 Bonus Feat to all heroes) + full heal.',
    lore: 'A fabled servant of your Patron answers the trumpet of your victory.',
  },
  asc_pact_overload: {
    id: 'asc_pact_overload',
    patronId: 'bhaal',
    name: 'Dark Pact Escalation: Blood Overload',
    patron: 'Dark Patron',
    domain: 'ASCENDED PACT',
    sigil: '🩸',
    accent: '#dc2626',
    sacrificial: true,
    isAscension: true,
    boonText:
      'All heroes gain +25% faster Action cycles, +3 Attack & Spell DC, and Crits on 19–20 across weapons & spells.',
    priceText:
      'All heroes start each battle with 1 Wounded stack (-10% Max HP) until healed at Town.',
    summary: 'BOON: +25% speed, +3 Atk/DC, 19–20 Crits | PRICE: Start fights with 1 Wounded stack.',
    lore: 'Sign the second clause in deeper crimson.',
  },
  asc_pact_dominion: {
    id: 'asc_pact_dominion',
    patronId: 'vecna',
    name: 'Dark Pact Escalation: Eldritch Dominion',
    patron: 'Dark Patron',
    domain: 'ASCENDED PACT',
    sigil: '◉',
    accent: '#9333ea',
    sacrificial: true,
    isAscension: true,
    boonText:
      '+1 bonus Spell Slot of Levels 1–4 for all casters, +1 Class Charge max for all martials, and +2d6 Necrotic/Psychic on first hit each turn.',
    priceText:
      'Healing received in combat is reduced by 20%.',
    summary: 'BOON: +1 Slots/Charges & +2d6 bonus dmg | PRICE: -20% healing received.',
    lore: 'Forbidden power floods every vein of your warband.',
  },
  asc_pact_treasury: {
    id: 'asc_pact_treasury',
    patronId: 'asmodeus',
    name: 'Dark Pact Escalation: Sovereign Tithe',
    patron: 'Dark Patron',
    domain: 'ASCENDED PACT',
    sigil: '⚖',
    accent: '#b91c1c',
    sacrificial: true,
    isAscension: true,
    boonText:
      'Immediately claims 1 Golden Legendary Equipment item + 140 Gold + 1 extra Attunement slot (up to 4).',
    priceText:
      'Enemies gain +10% damage against your party while you carry over 100 Gold.',
    summary: 'BOON: 1 Legendary Item + 140G + 4th Attunement | PRICE: Foes deal +10% dmg if >100G.',
    lore: 'Greed sharpens both blade and predator.',
  },

  // === LEGACY COMPATIBILITY ALIASES ===
  blessing_shadow: {
    id: 'blessing_shadow',
    patronId: 'mask',
    name: 'Boon of the Shadow Veil',
    patron: 'Lord of Shadows',
    domain: 'SHADOW',
    sigil: '◈',
    accent: '#a78bfa',
    sacrificial: false,
    boonText: 'Skirmishers & piercing attacks deal +3 damage with 19–20 Crit; +2 Initiative.',
    summary: 'Skirmishers & piercing attacks deal +3 damage (19–20 Crit); +2 Initiative.',
    lore: 'Strike before the lantern flickers, and leave only echoes.',
  },
  blessing_mercy: {
    id: 'blessing_mercy',
    patronId: 'ilmater',
    name: 'Grace of the Silver Chalice',
    patron: 'Lady of Mercy',
    domain: 'MERCY',
    sigil: '✚',
    accent: '#4cd97b',
    sacrificial: false,
    boonText: '+30% healing power and first revive ignores Wounded penalty.',
    summary: '+30% healing power; revived heroes ignore first Wounded stack.',
    lore: 'No companion falls beyond the reach of silver light.',
  },
  blessing_war: {
    id: 'blessing_war',
    patronId: 'tempus',
    name: 'Fury of the Iron Banner',
    patron: 'Lord of Battles',
    domain: 'WAR',
    sigil: '⚔',
    accent: '#f97316',
    sacrificial: false,
    boonText: '+1 weapon hit, +2 melee damage, and +1 AC for Frontliners.',
    summary: '+1 weapon hit, +2 melee damage; Frontliners gain +1 AC.',
    lore: 'Steel rings truest where the shield wall refuses to bend.',
  },
  blessing_arcane: {
    id: 'blessing_arcane',
    patronId: 'mystra',
    name: 'Spark of the Weave',
    patron: 'Mistress of Magic',
    domain: 'ARCANE',
    sigil: '✦',
    accent: '#38bdf8',
    sacrificial: false,
    boonText: '+2 Spell Attack, +2 Spell DC, and +3 bonus spell damage.',
    summary: '+2 Spell Attack/DC and +3 bonus spell damage.',
    lore: 'Every syllable bends the borderland air into starfire.',
  },
  blessing_bulwark: {
    id: 'blessing_bulwark',
    patronId: 'helm',
    name: 'Aegis of the Mountain',
    patron: 'Soulforger',
    domain: 'BULWARK',
    sigil: '⛨',
    accent: '#facc15',
    sacrificial: false,
    boonText: '+15% Max HP in combat and +1 to all Saving Throws.',
    summary: '+15% Max HP in combat and +1 to all Saving Throws.',
    lore: 'Endure like old granite beneath the goblin tide.',
  },
  blessing_fortune: {
    id: 'blessing_fortune',
    patronId: 'tymora',
    name: 'Favor of the Laughing Coin',
    patron: 'Lady Luck',
    domain: 'FORTUNE',
    sigil: '❂',
    accent: '#fbbf24',
    sacrificial: false,
    boonText: '+1 Max DM Inspiration, +25% Gold spoils, and reroll first Nat 1 per fight.',
    summary: '+1 Max DM Inspiration, +25% Gold, and first Nat 1 reroll.',
    lore: 'Even a natural one can bounce onto the golden edge.',
  },
};

const ACTIVE_STANDARD_IDS: BlessingId[] = [
  'tymora_wild_reroll',
  'beshaba_loaded_dice',
  'oghma_forbidden_grimoire',
  'talona_virulent_plague',
  'kossuth_pyrebrand',
  'umberlee_crashing_tide',
  'myrkul_death_harvest',
  'mask_shadow_twin',
  'helm_bastion_tether',
  'tempus_bloodrush',
  'mystra_spell_echo',
];

const ACTIVE_SACRIFICIAL_IDS: BlessingId[] = [
  'bhaal_crimson_tithe',
  'loviatar_agony_pact',
  'vecna_severed_eye',
  'asmodeus_infernal_ledger',
  'ilmater_martyrdom',
  'cyric_fractured_mind',
];

export const STANDARD_BOONS: BlessingDef[] = ACTIVE_STANDARD_IDS.map((id) => BLESSINGS[id]);
export const SACRIFICIAL_PACTS: BlessingDef[] = ACTIVE_SACRIFICIAL_IDS.map((id) => BLESSINGS[id]);
export const BLESSING_LIST: BlessingDef[] = [...STANDARD_BOONS, ...SACRIFICIAL_PACTS];

function shuffleWithRng<T>(items: T[], rng: RngLike): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng.chance() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Drafts `count` Boons (default 3) guaranteeing at least 1 Standard Godly Boon
 * and at least 1 Sacrificial Dark-God Pact whenever available!
 */
export function pickBlessingChoices(
  rng: RngLike,
  owned: BlessingId[],
  count = 3,
): BlessingDef[] {
  const stdPool = shuffleWithRng(
    STANDARD_BOONS.filter((b) => !owned.includes(b.id)),
    rng,
  );
  const darkPool = shuffleWithRng(
    SACRIFICIAL_PACTS.filter((b) => !owned.includes(b.id)),
    rng,
  );

  const chosen: BlessingDef[] = [];
  if (stdPool.length > 0 && chosen.length < count) {
    chosen.push(stdPool.shift()!);
  }
  if (darkPool.length > 0 && chosen.length < count) {
    chosen.push(darkPool.shift()!);
  }

  const remainder = shuffleWithRng([...stdPool, ...darkPool], rng);
  while (chosen.length < count && remainder.length > 0) {
    chosen.push(remainder.shift()!);
  }
  return shuffleWithRng(chosen, rng);
}

/**
 * Post-Boss Patron Continuity: returns 3 Patron Ascension Blessings exclusively from the
 * player's chosen Patron (thematic escalations of their God's domain or Dark-God Sacrificial Pact).
 */
export function pickPatronAscensionChoices(
  rng: RngLike,
  patronId: PatronId,
  owned: BlessingId[],
): BlessingDef[] {
  const profile = PATRON_PROFILES[patronId] ?? PATRON_PROFILES.tymora;
  const isDark = profile.sacrificial;

  const baseCandidates: BlessingId[] = isDark
    ? ['asc_pact_overload', 'asc_pact_dominion', 'asc_pact_treasury', 'asc_domain_champion']
    : ['asc_domain_wrath', 'asc_domain_aegis', 'asc_domain_relic', 'asc_domain_champion'];

  const unseen = baseCandidates.filter((id) => !owned.includes(id));
  const poolIds = unseen.length >= 3 ? unseen : baseCandidates;
  const pickedIds = shuffleWithRng(poolIds, rng).slice(0, 3);

  return pickedIds.map((id) => {
    const base = BLESSINGS[id];
    let thematicName = base.name;
    if (id === 'asc_domain_wrath' || id === 'asc_pact_overload') {
      thematicName = profile.ascensionFlavor.wrathName;
    } else if (id === 'asc_domain_aegis' || id === 'asc_pact_dominion') {
      thematicName = profile.ascensionFlavor.aegisName;
    } else if (id === 'asc_domain_relic' || id === 'asc_pact_treasury') {
      thematicName = profile.ascensionFlavor.relicName;
    } else if (id === 'asc_domain_champion') {
      thematicName = profile.ascensionFlavor.championName;
    }
    return {
      ...base,
      patronId: profile.id,
      name: thematicName,
      patron: profile.name,
      domain: `${profile.domain} · ASCENSION`,
      sigil: profile.sigil,
      accent: profile.accent,
      lore: profile.ascensionFlavor.lore,
    };
  });
}
