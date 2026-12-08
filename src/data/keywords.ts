export interface KeywordDef {
  id: string;
  term: string;
  summary: string;
}

export const KEYWORDS: Record<string, KeywordDef> = {
  concentration: {
    id: 'concentration',
    term: 'Concentration',
    summary:
      'Active sustained spell. Taking damage triggers a CON save (DC max(10, floor(dmg/2))); casting a second Concentration spell shatters the first.',
  },
  advantage: {
    id: 'advantage',
    term: 'Advantage',
    summary: 'Roll two d20s and keep the higher result. Cancels out with Disadvantage.',
  },
  disadvantage: {
    id: 'disadvantage',
    term: 'Disadvantage',
    summary: 'Roll two d20s and keep the lower result. Cancels out with Advantage.',
  },
  wounded: {
    id: 'wounded',
    term: 'Wounded',
    summary:
      'Applied when revived from 0 HP (-10% Max HP per stack until Long Rest) and skips the next Bonus Action.',
  },
  reach: {
    id: 'reach',
    term: 'Reach',
    summary:
      'Maximum melee strike distance. Moving out of an enemy’s Reach provokes an Opportunity Attack.',
  },
  opportunity_attack: {
    id: 'opportunity_attack',
    term: 'Opportunity Attack',
    summary:
      'Uses 1 Reaction Charge to make a free melee attack against an enemy slipping past melee Reach.',
  },
  glory_hound: {
    id: 'glory_hound',
    term: 'Glory Hound',
    summary:
      'AI Personality Flaw: Doubles offense and finisher weights while halving healing priority, risking blunders.',
  },
  trigger_happy: {
    id: 'trigger_happy',
    term: 'Trigger-Happy',
    summary:
      'AI Personality Flaw: Burns top Spell Slots immediately and can shatter active Concentration or clip allies.',
  },
  legendary_resistance: {
    id: 'legendary_resistance',
    term: 'Legendary Resistance',
    summary:
      'Boss shield pips that automatically convert a failed Saving Throw against crowd control into a success.',
  },
  dm_inspiration: {
    id: 'dm_inspiration',
    term: 'DM Inspiration',
    summary:
      'Click a hero’s 0.6s cast callout (or press 1–4) to freeze time, roll a veto d20, and force an AI reroll.',
  },
  sudden_death: {
    id: 'sudden_death',
    term: 'Sudden Death',
    summary:
      'Stalemate failsafe starting at 75s: +25% global damage and -25% healing, stacking every 10s.',
  },
  sneak_attack: {
    id: 'sneak_attack',
    term: 'Sneak Attack',
    summary:
      'Rogue adds +2d6 bonus damage when attacking with Advantage or while an ally stands adjacent to the target.',
  },
  shield: {
    id: 'shield',
    term: 'Shield',
    summary:
      '1st-level Reaction spell adding +5 AC until next round when an incoming attack would hit.',
  },
  uncanny_dodge: {
    id: 'uncanny_dodge',
    term: 'Uncanny Dodge',
    summary: 'Rogue Reaction that halves incoming attack damage once per round.',
  },
  haste: {
    id: 'haste',
    term: 'Haste',
    summary:
      'Concentration buff granting faster Action Timers, +2 AC, and DEX save Advantage. Shattering it inflicts Lethargy.',
  },
  web: {
    id: 'web',
    term: 'Web',
    summary:
      'Concentration zone slowing enemies inside and restraining failed DEX saves, granting Advantage against them.',
  },
  stalwart: {
    id: 'stalwart',
    term: 'Stalwart',
    summary:
      'AI Personality: Holds the frontline, intercepts flankers, and triggers Second Wind reliably when hurt.',
  },
  opportunist: {
    id: 'opportunist',
    term: 'Opportunist',
    summary:
      'AI Personality: Hunts flanked Sneak Attack targets and wounded enemies with high-crit finesse strikes.',
  },
  death_save: {
    id: 'death_save',
    term: 'Death Save',
    summary:
      'At 0 HP, units roll d20 each cycle: 10+ succeeds (3 stabilize), <10 fails (3 die), Nat 20 revives with 1 HP, Nat 1 adds 2 failures.',
  },
};

export function getKeywordDef(idOrTerm: string): KeywordDef | undefined {
  const key = idOrTerm.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (KEYWORDS[key]) {
    return KEYWORDS[key];
  }
  return Object.values(KEYWORDS).find((k) => k.term.toLowerCase() === idOrTerm.trim().toLowerCase());
}
