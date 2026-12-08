import type { BackgroundId } from './backgrounds.ts';
import type { ItemRarity } from './items.ts';
import type { AbilityScore, EncounterId } from '../sim/types.ts';

export type EventDisposition = 'GOOD' | 'BAD' | 'NEUTRAL' | 'SKILL_CHECK';

export type InteractiveEventKind =
  | 'mirror_swap'
  | 'profane_forge'
  | 'spell_stitcher'
  | 'patron_altar'
  | 'peddler_trade';

export interface EventOutcomeSpec {
  goldDelta?: number;
  xpGrant?: number;
  healPct?: number;
  damageAll?: number;
  damageDiceAll?: string;
  hpPctCostAll?: number;
  maxHpBonusAll?: number;
  inspirationDelta?: number;
  grantGearRarity?: ItemRarity[];
  unweightedGearCount?: number;
  unweightedMinRarity?: ItemRarity;
  grantConsumableId?: string;
  grantConsumableIds?: string[];
  woundedAll?: number;
  clearWounded?: boolean;
  tempHpFights?: { amount: number; fights: number };
  shortRest?: boolean;
  rerollNextTwoRows?: boolean;
  enableBloodInkMap?: boolean;
  triggerEncounterId?: EncounterId;
  encounterRewardMinRarity?: ItemRarity;
  gambleAlchemist?: boolean;
  stagedBuffAll?: string;
  deepenPatron?: boolean;
  cleansePatron?: boolean;
  grantLegendaryRecruit?: boolean;
  narrative: string;
}

export interface DungeonEventChoice {
  id: string;
  label: string;
  costGold?: number;
  checkAbility?: AbilityScore;
  skillLabel?: string;
  dc?: number;
  autoPassBackground?: BackgroundId;
  summary: string;
  onSuccess: EventOutcomeSpec;
  onFailure?: EventOutcomeSpec;
}

export interface DungeonEventDef {
  id: string;
  act: 1 | 2 | 3;
  disposition: EventDisposition;
  interactiveKind?: InteractiveEventKind;
  title: string;
  subtitle: string;
  artPath: string;
  prompt: string;
  choices: DungeonEventChoice[];
}

export const DISPOSITION_META: Record<EventDisposition, { label: string; tone: string }> = {
  GOOD: { label: 'Fortune', tone: 'emerald' },
  BAD: { label: 'Peril', tone: 'crimson' },
  NEUTRAL: { label: 'Crossroads', tone: 'gold' },
  SKILL_CHECK: { label: 'Skill Check', tone: 'arcane' },
};

