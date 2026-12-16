import type { EncounterDef, EncounterId } from '../sim/types.ts';

export const BOSS_ENCOUNTER_IDS: ReadonlySet<EncounterId> = new Set<EncounterId>([
  'miniboss',
  'act1_boss_mummy',
  'act1_boss_rat_king',
  'act1_boss_stone_dragon',
  'act2_boss',
  'act3_boss',
]);

export function isBossEncounterId(id: EncounterId): boolean {
  return BOSS_ENCOUNTER_IDS.has(id);
}

export interface ActEncounterPool {
  easy: EncounterId[];
  standard: EncounterId[];
  hard: EncounterId[];
  boss: EncounterId[];
}

export const ENCOUNTER_POOLS_BY_ACT: Record<1 | 2 | 3, ActEncounterPool> = {
  1: {
    easy: [
      'wave1',
      'wave2',
      'act1_opener_kobolds',
      'act1_opener_bandits',
      'act1_opener_spiders',
      'act1_opener_undead',
      'act1_opener_gnolls',
    ],
    standard: [
      'goblin_patrol',
      'skirmish',
      'act1_orc_raiders',
      'act1_bandit_company',
      'act1_spider_brood',
      'act1_barrow_undead',
    ],
    hard: ['elite_pack', 'act1_elite_ogre', 'act1_elite_gnoll_pack'],
    boss: ['act1_boss_mummy', 'act1_boss_rat_king', 'act1_boss_stone_dragon'],
  },
  2: {
    easy: ['act2_skirmish'],
    standard: ['act2_skirmish', 'act2_cult_coven', 'act2_mire_stalkers', 'act2_orc_reavers'],
    hard: ['act2_elite', 'act2_elite_golem'],
    boss: ['act2_boss'],
  },
  3: {
    easy: ['act3_skirmish'],
    standard: ['act3_skirmish', 'act3_infernal_vanguard', 'act3_astral_raiders'],
    hard: ['act3_elite', 'act3_elite_titans'],
    boss: ['act3_boss'],
  },
};

