import type { EncounterDef, EncounterId } from '../sim/types.ts';

export const ENCOUNTERS: Record<EncounterId, EncounterDef> = {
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