// =========================================================================
// ACT 1: 15 NON-REPEATING '?' EVENTS (The Shattered Borderlands)
// =========================================================================
export const ACT1_EVENTS: DungeonEventDef[] = [
  {
    id: 'mirror_of_inverted_fates',
    act: 1,
    disposition: 'NEUTRAL',
    interactiveKind: 'mirror_swap',
    title: 'The Mirror of Inverted Fates',
    subtitle: 'Candlelit Ruin · Crossroads',
    artPath: './assets/art/events/mirror_fates.png',
    prompt:
      'An ornate silver-and-obsidian mirror stands untouched amid the rubble. Your heroes stare into its astral glass—seeing versions of themselves whose strengths and weaknesses are reversed.',
    choices: [
      {
        id: 'shatter_mirror',
        label: 'Shatter the Mirror for Silver Shards',
        summary: 'Gain +40 Gold & +1 DM Inspiration charge.',
        onSuccess: {
          goldDelta: 40,
          inspirationDelta: 1,
          xpGrant: 45,
          narrative:
            'Silver glass bursts into glittering shards worth 40 Gold, and destiny steadies your hand (+1 DM Inspiration).',
        },
      },
    ],
  },
  {
    id: 'forge_of_profane_master',
    act: 1,
    disposition: 'NEUTRAL',
    interactiveKind: 'profane_forge',
    title: 'Forge of the Profane Master',
    subtitle: 'Abandoned Cliffside Smithy · Crossroads',
    artPath: './assets/art/events/profane_forge.png',
    prompt:
      'Violet flames lick across a black-iron anvil etched with heretical runes. A spectral smith offers to strip every proficiency restriction from one item in your Pack—or melt it down for double gold.',
    choices: [
      {
        id: 'leave_forge',
        label: 'Leave the Profane Anvil Untouched',
        summary: 'Safe option: Gain +45 Roster XP.',
        onSuccess: {
          xpGrant: 45,
          narrative: 'You back away from the whispering bellows with your steel unaltered.',
        },
      },
    ],
  },
  {
    id: 'wandering_spell_stitcher',
    act: 1,
    disposition: 'NEUTRAL',
    interactiveKind: 'spell_stitcher',
    title: 'The Wandering Spell-Stitcher',
    subtitle: 'Lantern-Lit Crossroads · Crossroads',
    artPath: './assets/art/events/mirror_fates.png',
    prompt:
      'A masked arcanist carries silver needles threaded with raw Weave. For 20% of one hero’s Max HP, she can stitch a Level 1–2 spell directly into any hero’s soul—or expand a caster’s prepared grimoire.',
    choices: [
      {
        id: 'decline_stitch',
        label: 'Decline the Needle & Trade Notes',
        summary: 'Safe option: Gain +50 Roster XP.',
        onSuccess: {
          xpGrant: 50,
          narrative: 'The Spell-Stitcher tips her wide hat and vanishes into the pine mist.',
        },
      },
    ],
  },
  {
    id: 'altar_of_forgotten_patron',
    act: 1,
    disposition: 'NEUTRAL',
    interactiveKind: 'patron_altar',
    title: 'Altar of the Forgotten Patron',
    subtitle: 'Overgrown Sanctuary · Crossroads',
    artPath: './assets/art/events/forgotten_altar.png',
    prompt:
      'A moss-draped altar pulses with resonance from your sworn Patron. Offerings here can cleanse a harsh Sacrificial Pact, deepen its dark power, or invoke a fleeting blessing for the next two battles.',
    choices: [
      {
        id: 'cleanse_pact',
        label: 'Cleanse Active Sacrificial Pact (100 Gold + 1 Wounded)',
        costGold: 100,
        summary: 'Pay 100G & take 1 Wounded stack across party to purge an active Sacrificial Pact.',
        onSuccess: {
          cleansePatron: true,
          woundedAll: 1,
          xpGrant: 50,
          narrative:
            'Golden fire burns away the dark contract from your ledger, leaving every hero scarred (1 Wounded) yet free.',
        },
      },
      {
        id: 'deepen_pact',
        label: 'Deepen Your Patron Covenant',
        summary: 'Empower your Patron bond: +35 Gold, +1 DM Inspiration, & Oil of Sharpness across party.',
        onSuccess: {
          deepenPatron: true,
          goldDelta: 35,
          inspirationDelta: 1,
          stagedBuffAll: 'oil_sharpness',
          xpGrant: 60,
          narrative:
            'Your Patron answers in thunderous resonance, sharpening steel and bolstering your resolve.',
        },
      },
      {
        id: 'two_fight_blessing',
        label: 'Kneel for a 2-Fight Altar Blessing',
        summary: 'Safe option: Grant +10 Temporary HP for your next 2 battles & +40 XP.',
        onSuccess: {
          tempHpFights: { amount: 10, fights: 2 },
          xpGrant: 40,
          narrative: 'Gentle golden radiance settles over your party for the next two clashes.',
        },
      },
    ],
  },
  {
    id: 'crossroads_peddler',
    act: 1,
    disposition: 'NEUTRAL',
    interactiveKind: 'peddler_trade',
    title: 'The Crossroads Peddler',
    subtitle: 'Covered Wagon · Crossroads',
    artPath: './assets/art/events/crossroads_peddler.png',
    prompt:
      'A grinning relic-broker taps a velvet-lined trunk. "Give me any single item from your Party Pack, and I’ll hand you an unweighted random relic one full rarity tier higher—even Legendary!"',
    choices: [
      {
        id: 'pass_peddler',
        label: 'Keep Your Gear & Buy Road Rumors',
        summary: 'Safe option: Gain +40 Roster XP & +10 Gold.',
        onSuccess: {
          goldDelta: 10,
          xpGrant: 40,
          narrative: 'You swap borderland gossip and salvage a forgotten guild voucher (+10 Gold).',
        },
      },
    ],
  },
  {
    id: 'time_locked_hourglass',
    act: 1,
    disposition: 'NEUTRAL',
    title: 'The Time-Locked Hourglass',
    subtitle: 'Chronomancer Waystone · Crossroads',
    artPath: './assets/art/events/cartographer_ink.png',
    prompt:
      'Suspended between two weathered pillars floats a giant brass hourglass filled with glowing violet sand. Turning it will reshape the road ahead—rerolling every node type across the next two rows of the Act Map.',
    choices: [
      {
        id: 'turn_hourglass',
        label: 'Invert the Hourglass (Reroll Next 2 Map Rows)',
        summary: 'Rerolls upcoming non-Town node types on the next two rows of your Act Map + 50 XP.',
        onSuccess: {
          rerollNextTwoRows: true,
          xpGrant: 50,
          narrative:
            'Violet sand rushes upward! Across your expedition atlas, ink dissolves and redraws the next two ranks.',
        },
      },
      {
        id: 'leave_hourglass',
        label: 'Leave Time Untouched',
        summary: 'Keep the current map unchanged and gain +1 DM Inspiration.',
        onSuccess: {
          inspirationDelta: 1,
          xpGrant: 35,
          narrative: 'Respecting the weave of time rewards your party with steady clarity (+1 DM Inspiration).',
        },
      },
    ],
  },
  {
    id: 'cartographers_blood_ink',
    act: 1,
    disposition: 'NEUTRAL',
    title: "The Cartographer's Blood-Ink",
    subtitle: 'Surveyor Alcove · Crossroads',
    artPath: './assets/art/events/cartographer_ink.png',
    prompt:
      'A hooded cartographer dips a silver quill into crimson alchemical ink. "A tithe of 15% of your party’s current vitality will reveal every hidden reward on this Act’s map and unlock diagonal cross-lane paths."',
    choices: [
      {
        id: 'sign_blood_ink',
        label: 'Pay 15% Current HP for Blood-Ink Charting',
        summary: 'Lose 15% current HP across active party: reveals hidden node rewards & enables cross-lane diagonal pathing for this Act!',
        onSuccess: {
          hpPctCostAll: 0.15,
          enableBloodInkMap: true,
          xpGrant: 60,
          narrative:
            'Crimson lines bloom across your parchment atlas, opening secret diagonal trails and exposing hidden treasures!',
        },
      },
      {
        id: 'refuse_blood_ink',
        label: 'Decline the Quill & March On',
        summary: 'Keep HP intact and gain +35 Roster XP.',
        onSuccess: {
          xpGrant: 35,
          narrative: 'You keep your blood inside your veins and rely on standard trails.',
        },
      },
    ],
  },
  {
    id: 'abandoned_royal_armory',
    act: 1,
    disposition: 'GOOD',
    title: 'The Abandoned Royal Armory',
    subtitle: 'Collapsed Border Fortress · Fortune',
    artPath: './assets/art/events/royal_armory.png',
    prompt:
      'Behind a rusted portcullis lies an untouched royal supply room! Polished chests, ruby healing flasks, and a wrapped weapon rack gleam beneath dust-motes.',
    choices: [
      {
        id: 'claim_armory',
        label: 'Claim the Royal Supply Cache',
        summary: 'Gain +60 Gold, 2 Healing Potions, and 1 pure random unweighted item (can roll Legendary!).',
        onSuccess: {
          goldDelta: 60,
          grantConsumableIds: ['potion_healing', 'potion_healing'],
          unweightedGearCount: 1,
          xpGrant: 55,
          narrative:
            'Your party packs 60 Gold, two ruby Healing Potions, and an untouched relic from the armory rack!',
        },
      },
    ],
  },
  {
    id: 'hearth_of_silver_harp',
    act: 1,
    disposition: 'GOOD',
    title: 'Hearth of the Silver Harp',
    subtitle: 'Sheltered Roadside Fire · Fortune',
    artPath: './assets/art/events/silver_harp.png',
    prompt:
      'A crackling stone hearth glows beside an enchanted silver harp that plays softly on its own. Warm broth and clean bandages invite an immediate road Short Rest.',
    choices: [
      {
        id: 'take_short_rest',
        label: 'Take a Roadside Short Rest',
        summary: 'Heal 50% Max HP, restore Warlock Pact Slots & Short-Rest Class Charges, and gain +1 DM Inspiration.',
        onSuccess: {
          shortRest: true,
          inspirationDelta: 1,
          xpGrant: 45,
          narrative:
            'The silver melody knits wounds (+50% HP), restores Short-Rest skills & Pact Slots, and renews your Inspiration!',
        },
      },
    ],
  },
  {
    id: 'fountain_of_dawns_grace',
    act: 1,
    disposition: 'GOOD',
    title: "Fountain of Dawn's Grace",
    subtitle: 'Sunlit Alabaster Basin · Fortune',
    artPath: './assets/art/events/forgotten_altar.png',
    prompt:
      'Golden springwater spills over an alabaster bowl warmed by perpetual dawn-light. Drinking from the basin washes away battle fatigue and wraps heroes in a sunlit ward.',
    choices: [
      {
        id: 'drink_dawn_grace',
        label: 'Drink & Anoint the Party',
        summary: 'Clear ALL Wounded stacks and grant +10 Temporary HP for the next 2 battles.',
        onSuccess: {
          clearWounded: true,
          tempHpFights: { amount: 10, fights: 2 },
          healPct: 0.25,
          xpGrant: 45,
          narrative:
            'All Wounded penalties vanish in golden mist, and every hero carries +10 Temporary HP into the next 2 battles!',
        },
      },
    ],
  },
  {
    id: 'mimics_banquet',
    act: 1,
    disposition: 'BAD',
    title: "The Mimic's Banquet",
    subtitle: 'Torchlit Dining Hall · Peril',
    artPath: './assets/art/events/mimic_banquet.png',
    prompt:
      'A lavish roast steams beside a jewel-encrusted chest—until the chest splits open with a hideous screech, snapping iron fangs and lashing out with acidic tendrils!',
    choices: [
      {
        id: 'fight_mimic',
        label: 'Stand & Fight the Banquet Mimic!',
        summary: 'Triggers a Mimic Ambush battle! Victory awards a guaranteed Rare+ unweighted item.',
        onSuccess: {
          triggerEncounterId: 'mimic_ambush',
          encounterRewardMinRarity: 'rare',
          narrative: 'Steel clears leather as the monstrous chest lunges across the banquet table!',
        },
      },
      {
        id: 'flee_mimic',
        label: 'Scatter & Escape the Hall',
        summary: 'Avoid combat, but lose 15% current HP and drop 15 Gold in the scramble.',
        onSuccess: {
          hpPctCostAll: 0.15,
          goldDelta: -15,
          xpGrant: 25,
          narrative: 'Acid splatters your cloaks as you slam the oak doors behind you (-15% HP, -15 Gold).',
        },
      },
    ],
  },
  {
    id: 'cursed_fog_of_barrow',
    act: 1,
    disposition: 'BAD',
    title: 'Cursed Fog of the Barrow',
    subtitle: 'Mire-Shrouded Cairn · Peril',
    artPath: './assets/art/events/cursed_fog.png',
    prompt:
      'Choking grave-mist rolls out of an ancient barrow, numbing limbs and corroding coin pouches with spectral frost before you can break clear of the valley.',
    choices: [
      {
        id: 'endure_fog',
        label: 'Push Through the Barrow Fog',
        summary: 'Inflicts 1 Wounded stack across the party and costs 15 Gold in corroded tribute.',
        onSuccess: {
          woundedAll: 1,
          goldDelta: -15,
          xpGrant: 40,
          narrative:
            'Grave-chill settles into every hero’s bones (+1 Wounded stack) and blackens 15 Gold in your purse.',
        },
      },
      {
        id: 'resist_fog_con',
        label: 'Brace Lungs & Outrun the Mist (CON Check)',
        checkAbility: 'con',
        skillLabel: 'Constitution Save (CON)',
        dc: 14,
        summary: 'DC 14 CON: Avoid Wounded & lose only 5G; fail suffers 1 Wounded stack & -15 Gold.',
        onSuccess: {
          goldDelta: -5,
          xpGrant: 55,
          narrative: 'You sprint clear of the grave-mist unscathed, dropping only 5 Gold in the brambles!',
        },
        onFailure: {
          woundedAll: 1,
          goldDelta: -15,
          xpGrant: 30,
          narrative: 'The choking miasma overtakes the march (+1 Wounded stack, -15 Gold).',
        },
      },
    ],
  },
  {
    id: 'ambush_sunken_toll',
    act: 1,
    disposition: 'SKILL_CHECK',
    title: 'Ambush at the Sunken Toll',
    subtitle: 'Flooded Stone Bridge · Skill Check',
    artPath: './assets/art/events/crossroads_peddler.png',
    prompt:
      'Armed highwaymen block the crumbling bridge archway behind spiked barricades. Their captain flashes a crooked grin: "Forty-five gold to cross—unless you fancy testing our blades."',
    choices: [
      {
        id: 'pay_toll',
        label: 'Pay the 45 Gold Toll',
        costGold: 45,
        summary: 'Pay 45G for safe passage and +35 XP.',
        onSuccess: {
          xpGrant: 35,
          narrative: 'The bandits lower their crossbows and wave you across the sunken span.',
        },
      },
      {
        id: 'bluff_toll',
        label: 'Fast-Talk & Pickpocket the Captain (CHA Check)',
        checkAbility: 'cha',
        skillLabel: 'Persuasion / Deception (CHA)',
        dc: 13,
        autoPassBackground: 'charlatan',
        summary: 'DC 13 CHA (Charlatan auto-passes): Slip past free & lift +25 Gold; fail triggers ambush!',
        onSuccess: {
          goldDelta: 25,
          xpGrant: 60,
          narrative:
            'Posing as royal tax auditors, you walk past unmolested and relieve the captain of 25 Gold!',
        },
        onFailure: {
          triggerEncounterId: 'toll_bandits',
          encounterRewardMinRarity: 'uncommon',
          narrative: 'The captain sees through your bluff and whistles his crew to attack!',
        },
      },
      {
        id: 'fight_bandits',
        label: 'Charge the Bandits!',
        summary: 'Fight the Sunken Toll Highwaymen for a guaranteed Uncommon+ unweighted item drop.',
        onSuccess: {
          triggerEncounterId: 'toll_bandits',
          encounterRewardMinRarity: 'uncommon',
          narrative: 'You draw steel and storm the barricade!',
        },
      },
    ],
  },
  {
    id: 'alchemists_cart_mire',
    act: 1,
    disposition: 'SKILL_CHECK',
    title: "Alchemist's Cart in the Mire",
    subtitle: 'Overturned Apothecary Wagon · Skill Check',
    artPath: './assets/art/events/alchemist_cart.png',
    prompt:
      'A half-sunk apothecary wagon bristles with unlabeled vials glowing emerald, amber, and violet. An astute scholar could identify the combat elixirs—or you could drink blindly and pray.',
    choices: [
      {
        id: 'identify_elixirs',
        label: 'Identify Safe Vials (INT Check)',
        checkAbility: 'int',
        skillLabel: 'Arcana / Nature (INT)',
        dc: 13,
        autoPassBackground: 'sage',
        summary: 'DC 13 INT (Sage auto-passes): Claim 2 Combat Elixirs (Speed + Resistance); fail yields 1 Antitoxin.',
        onSuccess: {
          grantConsumableIds: ['potion_speed', 'elixir_resist_fire'],
          xpGrant: 55,
          narrative:
            'You deftly label and pocket a sparkling Potion of Speed and a Resistance Elixir!',
        },
        onFailure: {
          grantConsumableIds: ['antitoxin'],
          xpGrant: 35,
          narrative: 'Most labels are dissolved, yet you salvage one clean Vial of Antitoxin.',
        },
      },
      {
        id: 'gamble_vial',
        label: 'Drink an Unlabeled Violet Vial Blindly (50/50 Gamble)',
        summary: '50% Permanent +1 Primary Stat across all heroes vs. 50% Poisoned & 15 Acid damage!',
        onSuccess: {
          gambleAlchemist: true,
          xpGrant: 50,
          narrative: 'You uncork the glowing flask and swallow deeply...',
        },
      },
    ],
  },
  {
    id: 'ruinous_cache_cursed_lock',
    act: 1,
    disposition: 'SKILL_CHECK',
    title: 'Ruinous Cache & Cursed Lock',
    subtitle: 'Collapsed Reliquary Vault · Skill Check',
    artPath: './assets/art/events/royal_armory.png',
    prompt:
      'A gilded iron reliquary sits beneath a necrotic sigil-lock humming with dark energy. Delicate lockpicks could open it cleanly, or sheer muscle could crack the lid through the curse.',
    choices: [
      {
        id: 'pick_cursed_lock',
        label: 'Disarm & Pick the Cursed Lock (DEX Check)',
        checkAbility: 'dex',
        skillLabel: 'Sleight of Hand (DEX)',
        dc: 14,
        autoPassBackground: 'criminal',
        summary: 'DC 14 DEX (Criminal auto-passes): Clean Rare+ unweighted item! Fail triggers 2d8 Necrotic trap.',
        onSuccess: {
          unweightedGearCount: 1,
          unweightedMinRarity: 'rare',
          xpGrant: 65,
          narrative:
            'The tumblers yield without disturbing the ward—revealing a pristine high-tier relic!',
        },
        onFailure: {
          damageDiceAll: '2d8',
          unweightedGearCount: 1,
          unweightedMinRarity: 'rare',
          xpGrant: 45,
          narrative:
            'The necrotic sigil detonates (2d8 Necrotic across the party), though you claim the Rare+ relic within!',
        },
      },
      {
        id: 'force_cursed_lock',
        label: 'Smash the Lock Open with Brute Force (STR)',
        checkAbility: 'str',
        skillLabel: 'Athletics (STR)',
        dc: 12,
        summary: 'Force the chest: take 2d8 Necrotic trap damage, guaranteed Rare+ unweighted item!',
        onSuccess: {
          damageDiceAll: '2d8',
          unweightedGearCount: 1,
          unweightedMinRarity: 'rare',
          xpGrant: 55,
          narrative:
            'Necrotic lightning lashes the party (2d8 damage) as you rip the iron lid off and seize the relic!',
        },
        onFailure: {
          damageDiceAll: '2d8',
          unweightedGearCount: 1,
          unweightedMinRarity: 'rare',
          xpGrant: 40,
          narrative:
            'The curse sears your arms (2d8 Necrotic), yet the shattered vault yields its Rare+ prize!',
        },
      },
      {
        id: 'leave_cache',
        label: 'Leave the Cursed Reliquary Sealed',
        summary: 'Safe option: Gain +40 Roster XP.',
        onSuccess: {
          xpGrant: 40,
          narrative: 'You leave the humming iron vault undisturbed and keep your party healthy.',
        },
      },
    ],
  },
];

