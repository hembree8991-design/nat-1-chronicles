// Milestone 4: Interactive Dungeon Events (?) Registry

export interface DungeonEventChoice {
  id: string;
  label: string;
  checkSkill?: string;
  dc?: number;
  summary: string;
}

export interface DungeonEventDef {
  id: string;
  title: string;
  prompt: string;
  choices: DungeonEventChoice[];
}

// TODO (Milestone 4): Implement event resolution with automated d20 skill/background checks.
export const SAMPLE_EVENTS: DungeonEventDef[] = [
  {
    id: 'trapped_vault',
    title: 'The Trapped Vault',
    prompt: 'A brass-bound dwarven strongbox rests behind needle-slit stonework.',
    choices: [
      {
        id: 'disarm',
        label: 'Disarm the Needle Trap',
        checkSkill: 'sleight_of_hand',
        dc: 13,
        summary: 'Criminal Background auto-disarms for a Rare Magic Item.',
      },
      {
        id: 'force',
        label: 'Force the Lock',
        summary: 'Frontliners take trap damage, but claim the gold inside.',
      },
    ],
  },
];
