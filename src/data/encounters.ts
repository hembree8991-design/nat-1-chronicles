import type { EncounterDef, EncounterId } from '../sim/types.ts';

export const ENCOUNTERS: Record<EncounterId, EncounterDef> = {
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
  miniboss: {
    id: 'miniboss',
    name: 'Act 1 Boss: Bugbear War-Chief',
    subtitle: 'Act 1 Finale — Telegraphed Cone Cleave, Legendary War Howl & Flankers',
    enemies: [
      { templateId: 'bugbear_warchief', pos: { x: -25, y: 0 }, label: 'Bugbear War-Chief' },
      { templateId: 'dire_wolf', pos: { x: -20, y: 18 }, label: 'Dire Wolf North' },
      { templateId: 'dire_wolf', pos: { x: -20, y: -18 }, label: 'Dire Wolf South' },
    ],
  },
  // === ACT 2: THE SUNKEN CATACOMBS (Levels 6 -> 9) ===
  act2_skirmish: {
    id: 'act2_skirmish',
    name: 'Act 2 Standard: Crypt Vanguard',
    subtitle: 'Act 2 Standard Tier — Catacomb Reavers, Hex-Shaman & Bone Archers',
    enemies: [
      { templateId: 'hobgoblin_captain', pos: { x: -16, y: 10 }, label: 'Crypt Champion' },
      { templateId: 'goblin_bruiser', pos: { x: -16, y: -10 }, label: 'Tomb Reaver' },
      { templateId: 'goblin_archer', pos: { x: -44, y: 14 }, label: 'Vault Marksman' },
      { templateId: 'goblin_shaman', pos: { x: -38, y: -12 }, label: 'Blight Acolyte' },
    ],
  },
  act2_elite: {
    id: 'act2_elite',
    name: 'Act 2 Elite: Sepulcher Wardens',
    subtitle: 'Act 2 Elite Tier (Guaranteed Rare Gear) — Twin Captains & Shadow Hounds',
    enemies: [
      { templateId: 'hobgoblin_captain', pos: { x: -18, y: 10 }, label: 'Sepulcher Warden' },
      { templateId: 'hobgoblin_captain', pos: { x: -18, y: -10 }, label: 'Crypt Executioner' },
      { templateId: 'dire_wolf', pos: { x: -22, y: 18 }, label: 'Dread Hound' },
      { templateId: 'goblin_shaman', pos: { x: -42, y: 0 }, label: 'Necro-Shaman' },
    ],
  },
  act2_boss: {
    id: 'act2_boss',
    name: 'Act 2 Boss: Ossuary Dread-Chief',
    subtitle: 'Act 2 Finale — Catacomb Warlord & Honor Guard',
    enemies: [
      { templateId: 'bugbear_warchief', pos: { x: -25, y: 0 }, label: 'Ossuary Dread-Chief' },
      { templateId: 'hobgoblin_captain', pos: { x: -18, y: 16 }, label: 'Crypt Guard' },
      { templateId: 'goblin_shaman', pos: { x: -42, y: -14 }, label: 'Soulbinder Shaman' },
    ],
  },
  // === ACT 3: THE OBSIDIAN SPIRE (Levels 9 -> 12) ===
  act3_skirmish: {
    id: 'act3_skirmish',
    name: 'Act 3 Standard: Spire Garrison',
    subtitle: 'Act 3 Standard Tier — Obsidian Phalanx, Snipers & War-Casters',
    enemies: [
      { templateId: 'hobgoblin_captain', pos: { x: -16, y: 10 }, label: 'Obsidian Centurion' },
      { templateId: 'hobgoblin_captain', pos: { x: -16, y: -10 }, label: 'Spire Halberdier' },
      { templateId: 'goblin_archer', pos: { x: -46, y: 14 }, label: 'Spire Sharpshooter' },
      { templateId: 'goblin_shaman', pos: { x: -40, y: -12 }, label: 'Ash Invoker' },
      { templateId: 'dire_wolf', pos: { x: -24, y: 0 }, label: 'Obsidian Stalker' },
    ],
  },
  act3_elite: {
    id: 'act3_elite',
    name: 'Act 3 Elite: Crownbreaker Guard',
    subtitle: 'Act 3 Elite Tier (Guaranteed Rare Gear) — High Commanders & Dire Pack',
    enemies: [
      { templateId: 'hobgoblin_captain', pos: { x: -18, y: 12 }, label: 'Crownbreaker Knight' },
      { templateId: 'hobgoblin_captain', pos: { x: -18, y: -12 }, label: 'Spire War-Priest' },
      { templateId: 'dire_wolf', pos: { x: -24, y: 18 }, label: 'Hellhound Alpha' },
      { templateId: 'dire_wolf', pos: { x: -24, y: -18 }, label: 'Hellhound Beta' },
      { templateId: 'goblin_shaman', pos: { x: -44, y: 0 }, label: 'Cinder Hierophant' },
    ],
  },
  act3_boss: {
    id: 'act3_boss',
    name: 'Act 3 Boss: Obsidian Arch-Warlord',
    subtitle: 'Final Act 3 Boss — Shatters the Spire & Unlocks Endless Wave Simulator!',
    enemies: [
      { templateId: 'bugbear_warchief', pos: { x: -26, y: 0 }, label: 'Obsidian Arch-Warlord' },
      { templateId: 'hobgoblin_captain', pos: { x: -18, y: 16 }, label: 'Spire Champion' },
      { templateId: 'dire_wolf', pos: { x: -20, y: -16 }, label: 'Obsidian Dire Beast' },
      { templateId: 'goblin_shaman', pos: { x: -44, y: 0 }, label: 'High Spire Acolyte' },
    ],
  },
  // === ENDLESS WAVE SIMULATOR ===
  endless_wave: {
    id: 'endless_wave',
    name: 'Endless Wave Arena',
    subtitle: 'Escalating Wave Simulator (+12% HP / +8% Dmg per Wave)',
    enemies: [
      { templateId: 'hobgoblin_captain', pos: { x: -18, y: 10 }, label: 'Vanguard Captain' },
      { templateId: 'goblin_bruiser', pos: { x: -16, y: -10 }, label: 'Arena Marauder' },
      { templateId: 'dire_wolf', pos: { x: -24, y: 18 }, label: 'Pack Stalker' },
      { templateId: 'goblin_archer', pos: { x: -46, y: 12 }, label: 'Deadeye Sniper' },
      { templateId: 'goblin_shaman', pos: { x: -40, y: -14 }, label: 'War Shaman' },
    ],
  },
  // === EVENT AMBUSH ENCOUNTERS ===
  mimic_ambush: {
    id: 'mimic_ambush',
    name: "The Mimic's Banquet",
    subtitle: 'Event Ambush — Ravenous Banquet Mimic & Maw-Hounds (Guaranteed Rare+ Unweighted Drop)',
    enemies: [
      { templateId: 'mimic_chest', pos: { x: -14, y: 0 }, label: 'Gilded Banquet Mimic' },
      { templateId: 'dire_wolf', pos: { x: -20, y: 14 }, label: 'Cellar Maw-Hound' },
      { templateId: 'goblin_shaman', pos: { x: -36, y: -12 }, label: 'Cultist Steward' },
    ],
  },
  toll_bandits: {
    id: 'toll_bandits',
    name: 'Ambush at the Sunken Toll',
    subtitle: 'Event Ambush — Sunken Toll Highwaymen (Guaranteed Uncommon+ Drop)',
    enemies: [
      { templateId: 'toll_bandit', pos: { x: -16, y: 8 }, label: 'Toll Enforcer' },
      { templateId: 'toll_bandit', pos: { x: -16, y: -8 }, label: 'Toll Cutthroat' },
      { templateId: 'goblin_archer', pos: { x: -42, y: 12 }, label: 'Bridge Crossbowman' },
      { templateId: 'goblin_shaman', pos: { x: -38, y: -10 }, label: 'Hex-Peddler' },
    ],
  },
};
