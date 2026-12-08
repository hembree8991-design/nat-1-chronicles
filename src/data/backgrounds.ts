export type BackgroundId =
  | 'noble'
  | 'criminal'
  | 'sage'
  | 'soldier'
  | 'outlander'
  | 'acolyte'
  | 'charlatan';

export interface BackgroundDef {
  id: BackgroundId;
  name: string;
  perkLabel: string;
  summary: string;
  skillProfs: string[];
  rerollDiscountPct?: number;
  hireDiscountPct?: number;
  goldBonusPct?: number;
  partyInitBonus?: number;
  extraShopOffer?: boolean;
  reviveDiscountPct?: number;
  downedHealWeightMult?: number;
}

export const BACKGROUNDS: Record<BackgroundId, BackgroundDef> = {
  noble: {
    id: 'noble',
    name: 'Noble',
    perkLabel: '-15% Contract & Reroll Gold',
    summary: 'Cheaper Waystation board rerolls (-1G) and -15% Mercenary Contract cost.',
    skillProfs: ['History', 'Persuasion'],
    rerollDiscountPct: 33,
    hireDiscountPct: 15,
  },
  criminal: {
    id: 'criminal',
    name: 'Criminal',
    perkLabel: '+20% Battle Gold',
    summary: '+20% Gold earned from combats and auto-disarms vault traps.',
    skillProfs: ['Sleight of Hand', 'Stealth'],
    goldBonusPct: 20,
  },
  sage: {
    id: 'sage',
    name: 'Sage',
    perkLabel: 'Arcana & AI Prune Perk',
    summary: 'Grants a free Campfire AI spell prune (Milestone 3) & Arcana event mastery.',
    skillProfs: ['Arcana', 'Investigation'],
  },
  soldier: {
    id: 'soldier',
    name: 'Soldier',
    perkLabel: '+2 Party Initiative',
    summary: 'Grants +2 Initiative to the entire active party.',
    skillProfs: ['Athletics', 'Intimidation'],
    partyInitBonus: 2,
  },
  outlander: {
    id: 'outlander',
    name: 'Outlander',
    perkLabel: '+25% Camp Healing',
    summary: '+25% Hit Dice healing on Short Rests (Milestone 3) & Survival scouting.',
    skillProfs: ['Perception', 'Survival'],
  },
  acolyte: {
    id: 'acolyte',
    name: 'Acolyte',
    perkLabel: 'Stronger Downed Heals & -25% Revive',
    summary: 'Boosts healing priority on downed allies (+25%) and discounts Temple Revivals.',
    skillProfs: ['Insight', 'Religion'],
    reviveDiscountPct: 25,
    downedHealWeightMult: 1.25,
  },
  charlatan: {
    id: 'charlatan',
    name: 'Charlatan',
    perkLabel: '+1 Waystation Contract',
    summary: 'Reveals an extra Mercenary Contract on every Recruitment Office board.',
    skillProfs: ['Deception', 'Sleight of Hand'],
    extraShopOffer: true,
  },
};

export const BACKGROUND_LIST: BackgroundDef[] = Object.values(BACKGROUNDS);
