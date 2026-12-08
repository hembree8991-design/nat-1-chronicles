import type { EncounterDef, EncounterId } from '../sim/types.ts';

export const ENCOUNTERS: Record<EncounterId, EncounterDef> = {
  wave1: {
    id: 'wave1',
    name: 'Wave 1: Borderland Scouts',
    subtitle: '4v3 Gentle Opener — 2 Goblin Scouts & 1 Goblin Slinger',
    enemies: [
      { templateId: 'goblin_scout', pos: { x: -16, y: 10 }, label: 'Goblin Scout A' },
      { templateId: 'goblin_scout', pos: { x: -16, y: -10 }, label: 'Goblin Scout B' },
      { templateId: 'goblin_slinger', pos: { x: -34, y: 0 }, label: 'Goblin Slinger' },
    ],
  },
  wave2: {
    id: 'wave2',
    name: 'Wave 2: Roadside Raiders',
    subtitle: '4v4 Light Opener — Goblin Scouts & Slingers on the Old Trail',
    enemies: [
      { templateId: 'goblin_scout', pos: { x: -15, y: 12 }, label: 'Roadside Scout A' },
      { templateId: 'goblin_scout', pos: { x: -15, y: -12 }, label: 'Roadside Scout B' },
      { templateId: 'goblin_slinger', pos: { x: -36, y: 9 }, label: 'Trail Slinger A' },
      { templateId: 'goblin_slinger', pos: { x: -36, y: -9 }, label: 'Trail Slinger B' },
    ],
  },
  goblin_patrol: {
    id: 'goblin_patrol',
    name: 'Borderland Patrol',
    subtitle: '4v4 Skirmish — Goblin Bruisers, Archer & Support Shaman',
    enemies: [
      { templateId: 'goblin_bruiser', pos: { x: -16, y: 9 }, label: 'Goblin Bruiser A' },
      { templateId: 'goblin_bruiser', pos: { x: -16, y: -9 }, label: 'Goblin Bruiser B' },
      { templateId: 'goblin_archer', pos: { x: -42, y: 14 }, label: 'Goblin Archer' },
      { templateId: 'goblin_shaman', pos: { x: -38, y: -12 }, label: 'Goblin Shaman' },
    ],
  },
  skirmish: {
    id: 'skirmish',
    name: 'Standard Skirmish: Goblin Warband',
    subtitle: '4v5 Tactical Clash — Bruisers, Captain, Sniper & Shaman',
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
    name: 'Elite: Ironfang Ambush',
    subtitle: 'Elite Encounter (Guaranteed Magic Item) — Hobgoblin Captain & Dire Wolves',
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
    subtitle: 'Act 1 Finale — Telegraphed Cone Cleave, Legendary War Howl & Pack Flankers',
    enemies: [
      { templateId: 'bugbear_warchief', pos: { x: -25, y: 0 }, label: 'Bugbear War-Chief' },
      { templateId: 'dire_wolf', pos: { x: -20, y: 18 }, label: 'Dire Wolf North' },
      { templateId: 'dire_wolf', pos: { x: -20, y: -18 }, label: 'Dire Wolf South' },
    ],
  },
};