// =========================================================================
// ACT 2: 15 NON-REPEATING '?' EVENTS (The Sunken & Ashen Marches)
// =========================================================================
export const ACT2_EVENTS: DungeonEventDef[] = [
  {
    id: 'act2_ashen_foundry',
    act: 2,
    disposition: 'NEUTRAL',
    interactiveKind: 'profane_forge',
    title: 'Kiln of the Ashen Artificer',
    subtitle: 'Sunken Aqueduct · Crossroads',
    artPath: './assets/art/events/profane_forge.png',
    prompt: 'Emerald flames still roar inside a half-drowned dwarven kiln. Strip proficiency limits off one Pack item or melt it for double Gold.',
    choices: [
      { id: 'leave', label: 'Keep Moving', summary: '+60 Roster XP.', onSuccess: { xpGrant: 60, narrative: 'You pass the emerald kiln without disturbing its ward.' } },
    ],
  },
  {
    id: 'act2_drowned_tavern_hero',
    act: 2,
    disposition: 'GOOD',
    title: 'The Lantern of a Fallen Legend',
    subtitle: 'Half-Sunken Watchhouse · Fortune',
    artPath: './assets/art/events/silver_harp.png',
    prompt: 'Beside a green-flamed brazier sits a famed veteran champion whose former company perished in the Marches. They offer to swear into your banner—or bestow their supply stash.',
    choices: [
      {
        id: 'recruit_legend',
        label: 'Swear the Legendary Champion into Your Company',
        summary: 'Recruit a named Legendary Hero (+1 Bonus Feat) directly to your roster!',
        onSuccess: { grantLegendaryRecruit: true, xpGrant: 70, narrative: 'A named Legend joins your expedition, bringing battle-hardened mastery!' },
      },
      {
        id: 'take_stash',
        label: 'Accept Their Supply Cache Instead',
        summary: '+75 Gold & 1 Rare+ unweighted item.',
        onSuccess: { goldDelta: 75, unweightedGearCount: 1, unweightedMinRarity: 'rare', xpGrant: 60, narrative: 'They salute and hand over 75 Gold and a prized relic.' },
      },
    ],
  },
  {
    id: 'act2_blight_sluice',
    act: 2,
    disposition: 'SKILL_CHECK',
    title: 'The Blighted Sluice Gate',
    subtitle: 'Mire Canal · Skill Check',
    artPath: './assets/art/events/cursed_fog.png',
    prompt: 'Toxic spores billow across the sunken bridge. A rusted wheel could divert the poisoned current and uncover a flooded lockbox.',
    choices: [
      {
        id: 'turn_wheel',
        label: 'Heave the Sluice Wheel (STR Check)',
        checkAbility: 'str',
        skillLabel: 'Athletics (STR)',
        dc: 14,
        summary: 'DC 14 STR: Uncover Rare+ item & +50G; fail deals 10 Acid damage.',
        onSuccess: { goldDelta: 50, unweightedGearCount: 1, unweightedMinRarity: 'rare', xpGrant: 70, narrative: 'The gate groans open, draining the blight to expose a sunken strongbox!' },
        onFailure: { damageAll: 10, goldDelta: 20, xpGrant: 45, narrative: 'Blight spray scalds your party (-10 HP) as you salvage 20 Gold.' },
      },
      {
        id: 'detour',
        label: 'Skirt the Mire Edge',
        summary: 'Safe option: Gain 1 Antitoxin & +45 XP.',
        onSuccess: { grantConsumableIds: ['antitoxin'], xpGrant: 45, narrative: 'You harvest clean moss and distill a Vial of Antitoxin.' },
      },
    ],
  },
  {
    id: 'act2_sunken_reliquary',
    act: 2,
    disposition: 'GOOD',
    title: 'Crypt of the Gilded Saint',
    subtitle: 'Submerged Nave · Fortune',
    artPath: './assets/art/events/forgotten_altar.png',
    prompt: 'Dry air shimmers inside an untouched marble reliquary beneath the aqueduct. Healing candles burn beside a velvet casket.',
    choices: [
      {
        id: 'claim_saint',
        label: 'Rest & Claim the Saint’s Offering',
        summary: 'Short Rest (50% HP + Short-Rest/Pact slots), clear Wounded, & +55 Gold.',
        onSuccess: { shortRest: true, clearWounded: true, goldDelta: 55, xpGrant: 60, narrative: 'Warm gold light restores strength, clears Wounded stacks, and fills your coffers.' },
      },
    ],
  },
  {
    id: 'act2_ashen_peddler',
    act: 2,
    disposition: 'NEUTRAL',
    interactiveKind: 'peddler_trade',
    title: 'The Ferryman’s Relic Bargain',
    subtitle: 'Ash-River Dock · Crossroads',
    artPath: './assets/art/events/crossroads_peddler.png',
    prompt: 'A cloaked ferryman trades items across rarities: surrender one item from your Party Pack for an unweighted relic one tier higher.',
    choices: [
      { id: 'pass', label: 'Keep Your Pack', summary: '+55 Roster XP.', onSuccess: { xpGrant: 55, narrative: 'The ferryman poles silently back into the mist.' } },
    ],
  },
  {
    id: 'act2_mirror_ash',
    act: 2,
    disposition: 'NEUTRAL',
    interactiveKind: 'mirror_swap',
    title: 'Pool of Ashen Reflection',
    subtitle: 'Still Cistern · Crossroads',
    artPath: './assets/art/events/mirror_fates.png',
    prompt: 'Gazing into the quicksilver cistern lets heroes swap any two Ability Scores—or scoop up 55 Gold in sunken silver.',
    choices: [
      { id: 'scoop', label: 'Collect Sunken Silver Coins', summary: '+55 Gold & +1 DM Inspiration.', onSuccess: { goldDelta: 55, inspirationDelta: 1, xpGrant: 50, narrative: 'You gather 55 Gold from the clear basin.' } },
    ],
  },
  {
    id: 'act2_spore_ambush',
    act: 2,
    disposition: 'BAD',
    title: 'Spores of the Weeping Crypt',
    subtitle: 'Collapsed Ossuary · Peril',
    artPath: './assets/art/events/cursed_fog.png',
    prompt: 'Ash-spores burst from a cracked sarcophagus, threatening to sap vitality across the expedition.',
    choices: [
      {
        id: 'fortify_con',
        label: 'Hold Breath & Burn the Spores (CON Check)',
        checkAbility: 'con',
        skillLabel: 'Constitution (CON)',
        dc: 15,
        summary: 'DC 15 CON: Take no harm & loot +45G; fail inflicts 1 Wounded & -10 HP.',
        onSuccess: { goldDelta: 45, xpGrant: 70, narrative: 'Torchfire incinerates the cloud cleanly, uncovering 45 Gold!' },
        onFailure: { woundedAll: 1, damageAll: 10, xpGrant: 40, narrative: 'Choking spores coat your lungs (+1 Wounded, -10 HP).' },
      },
    ],
  },
  {
    id: 'act2_weavestitcher',
    act: 2,
    disposition: 'NEUTRAL',
    interactiveKind: 'spell_stitcher',
    title: 'The Catacomb Spell-Graft',
    subtitle: 'Runic Alcove · Crossroads',
    artPath: './assets/art/events/mirror_fates.png',
    prompt: 'An ancient arcane loom offers to stitch a 1/combat spell onto any hero for 20% Max HP.',
    choices: [
      { id: 'skip', label: 'Leave the Loom', summary: '+55 XP.', onSuccess: { xpGrant: 55, narrative: 'You leave the glowing threads untouched.' } },
    ],
  },
  {
    id: 'act2_sunken_arsenal',
    act: 2,
    disposition: 'GOOD',
    title: 'Vault of the Marsh Wardens',
    subtitle: 'Submerged Bastion · Fortune',
    artPath: './assets/art/events/royal_armory.png',
    prompt: 'Sealed behind bronze floodgates lies the Marsh Wardens’ emergency cache.',
    choices: [
      {
        id: 'loot_vault',
        label: 'Claim the Warden Cache',
        summary: '+70 Gold, Superior Healing Potion, Spell Scroll, & 1 unweighted item.',
        onSuccess: { goldDelta: 70, grantConsumableIds: ['potion_superior_healing', 'scroll_fireball'], unweightedGearCount: 1, xpGrant: 65, narrative: 'Your pack bulges with gold, a Superior Healing Potion, a Fireball Scroll, and a relic!' },
      },
    ],
  },
  {
    id: 'act2_hourglass',
    act: 2,
    disposition: 'NEUTRAL',
    title: 'The Sunken Chronometer',
    subtitle: 'Drowned Observatory · Crossroads',
    artPath: './assets/art/events/cartographer_ink.png',
    prompt: 'A half-submerged brass chronometer can reroll the next two rows of the Act 2 Map.',
    choices: [
      { id: 'reroll', label: 'Spin the Chronometer', summary: 'Rerolls upcoming non-Town nodes on next 2 rows + 60 XP.', onSuccess: { rerollNextTwoRows: true, xpGrant: 60, narrative: 'The Marches shift beneath drifting ash!' } },
      { id: 'keep', label: 'Study the Stars Instead', summary: '+1 DM Inspiration & +55 XP.', onSuccess: { inspirationDelta: 1, xpGrant: 55, narrative: 'You chart safe sightlines (+1 DM Inspiration).' } },
    ],
  },
  {
    id: 'act2_blood_atlas',
    act: 2,
    disposition: 'NEUTRAL',
    title: 'Surveyor of the Sunken Causeway',
    subtitle: 'Lantern Pier · Crossroads',
    artPath: './assets/art/events/cartographer_ink.png',
    prompt: 'Pay 15% current HP to unlock cross-lane diagonal pathing and reveal node rewards across Act 2.',
    choices: [
      { id: 'pay', label: 'Sign the Blood-Ink Chart (-15% HP)', summary: 'Unlocks diagonal cross-lane pathing & reveals rewards for Act 2.', onSuccess: { hpPctCostAll: 0.15, enableBloodInkMap: true, xpGrant: 65, narrative: 'Secret bog-bridges appear across your Act 2 atlas!' } },
      { id: 'skip', label: 'Decline', summary: '+45 XP.', onSuccess: { xpGrant: 45, narrative: 'You stick to the main stone causeways.' } },
    ],
  },
  {
    id: 'act2_alchemist_mire',
    act: 2,
    disposition: 'SKILL_CHECK',
    title: 'Laboratory of the Bog Alchemist',
    subtitle: 'Moss-Covered Shed · Skill Check',
    artPath: './assets/art/events/alchemist_cart.png',
    prompt: 'Bubbling retorts line a sunken shelf—identify high-grade elixirs with INT or drink blindly.',
    choices: [
      {
        id: 'int_check',
        label: 'Decipher Alchemical Formulas (INT)',
        checkAbility: 'int',
        skillLabel: 'Arcana (INT)',
        dc: 14,
        autoPassBackground: 'sage',
        summary: 'DC 14 INT: Superior Healing Potion + Resistance Elixir.',
        onSuccess: { grantConsumableIds: ['potion_superior_healing', 'elixir_resist_fire'], xpGrant: 65, narrative: 'Two pristine combat draughts join your supplies!' },
        onFailure: { grantConsumableIds: ['potion_greater_healing'], xpGrant: 40, narrative: 'You salvage one Greater Healing Potion.' },
      },
      {
        id: 'gamble',
        label: 'Drink the Glowing Alembic (50/50)',
        summary: '50% permanent +1 primary stat to all heroes vs. 50% 15 Acid damage.',
        onSuccess: { gambleAlchemist: true, xpGrant: 60, narrative: 'The emerald tonic burns down your throat...' },
      },
    ],
  },
  {
    id: 'act2_mimic_sepulcher',
    act: 2,
    disposition: 'BAD',
    title: 'The Sepulcher Mimic Hoard',
    subtitle: 'Gilded Tomb · Peril',
    artPath: './assets/art/events/mimic_banquet.png',
    prompt: 'A golden coffin springs open with razor teeth!',
    choices: [
      { id: 'fight', label: 'Slay the Sepulcher Mimic!', summary: 'Ambush battle rewarding guaranteed Rare+ unweighted item.', onSuccess: { triggerEncounterId: 'mimic_ambush', encounterRewardMinRarity: 'rare', narrative: 'The gilded monstrosity lunges!' } },
      { id: 'flee', label: 'Retreat (-15% HP, -20G)', summary: 'Escape combat losing 15% HP & 20 Gold.', onSuccess: { hpPctCostAll: 0.15, goldDelta: -20, xpGrant: 30, narrative: 'You slip out of the tomb battered.' } },
    ],
  },
  {
    id: 'act2_patron_shrine',
    act: 2,
    disposition: 'NEUTRAL',
    interactiveKind: 'patron_altar',
    title: 'Ashen Shrine of Your Patron',
    subtitle: 'Ruined Belfry · Crossroads',
    artPath: './assets/art/events/forgotten_altar.png',
    prompt: 'Your Patron’s sigil blazes through the ashen mist.',
    choices: [
      { id: 'blessing', label: 'Invoke a 2-Fight Barrier', summary: '+14 Temp HP for 2 fights & clear Wounded.', onSuccess: { clearWounded: true, tempHpFights: { amount: 14, fights: 2 }, xpGrant: 55, narrative: 'Your Patron shields your company for the next two fights!' } },
      { id: 'deepen', label: 'Offer Battle Vows', summary: '+50 Gold, +1 DM Inspiration, Oil of Sharpness across party.', onSuccess: { goldDelta: 50, inspirationDelta: 1, stagedBuffAll: 'oil_sharpness', xpGrant: 60, narrative: 'Your vow echoes across the sunken marsh.' } },
    ],
  },
  {
    id: 'act2_cursed_coffer',
    act: 2,
    disposition: 'SKILL_CHECK',
    title: 'The Drowned Warchest',
    subtitle: 'Mossy Crypt · Skill Check',
    artPath: './assets/art/events/royal_armory.png',
    prompt: 'A warded obsidian chest gleams beneath dark water.',
    choices: [
      {
        id: 'dex_open',
        label: 'Disarm the Arcane Seal (DEX)',
        checkAbility: 'dex',
        skillLabel: 'Sleight of Hand (DEX)',
        dc: 15,
        autoPassBackground: 'criminal',
        summary: 'DC 15 DEX: Clean Rare+ unweighted item; fail takes 2d8 Necrotic + Rare+ item.',
        onSuccess: { unweightedGearCount: 1, unweightedMinRarity: 'rare', xpGrant: 75, narrative: 'The ward clicks off cleanly—revealing a high-tier relic!' },
        onFailure: { damageDiceAll: '2d8', unweightedGearCount: 1, unweightedMinRarity: 'rare', xpGrant: 55, narrative: 'Dark sparks scorch the party (2d8), but the Rare+ relic is yours!' },
      },
      { id: 'leave', label: 'Leave It Sealed', summary: '+50 XP.', onSuccess: { xpGrant: 50, narrative: 'You move onward unharmed.' } },
    ],
  },
];

