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
  miniboss: {
    id: 'miniboss',
    name: 'Mini-Boss Test: Bugbear War-Chief',
    subtitle: 'Elite Boss Set-Piece — Telegraphed Cone Cleave, Legendary Action & Pack Flankers',
    enemies: [
      { templateId: 'bugbear_warchief', pos: { x: -25, y: 0 }, label: 'Bugbear War-Chief' },
      { templateId: 'dire_wolf', pos: { x: -20, y: 18 }, label: 'Dire Wolf North' },
      { templateId: 'dire_wolf', pos: { x: -20, y: -18 }, label: 'Dire Wolf South' },
    ],
  },
};
