import type { EncounterDef, EncounterId } from '../sim/types.ts';

export const ENCOUNTERS: Record<EncounterId, EncounterDef> = {
  // === ACT 1 OPENERS (Diverse Borderland Threats) ===
  wave1: {
    id: 'wave1',
    name: 'Opener I: Borderland Scouts',
    subtitle: 'Act 1 Opener — 2 Goblin Scouts & 1 Goblin Slinger',
    enemies: [
      { templateId: 'goblin_scout', pos: { x: -16, y: 10 }, label: 'Goblin Scout A' },
      { templateId: 'goblin_scout', pos: { x: -16, y: -10 }, label: 'Goblin Scout B' },
      { templateId: 'goblin_slinger', pos: { x: -34, y: 0 }, label: 'Goblin Slinger' },
    ],
  },
  act1_opener_kobolds: {
    id: 'act1_opener_kobolds',
    name: 'Opener I: Kobold Warren Scouts',
    subtitle: 'Act 1 Opener — Kobold Skirmishers & Alchemist Pyromancer',
    enemies: [
      { templateId: 'kobold_skirmisher', pos: { x: -16, y: 10 }, label: 'Kobold Runner A' },
      { templateId: 'kobold_skirmisher', pos: { x: -16, y: -10 }, label: 'Kobold Runner B' },
      { templateId: 'kobold_pyromancer', pos: { x: -36, y: 0 }, label: 'Kobold Pyromancer' },
    ],
  },
  act1_opener_bandits: {
    id: 'act1_opener_bandits',
    name: 'Opener I: Red-Mask Outriders',
    subtitle: 'Act 1 Opener — Highway Cutthroats & Arbalest',
    enemies: [
      { templateId: 'bandit_cutthroat', pos: { x: -16, y: 9 }, label: 'Red-Mask Cutthroat' },
      { templateId: 'bandit_cutthroat', pos: { x: -16, y: -9 }, label: 'Roadside Mugger' },
      { templateId: 'bandit_crossbowman', pos: { x: -36, y: 0 }, label: 'Bandit Arbalest' },
    ],
  },
  act1_opener_spiders: {
    id: 'act1_opener_spiders',
    name: 'Opener I: Webbed Hollow',
    subtitle: 'Act 1 Opener — Giant Wolf Spider, Crystal Bog-Toad & Bandit Spotter',
    enemies: [
      { templateId: 'giant_wolf_spider', pos: { x: -15, y: 11 }, label: 'Timber Wolf Spider' },
      { templateId: 'crystal_toad', pos: { x: -15, y: -11 }, label: 'Crystal Bog-Toad' },
      { templateId: 'bandit_crossbowman', pos: { x: -36, y: 0 }, label: 'Web-Trail Lookout' },
    ],
  },
  wave2: {
    id: 'wave2',
    name: 'Opener II: Roadside Raiders',
    subtitle: 'Act 1 Opener — Goblin Scouts & Slingers on the Old Trail',
    enemies: [
      { templateId: 'goblin_scout', pos: { x: -15, y: 12 }, label: 'Roadside Scout A' },
      { templateId: 'goblin_scout', pos: { x: -15, y: -12 }, label: 'Roadside Scout B' },
      { templateId: 'goblin_slinger', pos: { x: -36, y: 9 }, label: 'Trail Slinger A' },
      { templateId: 'goblin_slinger', pos: { x: -36, y: -9 }, label: 'Trail Slinger B' },
    ],
  },
  act1_opener_undead: {
    id: 'act1_opener_undead',
    name: 'Opener II: Roadside Barrow',
    subtitle: 'Act 1 Opener — Barrow Skeleton, Wicker Bone-Heron & Bone Marksman',
    enemies: [
      { templateId: 'skeleton_guard', pos: { x: -16, y: 10 }, label: 'Barrow Guard A' },
      { templateId: 'bone_heron', pos: { x: -16, y: -10 }, label: 'Wicker Bone-Heron' },
      { templateId: 'skeleton_marksman', pos: { x: -38, y: 0 }, label: 'Bone Marksman' },
    ],
  },
  act1_opener_gnolls: {
    id: 'act1_opener_gnolls',
    name: 'Opener II: Hyena Ridge Pack',
    subtitle: 'Act 1 Opener — Gnoll Flesh-Gnawer & Scouting Pack',
    enemies: [
      { templateId: 'gnoll_fang', pos: { x: -16, y: 0 }, label: 'Gnoll Marauder' },
      { templateId: 'kobold_skirmisher', pos: { x: -18, y: 13 }, label: 'Canyon Runner A' },
      { templateId: 'bandit_crossbowman', pos: { x: -38, y: -10 }, label: 'Ridge Spotter' },
    ],
  },

  // === ACT 1 STANDARD SKIRMISHES (6 Distinct Monster Families) ===
  goblin_patrol: {
    id: 'goblin_patrol',
    name: 'Act 1 Standard: Borderland Patrol',
    subtitle: 'Act 1 Standard Tier — Bruisers, Archer & Support Shaman',
    enemies: [
      { templateId: 'goblin_bruiser', pos: { x: -16, y: 9 }, label: 'Goblin Bruiser A' },
      { templateId: 'goblin_bruiser', pos: { x: -16, y: -9 }, label: 'Goblin Bruiser B' },
      { templateId: 'goblin_archer', pos: { x: -42, y: 14 }, label: 'Goblin Archer' },
      { templateId: 'goblin_shaman', pos: { x: -38, y: -12 }, label: 'Goblin Shaman' },
    ],
  },
  skirmish: {
    id: 'skirmish',
    name: 'Act 1 Standard: Goblin Warband',
    subtitle: 'Act 1 Standard Tier — Bruisers, Captain, Sniper & Shaman',
    enemies: [
      { templateId: 'goblin_bruiser', pos: { x: -15, y: 8 }, label: 'Goblin Bruiser A' },
      { templateId: 'goblin_bruiser', pos: { x: -15, y: -8 }, label: 'Goblin Bruiser B' },
      { templateId: 'hobgoblin_captain', pos: { x: -22, y: 0 }, label: 'Hobgoblin Captain' },
      { templateId: 'goblin_archer', pos: { x: -48, y: 18 }, label: 'Goblin Archer' },
      { templateId: 'goblin_shaman', pos: { x: -40, y: -14 }, label: 'Goblin Shaman' },
    ],
  },
  act1_orc_raiders: {
    id: 'act1_orc_raiders',
    name: 'Act 1 Standard: Bloodtusk Orcs',
    subtitle: 'Act 1 Standard Tier — Orc Greataxes, Gnoll Marauder & Cult Fanatic',
    enemies: [
      { templateId: 'orc_raider', pos: { x: -15, y: 9 }, label: 'Bloodtusk Cleaver' },
      { templateId: 'orc_raider', pos: { x: -15, y: -9 }, label: 'Bloodtusk Reaver' },
      { templateId: 'gnoll_fang', pos: { x: -24, y: 0 }, label: 'Gnoll Tracker' },
      { templateId: 'cult_fanatic', pos: { x: -40, y: -12 }, label: 'Blood-Oath Fanatic' },
    ],
  },
  act1_bandit_company: {
    id: 'act1_bandit_company',
    name: 'Act 1 Standard: Red-Mask Brigands',
    subtitle: 'Act 1 Standard Tier — Highwaymen, Arbalests & Hedge Warlock',
    enemies: [
      { templateId: 'toll_bandit', pos: { x: -16, y: 9 }, label: 'Red-Mask Enforcer' },
      { templateId: 'bandit_cutthroat', pos: { x: -16, y: -9 }, label: 'Red-Mask Duelist' },
      { templateId: 'bandit_crossbowman', pos: { x: -44, y: 14 }, label: 'Red-Mask Arbalest' },
      { templateId: 'cult_fanatic', pos: { x: -38, y: -12 }, label: 'Brigand Hexer' },
    ],
  },
  act1_spider_brood: {
    id: 'act1_spider_brood',
    name: 'Act 1 Standard: Venomfang Brood',
    subtitle: 'Act 1 Standard Tier — Giant Wolf Spider, Blight Acid-Beetle, Hollow Bone-Crab & Pyromancer',
    enemies: [
      { templateId: 'giant_wolf_spider', pos: { x: -15, y: 12 }, label: 'Venomfang Stalker' },
      { templateId: 'blight_beetle', pos: { x: -15, y: -12 }, label: 'Blight Acid-Beetle' },
      { templateId: 'tomb_crab', pos: { x: -22, y: 0 }, label: 'Hollow Bone-Crab' },
      { templateId: 'kobold_pyromancer', pos: { x: -40, y: 10 }, label: 'Brood Keeper' },
    ],
  },
  act1_barrow_undead: {
    id: 'act1_barrow_undead',
    name: 'Act 1 Standard: Barrow-Crypt Watch',
    subtitle: 'Act 1 Standard Tier — Skeleton Shield, Bone-Heron, Marksman & Candle-Moth',
    enemies: [
      { templateId: 'skeleton_guard', pos: { x: -15, y: 10 }, label: 'Barrow Shield A' },
      { templateId: 'bone_heron', pos: { x: -15, y: -10 }, label: 'Barrow Bone-Heron' },
      { templateId: 'skeleton_marksman', pos: { x: -44, y: 14 }, label: 'Bone Marksman' },
      { templateId: 'candle_moth', pos: { x: -38, y: -12 }, label: 'Barrow Candle-Moth' },
    ],
  },

  // === ACT 1 ELITES & BOSS ===
  elite_pack: {
    id: 'elite_pack',
    name: 'Act 1 Elite: Ironfang Ambush',
    subtitle: 'Act 1 Elite Tier (Guaranteed Magic Gear) — Captain & Dire Wolves',
    enemies: [
      { templateId: 'hobgoblin_captain', pos: { x: -20, y: 0 }, label: 'Ironfang Captain' },
      { templateId: 'dire_wolf', pos: { x: -16, y: 16 }, label: 'Dire Wolf Alpha' },
      { templateId: 'dire_wolf', pos: { x: -16, y: -16 }, label: 'Dire Wolf Stalker' },
      { templateId: 'goblin_archer', pos: { x: -44, y: 0 }, label: 'Ironfang Marksman' },
    ],
  },
  act1_elite_ogre: {
    id: 'act1_elite_ogre',
    name: 'Act 1 Elite: Ogre Toll-Crusher',
    subtitle: 'Act 1 Elite Tier (Guaranteed Magic Gear) — Borderland Ogre, Orc & Arbalest',
    enemies: [
      { templateId: 'borderland_ogre', pos: { x: -18, y: 0 }, label: 'Crag-Jaw Ogre' },
      { templateId: 'orc_raider', pos: { x: -16, y: 15 }, label: 'Bloodtusk Guard' },
      { templateId: 'bandit_crossbowman', pos: { x: -44, y: 12 }, label: 'Crag Arbalest' },
      { templateId: 'cult_fanatic', pos: { x: -40, y: -12 }, label: 'Ogre-Binder Priest' },
    ],
  },
  act1_elite_gnoll_pack: {
    id: 'act1_elite_gnoll_pack',
    name: 'Act 1 Elite: Fang of Yeenoghu',
    subtitle: 'Act 1 Elite Tier (Guaranteed Magic Gear) — Twin Gnolls, Giant Spider & Cultist',
    enemies: [
      { templateId: 'gnoll_fang', pos: { x: -16, y: 10 }, label: 'Yeenoghu Fang A' },
      { templateId: 'gnoll_fang', pos: { x: -16, y: -10 }, label: 'Yeenoghu Fang B' },
      { templateId: 'giant_wolf_spider', pos: { x: -22, y: 18 }, label: 'Venom Stalker' },
      { templateId: 'cult_fanatic', pos: { x: -40, y: -12 }, label: 'Pack Blood-Caller' },
    ],
  },
  miniboss: {
    id: 'miniboss',
    name: 'Act 1 Boss: Bugbear War-Chief',
    subtitle: 'Act 1 Finale — Telegraphed Cone Cleave, War-Chief Bodyguard, Legendary War Howl & Flankers',
    enemies: [
      { templateId: 'bugbear_warchief', pos: { x: -24, y: 0 }, label: 'Bugbear War-Chief' },
      { templateId: 'hobgoblin_captain', pos: { x: -16, y: 0 }, label: 'War-Chief Bodyguard' },
      { templateId: 'dire_wolf', pos: { x: -20, y: 15 }, label: 'Dire Wolf North' },
      { templateId: 'dire_wolf', pos: { x: -20, y: -15 }, label: 'Dire Wolf South' },
    ],
  },

  // === ACT 2: THE SUNKEN & ASHEN MARCHES (Levels 6 -> 9) ===
  act2_skirmish: {
    id: 'act2_skirmish',
    name: 'Act 2 Standard: Crypt Vanguard',
    subtitle: 'Act 2 Standard Tier — Sepulcher Wight, Bone-Heron, Bone Bow & Necromancer',
    enemies: [
      { templateId: 'wight_captain', pos: { x: -16, y: 10 }, label: 'Sepulcher Wight' },
      { templateId: 'bone_heron', pos: { x: -16, y: -10 }, label: 'Sepulcher Bone-Heron' },
      { templateId: 'skeleton_marksman', pos: { x: -44, y: 14 }, label: 'Bone Marksman' },
      { templateId: 'necromancer_acolyte', pos: { x: -38, y: -12 }, label: 'Catacomb Necromancer' },
    ],
  },
  act2_cult_coven: {
    id: 'act2_cult_coven',
    name: 'Act 2 Standard: Ashen Cult Coven',
    subtitle: 'Act 2 Standard Tier — Gargoyle Sentinel, Hellfire Lantern & Necromancer',
    enemies: [
      { templateId: 'gargoyle_sentinel', pos: { x: -16, y: 0 }, label: 'Gargoyle Sentinel' },
      { templateId: 'wight_captain', pos: { x: -18, y: 14 }, label: 'Ashen Zealot' },
      { templateId: 'hellfire_lantern', pos: { x: -40, y: 12 }, label: 'Coven Hellfire Lantern' },
      { templateId: 'necromancer_acolyte', pos: { x: -40, y: -12 }, label: 'Blight Invoker' },
    ],
  },
  act2_mire_stalkers: {
    id: 'act2_mire_stalkers',
    name: 'Act 2 Standard: Sunken Mire Predators',
    subtitle: 'Act 2 Standard Tier — Ashen Mire-Troll, Crystal Toad, Leech-Swarm & Bone Bow',
    enemies: [
      { templateId: 'mire_troll', pos: { x: -16, y: 0 }, label: 'Ashen Mire-Troll' },
      { templateId: 'crystal_toad', pos: { x: -18, y: 15 }, label: 'Sunken Crystal Toad' },
      { templateId: 'blood_worm_swarm', pos: { x: -18, y: -15 }, label: 'Mire Leech-Swarm' },
      { templateId: 'skeleton_marksman', pos: { x: -44, y: 0 }, label: 'Marsh Bone-Bow' },
    ],
  },
  act2_orc_reavers: {
    id: 'act2_orc_reavers',
    name: 'Act 2 Standard: Ashen War-Reavers',
    subtitle: 'Act 2 Standard Tier — Bloodtusk Orc, Blight Acid-Beetle, Candle-Moth & Necro-Shaman',
    enemies: [
      { templateId: 'orc_raider', pos: { x: -15, y: 10 }, label: 'Ashen Berserker' },
      { templateId: 'blight_beetle', pos: { x: -15, y: -10 }, label: 'Ashen Blight-Beetle' },
      { templateId: 'candle_moth', pos: { x: -38, y: 14 }, label: 'Cinder Candle-Moth' },
      { templateId: 'necromancer_acolyte', pos: { x: -40, y: -12 }, label: 'Ash-Speaker' },
    ],
  },
  act2_elite: {
    id: 'act2_elite',
    name: 'Act 2 Elite: Sepulcher Wardens',
    subtitle: 'Act 2 Elite Tier (Guaranteed Rare Gear) — Twin Wights, Flameskull & Necromancer',
    enemies: [
      { templateId: 'wight_captain', pos: { x: -18, y: 10 }, label: 'Sepulcher Warden' },
      { templateId: 'wight_captain', pos: { x: -18, y: -10 }, label: 'Crypt Executioner' },
      { templateId: 'flameskull', pos: { x: -22, y: 18 }, label: 'Ossuary Flameskull' },
      { templateId: 'necromancer_acolyte', pos: { x: -42, y: 0 }, label: 'High Necromancer' },
    ],
  },
  act2_elite_golem: {
    id: 'act2_elite_golem',
    name: 'Act 2 Elite: Sunken Reliquary Guard',
    subtitle: 'Act 2 Elite Tier (Guaranteed Rare Gear) — Mire-Troll, Gargoyle, Shell-Crab & Binder',
    enemies: [
      { templateId: 'mire_troll', pos: { x: -18, y: 0 }, label: 'Reliquary Troll' },
      { templateId: 'gargoyle_sentinel', pos: { x: -18, y: 15 }, label: 'Gargoyle North' },
      { templateId: 'tomb_crab', pos: { x: -18, y: -15 }, label: 'Reliquary Shell-Crab' },
      { templateId: 'necromancer_acolyte', pos: { x: -44, y: 0 }, label: 'Vault Binder' },
    ],
  },
  act2_boss: {
    id: 'act2_boss',
    name: 'Act 2 Boss: Ossuary Dread-Lord',
    subtitle: 'Act 2 Finale — Undead Sovereign, Wight Honor Guard, Ossuary Gargoyle & Catacomb Necromancer',
    enemies: [
      { templateId: 'ossuary_dreadlord', pos: { x: -25, y: 0 }, label: 'Ossuary Dread-Lord' },
      { templateId: 'wight_captain', pos: { x: -17, y: 13 }, label: 'Sepulcher Honor Guard' },
      { templateId: 'gargoyle_sentinel', pos: { x: -17, y: -13 }, label: 'Ossuary Gargoyle' },
      { templateId: 'necromancer_acolyte', pos: { x: -35, y: -12 }, label: 'Soulbinder Necromancer' },
    ],
  },

  // === ACT 3: THE OBSIDIAN SPIRE (Levels 9 -> 12) ===
  act3_skirmish: {
    id: 'act3_skirmish',
    name: 'Act 3 Standard: Spire Garrison',
    subtitle: 'Act 3 Standard Tier — Death Knight, Abyssal Blood-Swarm, Astral Deadeye & Abyssal Warlock',
    enemies: [
      { templateId: 'death_knight_vanguard', pos: { x: -16, y: 10 }, label: 'Spire Death Knight' },
      { templateId: 'blood_worm_swarm', pos: { x: -16, y: -10 }, label: 'Abyssal Blood-Swarm' },
      { templateId: 'astral_sharpshooter', pos: { x: -46, y: 14 }, label: 'Astral Deadeye' },
      { templateId: 'abyssal_warlock', pos: { x: -40, y: -12 }, label: 'Abyssal Warlock' },
    ],
  },
  act3_infernal_vanguard: {
    id: 'act3_infernal_vanguard',
    name: 'Act 3 Standard: Infernal Vanguard',
    subtitle: 'Act 3 Standard Tier — Cambion Hell-Lancers, Spire Hellfire Lantern & Abyssal Warlock',
    enemies: [
      { templateId: 'cambion_lancer', pos: { x: -16, y: 11 }, label: 'Cambion Lancer A' },
      { templateId: 'cambion_lancer', pos: { x: -16, y: -11 }, label: 'Cambion Lancer B' },
      { templateId: 'hellfire_lantern', pos: { x: -22, y: 0 }, label: 'Spire Hellfire Lantern' },
      { templateId: 'abyssal_warlock', pos: { x: -42, y: -10 }, label: 'Rift Warlock' },
    ],
  },
  act3_astral_raiders: {
    id: 'act3_astral_raiders',
    name: 'Act 3 Standard: Astral Skiff Raiders',
    subtitle: 'Act 3 Standard Tier — Death Knight, Gargoyle, Astral Flameskull & Deadeye',
    enemies: [
      { templateId: 'death_knight_vanguard', pos: { x: -16, y: 9 }, label: 'Astral Knight' },
      { templateId: 'gargoyle_sentinel', pos: { x: -16, y: -9 }, label: 'Spire Gargoyle' },
      { templateId: 'flameskull', pos: { x: -46, y: 14 }, label: 'Astral Flameskull' },
      { templateId: 'astral_sharpshooter', pos: { x: -46, y: -14 }, label: 'Starlight Sniper B' },
    ],
  },
  act3_elite: {
    id: 'act3_elite',
    name: 'Act 3 Elite: Crownbreaker Guard',
    subtitle: 'Act 3 Elite Tier (Guaranteed Rare Gear) — Twin Death Knights, Hellhound, Candle-Moth & Warlock',
    enemies: [
      { templateId: 'death_knight_vanguard', pos: { x: -18, y: 12 }, label: 'Crownbreaker Knight' },
      { templateId: 'death_knight_vanguard', pos: { x: -18, y: -12 }, label: 'Spire Executioner' },
      { templateId: 'hellhound_alpha', pos: { x: -24, y: 18 }, label: 'Hellhound Alpha' },
      { templateId: 'candle_moth', pos: { x: -34, y: -16 }, label: 'Spire Candle-Moth' },
      { templateId: 'abyssal_warlock', pos: { x: -44, y: 0 }, label: 'Cinder Hierophant' },
    ],
  },
  act3_elite_titans: {
    id: 'act3_elite_titans',
    name: 'Act 3 Elite: Obsidian Titans',
    subtitle: 'Act 3 Elite Tier (Guaranteed Rare Gear) — Obsidian Golem, Blight Acid-Beetle, Cambion & Warlock',
    enemies: [
      { templateId: 'obsidian_golem', pos: { x: -18, y: 11 }, label: 'Obsidian Titan A' },
      { templateId: 'blight_beetle', pos: { x: -18, y: -11 }, label: 'Obsidian Blight-Beetle' },
      { templateId: 'cambion_lancer', pos: { x: -24, y: 0 }, label: 'Infernal Overseer' },
      { templateId: 'abyssal_warlock', pos: { x: -44, y: 10 }, label: 'Spire Artificer' },
    ],
  },
  act3_boss: {
    id: 'act3_boss',
    name: 'Act 3 Boss: Obsidian Arch-Warlord',
    subtitle: 'Final Act 3 Boss — Fiend Sovereign, Death Knight, Cambion Herald, Hellhound & Abyssal Warlock',
    enemies: [
      { templateId: 'obsidian_archwarlord', pos: { x: -26, y: 0 }, label: 'Obsidian Arch-Warlord' },
      { templateId: 'death_knight_vanguard', pos: { x: -17, y: 13 }, label: 'Spire Champion' },
      { templateId: 'cambion_lancer', pos: { x: -17, y: -5 }, label: 'Arch-Warlord Herald' },
      { templateId: 'hellhound_alpha', pos: { x: -21, y: -14 }, label: 'Obsidian Hellhound' },
      { templateId: 'abyssal_warlock', pos: { x: -35, y: 8 }, label: 'High Spire Warlock' },
    ],
  },

  // === ENDLESS WAVE SIMULATOR ===
  endless_wave: {
    id: 'endless_wave',
    name: 'Endless Wave Arena',
    subtitle: 'Escalating Wave Simulator (+12% HP / +8% Dmg per Wave)',
    enemies: [
      { templateId: 'death_knight_vanguard', pos: { x: -18, y: 10 }, label: 'Arena Death Knight' },
      { templateId: 'orc_raider', pos: { x: -16, y: -10 }, label: 'Arena Berserker' },
      { templateId: 'hellhound_alpha', pos: { x: -24, y: 18 }, label: 'Hellhound Stalker' },
      { templateId: 'astral_sharpshooter', pos: { x: -46, y: 12 }, label: 'Deadeye Sniper' },
      { templateId: 'abyssal_warlock', pos: { x: -40, y: -14 }, label: 'Rift Warlock' },
    ],
  },

  // === EVENT AMBUSH ENCOUNTERS ===
  mimic_ambush: {
    id: 'mimic_ambush',
    name: "The Mimic's Banquet",
    subtitle: 'Event Ambush — Ravenous Banquet Mimic & Maw-Hounds (Guaranteed Rare+ Unweighted Drop)',
    enemies: [
      { templateId: 'mimic_chest', pos: { x: -14, y: 0 }, label: 'Gilded Banquet Mimic' },
      { templateId: 'giant_wolf_spider', pos: { x: -20, y: 14 }, label: 'Cellar Weaver' },
      { templateId: 'cult_fanatic', pos: { x: -36, y: -12 }, label: 'Cultist Steward' },
    ],
  },
  toll_bandits: {
    id: 'toll_bandits',
    name: 'Ambush at the Sunken Toll',
    subtitle: 'Event Ambush — Sunken Toll Highwaymen (Guaranteed Uncommon+ Drop)',
    enemies: [
      { templateId: 'toll_bandit', pos: { x: -16, y: 8 }, label: 'Toll Enforcer' },
      { templateId: 'bandit_cutthroat', pos: { x: -16, y: -8 }, label: 'Toll Cutthroat' },
      { templateId: 'bandit_crossbowman', pos: { x: -42, y: 12 }, label: 'Bridge Arbalest' },
      { templateId: 'cult_fanatic', pos: { x: -38, y: -10 }, label: 'Hex-Peddler' },
    ],
  },
  kobold_warren: {
    id: 'kobold_warren',
    name: 'Collapsed Kobold Mine',
    subtitle: 'Event Ambush — Kobold Trap-Runners & Pyromancers (Guaranteed Uncommon+ Drop)',
    enemies: [
      { templateId: 'kobold_skirmisher', pos: { x: -15, y: 10 }, label: 'Tunnel Runner A' },
      { templateId: 'kobold_skirmisher', pos: { x: -15, y: -10 }, label: 'Tunnel Runner B' },
      { templateId: 'kobold_pyromancer', pos: { x: -38, y: 10 }, label: 'Mine Pyromancer A' },
      { templateId: 'kobold_pyromancer', pos: { x: -38, y: -10 }, label: 'Mine Pyromancer B' },
    ],
  },
  undead_crypt: {
    id: 'undead_crypt',
    name: 'Choir of the Weeping Crypt',
    subtitle: 'Event Ambush — Sepulcher Wight, Crypt Flameskull & Necromancer (Guaranteed Rare+ Drop)',
    enemies: [
      { templateId: 'wight_captain', pos: { x: -16, y: 0 }, label: 'Crypt Cantor' },
      { templateId: 'flameskull', pos: { x: -16, y: 14 }, label: 'Crypt Flameskull' },
      { templateId: 'skeleton_marksman', pos: { x: -42, y: 10 }, label: 'Belfry Marksman' },
      { templateId: 'necromancer_acolyte', pos: { x: -40, y: -12 }, label: 'Weeping Necromancer' },
    ],
  },
};
