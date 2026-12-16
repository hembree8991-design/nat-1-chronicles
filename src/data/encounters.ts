import type { EncounterDef, EncounterId } from '../sim/types.ts';

export const BOSS_ENCOUNTER_IDS: ReadonlySet<EncounterId> = new Set<EncounterId>([
  'miniboss',
  'act1_boss_mummy',
  'act1_boss_rat_king',
  'act1_boss_stone_dragon',
  'act2_boss',
  'act2_boss_necromancer',
  'act2_boss_forge_giant',
  'act3_boss',
  'act3_boss_chronophage',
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
    boss: ['act2_boss', 'act2_boss_necromancer', 'act2_boss_forge_giant'],
  },
  3: {
    easy: ['act3_skirmish'],
    standard: ['act3_skirmish', 'act3_infernal_vanguard', 'act3_astral_raiders'],
    hard: ['act3_elite', 'act3_elite_titans'],
    boss: ['act3_boss', 'act3_boss_chronophage'],
  },
};

export const ENCOUNTERS: Record<EncounterId, EncounterDef> = {
  // =========================================================================
  // ACT 1 EASY / OPENER ENCOUNTERS
  // =========================================================================
  wave1: {
    id: 'wave1',
    name: 'Outer Sewers Ambush',
    subtitle: 'Opener · 2 Giant Sewer Rats + 1 Goblin Archer',
    enemies: [
      { templateId: 'sewer_rat', pos: { x: -18, y: -7 }, label: 'Giant Sewer Rat A' },
      { templateId: 'sewer_rat', pos: { x: -19, y: 7 }, label: 'Giant Sewer Rat B' },
      { templateId: 'goblin_archer', pos: { x: -34, y: 0 }, label: 'Goblin Archer' },
    ],
  },
  wave2: {
    id: 'wave2',
    name: 'Mercenary Outriders',
    subtitle: 'Opener · Rival Class Duelist + Monster Escorts',
    enemies: [
      { templateId: 'rival_fighter', pos: { x: -18, y: -4 }, mirrorPlayerClass: true },
      { templateId: 'sewer_rat', pos: { x: -21, y: 8 }, label: 'Pack Sewer Rat' },
      { templateId: 'goblin_archer', pos: { x: -35, y: 4 }, label: 'Goblin Sniper' },
    ],
  },
  act1_opener_kobolds: {
    id: 'act1_opener_kobolds',
    name: 'Cutthroat Tunnelers',
    subtitle: 'Opener · Mirrored Rival Skirmisher + Sewer Rats',
    enemies: [
      { templateId: 'rival_rogue', pos: { x: -18, y: 4 }, mirrorPlayerClass: true },
      { templateId: 'sewer_rat', pos: { x: -20, y: -8 }, label: 'Plague Rat A' },
      { templateId: 'sewer_rat', pos: { x: -24, y: 10 }, label: 'Plague Rat B' },
    ],
  },
  act1_opener_bandits: {
    id: 'act1_opener_bandits',
    name: 'Roadside Bounty Crew',
    subtitle: 'Opener · Mixed Opposing Character Classes + Goblin Archer',
    enemies: [
      { templateId: 'rival_fighter', pos: { x: -17, y: -3 }, mirrorPlayerClass: true },
      { templateId: 'rival_ranger', pos: { x: -34, y: -7 }, label: 'Bounty Marksman' },
      { templateId: 'goblin_archer', pos: { x: -36, y: 7 }, label: 'Goblin Archer' },
    ],
  },
  act1_opener_spiders: {
    id: 'act1_opener_spiders',
    name: 'Marsh-Edge Amphibia',
    subtitle: 'Opener · Crystal Bog-Toad, Plague Mosquito & Sewer Rat',
    enemies: [
      { templateId: 'crystal_toad', pos: { x: -20, y: 0 }, label: 'Crystal Bog-Toad' },
      { templateId: 'plague_mosquito', pos: { x: -26, y: -9 }, label: 'Plague Mosquito' },
      { templateId: 'sewer_rat', pos: { x: -22, y: 9 }, label: 'Bog Rat' },
    ],
  },
  act1_opener_undead: {
    id: 'act1_opener_undead',
    name: 'Outer Barrow Watchers',
    subtitle: 'Opener · Mummy Spear-Guard & Bone-Heron',
    enemies: [
      { templateId: 'mummy_guard', pos: { x: -19, y: -4 }, label: 'Tomb Spear-Guard' },
      { templateId: 'bone_heron', pos: { x: -28, y: 6 }, label: 'Wicker Bone-Heron' },
    ],
  },
  act1_opener_gnolls: {
    id: 'act1_opener_gnolls',
    name: 'Carapace & Quiver',
    subtitle: 'Opener · Dune Sand-Scorpion, Gutter Rat & Goblin Sniper',
    enemies: [
      { templateId: 'sand_scorpion', pos: { x: -18, y: -2 }, label: 'Dune Sand-Scorpion' },
      { templateId: 'sewer_rat', pos: { x: -20, y: 9 }, label: 'Gutter Rat' },
      { templateId: 'goblin_archer', pos: { x: -35, y: 2 }, label: 'Goblin Sniper' },
    ],
  },

  // =========================================================================
  // ACT 1 STANDARD ENCOUNTERS
  // =========================================================================
  goblin_patrol: {
    id: 'goblin_patrol',
    name: 'Crossfire Ambush',
    subtitle: 'Standard · Archers + Mirrored Rival Stalker',
    enemies: [
      { templateId: 'rival_rogue', pos: { x: -18, y: 0 }, mirrorPlayerClass: true },
      { templateId: 'sewer_rat', pos: { x: -20, y: 9 }, label: 'Prowler Rat' },
      { templateId: 'goblin_archer', pos: { x: -35, y: -8 }, label: 'Goblin Archer A' },
      { templateId: 'goblin_archer', pos: { x: -35, y: 8 }, label: 'Goblin Archer B' },
    ],
  },
  skirmish: {
    id: 'skirmish',
    name: 'Sunken Gate Vanguard',
    subtitle: 'Standard · Tomb Guard, Mirrored Rival & Sniper',
    enemies: [
      { templateId: 'mummy_guard', pos: { x: -18, y: -6 }, label: 'Mummy Spear-Guard' },
      { templateId: 'rival_fighter', pos: { x: -21, y: 6 }, mirrorPlayerClass: true },
      { templateId: 'goblin_archer', pos: { x: -36, y: -4 }, label: 'Goblin Archer' },
    ],
  },
  act1_orc_raiders: {
    id: 'act1_orc_raiders',
    name: 'Armored Raiders',
    subtitle: 'Standard · Ossuary Shell-Crab + Mirrored Rival + Archer',
    enemies: [
      { templateId: 'tomb_crab', pos: { x: -17, y: -5 }, label: 'Ossuary Shell-Crab' },
      { templateId: 'rival_fighter', pos: { x: -20, y: 7 }, mirrorPlayerClass: true },
      { templateId: 'goblin_archer', pos: { x: -36, y: 0 }, label: 'Goblin Archer' },
    ],
  },
  act1_bandit_company: {
    id: 'act1_bandit_company',
    name: 'Oathbreaker Company',
    subtitle: 'Standard · Full Opposing Adventurer Squad',
    enemies: [
      { templateId: 'rival_fighter', pos: { x: -17, y: -5 }, mirrorPlayerClass: true },
      { templateId: 'rival_rogue', pos: { x: -21, y: 8 }, label: 'Guild Cutthroat' },
      { templateId: 'rival_ranger', pos: { x: -36, y: -7 }, label: 'Bounty Marksman' },
      { templateId: 'rival_cleric', pos: { x: -32, y: 6 }, label: 'Twilight Acolyte' },
    ],
  },
  act1_spider_brood: {
    id: 'act1_spider_brood',
    name: 'Blight & Toad Mire',
    subtitle: 'Standard · Caustic Beetle, Plague Mosquito & Crystal Toad',
    enemies: [
      { templateId: 'blight_beetle', pos: { x: -18, y: -6 }, label: 'Blight Acid-Beetle' },
      { templateId: 'crystal_toad', pos: { x: -23, y: 5 }, label: 'Crystal Bog-Toad' },
      { templateId: 'plague_mosquito', pos: { x: -28, y: -9 }, label: 'Plague Mosquito' },
    ],
  },
  act1_barrow_undead: {
    id: 'act1_barrow_undead',
    name: 'Cursed Tomb Garrison',
    subtitle: 'Standard · Anubis Jackal-Guard, Mummy Guard & Bone-Heron',
    enemies: [
      { templateId: 'anubis_guardian', pos: { x: -18, y: -6 }, label: 'Anubis Jackal-Guard' },
      { templateId: 'mummy_guard', pos: { x: -19, y: 6 }, label: 'Mummy Spear-Guard' },
      { templateId: 'bone_heron', pos: { x: -30, y: 0 }, label: 'Wicker Bone-Heron' },
    ],
  },

  // =========================================================================
  // ACT 1 HARD / ELITE ENCOUNTERS
  // =========================================================================
  elite_pack: {
    id: 'elite_pack',
    name: 'Crypt Wardens & Mercenaries',
    subtitle: 'Hard · Shell-Crab, Anubis Guardian, Rival Cleric & Mirror Hero',
    enemies: [
      { templateId: 'tomb_crab', pos: { x: -17, y: -6 }, label: 'Ossuary Shell-Crab' },
      { templateId: 'anubis_guardian', pos: { x: -27, y: -7 }, label: 'Anubis Jackal-Guard' },
      { templateId: 'rival_fighter', pos: { x: -20, y: 7 }, mirrorPlayerClass: true },
      { templateId: 'rival_cleric', pos: { x: -36, y: 4 }, label: 'Twilight Acolyte' },
    ],
  },
  act1_elite_ogre: {
    id: 'act1_elite_ogre',
    name: 'Basalt Shell Bastion',
    subtitle: 'Hard · Barnacled Reef-Crab, Caustic Beetle & Rival Backline',
    enemies: [
      { templateId: 'reef_crab', pos: { x: -17, y: -4 }, label: 'Coral Reef-Crab' },
      { templateId: 'blight_beetle', pos: { x: -20, y: 8 }, label: 'Caustic Beetle' },
      { templateId: 'rival_ranger', pos: { x: -36, y: -3 }, mirrorPlayerClass: true },
    ],
  },
  act1_elite_gnoll_pack: {
    id: 'act1_elite_gnoll_pack',
    name: 'Marsh Stalker Pack',
    subtitle: 'Hard · Dune Sand-Scorpion, Bone-Heron, Rival Assassin & Sniper',
    enemies: [
      { templateId: 'sand_scorpion', pos: { x: -18, y: -6 }, label: 'Dune Sand-Scorpion' },
      { templateId: 'rival_rogue', pos: { x: -20, y: 7 }, mirrorPlayerClass: true },
      { templateId: 'bone_heron', pos: { x: -27, y: 0 }, label: 'Wicker Bone-Heron' },
      { templateId: 'goblin_archer', pos: { x: -37, y: -5 }, label: 'Goblin Sniper' },
    ],
  },

  // =========================================================================
  // ACT 1 BOSSES (3 Randomized Act 1 Arenas & Boss Encounters)
  // =========================================================================
  miniboss: {
    id: 'miniboss',
    name: 'Sunken Necropolis · Pharaoh Khepri-Ra',
    subtitle: 'Act 1 Boss · Mummy Pharaoh & Royal Tomb Guards',
    enemies: [
      { templateId: 'pharaoh_mummy_lord', pos: { x: -26, y: 0 }, label: 'Khepri-Ra, Tomb Pharaoh' },
      { templateId: 'mummy_guard', pos: { x: -17, y: -8 }, label: 'Canopic Spear-Guard A' },
      { templateId: 'mummy_guard', pos: { x: -18, y: 8 }, label: 'Canopic Spear-Guard B' },
    ],
  },
  act1_boss_mummy: {
    id: 'act1_boss_mummy',
    name: 'Sunken Necropolis · Pharaoh Khepri-Ra',
    subtitle: 'Act 1 Boss · Mummy Pharaoh & Royal Tomb Guards',
    enemies: [
      { templateId: 'pharaoh_mummy_lord', pos: { x: -26, y: 0 }, label: 'Khepri-Ra, Tomb Pharaoh' },
      { templateId: 'mummy_guard', pos: { x: -17, y: -8 }, label: 'Canopic Spear-Guard A' },
      { templateId: 'mummy_guard', pos: { x: -18, y: 8 }, label: 'Canopic Spear-Guard B' },
    ],
  },
  act1_boss_rat_king: {
    id: 'act1_boss_rat_king',
    name: 'Plague Cistern · Gnash-Maw, the Rat-King',
    subtitle: 'Act 1 Boss · Sewer Rat-King & Vermin Horde',
    enemies: [
      { templateId: 'sewer_rat_king', pos: { x: -25, y: 0 }, label: 'Gnash-Maw, the Rat-King' },
      { templateId: 'sewer_rat', pos: { x: -17, y: -9 }, label: 'Plague Sewer Rat A' },
      { templateId: 'sewer_rat', pos: { x: -18, y: 9 }, label: 'Plague Sewer Rat B' },
    ],
  },
  act1_boss_stone_dragon: {
    id: 'act1_boss_stone_dragon',
    name: 'Basalt Quarry · Granithax, Stone-Dragon',
    subtitle: 'Act 1 Boss · Crag Stone-Dragon & Caustic Carapace',
    enemies: [
      { templateId: 'crag_stone_dragon', pos: { x: -26, y: 0 }, label: 'Granithax, Stone-Dragon' },
      { templateId: 'blight_beetle', pos: { x: -17, y: -9 }, label: 'Quarry Blight Beetle' },
    ],
  },

  // =========================================================================
  // ACT 2 ENCOUNTERS (Crypts, Trolls, Cultists, New Horrors & 3 Act 2 Bosses)
  // =========================================================================
  act2_skirmish: {
    id: 'act2_skirmish',
    name: 'Stone & Candle Vanguard',
    subtitle: 'Act 2 · Risen Skeleton, Gargoyle, Cultist Mage & Mirrored Rival',
    enemies: [
      { templateId: 'risen_skeleton', pos: { x: -17, y: -6 }, label: 'Risen Skeleton' },
      { templateId: 'gargoyle_sentinel', pos: { x: -19, y: 6 }, label: 'Gargoyle Sentinel' },
      { templateId: 'rival_barbarian', pos: { x: -23, y: 0 }, mirrorPlayerClass: true },
      { templateId: 'cultist_mage', pos: { x: -35, y: 0 }, label: 'Catacomb Cultist Mage' },
    ],
  },
  act2_cult_coven: {
    id: 'act2_cult_coven',
    name: 'Ashen Choir Coven',
    subtitle: 'Act 2 · Shade-Claw Stalker, Gargoyle, Cultist Mage & Dread Minstrel',
    enemies: [
      { templateId: 'gargoyle_sentinel', pos: { x: -17, y: -4 }, label: 'Obsidian Gargoyle' },
      { templateId: 'shade_claw', pos: { x: -22, y: 6 }, label: 'Umbral Shade-Claw' },
      { templateId: 'rival_bard', pos: { x: -32, y: -7 }, mirrorPlayerClass: true },
      { templateId: 'cultist_mage', pos: { x: -36, y: 3 }, label: 'Cultist Mage' },
    ],
  },
  act2_mire_stalkers: {
    id: 'act2_mire_stalkers',
    name: 'Sunken Mire Terrors',
    subtitle: 'Act 2 · Ashen Mire-Troll, Leech-Swarm & Rival Druid',
    enemies: [
      { templateId: 'mire_troll', pos: { x: -18, y: -5 }, label: 'Ashen Mire-Troll' },
      { templateId: 'blood_worm_swarm', pos: { x: -22, y: 7 }, label: 'Crimson Leech-Swarm' },
      { templateId: 'rival_druid', pos: { x: -35, y: 0 }, mirrorPlayerClass: true },
    ],
  },
  act2_orc_reavers: {
    id: 'act2_orc_reavers',
    name: 'Ashen Syndicate Warband',
    subtitle: 'Act 2 · Opposing Martial Rivals + Pyre Moth & Gargoyle',
    enemies: [
      { templateId: 'rival_barbarian', pos: { x: -18, y: -6 }, mirrorPlayerClass: true },
      { templateId: 'rival_monk', pos: { x: -20, y: 6 }, label: 'Ashenfist Ascetic' },
      { templateId: 'gargoyle_sentinel', pos: { x: -26, y: -1 }, label: 'Stone Sentinel' },
      { templateId: 'candle_moth', pos: { x: -36, y: 4 }, label: 'Cinder Candle-Moth' },
    ],
  },
  act2_elite: {
    id: 'act2_elite',
    name: 'Grave-Warden Phalanx',
    subtitle: 'Act 2 Hard · Wight Captain, Risen Skeleton, Leech-Swarm & Cultist',
    enemies: [
      { templateId: 'wight_captain', pos: { x: -18, y: -5 }, label: 'Wight Dread-Captain' },
      { templateId: 'risen_skeleton', pos: { x: -21, y: 7 }, label: 'Risen Skeleton' },
      { templateId: 'blood_worm_swarm', pos: { x: -28, y: -6 }, label: 'Crimson Leech-Swarm' },
      { templateId: 'cultist_mage', pos: { x: -36, y: 6 }, label: 'Catacomb Cultist Mage' },
    ],
  },
  act2_elite_golem: {
    id: 'act2_elite_golem',
    name: 'Fell-Grove Monoliths',
    subtitle: 'Act 2 Hard · Mire-Troll, Umbral Shade-Claw & Mirror Champions',
    enemies: [
      { templateId: 'mire_troll', pos: { x: -18, y: -6 }, label: 'Ashen Mire-Troll' },
      { templateId: 'shade_claw', pos: { x: -21, y: 6 }, label: 'Umbral Shade-Claw' },
      { templateId: 'rival_monk', pos: { x: -28, y: 0 }, mirrorPlayerClass: true },
      { templateId: 'rival_druid', pos: { x: -36, y: -4 }, label: 'Blight-Grove Warden' },
    ],
  },
  act2_boss: {
    id: 'act2_boss',
    name: 'Ossuary Crucible · Malakor',
    subtitle: 'Act 2 Boss · Ossuary Dread-Lord & Phylactery Guard',
    enemies: [
      { templateId: 'ossuary_dreadlord', pos: { x: -28, y: 0 }, label: 'Malakor, Ossuary Dread-Lord' },
      { templateId: 'wight_captain', pos: { x: -18, y: -9 }, label: 'Wight Guard Captain' },
      { templateId: 'cultist_mage', pos: { x: -36, y: 8 }, label: 'Phylactery Cultist' },
    ],
  },
  act2_boss_necromancer: {
    id: 'act2_boss_necromancer',
    name: 'Catacomb Ossuary · Vaelgor',
    subtitle: 'Act 2 Boss · Lich-Necromancer & Bone Legion',
    enemies: [
      { templateId: 'necromancer_lord', pos: { x: -28, y: 0 }, label: 'Vaelgor, Lich-Necromancer' },
      { templateId: 'risen_skeleton', pos: { x: -18, y: -9 }, label: 'Risen Skeleton A' },
      { templateId: 'risen_skeleton', pos: { x: -18, y: 9 }, label: 'Risen Skeleton B' },
      { templateId: 'shade_claw', pos: { x: -24, y: 10 }, label: 'Grave Shade-Claw' },
    ],
  },
  act2_boss_forge_giant: {
    id: 'act2_boss_forge_giant',
    name: 'Magma Foundry · Vulcanox',
    subtitle: 'Act 2 Boss · Molten Forge-Giant & Smelter Guard',
    enemies: [
      { templateId: 'molten_forge_giant', pos: { x: -27, y: 0 }, label: 'Vulcanox, Molten Forge-Giant' },
      { templateId: 'gargoyle_sentinel', pos: { x: -17, y: -9 }, label: 'Foundry Gargoyle' },
      { templateId: 'candle_moth', pos: { x: -35, y: 8 }, label: 'Crucible Candle-Moth' },
    ],
  },

  // =========================================================================
  // ACT 3 ENCOUNTERS (Death Knights, Gatling Constructs, Flameskulls & Final Bosses)
  // =========================================================================
  act3_skirmish: {
    id: 'act3_skirmish',
    name: 'Spire Bastion Watch',
    subtitle: 'Act 3 · Death Knight, Gatling Construct & Mirrored Rival',
    enemies: [
      { templateId: 'death_knight_vanguard', pos: { x: -18, y: -5 }, label: 'Spire Death Knight' },
      { templateId: 'rival_paladin', pos: { x: -21, y: 6 }, mirrorPlayerClass: true },
      { templateId: 'gatling_construct', pos: { x: -35, y: 0 }, label: 'Clockwork Gatling-Construct' },
    ],
  },
  act3_infernal_vanguard: {
    id: 'act3_infernal_vanguard',
    name: 'Infernal Furnace Guard',
    subtitle: 'Act 3 · Death Knight, Flameskull & Hellpact Rival',
    enemies: [
      { templateId: 'death_knight_vanguard', pos: { x: -18, y: -5 }, label: 'Spire Death Knight' },
      { templateId: 'hellfire_lantern', pos: { x: -29, y: -8 }, label: 'Hellfire Lantern' },
      { templateId: 'flameskull', pos: { x: -35, y: 6 }, label: 'Ossuary Flameskull' },
      { templateId: 'rival_warlock', pos: { x: -36, y: -2 }, mirrorPlayerClass: true },
    ],
  },
  act3_astral_raiders: {
    id: 'act3_astral_raiders',
    name: 'Spire Cabal Duelists',
    subtitle: 'Act 3 · Abyssal Warlock, Flameskull & Rival Arcanists',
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
    subtitle: 'Act 3 Hard · Death Knight, Gatling Construct & Hellfire Lantern',
    enemies: [
      { templateId: 'death_knight_vanguard', pos: { x: -18, y: -6 }, label: 'Spire Death Knight' },
      { templateId: 'rival_paladin', pos: { x: -21, y: 6 }, mirrorPlayerClass: true },
      { templateId: 'hellfire_lantern', pos: { x: -34, y: -7 }, label: 'Hellfire Lantern' },
      { templateId: 'gatling_construct', pos: { x: -36, y: 6 }, label: 'Clockwork Gatling-Construct' },
    ],
  },
  act3_elite_titans: {
    id: 'act3_elite_titans',
    name: 'Crimson Crown Guard',
    subtitle: 'Act 3 Hard · Death Knight, Gatling Construct, Warlock & Pyromancer',
    enemies: [
      { templateId: 'death_knight_vanguard', pos: { x: -17, y: -6 }, label: 'Spire Death Knight' },
      { templateId: 'gatling_construct', pos: { x: -32, y: 6 }, label: 'Clockwork Gatling-Construct' },
      { templateId: 'abyssal_warlock', pos: { x: -34, y: -6 }, label: 'Abyssal Warlock' },
      { templateId: 'rival_sorcerer', pos: { x: -36, y: 1 }, mirrorPlayerClass: true },
    ],
  },
  act3_boss: {
    id: 'act3_boss',
    name: 'Throne of Cinders · Ignis-Vael',
    subtitle: 'Final Boss · Obsidian Arch-Warlord',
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
  act3_boss_chronophage: {
    id: 'act3_boss_chronophage',
    name: 'Shattered Sanctum · Aeon-Maw',
    subtitle: 'Final Boss · Chronophage Warden',
    enemies: [
      {
        templateId: 'chronophage_warden',
        pos: { x: -29, y: 0 },
        label: 'Aeon-Maw, Chronophage',
      },
      { templateId: 'gatling_construct', pos: { x: -35, y: -9 }, label: 'Clockwork Enforcer' },
      { templateId: 'flameskull', pos: { x: -35, y: 9 }, label: 'Sanctum Flameskull' },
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
