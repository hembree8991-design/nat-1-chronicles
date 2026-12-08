import type { RngLike } from '../sim/types.ts';

export type BlessingId =
  | 'blessing_shadow'
  | 'blessing_mercy'
  | 'blessing_war'
  | 'blessing_arcane'
  | 'blessing_bulwark'
  | 'blessing_fortune';

export interface BlessingDef {
  id: BlessingId;
  name: string;
  patron: string;
  domain: string;
  sigil: string;
  accent: string;
  summary: string;
  lore: string;
}

export const BLESSINGS: Record<BlessingId, BlessingDef> = {
  blessing_shadow: {
    id: 'blessing_shadow',
    name: 'Boon of the Shadow Veil',
    patron: 'Lord of Shadows',
    domain: 'SHADOW',
    sigil: '◈',
    accent: '#a78bfa',
    summary:
      'Skirmishers & piercing attacks deal +3 damage with expanded 19–20 Crit range; entire party gains +2 Initiative.',
    lore: 'Strike before the lantern flickers, and leave only echoes.',
  },
  blessing_mercy: {
    id: 'blessing_mercy',
    name: 'Grace of the Silver Chalice',
    patron: 'Lady of Mercy',
    domain: 'MERCY',
    sigil: '✚',
    accent: '#4cd97b',
    summary:
      '+30% healing power on all heals, and heroes revived from 0 HP shrug off their first Wounded penalty and keep their Bonus Action.',
    lore: 'No companion falls beyond the reach of silver light.',
  },
  blessing_war: {
    id: 'blessing_war',
    name: 'Fury of the Iron Banner',
    patron: 'Lord of Battles',
    domain: 'WAR',
    sigil: '⚔',
    accent: '#f97316',
    summary:
      'All hero weapon strikes gain +1 to hit and +2 melee damage; Frontliners gain +1 AC.',
    lore: 'Steel rings truest where the shield wall refuses to bend.',
  },
  blessing_arcane: {
    id: 'blessing_arcane',
    name: 'Spark of the Weave',
    patron: 'Mistress of Magic',
    domain: 'ARCANE',
    sigil: '✦',
    accent: '#38bdf8',
    summary:
      'Casters gain +2 Spell Attack, +2 Spell Save DC, and +3 bonus damage on all damaging spells & cantrips.',
    lore: 'Every syllable bends the borderland air into starfire.',
  },
  blessing_bulwark: {
    id: 'blessing_bulwark',
    name: 'Aegis of the Mountain',
    patron: 'Soulforger',
    domain: 'BULWARK',
    sigil: '⛨',
    accent: '#facc15',
    summary:
      'All heroes gain +15% Max HP in combat and +1 to all Saving Throws.',
    lore: 'Endure like old granite beneath the goblin tide.',
  },
  blessing_fortune: {
    id: 'blessing_fortune',
    name: 'Favor of the Laughing Coin',
    patron: 'Lady Luck',
    domain: 'FORTUNE',
    sigil: '❂',
    accent: '#fbbf24',
    summary:
      '+1 Max DM Inspiration charge (Auto Safety Net), +25% Gold spoils, and each hero rerolls their first Nat 1 fumble per fight.',
    lore: 'Even a natural one can bounce onto the golden edge.',
  },
};

export const BLESSING_LIST: BlessingDef[] = Object.values(BLESSINGS);

export function pickBlessingChoices(
  rng: RngLike,
  owned: BlessingId[],
  count = 3,
): BlessingDef[] {
  const pool = BLESSING_LIST.filter((b) => !owned.includes(b.id));
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng.chance() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, count);
}