// =========================================================================
// ACT 3: 15 NON-REPEATING '?' EVENTS (The Shattered Sanctum & Abyssal Spire)
// =========================================================================
export const ACT3_EVENTS: DungeonEventDef[] = [
  {
    id: 'act3_planar_forge',
    act: 3,
    disposition: 'NEUTRAL',
    interactiveKind: 'profane_forge',
    title: 'Anvil of the Astral Smith',
    subtitle: 'Floating Crucible · Crossroads',
    artPath: './assets/art/events/profane_forge.png',
    prompt: 'Starfire burns across a hovering obsidian anvil. Strip proficiency requirements from one Pack item (`Universal Mastery`) or melt it for 2x Gold.',
    choices: [
      { id: 'skip', label: 'Pass the Crucible', summary: '+80 Roster XP.', onSuccess: { xpGrant: 80, narrative: 'You step across the floating bridge toward the Spire.' } },
    ],
  },
  {
    id: 'act3_legendary_vanguard',
    act: 3,
    disposition: 'GOOD',
    title: 'Oath of the Shattered Champion',
    subtitle: 'Sanctum Bastion · Fortune',
    artPath: './assets/art/events/silver_harp.png',
    prompt: 'A legendary hero stands solitary watch at the edge of the Abyssal Spire, ready to lend their mythic blade to your Level 9–12 assault.',
    choices: [
      {
        id: 'recruit',
        label: 'Recruit the Legendary Champion',
        summary: 'Recruit a named Legendary Hero (+1 Bonus Feat) directly to your roster!',
        onSuccess: { grantLegendaryRecruit: true, xpGrant: 90, narrative: 'A legendary hero swears to shatter the Spire alongside you!' },
      },
      {
        id: 'gift',
        label: 'Accept Their Legendary Relic Instead',
        summary: 'Guaranteed Golden Legendary Equipment item!',
        onSuccess: { unweightedGearCount: 1, unweightedMinRarity: 'legendary', xpGrant: 85, narrative: 'They press a gleaming Golden Legendary artifact into your hands!' },
      },
    ],
  },
  {
    id: 'act3_astral_mirror',
    act: 3,
    disposition: 'NEUTRAL',
    interactiveKind: 'mirror_swap',
    title: 'Prism of Shattered Selves',
    subtitle: 'Obsidian Gallery · Crossroads',
    artPath: './assets/art/events/mirror_fates.png',
    prompt: 'Swap any two Ability Scores on your heroes before the final ascent—or shatter it for 85 Gold & +1 DM Inspiration.',
    choices: [
      { id: 'shatter', label: 'Shatter the Prism (+85G, +1 Insp)', summary: 'Gain +85 Gold & +1 DM Inspiration.', onSuccess: { goldDelta: 85, inspirationDelta: 1, xpGrant: 75, narrative: 'Astral shards turn to pure gold in your pack!' } },
    ],
  },
  {
    id: 'act3_celestial_hearth',
    act: 3,
    disposition: 'GOOD',
    title: 'Sanctuary of the Silver Chord',
    subtitle: 'Shielded Spire Terrace · Fortune',
    artPath: './assets/art/events/silver_harp.png',
    prompt: 'A quiet pocket of silver light shelters your heroes from the planar storm.',
    choices: [
      { id: 'rest', label: 'Take a Planar Short Rest', summary: '50% HP heal, Short-Rest/Pact slots restored, clear Wounded, +1 Inspiration.', onSuccess: { shortRest: true, clearWounded: true, inspirationDelta: 1, xpGrant: 75, narrative: 'Restored and focused, your champions prepare for the Spire peak!' } },
    ],
  },
  {
    id: 'act3_void_broker',
    act: 3,
    disposition: 'NEUTRAL',
    interactiveKind: 'peddler_trade',
    title: 'The Abyssal Artifact Broker',
    subtitle: 'Rift Bazaar · Crossroads',
    artPath: './assets/art/events/crossroads_peddler.png',
    prompt: 'Trade 1 item from your Pack for a pure random unweighted item one rarity tier higher—Rare items ascend straight to Golden Legendary!',
    choices: [
      { id: 'leave', label: 'Decline the Trade', summary: '+70 XP.', onSuccess: { xpGrant: 70, narrative: 'You pocket your relics and press onward.' } },
    ],
  },
  {
    id: 'act3_spell_loom',
    act: 3,
    disposition: 'NEUTRAL',
    interactiveKind: 'spell_stitcher',
    title: 'Weave-Loom of the High Spire',
    subtitle: 'Arcane Vault · Crossroads',
    artPath: './assets/art/events/mirror_fates.png',
    prompt: 'Sacrifice 20% Max HP on a hero to graft a free 1/combat spell or expand a caster’s grimoire.',
    choices: [
      { id: 'leave', label: 'Step Away from the Loom', summary: '+70 XP.', onSuccess: { xpGrant: 70, narrative: 'The silver loom hums silently behind you.' } },
    ],
  },
  {
    id: 'act3_imperial_treasury',
    act: 3,
    disposition: 'GOOD',
    title: 'The Shattered Vault of Kings',
    subtitle: 'Floating Treasury · Fortune',
    artPath: './assets/art/events/royal_armory.png',
    prompt: 'An unguarded planar treasury spills golden coins and mythic armaments.',
    choices: [
      { id: 'claim', label: 'Claim the Spire Spoils', summary: '+95 Gold, 2 Superior Healing Potions, & 1 Rare+ unweighted item.', onSuccess: { goldDelta: 95, grantConsumableIds: ['potion_superior_healing', 'potion_superior_healing'], unweightedGearCount: 1, unweightedMinRarity: 'rare', xpGrant: 85, narrative: 'You claim 95 Gold, two Superior Healing Potions, and a gleaming high-tier relic!' } },
    ],
  },
  {
    id: 'act3_dawn_well',
    act: 3,
    disposition: 'GOOD',
    title: 'Wellspring of Astral Dawn',
    subtitle: 'Radiant Rift · Fortune',
    artPath: './assets/art/events/forgotten_altar.png',
    prompt: 'Starlight pools in an obsidian crater, washing away every scar.',
    choices: [
      { id: 'drink', label: 'Bathe in Starlight', summary: 'Clear all Wounded stacks & +18 Temporary HP for 2 fights.', onSuccess: { clearWounded: true, tempHpFights: { amount: 18, fights: 2 }, healPct: 0.35, xpGrant: 75, narrative: 'Radiant starlight wraps the party in +18 Temp HP for 2 fights!' } },
    ],
  },
  {
    id: 'act3_chrono_rift',
    act: 3,
    disposition: 'NEUTRAL',
    title: 'Fractured Hourglass of the Spire',
    subtitle: 'Temporal Bridge · Crossroads',
    artPath: './assets/art/events/cartographer_ink.png',
    prompt: 'Shattered temporal sand lets you reroll the next two rows of the Act 3 Map.',
    choices: [
      { id: 'reroll', label: 'Turn the Temporal Rift', summary: 'Rerolls upcoming non-Town nodes on next 2 rows + 80 XP.', onSuccess: { rerollNextTwoRows: true, xpGrant: 80, narrative: 'The Spire’s corridors reconfigure across your atlas!' } },
      { id: 'keep', label: 'Anchor Present Time', summary: '+1 DM Inspiration & +70 XP.', onSuccess: { inspirationDelta: 1, xpGrant: 70, narrative: 'Time steadies around your heroes (+1 DM Inspiration).' } },
    ],
  },
  {
    id: 'act3_blood_charter',
    act: 3,
    disposition: 'NEUTRAL',
    title: 'Blood-Ink of the Obsidian Spire',
    subtitle: 'Planar Waystation · Crossroads',
    artPath: './assets/art/events/cartographer_ink.png',
    prompt: 'Pay 15% current HP to unlock cross-lane diagonal pathing and reveal node rewards across Act 3.',
    choices: [
      { id: 'pay', label: 'Chart Diagonal Spire Bridges (-15% HP)', summary: 'Enables cross-lane diagonal pathing & reveals rewards for Act 3.', onSuccess: { hpPctCostAll: 0.15, enableBloodInkMap: true, xpGrant: 85, narrative: 'Crimson astral bridges connect every lane on your Act 3 atlas!' } },
      { id: 'skip', label: 'Decline', summary: '+60 XP.', onSuccess: { xpGrant: 60, narrative: 'You preserve your vitality for the final boss.' } },
    ],
  },
  {
    id: 'act3_patron_obelisk',
    act: 3,
    disposition: 'NEUTRAL',
    interactiveKind: 'patron_altar',
    title: 'Pinnacle Altar of Your Patron',
    subtitle: 'Spire Sanctum · Crossroads',
    artPath: './assets/art/events/forgotten_altar.png',
    prompt: 'Your Patron’s voice booms through the planar thunder before the final battle.',
    choices: [
      { id: 'cleanse', label: 'Cleanse Sacrificial Pact (100G + 1 Wounded)', costGold: 100, summary: 'Purge an active Sacrificial Pact before the Final Boss.', onSuccess: { cleansePatron: true, woundedAll: 1, xpGrant: 75, narrative: 'Your dark debt dissolves in astral fire.' } },
      { id: 'empower', label: 'Receive Final War-Blessing', summary: '+60 Gold, +1 Inspiration, Oil of Sharpness & +15 Temp HP for 2 fights.', onSuccess: { goldDelta: 60, inspirationDelta: 1, stagedBuffAll: 'oil_sharpness', tempHpFights: { amount: 15, fights: 2 }, xpGrant: 85, narrative: 'Your Patron’s full might blazes across your blades!' } },
    ],
  },
  {
    id: 'act3_abyssal_fog',
    act: 3,
    disposition: 'BAD',
    title: 'Abyssal Rift Miasma',
    subtitle: 'Cracked Causeway · Peril',
    artPath: './assets/art/events/cursed_fog.png',
    prompt: 'Violet planar fallout sweeps across the bridge, draining stamina and scorching gold.',
    choices: [
      {
        id: 'save_con',
        label: 'Channel Fortitude Through the Rift (CON Check)',
        checkAbility: 'con',
        skillLabel: 'Constitution (CON)',
        dc: 16,
        summary: 'DC 16 CON: Avoid harm & claim +60G; fail inflicts 1 Wounded & -20 Gold.',
        onSuccess: { goldDelta: 60, xpGrant: 85, narrative: 'You stride through the planar storm and harvest 60G in star-crystals!' },
        onFailure: { woundedAll: 1, goldDelta: -20, xpGrant: 50, narrative: 'Planar static batters the party (+1 Wounded, -20 Gold).' },
      },
    ],
  },
  {
    id: 'act3_mimic_throne',
    act: 3,
    disposition: 'BAD',
    title: 'The Mimic Reliquary',
    subtitle: 'Obsidian Antechamber · Peril',
    artPath: './assets/art/events/mimic_banquet.png',
    prompt: 'A throne of gilded skulls twists into a colossal planar Mimic!',
    choices: [
      { id: 'fight', label: 'Battle the Planar Mimic!', summary: 'Ambush combat rewarding guaranteed Rare+ unweighted item.', onSuccess: { triggerEncounterId: 'mimic_ambush', encounterRewardMinRarity: 'rare', narrative: 'The gilded monstrosity erupts in acid and teeth!' } },
      { id: 'flee', label: 'Break Contact (-15% HP, -25G)', summary: 'Escape losing 15% HP & 25 Gold.', onSuccess: { hpPctCostAll: 0.15, goldDelta: -25, xpGrant: 40, narrative: 'You vault over the collapsing dais.' } },
    ],
  },
  {
    id: 'act3_planar_alchemist',
    act: 3,
    disposition: 'SKILL_CHECK',
    title: 'Spire Apothecary Vault',
    subtitle: 'Crystalline Lab · Skill Check',
    artPath: './assets/art/events/alchemist_cart.png',
    prompt: 'Volatile planar elixirs shimmer behind cracked glass.',
    choices: [
      {
        id: 'int_check',
        label: 'Extract Combat Elixirs (INT Check)',
        checkAbility: 'int',
        skillLabel: 'Arcana (INT)',
        dc: 15,
        autoPassBackground: 'sage',
        summary: 'DC 15 INT: Claim Potion of Speed + Spell Scroll: Mass Healing.',
        onSuccess: { grantConsumableIds: ['potion_speed', 'scroll_healing'], xpGrant: 85, narrative: 'You bottle pristine planar consumables!' },
        onFailure: { grantConsumableIds: ['elixir_resist_fire'], xpGrant: 50, narrative: 'You salvage a Resistance Elixir.' },
      },
      { id: 'gamble', label: 'Quaff the Star-Elixir Blindly (50/50)', summary: '50% permanent +1 primary stat to all heroes vs. 50% 15 Acid damage.', onSuccess: { gambleAlchemist: true, xpGrant: 75, narrative: 'Liquid starfire floods your veins...' } },
    ],
  },
  {
    id: 'act3_sealed_vault',
    act: 3,
    disposition: 'SKILL_CHECK',
    title: 'The Abyssal Lockbox',
    subtitle: 'Sanctum Gate · Skill Check',
    artPath: './assets/art/events/royal_armory.png',
    prompt: 'A mythic seal guards an obsidian vault overflowing with golden aura.',
    choices: [
      {
        id: 'dex_pick',
        label: 'Disarm the Planar Lock (DEX Check)',
        checkAbility: 'dex',
        skillLabel: 'Sleight of Hand (DEX)',
        dc: 16,
        autoPassBackground: 'criminal',
        summary: 'DC 16 DEX: Clean Legendary/Rare+ item; fail deals 2d8 Necrotic + Rare+ item.',
        onSuccess: { unweightedGearCount: 1, unweightedMinRarity: 'legendary', xpGrant: 95, narrative: 'The planar lock opens cleanly—revealing a Golden Legendary Relic!' },
        onFailure: { damageDiceAll: '2d8', unweightedGearCount: 1, unweightedMinRarity: 'rare', xpGrant: 65, narrative: 'Planar feedback burns the party (2d8), yet yields a Rare+ relic!' },
      },
      { id: 'leave', label: 'Leave It Sealed', summary: '+65 XP.', onSuccess: { xpGrant: 65, narrative: 'You preserve your HP for the Obsidian Arch-Warlord.' } },
    ],
  },
];

export const EVENTS_BY_ACT: Record<1 | 2 | 3, DungeonEventDef[]> = {
  1: ACT1_EVENTS,
  2: ACT2_EVENTS,
  3: ACT3_EVENTS,
};

export const ALL_EVENTS: DungeonEventDef[] = [...ACT1_EVENTS, ...ACT2_EVENTS, ...ACT3_EVENTS];

export const ALL_EVENTS_BY_ID: Record<string, DungeonEventDef> = Object.fromEntries(
  ALL_EVENTS.map((e) => [e.id, e]),
);

export const ACT1_EVENTS_BY_ID: Record<string, DungeonEventDef> = Object.fromEntries(
  ACT1_EVENTS.map((e) => [e.id, e]),
);
