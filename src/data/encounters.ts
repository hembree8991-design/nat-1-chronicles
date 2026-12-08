import type { EncounterId, UnitState, Vec2 } from '../sim/types';
import { buildEnemyUnit } from './enemies';

export interface EncounterSpawn {
  id: string;
  templateKey: string;
  name: string;
  pos: Vec2;
}

export interface EncounterDef {
  id: EncounterId;
  title: string;
  threatLabel: string;
  goldReward: number;
  xpReward: number;
  spawns: readonly EncounterSpawn[];
}

export const ENCOUNTERS: Record<EncounterId, EncounterDef> = {
  goblin_warband: {
    id: 'goblin_warband',
    title: 'Goblin Warband',
    threatLabel: 'Standard Skirmish',
    goldReward: 45,
    xpReward: 180,
    spawns: [
      {
        id: 'enemy_goblin_bruiser_1',
        templateKey: 'goblin_bruiser',
        name: 'Goblin Bruiser A',
        pos: { x: -1.6, z: -1.3 },
      },
      {
        id: 'enemy_goblin_bruiser_2',
        templateKey: 'goblin_bruiser',
        name: 'Goblin Bruiser B',
        pos: { x: -1.8, z: 1.3 },
      },
      {
        id: 'enemy_hobgoblin_captain',
        templateKey: 'hobgoblin_captain',
        name: 'Hobgoblin Captain',
        pos: { x: -2.2, z: 0.0 },
      },
      {
        id: 'enemy_goblin_archer',
        templateKey: 'goblin_archer',
        name: 'Goblin Archer',
        pos: { x: -4.8, z: 1.4 },
      },
      {
        id: 'enemy_goblin_shaman',
        templateKey: 'goblin_shaman',
        name: 'Goblin Shaman',
        pos: { x: -4.6, z: -1.3 },
      },
    ],
  },
  bugbear_miniboss: {
    id: 'bugbear_miniboss',
    title: 'Bugbear War-Chief',
    threatLabel: 'Mini-Boss Test',
    goldReward: 85,
    xpReward: 300,
    spawns: [
      {
        id: 'enemy_bugbear_chief',
        templateKey: 'bugbear_chief',
        name: 'Bugbear War-Chief',
        pos: { x: -2.2, z: 0.0 },
      },
      {
        id: 'enemy_dire_wolf_1',
        templateKey: 'dire_wolf',
        name: 'Dire Wolf Alpha',
        pos: { x: -2.8, z: -1.9 },
      },
      {
        id: 'enemy_dire_wolf_2',
        templateKey: 'dire_wolf',
        name: 'Dire Wolf Stalker',
        pos: { x: -2.8, z: 1.9 },
      },
    ],
  },
};

export function getEncounterDef(encounterId: EncounterId): EncounterDef {
  return ENCOUNTERS[encounterId];
}

export function spawnEncounterEnemies(encounterId: EncounterId): UnitState[] {
  const def = ENCOUNTERS[encounterId];
  return def.spawns.map((s) => buildEnemyUnit(s.templateKey, s.id, s.name, s.pos));
}