export const ENCOUNTERS: Record<EncounterId, EncounterDef> = {
  // =========================================================================
  // ACT 1 EASY / OPENER ENCOUNTERS
  // =========================================================================
  wave1: {
    id: 'wave1',
    name: 'Outer Sewers Ambush',
    subtitle: 'Opener (5v4) · Goblin Sniper & 4 Sewer Rats',
    enemies: [
      { templateId: 'goblin_archer', pos: { x: -34, y: 0 }, label: 'Goblin Archer' },
      { templateId: 'sewer_rat', pos: { x: -16, y: -9 }, label: 'Giant Sewer Rat A' },
      { templateId: 'sewer_rat', pos: { x: -19, y: -3 }, label: 'Giant Sewer Rat B' },
      { templateId: 'sewer_rat', pos: { x: -19, y: 3 }, label: 'Giant Sewer Rat C' },
      { templateId: 'sewer_rat', pos: { x: -16, y: 9 }, label: 'Giant Sewer Rat D' },
    ],
  },
  wave2: {
    id: 'wave2',
    name: 'Mercenary Outriders',
    subtitle: 'Opener (3v4) · Rival Class Duelist + Monster Escorts',
    enemies: [
      { templateId: 'rival_fighter', pos: { x: -18, y: -4 }, mirrorPlayerClass: true },
      { templateId: 'sewer_rat', pos: { x: -21, y: 8 }, label: 'Pack Sewer Rat' },
      { templateId: 'goblin_archer', pos: { x: -35, y: 4 }, label: 'Goblin Sniper' },
    ],
  },
  act1_opener_kobolds: {
    id: 'act1_opener_kobolds',
    name: 'Mire-Toad Vermin Swarm',
    subtitle: 'Opener (6v4) · Crystal Bog-Toad & 5 Sewer Rats',
    enemies: [
      { templateId: 'crystal_toad', pos: { x: -29, y: 0 }, label: 'Crystal Bog-Toad' },
      { templateId: 'sewer_rat', pos: { x: -16, y: -10 }, label: 'Bog Sewer Rat A' },
      { templateId: 'sewer_rat', pos: { x: -18, y: -5 }, label: 'Bog Sewer Rat B' },
      { templateId: 'sewer_rat', pos: { x: -20, y: 0 }, label: 'Bog Sewer Rat C' },
      { templateId: 'sewer_rat', pos: { x: -18, y: 5 }, label: 'Bog Sewer Rat D' },
      { templateId: 'sewer_rat', pos: { x: -16, y: 10 }, label: 'Bog Sewer Rat E' },
    ],
  },
  act1_opener_bandits: {
    id: 'act1_opener_bandits',
    name: 'Roadside Bounty Crew',
    subtitle: 'Opener (3v4) · Opposing Character Classes + Goblin Archer',
    enemies: [
      { templateId: 'rival_fighter', pos: { x: -17, y: -3 }, mirrorPlayerClass: true },
      { templateId: 'rival_ranger', pos: { x: -34, y: -7 }, label: 'Bounty Marksman' },
      { templateId: 'goblin_archer', pos: { x: -36, y: 7 }, label: 'Goblin Archer' },
    ],
  },
  act1_opener_spiders: {
    id: 'act1_opener_spiders',
    name: 'Caustic Vermin Brood',
    subtitle: 'Opener (4v4) · Blight Acid-Beetle & 3 Sewer Rats',
    enemies: [
      { templateId: 'blight_beetle', pos: { x: -24, y: 0 }, label: 'Blight Acid-Beetle' },
      { templateId: 'sewer_rat', pos: { x: -17, y: -9 }, label: 'Blight Sewer Rat A' },
      { templateId: 'sewer_rat', pos: { x: -19, y: 0 }, label: 'Blight Sewer Rat B' },
      { templateId: 'sewer_rat', pos: { x: -17, y: 9 }, label: 'Blight Sewer Rat C' },
    ],
  },
  act1_opener_undead: {
    id: 'act1_opener_undead',
    name: 'Outer Barrow Watchers',
    subtitle: 'Opener (2v4) · Mummy Spear-Guard & Bone-Heron Duo',
    enemies: [
      { templateId: 'mummy_guard', pos: { x: -19, y: -4 }, label: 'Tomb Spear-Guard' },
      { templateId: 'bone_heron', pos: { x: -28, y: 6 }, label: 'Wicker Bone-Heron' },
    ],
  },
  act1_opener_gnolls: {
    id: 'act1_opener_gnolls',
    name: 'Shell-Crab Plague Pack',
    subtitle: 'Opener (6v4) · Ossuary Shell-Crab & 5 Sewer Rats',
    enemies: [
      { templateId: 'tomb_crab', pos: { x: -27, y: 0 }, label: 'Ossuary Shell-Crab' },
      { templateId: 'sewer_rat', pos: { x: -16, y: -10 }, label: 'Gutter Rat A' },
      { templateId: 'sewer_rat', pos: { x: -18, y: -5 }, label: 'Gutter Rat B' },
      { templateId: 'sewer_rat', pos: { x: -20, y: 0 }, label: 'Gutter Rat C' },
      { templateId: 'sewer_rat', pos: { x: -18, y: 5 }, label: 'Gutter Rat D' },
      { templateId: 'sewer_rat', pos: { x: -16, y: 10 }, label: 'Gutter Rat E' },
    ],
  },

  // =========================================================================
  // ACT 1 STANDARD ENCOUNTERS
  // =========================================================================
  goblin_patrol: {
    id: 'goblin_patrol',
    name: 'Crossfire Ambush',
    subtitle: 'Standard (5v4) · Mirrored Rival, Archers & Plague Rats',
    enemies: [
      { templateId: 'rival_rogue', pos: { x: -18, y: 0 }, mirrorPlayerClass: true },
      { templateId: 'sewer_rat', pos: { x: -19, y: -9 }, label: 'Prowler Rat A' },
      { templateId: 'sewer_rat', pos: { x: -19, y: 9 }, label: 'Prowler Rat B' },
      { templateId: 'goblin_archer', pos: { x: -35, y: -7 }, label: 'Goblin Archer A' },
      { templateId: 'goblin_archer', pos: { x: -35, y: 7 }, label: 'Goblin Archer B' },
    ],
  },
  skirmish: {
    id: 'skirmish',
    name: 'Sunken Gate Vanguard',
    subtitle: 'Standard (3v4) · Tomb Guard, Mirrored Rival & Sniper',
    enemies: [
      { templateId: 'mummy_guard', pos: { x: -18, y: -6 }, label: 'Mummy Spear-Guard' },
      { templateId: 'rival_fighter', pos: { x: -21, y: 6 }, mirrorPlayerClass: true },
      { templateId: 'goblin_archer', pos: { x: -36, y: -4 }, label: 'Goblin Archer' },
    ],
  },
  act1_orc_raiders: {
    id: 'act1_orc_raiders',
    name: 'Armored Raiders',
    subtitle: 'Standard (3v4) · Ossuary Shell-Crab + Mirrored Rival + Archer',
    enemies: [
      { templateId: 'tomb_crab', pos: { x: -17, y: -5 }, label: 'Ossuary Shell-Crab' },
      { templateId: 'rival_fighter', pos: { x: -20, y: 7 }, mirrorPlayerClass: true },
      { templateId: 'goblin_archer', pos: { x: -36, y: 0 }, label: 'Goblin Archer' },
    ],
  },
  act1_bandit_company: {
    id: 'act1_bandit_company',
    name: 'Oathbreaker Company',
    subtitle: 'Standard (4v4) · Full Opposing Adventurer Squad',
    enemies: [
      { templateId: 'rival_fighter', pos: { x: -17, y: -5 }, mirrorPlayerClass: true },
      { templateId: 'rival_rogue', pos: { x: -21, y: 8 }, label: 'Guild Cutthroat' },
      { templateId: 'rival_ranger', pos: { x: -36, y: -7 }, label: 'Bounty Marksman' },
      { templateId: 'rival_cleric', pos: { x: -32, y: 6 }, label: 'Twilight Acolyte' },
    ],
  },
  act1_spider_brood: {
    id: 'act1_spider_brood',
    name: 'Blight & Toad Mire Swarm',
    subtitle: 'Standard (5v4) · Acid-Beetle, Crystal Toad & 3 Sewer Rats',
    enemies: [
      { templateId: 'blight_beetle', pos: { x: -18, y: -6 }, label: 'Blight Acid-Beetle' },
      { templateId: 'crystal_toad', pos: { x: -25, y: 5 }, label: 'Crystal Bog-Toad' },
      { templateId: 'sewer_rat', pos: { x: -20, y: -11 }, label: 'Mire Sewer Rat A' },
      { templateId: 'sewer_rat', pos: { x: -17, y: 2 }, label: 'Mire Sewer Rat B' },
      { templateId: 'sewer_rat', pos: { x: -20, y: 10 }, label: 'Mire Sewer Rat C' },
    ],
  },
  act1_barrow_undead: {
    id: 'act1_barrow_undead',
    name: 'Cursed Tomb Garrison',
    subtitle: 'Standard (3v4) · Mummy Guards & Bone-Heron (Weak: Radiant)',
    enemies: [
      { templateId: 'mummy_guard', pos: { x: -18, y: -6 }, label: 'Mummy Spear-Guard A' },
      { templateId: 'mummy_guard', pos: { x: -19, y: 6 }, label: 'Mummy Spear-Guard B' },
      { templateId: 'bone_heron', pos: { x: -30, y: 0 }, label: 'Wicker Bone-Heron' },
    ],
  },

  // =========================================================================
  // ACT 1 HARD / ELITE ENCOUNTERS
  // =========================================================================
  elite_pack: {
    id: 'elite_pack',
    name: 'Crypt Wardens & Mercenaries',
    subtitle: 'Hard (4v4) · Shell-Crab, Bog-Toad, Rival Cleric & Mirror Hero',
    enemies: [
      { templateId: 'tomb_crab', pos: { x: -17, y: -6 }, label: 'Ossuary Shell-Crab' },
      { templateId: 'rival_fighter', pos: { x: -20, y: 7 }, mirrorPlayerClass: true },
      { templateId: 'crystal_toad', pos: { x: -28, y: -8 }, label: 'Crystal Bog-Toad' },
      { templateId: 'rival_cleric', pos: { x: -36, y: 4 }, label: 'Twilight Acolyte' },
    ],
  },
  act1_elite_ogre: {
    id: 'act1_elite_ogre',
    name: 'Basalt Shell Bastion',
    subtitle: 'Hard (3v4) · Heavy Carapace Frontline + Rival Backline',
    enemies: [
      { templateId: 'tomb_crab', pos: { x: -17, y: -4 }, label: 'Armored Shell-Crab' },
      { templateId: 'blight_beetle', pos: { x: -20, y: 8 }, label: 'Caustic Beetle' },
      { templateId: 'rival_ranger', pos: { x: -36, y: -3 }, mirrorPlayerClass: true },
    ],
  },
  act1_elite_gnoll_pack: {
    id: 'act1_elite_gnoll_pack',
    name: 'Marsh Stalker Swarm',
    subtitle: 'Hard (5v4) · Bone-Heron, Bog-Toad, Mirror Assassin & Rats',
    enemies: [
      { templateId: 'bone_heron', pos: { x: -18, y: -6 }, label: 'Wicker Bone-Heron' },
      { templateId: 'rival_rogue', pos: { x: -20, y: 7 }, mirrorPlayerClass: true },
      { templateId: 'crystal_toad', pos: { x: -29, y: 0 }, label: 'Crystal Bog-Toad' },
      { templateId: 'sewer_rat', pos: { x: -17, y: -11 }, label: 'Marsh Plague Rat A' },
      { templateId: 'sewer_rat', pos: { x: -17, y: 11 }, label: 'Marsh Plague Rat B' },
    ],
  },

  // =========================================================================
  // ACT 1 BOSSES (3 Randomized Act 1 Arenas & Boss Encounters)
  // =========================================================================
  miniboss: {
    id: 'miniboss',
    name: 'Sunken Necropolis · Pharaoh Khepri-Ra',
    subtitle: 'Act 1 Boss (4v4) · Mummy Pharaoh, Guard & Tomb Vermin',
    enemies: [
      { templateId: 'pharaoh_mummy_lord', pos: { x: -27, y: 0 }, label: 'Khepri-Ra, Tomb Pharaoh' },
      { templateId: 'mummy_guard', pos: { x: -17, y: -7 }, label: 'Canopic Spear-Guard' },
      { templateId: 'sewer_rat', pos: { x: -19, y: 5 }, label: 'Tomb Vermin A' },
      { templateId: 'sewer_rat', pos: { x: -21, y: 10 }, label: 'Tomb Vermin B' },
    ],
  },
  act1_boss_mummy: {
    id: 'act1_boss_mummy',
    name: 'Sunken Necropolis · Pharaoh Khepri-Ra',
    subtitle: 'Act 1 Boss (4v4) · Mummy Pharaoh, Guard & Tomb Vermin',
    enemies: [
      { templateId: 'pharaoh_mummy_lord', pos: { x: -27, y: 0 }, label: 'Khepri-Ra, Tomb Pharaoh' },
      { templateId: 'mummy_guard', pos: { x: -17, y: -7 }, label: 'Canopic Spear-Guard' },
      { templateId: 'sewer_rat', pos: { x: -19, y: 5 }, label: 'Tomb Vermin A' },
      { templateId: 'sewer_rat', pos: { x: -21, y: 10 }, label: 'Tomb Vermin B' },
    ],
  },
  act1_boss_rat_king: {
    id: 'act1_boss_rat_king',
    name: 'Plague Cistern · Gnash-Maw, the Rat-King',
    subtitle: 'Act 1 Boss (6v4) · Sewer Rat-King & 5 Plague Rats',
    enemies: [
      { templateId: 'sewer_rat_king', pos: { x: -28, y: 0 }, label: 'Gnash-Maw, the Rat-King' },
      { templateId: 'sewer_rat', pos: { x: -16, y: -10 }, label: 'Plague Sewer Rat A' },
      { templateId: 'sewer_rat', pos: { x: -18, y: -5 }, label: 'Plague Sewer Rat B' },
      { templateId: 'sewer_rat', pos: { x: -20, y: 0 }, label: 'Plague Sewer Rat C' },
      { templateId: 'sewer_rat', pos: { x: -18, y: 5 }, label: 'Plague Sewer Rat D' },
      { templateId: 'sewer_rat', pos: { x: -16, y: 10 }, label: 'Plague Sewer Rat E' },
    ],
  },
  act1_boss_stone_dragon: {
    id: 'act1_boss_stone_dragon',
    name: 'Basalt Quarry · Granithax, Stone-Dragon',
    subtitle: 'Act 1 Boss (2v4) · Crag Stone-Dragon & Caustic Carapace',
    enemies: [
      { templateId: 'crag_stone_dragon', pos: { x: -26, y: 1 }, label: 'Granithax, Stone-Dragon' },
      { templateId: 'blight_beetle', pos: { x: -17, y: -8 }, label: 'Quarry Blight Beetle' },
    ],
  },

  // =========================================================================
  // ACT 2 ENCOUNTERS (Crypts, Trolls, Cultists & Rival Champions)
  // =========================================================================
  act2_skirmish: {
    id: 'act2_skirmish',
    name: 'Stone & Candle Vanguard',
    subtitle: 'Act 2 (5v4) · Gargoyle, Cultist, Mirror Rival & Crypt Rats',
    enemies: [
      { templateId: 'gargoyle_sentinel', pos: { x: -18, y: -5 }, label: 'Gargoyle Sentinel' },
      { templateId: 'rival_barbarian', pos: { x: -20, y: 6 }, mirrorPlayerClass: true },
      { templateId: 'cultist_mage', pos: { x: -35, y: 0 }, label: 'Catacomb Cultist Mage' },
      { templateId: 'sewer_rat', pos: { x: -16, y: -10 }, label: 'Crypt Rat A' },
      { templateId: 'sewer_rat', pos: { x: -16, y: 10 }, label: 'Crypt Rat B' },
    ],
  },
  act2_cult_coven: {
    id: 'act2_cult_coven',
    name: 'Ashen Choir Coven',
    subtitle: 'Act 2 (5v4) · Gargoyle, Twin Candle-Moths, Cultist & Rival',
    enemies: [
      { templateId: 'gargoyle_sentinel', pos: { x: -17, y: -4 }, label: 'Obsidian Gargoyle' },
      { templateId: 'rival_bard', pos: { x: -28, y: 7 }, mirrorPlayerClass: true },
      { templateId: 'candle_moth', pos: { x: -33, y: -8 }, label: 'Cinder Candle-Moth A' },
      { templateId: 'candle_moth', pos: { x: -24, y: -10 }, label: 'Cinder Candle-Moth B' },
      { templateId: 'cultist_mage', pos: { x: -36, y: 2 }, label: 'Cultist Mage' },
    ],
  },
  act2_mire_stalkers: {
    id: 'act2_mire_stalkers',
    name: 'Sunken Mire Terrors',
    subtitle: 'Act 2 (2v4) · Ashen Mire-Troll & Crimson Leech-Swarm Duo',
    enemies: [
      { templateId: 'mire_troll', pos: { x: -19, y: -5 }, label: 'Ashen Mire-Troll' },
      { templateId: 'blood_worm_swarm', pos: { x: -22, y: 6 }, label: 'Crimson Leech-Swarm' },
    ],
  },
  act2_orc_reavers: {
    id: 'act2_orc_reavers',
    name: 'Ashen Syndicate Warband',
    subtitle: 'Act 2 (5v4) · Martial Rivals, Cinder Moth & Plague Vermin',
    enemies: [
      { templateId: 'rival_barbarian', pos: { x: -18, y: -5 }, mirrorPlayerClass: true },
      { templateId: 'rival_monk', pos: { x: -20, y: 6 }, label: 'Ashenfist Ascetic' },
      { templateId: 'candle_moth', pos: { x: -35, y: 3 }, label: 'Cinder Candle-Moth' },
      { templateId: 'sewer_rat', pos: { x: -16, y: -10 }, label: 'Ashen Plague Rat A' },
      { templateId: 'sewer_rat', pos: { x: -16, y: 11 }, label: 'Ashen Plague Rat B' },
    ],
  },
  act2_elite: {
    id: 'act2_elite',
    name: 'Grave-Warden Phalanx',
    subtitle: 'Act 2 Hard (5v4) · Wight Captain, Leech-Swarm, Moth, Mage & Rat',
    enemies: [
      { templateId: 'wight_captain', pos: { x: -18, y: -5 }, label: 'Wight Dread-Captain' },
      { templateId: 'blood_worm_swarm', pos: { x: -21, y: 7 }, label: 'Crimson Leech-Swarm' },
      { templateId: 'candle_moth', pos: { x: -34, y: -7 }, label: 'Cinder Candle-Moth' },
      { templateId: 'cultist_mage', pos: { x: -36, y: 6 }, label: 'Catacomb Cultist Mage' },
      { templateId: 'sewer_rat', pos: { x: -17, y: 1 }, label: 'Crypt Vermin' },
    ],
  },
  act2_elite_golem: {
    id: 'act2_elite_golem',
    name: 'Fell-Grove Monoliths',
    subtitle: 'Act 2 Hard (2v4) · Mire-Troll & Obsidian Gargoyle Duo',
    enemies: [
      { templateId: 'mire_troll', pos: { x: -19, y: -5 }, label: 'Ashen Mire-Troll' },
      { templateId: 'gargoyle_sentinel', pos: { x: -21, y: 6 }, label: 'Obsidian Gargoyle' },
    ],
  },
  act2_boss: {
    id: 'act2_boss',
    name: 'Ossuary Crucible · Malakor',
    subtitle: 'Act 2 Boss (3v4) · Ossuary Dread-Lord & Phylactery Guard',
    enemies: [
      { templateId: 'ossuary_dreadlord', pos: { x: -28, y: 0 }, label: 'Malakor, Ossuary Dread-Lord' },
      { templateId: 'wight_captain', pos: { x: -18, y: -9 }, label: 'Wight Guard Captain' },
      { templateId: 'cultist_mage', pos: { x: -36, y: 8 }, label: 'Phylactery Cultist' },
    ],
  },

  // =========================================================================
  // ACT 3 ENCOUNTERS (Obsidian Spire Champions & Final Boss)
  // =========================================================================
  act3_skirmish: {
    id: 'act3_skirmish',
    name: 'Spire Bastion Watch',
    subtitle: 'Act 3 (3v4) · Death Knight, Hellfire Lantern & Mirrored Rival',
    enemies: [
      { templateId: 'death_knight_vanguard', pos: { x: -18, y: -5 }, label: 'Spire Death Knight' },
      { templateId: 'rival_paladin', pos: { x: -21, y: 6 }, mirrorPlayerClass: true },
      { templateId: 'hellfire_lantern', pos: { x: -35, y: 0 }, label: 'Hellfire Lantern' },
    ],
  },
  act3_infernal_vanguard: {
    id: 'act3_infernal_vanguard',
    name: 'Infernal Furnace Swarm',
    subtitle: 'Act 3 (6v4) · Death Knight, Lantern, Flameskull, Warlock & Rats',
    enemies: [
      { templateId: 'death_knight_vanguard', pos: { x: -19, y: -4 }, label: 'Spire Death Knight' },
      { templateId: 'hellfire_lantern', pos: { x: -29, y: -8 }, label: 'Hellfire Lantern' },
      { templateId: 'flameskull', pos: { x: -35, y: 6 }, label: 'Ossuary Flameskull' },
      { templateId: 'rival_warlock', pos: { x: -36, y: -2 }, mirrorPlayerClass: true },
      { templateId: 'sewer_rat', pos: { x: -16, y: 4 }, label: 'Cinder Plague Rat A' },
      { templateId: 'sewer_rat', pos: { x: -16, y: 10 }, label: 'Cinder Plague Rat B' },
    ],
  },
  act3_astral_raiders: {
    id: 'act3_astral_raiders',
    name: 'Spire Cabal Duelists',
    subtitle: 'Act 3 (4v4) · Abyssal Warlock, Flameskull & Rival Arcanists',
    enemies: [
      { templateId: 'abyssal_warlock', pos: { x: -25, y: -7 }, label: 'Abyssal Warlock' },
      { templateId: 'rival_wizard', pos: { x: -34, y: 6 }, mirrorPlayerClass: true },
      { templateId: 'rival_sorcerer', pos: { x: -36, y: -3 }, label: 'Wildfire Pyromancer' },
      { templateId: 'flameskull', pos: { x: -20, y: 5 }, label: 'Ossuary Flameskull' },
    ],
  },
  act3_elite: {
    id: 'act3_elite',
    name: 'Obsidian Sanctum Vanguard',
    subtitle: 'Act 3 Hard (5v4) · Death Knight, Blackguard, Lanterns & Flameskull',
    enemies: [
      { templateId: 'death_knight_vanguard', pos: { x: -18, y: -6 }, label: 'Spire Death Knight' },
      { templateId: 'rival_paladin', pos: { x: -21, y: 6 }, mirrorPlayerClass: true },
      { templateId: 'hellfire_lantern', pos: { x: -34, y: -7 }, label: 'Hellfire Lantern' },
      { templateId: 'flameskull', pos: { x: -36, y: 6 }, label: 'Ossuary Flameskull' },
      { templateId: 'sewer_rat', pos: { x: -16, y: 0 }, label: 'Spire Ash-Rat' },
    ],
  },
  act3_elite_titans: {
    id: 'act3_elite_titans',
    name: 'Crimson Crown Guard',
    subtitle: 'Act 3 Hard (2v4) · Spire Death Knight & Abyssal Warlock Duo',
    enemies: [
      { templateId: 'death_knight_vanguard', pos: { x: -18, y: -5 }, label: 'Spire Death Knight' },
      { templateId: 'abyssal_warlock', pos: { x: -34, y: 5 }, label: 'Abyssal Warlock' },
    ],
  },
  act3_boss: {
    id: 'act3_boss',
    name: 'Throne of Cinders · Ignis-Vael',
    subtitle: 'Final Boss (3v4) · Obsidian Arch-Warlord',
    enemies: [
      {
        templateId: 'obsidian_archwarlord',
        pos: { x: -29, y: 0 },
        label: 'Ignis-Vael, Arch-Warlord',
      },
      { templateId: 'death_knight_vanguard', pos: { x: -18, y: -9 }, label: 'Obsidian Guard' },
      { templateId: 'flameskull', pos: { x: -36, y: 8 }, label: 'Infernal Flameskull' },
    ],
  },

  // =========================================================================
  // EVENT AMBUSHES & LEGACY SLOT
  // =========================================================================
  endless_wave: {
    id: 'endless_wave',
    name: 'Spire Crucible',
    subtitle: 'Elite Gauntlet · Mixed Abyssal Forces',
    enemies: [
      { templateId: 'death_knight_vanguard', pos: { x: -18, y: -5 } },
      { templateId: 'flameskull', pos: { x: -34, y: 5 } },
      { templateId: 'rival_warlock', pos: { x: -35, y: -6 }, mirrorPlayerClass: true },
    ],
  },
  mimic_ambush: {
    id: 'mimic_ambush',
    name: 'Sarcophagus Ambush',
    subtitle: 'Event · Armored Crypt Guardians',
    enemies: [
      { templateId: 'tomb_crab', pos: { x: -18, y: 0 }, label: 'Ambush Shell-Crab' },
      { templateId: 'sewer_rat', pos: { x: -24, y: -8 }, label: 'Tomb Sewer Rat' },
    ],
  },
  toll_bandits: {
    id: 'toll_bandits',
    name: 'Highwayman Toll Crew',
    subtitle: 'Event · Opposing Mercenary Adventurers',
    enemies: [
      { templateId: 'rival_fighter', pos: { x: -18, y: -5 }, mirrorPlayerClass: true },
      { templateId: 'rival_rogue', pos: { x: -21, y: 6 }, label: 'Guild Cutthroat' },
      { templateId: 'rival_ranger', pos: { x: -35, y: 0 }, label: 'Bounty Marksman' },
    ],
  },
  kobold_warren: {
    id: 'kobold_warren',
    name: 'Cistern Nest Ambush',
    subtitle: 'Event · Caustic Beetle & Gutter Snipers',
    enemies: [
      { templateId: 'blight_beetle', pos: { x: -18, y: -3 }, label: 'Nest Acid-Beetle' },
      { templateId: 'sewer_rat', pos: { x: -20, y: 7 }, label: 'Warren Rat' },
      { templateId: 'goblin_archer', pos: { x: -34, y: 0 }, label: 'Lookout Archer' },
    ],
  },
  undead_crypt: {
    id: 'undead_crypt',
    name: 'Restless Crypt Vault',
    subtitle: 'Event · Tomb Guards, Bone-Heron & Cultist',
    enemies: [
      { templateId: 'mummy_guard', pos: { x: -18, y: -5 }, label: 'Vault Spear-Guard' },
      { templateId: 'bone_heron', pos: { x: -22, y: 7 }, label: 'Crypt Bone-Heron' },
      { templateId: 'cultist_mage', pos: { x: -35, y: 0 }, label: 'Grave Cultist Mage' },
    ],
  },
};
