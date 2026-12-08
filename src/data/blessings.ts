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
  // 11 New Standard Patrons
  | 'lathander'
  | 'selune'
  | 'tyr'
  | 'sune'
  | 'silvanus'
  | 'gond'
  | 'kelemvor'
  | 'moradin'
  | 'corellon'
  | 'waukeen'
  | 'bahamut'
  // 6 Original Sacrificial Dark-God Patrons
  | 'bhaal'
  | 'loviatar'
  | 'vecna'
  | 'asmodeus'
  | 'ilmater'
  | 'cyric'
  // 6 New Sacrificial / High-Tradeoff Patrons (including Ao's Mortal Avatar!)
  | 'ao'
  | 'shar'
  | 'bane'
  | 'talos'
  | 'tharizdun'
  | 'tiamat';

export type BlessingId =
  // Standard Rule-Bending Godly Boons (22)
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
  | 'lathander_dawn_rebirth'
  | 'selune_silver_eclipse'
  | 'tyr_scales_of_justice'
  | 'sune_rapturous_aura'
  | 'silvanus_living_roots'
  | 'gond_clockwork_arsenal'
  | 'kelemvor_fated_verdict'
  | 'moradin_anvil_heart'
  | 'corellon_blade_dance'
  | 'waukeen_gilded_tide'
  | 'bahamut_platinum_breath'
  // Sacrificial Dark-God & High-Tradeoff Pacts (12)
  | 'bhaal_crimson_tithe'
  | 'loviatar_agony_pact'
  | 'vecna_severed_eye'
  | 'asmodeus_infernal_ledger'
  | 'ilmater_martyrdom'
  | 'cyric_fractured_mind'
  | 'ao_mortal_avatar'
  | 'shar_empty_veil'
  | 'bane_iron_tyranny'
  | 'talos_cataclysm_oath'
  | 'tharizdun_entropic_rift'
  | 'tiamat_five_heads'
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
  // === 11 NEW STANDARD PATRONS ===
  lathander: {
    id: 'lathander',
    name: 'Lathander, The Morninglord',
    domain: 'DAWN',
    sigil: '☀',
    accent: '#f59e0b',
    sacrificial: false,
    startingBoonId: 'lathander_dawn_rebirth',
    ascensionFlavor: {
      wrathName: "Lathander's Solar Flare",
      aegisName: "Lathander's Dawnbreak Ward",
      relicName: "Lathander's Sun-Forged Reliquary",
      championName: "Lathander's Dawnbringer",
      lore: 'Every shattered tyrant ushers in a brighter sunrise.',
    },
  },
  selune: {
    id: 'selune',
    name: 'Selûne, Our Lady of Silver',
    domain: 'MOONLIGHT',
    sigil: '☽',
    accent: '#93c5fd',
    sacrificial: false,
    startingBoonId: 'selune_silver_eclipse',
    ascensionFlavor: {
      wrathName: "Selûne's Moonfire Torrent",
      aegisName: "Selûne's Silver Crescent",
      relicName: "Selûne's Starlight Trove",
      championName: "Selûne's Moonblade Herald",
      lore: 'Wax and wane—yet the silver light endures every eclipse.',
    },
  },
  tyr: {
    id: 'tyr',
    name: 'Tyr, The Even-Handed',
    domain: 'JUSTICE',
    sigil: '⚖',
    accent: '#eab308',
    sacrificial: false,
    startingBoonId: 'tyr_scales_of_justice',
    ascensionFlavor: {
      wrathName: "Tyr's Hammer of Verdict",
      aegisName: "Tyr's Scales of Retribution",
      relicName: "Tyr's Vault of Law",
      championName: "Tyr's Sworn Justicar",
      lore: 'No blow against the innocent goes unweighed.',
    },
  },
  sune: {
    id: 'sune',
    name: 'Sune, Lady Firehair',
    domain: 'DEVOTION',
    sigil: '❤',
    accent: '#ec4899',
    sacrificial: false,
    startingBoonId: 'sune_rapturous_aura',
    ascensionFlavor: {
      wrathName: "Sune's Passionate Crescendo",
      aegisName: "Sune's Radiant Embrace",
      relicName: "Sune's Jeweled Reliquary",
      championName: "Sune's Heartwarder",
      lore: 'Stand shoulder to shoulder, and beauty itself becomes armor.',
    },
  },
  silvanus: {
    id: 'silvanus',
    name: 'Silvanus, The Oak Father',
    domain: 'WILDS',
    sigil: '🌿',
    accent: '#22c55e',
    sacrificial: false,
    startingBoonId: 'silvanus_living_roots',
    ascensionFlavor: {
      wrathName: "Silvanus's Briar Maelstrom",
      aegisName: "Silvanus's Ironwood Bark",
      relicName: "Silvanus's Ancient Heartwood",
      championName: "Silvanus's Wild Warden",
      lore: 'Even beneath stone citadels, the ancient roots remember.',
    },
  },
  gond: {
    id: 'gond',
    name: 'Gond, The Wonderbringer',
    domain: 'ARTIFICE',
    sigil: '⚙',
    accent: '#d97706',
    sacrificial: false,
    startingBoonId: 'gond_clockwork_arsenal',
    ascensionFlavor: {
      wrathName: "Gond's Overclocked Masterwork",
      aegisName: "Gond's Automaton Plate",
      relicName: "Gond's Grand Invention",
      championName: "Gond's Master Artificer",
      lore: 'Every gear refined in battle turns twice as sharp.',
    },
  },
  kelemvor: {
    id: 'kelemvor',
    name: 'Kelemvor, Lord of the Dead',
    domain: 'JUDGMENT',
    sigil: '⚰',
    accent: '#64748b',
    sacrificial: false,
    startingBoonId: 'kelemvor_fated_verdict',
    ascensionFlavor: {
      wrathName: "Kelemvor's Final Sentence",
      aegisName: "Kelemvor's Shroud of Balance",
      relicName: "Kelemvor's Spire Artifact",
      championName: "Kelemvor's Doomguide",
      lore: 'Death is neither curse nor gift—it is simply due.',
    },
  },
  moradin: {
    id: 'moradin',
    name: 'Moradin, The Soulforger',
    domain: 'FORGE',
    sigil: '⚒',
    accent: '#b45309',
    sacrificial: false,
    startingBoonId: 'moradin_anvil_heart',
    ascensionFlavor: {
      wrathName: "Moradin's Runehammer Strike",
      aegisName: "Moradin's Mithral Bastion",
      relicName: "Moradin's Forge-Heirloom",
      championName: "Moradin's Runesmith Champion",
      lore: 'Tempered in iron and oath, the mountain never kneels.',
    },
  },
  corellon: {
    id: 'corellon',
    name: 'Corellon Larethian',
    domain: 'GRACE',
    sigil: '✶',
    accent: '#38bdf8',
    sacrificial: false,
    startingBoonId: 'corellon_blade_dance',
    ascensionFlavor: {
      wrathName: "Corellon's Starblade Dance",
      aegisName: "Corellon's Feystep Veil",
      relicName: "Corellon's Astral Armament",
      championName: "Corellon's Bladesinger",
      lore: 'Steel and song move faster than mortal sight.',
    },
  },
  waukeen: {
    id: 'waukeen',
    name: "Waukeen, Merchant's Friend",
    domain: 'COMMERCE',
    sigil: '◈',
    accent: '#eab308',
    sacrificial: false,
    startingBoonId: 'waukeen_gilded_tide',
    ascensionFlavor: {
      wrathName: "Waukeen's Gilded Dividend",
      aegisName: "Waukeen's Vaulted Charter",
      relicName: "Waukeen's Golden Monopoly",
      championName: "Waukeen's Guild Sovereign",
      lore: 'Every coin invested in victory pays compound interest.',
    },
  },
  bahamut: {
    id: 'bahamut',
    name: 'Bahamut, Platinum Dragon',
    domain: 'PLATINUM',
    sigil: '🐉',
    accent: '#60a5fa',
    sacrificial: false,
    startingBoonId: 'bahamut_platinum_breath',
    ascensionFlavor: {
      wrathName: "Bahamut's Radiant Breath",
      aegisName: "Bahamut's Platinum Scales",
      relicName: "Bahamut's Hoard of Honor",
      championName: "Bahamut's Platinum Knight",
      lore: 'Seven golden canaries sing where tyranny falls.',
    },
  },
  // === 6 NEW SACRIFICIAL / HIGH-TRADEOFF PATRONS ===
  ao: {
    id: 'ao',
    name: 'Ao, The Incarnate Overgod',
    domain: 'AVATAR PACT',
    sigil: '☉',
    accent: '#d97706',
    sacrificial: true,
    startingBoonId: 'ao_mortal_avatar',
    ascensionFlavor: {
      wrathName: "Ao's Manifest Omnipotence",
      aegisName: "Ao's Tablet of Fate",
      relicName: "Ao's Primordial Relic",
      championName: "Ao's Second Aspect",
      lore: 'When the Overgod walks in mortal clay, no crown stands unchallenged.',
    },
  },
  shar: {
    id: 'shar',
    name: 'Shar, Mistress of the Night',
    domain: 'LOSS PACT',
    sigil: '●',
    accent: '#581c87',
    sacrificial: true,
    startingBoonId: 'shar_empty_veil',
    ascensionFlavor: {
      wrathName: "Shar's Eclipse Rend",
      aegisName: "Shar's Shadow Weave",
      relicName: "Shar's Forgotten Reliquary",
      championName: "Shar's Dark Justiciar",
      lore: 'Embrace the void of what you surrendered, and strike unseen.',
    },
  },
  bane: {
    id: 'bane',
    name: 'Bane, The Black Lord',
    domain: 'TYRANNY PACT',
    sigil: '✊',
    accent: '#7f1d1d',
    sacrificial: true,
    startingBoonId: 'bane_iron_tyranny',
    ascensionFlavor: {
      wrathName: "Bane's Gauntlet of Conquest",
      aegisName: "Bane's Dread Dominion",
      relicName: "Bane's Warlord Spoils",
      championName: "Bane's Black-Hand Champion",
      lore: 'Fear breaks ranks faster than any siege engine.',
    },
  },
  talos: {
    id: 'talos',
    name: 'Talos, The Stormlord',
    domain: 'STORM PACT',
    sigil: '⚡',
    accent: '#2563eb',
    sacrificial: true,
    startingBoonId: 'talos_cataclysm_oath',
    ascensionFlavor: {
      wrathName: "Talos's Chain Cataclysm",
      aegisName: "Talos's Eye of the Gale",
      relicName: "Talos's Shattered Fulcrum",
      championName: "Talos's Tempest Herald",
      lore: 'Call down the bolt—and pray it prefers your foes.',
    },
  },
  tharizdun: {
    id: 'tharizdun',
    name: 'Tharizdun, Chained Oblivion',
    domain: 'ENTROPY PACT',
    sigil: '❖',
    accent: '#4c1d95',
    sacrificial: true,
    startingBoonId: 'tharizdun_entropic_rift',
    ascensionFlavor: {
      wrathName: "Tharizdun's Unmaking",
      aegisName: "Tharizdun's Shattered Chain",
      relicName: "Tharizdun's Void Shard",
      championName: "Tharizdun's Doom Herald",
      lore: 'Unbind the edges of reality—both blade and wound grow absolute.',
    },
  },
  tiamat: {
    id: 'tiamat',
    name: 'Tiamat, Queen of Chaos',
    domain: 'DRAGON PACT',
    sigil: '❖',
    accent: '#b91c1c',
    sacrificial: true,
    startingBoonId: 'tiamat_five_heads',
    ascensionFlavor: {
      wrathName: "Tiamat's Chromatic Cataclysm",
      aegisName: "Tiamat's Fivefold Scales",
      relicName: "Tiamat's Wyrm Hoard",
      championName: "Tiamat's Dragonborn Aspect",
      lore: 'Five heads demand tribute in gold—and answer in elemental ruin.',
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
      'Immediately rerolls party spells, fighting styles, and traits within each hero’s class, grants +1 Max DM Inspiration, AND unlocks 1 free Pre-Fight-1 Class & Subclass Swap on your Character Sheet [I].',
    summary:
      'Rerolls party spells/styles/traits, +1 Max DM Inspiration, & unlocks 1 free Pre-Fight-1 Class/Subclass Swap [I].',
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
      '+120 starting Gold immediately, +1 Attunement slot per hero (4 max), and 1 free Town Tavern board reroll per visit.',
    priceText:
      'Lose 15% of current Gold after every fight; entering combat with 0 Gold inflicts Frightened for 1 cycle.',
    summary:
      'BOON: +120 Gold, +1 Attunement slot, 1 free Town reroll | PRICE: -15% Gold after every fight (0 Gold = Frightened).',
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

  // === 11 NEW STANDARD RULE-BENDING GODLY BOONS ===
  lathander_dawn_rebirth: {
    id: 'lathander_dawn_rebirth',
    patronId: 'lathander',
    name: "Lathander's Dawn Rebirth",
    patron: 'Lathander, The Morninglord',
    domain: 'DAWN',
    sigil: '☀',
    accent: '#f59e0b',
    sacrificial: false,
    boonText:
      'Heroes begin every battle with +10 Temp HP and +25% stronger healing; the first time any hero would fall to 0 HP each fight, dawnlight revives them at 25% HP and sears nearby foes for 1d8 Radiant.',
    summary:
      '+10 starting Temp HP, +25% healing, & first lethal blow each battle revives at 25% HP + 1d8 Radiant burst.',
    lore: 'The Morninglord refuses to let the candle gutter before noon.',
  },
  selune_silver_eclipse: {
    id: 'selune_silver_eclipse',
    patronId: 'selune',
    name: "Selûne's Silver Eclipse",
    patron: 'Selûne, Our Lady of Silver',
    domain: 'MOONLIGHT',
    sigil: '☽',
    accent: '#93c5fd',
    sacrificial: false,
    boonText:
      'Alternates lunar phases every 6s combat cycle: Crescent Light grants +2 AC & +2 Saving Throws; Full Moon Fury adds +1d6 Radiant damage to every weapon & spell hit.',
    summary:
      'Alternates every 6s cycle between Crescent (+2 AC & Saves) and Full Moon (+1d6 Radiant on hits).',
    lore: 'Shield beneath the crescent; strike beneath the full silver disc.',
  },
  tyr_scales_of_justice: {
    id: 'tyr_scales_of_justice',
    patronId: 'tyr',
    name: "Tyr's Scales of Justice",
    patron: 'Tyr, The Even-Handed',
    domain: 'JUSTICE',
    sigil: '⚖',
    accent: '#eab308',
    sacrificial: false,
    boonText:
      'Whenever an enemy scores a Critical Hit or downs a hero, that foe is Marked by Justice—all party attacks against it gain Advantage and deal +1d8 Radiant bonus damage until it falls.',
    summary:
      'Foes who Crit or down a hero become Marked by Justice (party gains Advantage & +1d8 Radiant vs them).',
    lore: 'The blindfold hides favoritism, never the guilty.',
  },
  sune_rapturous_aura: {
    id: 'sune_rapturous_aura',
    patronId: 'sune',
    name: "Sune's Rapturous Aura",
    patron: 'Sune, Lady Firehair',
    domain: 'DEVOTION',
    sigil: '❤',
    accent: '#ec4899',
    sacrificial: false,
    boonText:
      'Heroes fighting within 15 ft of an ally gain +2 Attack, +1 AC, and mend 1d4 HP every combat cycle; immediately grants +1 Max DM Inspiration.',
    summary:
      'Within 15 ft of an ally: +2 Atk, +1 AC, 1d4 HP regen/cycle; +1 Max DM Inspiration.',
    lore: 'Courage shines brightest when witnessed by those you love.',
  },
  silvanus_living_roots: {
    id: 'silvanus_living_roots',
    patronId: 'silvanus',
    name: "Silvanus's Living Roots",
    patron: 'Silvanus, The Oak Father',
    domain: 'WILDS',
    sigil: '🌿',
    accent: '#22c55e',
    sacrificial: false,
    boonText:
      'All heroes gain +15% Max HP; every 2nd hero action erupts entangling briars beneath their target for 1d6 Piercing damage and a DC 13 STR save or Restrained (4s).',
    summary:
      '+15% Max HP; every 2nd hero action erupts briars (1d6 Piercing + DC 13 STR save or Restrained).',
    lore: 'Stone cracks, iron rusts, and the briar claims the field.',
  },
  gond_clockwork_arsenal: {
    id: 'gond_clockwork_arsenal',
    patronId: 'gond',
    name: "Gond's Clockwork Arsenal",
    patron: 'Gond, The Wonderbringer',
    domain: 'ARTIFICE',
    sigil: '⚙',
    accent: '#d97706',
    sacrificial: false,
    boonText:
      'Immediately bestows 1 Rare Unweighted Relic into your Party Pack & +35 Gold; every equipped weapon grants +1 Attack/Damage and every equipped armor grants +1 AC via clockwork calibration.',
    summary:
      'Grants 1 Rare Relic + 35G; equipped weapons gain +1 Atk/Dmg & equipped armors gain +1 AC.',
    lore: 'Why trust luck when brass springs and tempered steel never lie?',
  },
  kelemvor_fated_verdict: {
    id: 'kelemvor_fated_verdict',
    patronId: 'kelemvor',
    name: "Kelemvor's Fated Verdict",
    patron: 'Kelemvor, Lord of the Dead',
    domain: 'JUDGMENT',
    sigil: '⚰',
    accent: '#64748b',
    sacrificial: false,
    boonText:
      'Any non-boss enemy struck while below 25% HP is Executed instantly (Bosses take +2d8 Necrotic instead); heroes automatically succeed their first Death Saving Throw each battle.',
    summary:
      'Executes non-bosses below 25% HP (+2d8 Necrotic vs Bosses); heroes auto-pass 1st Death Save each fight.',
    lore: 'When the hourglass empties, the Judge wastes no second swing.',
  },
  moradin_anvil_heart: {
    id: 'moradin_anvil_heart',
    patronId: 'moradin',
    name: "Moradin's Anvil Heart",
    patron: 'Moradin, The Soulforger',
    domain: 'FORGE',
    sigil: '⚒',
    accent: '#b45309',
    sacrificial: false,
    boonText:
      'All heroes permanently gain +2 CON (up to 20), reduce all incoming physical weapon damage by 2, and become immune to Prone and Restrained.',
    summary:
      '+2 CON (up to 20), -2 flat physical damage taken, & immunity to Prone/Restrained.',
    lore: 'Hammered on the mountain anvil until neither gale nor giant can shift your stance.',
  },
  corellon_blade_dance: {
    id: 'corellon_blade_dance',
    patronId: 'corellon',
    name: "Corellon's Starblade Dance",
    patron: 'Corellon Larethian',
    domain: 'GRACE',
    sigil: '✶',
    accent: '#38bdf8',
    sacrificial: false,
    boonText:
      'All heroes gain +2 DEX (up to 20), +10 ft Movement Speed, +3 Initiative, and deal +1d4 Force damage on ranged, finesse, and spell hits.',
    summary:
      '+2 DEX (up to 20), +10 ft speed, +3 Initiative, & +1d4 Force on ranged/finesse/spell hits.',
    lore: 'Strike between heartbeats and vanish like starlight on water.',
  },
  waukeen_gilded_tide: {
    id: 'waukeen_gilded_tide',
    patronId: 'waukeen',
    name: "Waukeen's Gilded Tide",
    patron: "Waukeen, Merchant's Friend",
    domain: 'COMMERCE',
    sigil: '◈',
    accent: '#eab308',
    sacrificial: false,
    boonText:
      '+45% Gold from all combat spoils; every 50 Gold in your treasury grants the entire party +1 Attack & +1 Spell Save DC (up to +4 at 200G).',
    summary:
      '+45% combat Gold; +1 Attack & Spell DC per 50 Gold carried (up to +4 at 200G).',
    lore: 'A heavy purse steadies the sword-arm and sharpens the spell.',
  },
  bahamut_platinum_breath: {
    id: 'bahamut_platinum_breath',
    patronId: 'bahamut',
    name: "Bahamut's Platinum Breath",
    patron: 'Bahamut, Platinum Dragon',
    domain: 'PLATINUM',
    sigil: '🐉',
    accent: '#60a5fa',
    sacrificial: false,
    boonText:
      'All heroes gain Resistance to Fire, Cold, & Lightning; every 4th party action unleashes a Platinum Breath bolt dealing 2d8 Radiant to the nearest foe and granting +6 Temp HP to your lowest-HP ally.',
    summary:
      'Fire/Cold/Lightning Resistance; every 4th party action blasts 2d8 Radiant & grants +6 Temp HP.',
    lore: 'Mercy for the shield-brother; white fire for the dragon-slayer’s foe.',
  },

  // === 6 NEW SACRIFICIAL / HIGH-TRADEOFF PACTS ===
  ao_mortal_avatar: {
    id: 'ao_mortal_avatar',
    patronId: 'ao',
    name: "Ao's Mortal Avatar",
    patron: 'Ao, The Incarnate Overgod',
    domain: 'AVATAR PACT',
    sigil: '☉',
    accent: '#d97706',
    sacrificial: true,
    boonText:
      'Dismiss 1 starting party member so the God descends in a Mortal Avatar: craft a custom Level 3 D&D Character Sheet from scratch (Race, Class, Subclass, Background, 27-Point Buy Stats, Spells & 1 Bonus Feat)!',
    priceText:
      'Lose 1 starting companion and forfeit ALL Gold rewards from your first 2 combat victories.',
    summary:
      'BOON: Replace 1 hero with a custom-built Mortal Avatar D&D Sheet (+1 Bonus Feat) | PRICE: 0 Gold from first 2 fights.',
    lore: 'A mortal vessel steps aside so the Overgod may walk the battlefield beside you.',
  },
  shar_empty_veil: {
    id: 'shar_empty_veil',
    patronId: 'shar',
    name: "Shar's Empty Veil",
    patron: 'Shar, Mistress of the Night',
    domain: 'LOSS PACT',
    sigil: '●',
    accent: '#581c87',
    sacrificial: true,
    boonText:
      'All heroes deal +30% damage and begin every battle Invisible until their first strike (gaining Advantage and 18–20 Crit range on their opening attack).',
    priceText:
      'All heroes suffer -2 AC and cannot gain Temporary HP from any source.',
    summary:
      'BOON: +30% damage & start Invisible (opening Adv + 18–20 Crit) | PRICE: -2 AC & no Temporary HP.',
    lore: 'Give her your shield and your comfort; keep only the knife in the dark.',
  },
  bane_iron_tyranny: {
    id: 'bane_iron_tyranny',
    patronId: 'bane',
    name: "Bane's Iron Tyranny",
    patron: 'Bane, The Black Lord',
    domain: 'TYRANNY PACT',
    sigil: '✊',
    accent: '#7f1d1d',
    sacrificial: true,
    boonText:
      'All enemies begin combat Frightened (6s) with -2 AC; each kill grants the slayer +2 Attack & +1d6 Force damage for the rest of combat (stacks up to 3x).',
    priceText:
      'In-combat healing is reduced by 30% and cannot raise heroes above 75% Max HP.',
    summary:
      'BOON: Foes start Frightened & -2 AC; kills grant +2 Atk/+1d6 Force (max 3x) | PRICE: -30% combat healing (capped at 75% HP).',
    lore: 'Conquer fast enough that you never need to beg for bandages.',
  },
  talos_cataclysm_oath: {
    id: 'talos_cataclysm_oath',
    patronId: 'talos',
    name: "Talos's Cataclysm Oath",
    patron: 'Talos, The Stormlord',
    domain: 'STORM PACT',
    sigil: '⚡',
    accent: '#2563eb',
    sacrificial: true,
    boonText:
      '25% faster action cycles (0.75x cooldowns), and every hero attack or spell arcs +1d8 Lightning to a second enemy within 20 ft.',
    priceText:
      'Every 2nd combat cycle, stray storm-lightning strikes a random conscious hero for 1d6 Lightning damage.',
    summary:
      'BOON: 25% faster actions & hits arc +1d8 Lightning to nearby foes | PRICE: Random hero hit by 1d6 Lightning every 2nd cycle.',
    lore: 'The thunder does not ask permission before splitting the oak.',
  },
  tharizdun_entropic_rift: {
    id: 'tharizdun_entropic_rift',
    patronId: 'tharizdun',
    name: "Tharizdun's Entropic Rift",
    patron: 'Tharizdun, Chained Oblivion',
    domain: 'ENTROPY PACT',
    sigil: '❖',
    accent: '#4c1d95',
    sacrificial: true,
    boonText:
      'Every hero weapon hit and offensive spell deals +2d6 Force/Psychic entropy damage and ignores enemy Damage Resistances.',
    priceText:
      'All enemies also deal +25% damage against your party and score Critical Hits on 19–20.',
    summary:
      'BOON: +2d6 Force/Psychic on all hero hits & ignore resistances | PRICE: Enemies deal +25% dmg & Crit on 19–20.',
    lore: 'Loosen the chain a single link and watch every defense crumble.',
  },
  tiamat_five_heads: {
    id: 'tiamat_five_heads',
    patronId: 'tiamat',
    name: "Tiamat's Fivefold Tithe",
    patron: 'Tiamat, Queen of Chaos',
    domain: 'DRAGON PACT',
    sigil: '❖',
    accent: '#b91c1c',
    sacrificial: true,
    boonText:
      'All heroes gain +2 to ALL 6 Ability Scores (up to 20) and cycle elemental Fire/Cold/Lightning/Acid/Poison +1d6 bonus damage on every hit.',
    priceText:
      'Town Tavern hiring & Outfitter prices cost +50% more Gold, and fighting with fewer than 4 heroes inflicts -20% Max HP.',
    summary:
      'BOON: +2 to ALL 6 stats (cap 20) & cycling +1d6 elemental dmg | PRICE: +50% Town shop/hire prices & -20% HP if <4 heroes.',
    lore: 'Five chromatic heads bestow draconic might—and demand an emperor’s ransom.',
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
  'lathander_dawn_rebirth',
  'selune_silver_eclipse',
  'tyr_scales_of_justice',
  'sune_rapturous_aura',
  'silvanus_living_roots',
  'gond_clockwork_arsenal',
  'kelemvor_fated_verdict',
  'moradin_anvil_heart',
  'corellon_blade_dance',
  'waukeen_gilded_tide',
  'bahamut_platinum_breath',
];

const ACTIVE_SACRIFICIAL_IDS: BlessingId[] = [
  'bhaal_crimson_tithe',
  'loviatar_agony_pact',
  'vecna_severed_eye',
  'asmodeus_infernal_ledger',
  'ilmater_martyrdom',
  'cyric_fractured_mind',
  'ao_mortal_avatar',
  'shar_empty_veil',
  'bane_iron_tyranny',
  'talos_cataclysm_oath',
  'tharizdun_entropic_rift',
  'tiamat_five_heads',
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
