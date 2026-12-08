import type { TraitDef, TraitId } from '../sim/types';

export const TRAITS: Record<TraitId, TraitDef> = {
  stalwart: {
    id: 'stalwart',
    name: 'Stalwart',
    summary: 'Holds the front line steadfastly and triggers Second Wind reliably when wounded.',
    flawNote: 'Rarely retreats or swaps targets even when flanked.',
  },
  glory_hound: {
    id: 'glory_hound',
    name: 'Glory Hound',
    summary: 'Doubles offense and finisher weights while halving healing and support priority.',
    flawNote: 'Frequently casts Spiritual Weapon or Sacred Flame even while allies bleed out.',
  },
  opportunist: {
    id: 'opportunist',
    name: 'Opportunist',
    summary: 'Prioritizes flanked Sneak Attack targets and wounded foes.',
    flawNote: 'Overcommits to exposed targets when Uncanny Dodge is already spent.',
  },
  trigger_happy: {
    id: 'trigger_happy',
    name: 'Trigger-Happy',
    summary: 'Burns high-level Fireball and Web slots aggressively at the first opportunity.',
    flawNote: 'Ignores active Concentration and friendly-fire overlap when casting.',
  },
  over_preparer: {
    id: 'over_preparer',
    name: 'Over-Preparer',
    summary: 'Prioritizes buffs and setup spells before engaging.',
    flawNote: 'Wastes turns buffing even when enemies are nearly defeated.',
  },
  self_preservationist: {
    id: 'self_preservationist',
    name: 'Self-Preservationist',
    summary: 'Strongly favors self-healing and defensive options when damaged.',
    flawNote: 'Neglects injured teammates to protect personal HP.',
  },
  protector: {
    id: 'protector',
    name: 'Protector',
    summary: 'Heavily boosts healing and protective spells when allies drop below 40% HP.',
    flawNote: 'Passes up lethal finishers to top off minor scratches.',
  },
  methodical: {
    id: 'methodical',
    name: 'Methodical',
    summary: 'Strongly avoids breaking an active Concentration spell.',
    flawNote: 'Slow to adapt when battlefield positioning changes.',
  },
};

export function getTraitDef(id: TraitId): TraitDef {
  return TRAITS[id];
}
