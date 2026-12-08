import type { BackgroundId } from './backgrounds.ts';
import type { AbilityScore } from '../sim/types.ts';

export interface EventOutcomeSpec {
  goldDelta?: number;
  xpGrant?: number;
  healPct?: number;
  damageAll?: number;
  maxHpBonusAll?: number;
  inspirationDelta?: number;
  grantGearRarity?: Array<'common' | 'uncommon' | 'rare'>;
  grantConsumableId?: string;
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
  title: string;
  subtitle: string;
  artPath: string;
  prompt: string;
  choices: DungeonEventChoice[];
}

export const ACT1_EVENTS: DungeonEventDef[] = [
  {
    id: 'trapped_vault',
    title: 'The Dwarven Strongbox',
    subtitle: 'Ruined Borderland Watchtower',
    artPath: './assets/art/event_vault.png',
    prompt:
      'Half-buried beneath fallen masonry rests a brass-bound dwarven strongbox. Hairline needle slits glint along the iron clasp, humming softly with tension.',
    choices: [
      {
        id: 'disarm',
        label: 'Disarm the Needle Trap',
        checkAbility: 'dex',
        skillLabel: 'Sleight of Hand (DEX)',
        dc: 12,
        autoPassBackground: 'criminal',
        summary: 'DC 12 DEX (Criminal auto-passes): Uncommon/Rare Magic Item + 14 Gold.',
        onSuccess: {
          goldDelta: 14,
          xpGrant: 50,
          grantGearRarity: ['uncommon', 'rare'],
          narrative:
            'With steady fingers the spring pins click harmlessly loose, revealing gleaming coin and an enchanted relic wrapped in oiled velvet.',
        },
        onFailure: {
          goldDelta: 8,
          damageAll: 3,
          xpGrant: 30,
          narrative:
            'A brass dart bursts from the clasp, nicking the party (-3 HP) before you wrench the lid open for 8 Gold.',
        },
      },
      {
        id: 'force',
        label: 'Pry It Open by Brute Force',
        checkAbility: 'str',
        skillLabel: 'Athletics (STR)',
        dc: 12,
        autoPassBackground: 'soldier',
        summary: 'DC 12 STR (Soldier auto-passes): 18 Gold & Potion of Healing; fail takes 4 HP trap damage.',
        onSuccess: {
          goldDelta: 18,
          grantConsumableId: 'potion_healing',
          xpGrant: 45,
          narrative:
            'You wedge steel beneath the rusted hinge and snap the lock clean before the darts can fire, claiming gold and a ruby tonic.',
        },
        onFailure: {
          goldDelta: 10,
          damageAll: 4,
          xpGrant: 25,
          narrative:
            'The trap fires in a stinging hail (-4 HP across the party), though you salvage 10 Gold from the splintered chest.',
        },
      },
      {
        id: 'leave',
        label: 'Mark the Trap & Press On',
        summary: 'Safe option: Gain +45 Roster XP and keep the party unharmed.',
        onSuccess: {
          xpGrant: 45,
          narrative:
            'You chalk a guild warning rune on the archway and guide the party around the ambush corridor.',
        },
      },
    ],
  },
  {
    id: 'ancient_shrine',
    title: 'Shrine of the Silver Dawn',
    subtitle: 'Misty Pine Clearing',
    artPath: './assets/art/event_shrine.png',
    prompt:
      'Moonlight filters onto an overgrown alabaster font. Faint silver motes drift above clear spring water while a weathered alms bowl awaits an offering.',
    choices: [
      {
        id: 'pray',
        label: 'Offer a Proper Invocation',
        checkAbility: 'wis',
        skillLabel: 'Religion (WIS)',
        dc: 12,
        autoPassBackground: 'acolyte',
        summary: 'DC 12 WIS (Acolyte auto-passes): Heal party 45% HP + 1 DM Inspiration + 50 XP.',
        onSuccess: {
          healPct: 0.45,
          inspirationDelta: 1,
          xpGrant: 50,
          narrative:
            'Warm silver radiance washes over your party, knitting wounds and sharpening your resolve with divine Inspiration.',
        },
        onFailure: {
          healPct: 0.2,
          xpGrant: 30,
          narrative:
            'The half-remembered hymn draws only a gentle shimmer, restoring 20% HP to your companions.',
        },
      },
      {
        id: 'donate',
        label: 'Tithe 10 Gold into the Font',
        costGold: 10,
        summary: 'Pay 10G: Guaranteed Uncommon/Rare Magic Item + 25% Party Heal.',
        onSuccess: {
          healPct: 0.25,
          grantGearRarity: ['uncommon', 'rare'],
          xpGrant: 40,
          narrative:
            'Your coins sink without a ripple; the waters part to lift a sanctified Magic Item onto the stone basin.',
        },
      },
      {
        id: 'loot',
        label: 'Pocket the Alms Bowl Coins',
        summary: 'Gain +20 Gold, but the shrine’s ward sears the party (-3 HP).',
        onSuccess: {
          goldDelta: 20,
          damageAll: 3,
          narrative:
            'Silver frost bites your knuckles (-3 HP to all heroes) as you sweep 20 Gold into your pack.',
        },
      },
    ],
  },
  {
    id: 'wounded_courier',
    title: 'The Fallen Guild Courier',
    subtitle: 'Shattered Milestone Road',
    artPath: './assets/art/event_courier.png',
    prompt:
      'Beside an overturned lantern sits a breathless Wayfarer Guild courier clutching a waxed cipher tube and a cracked leather pack.',
    choices: [
      {
        id: 'aid',
        label: 'Tend Wounds & Escort to Cover',
        checkAbility: 'wis',
        skillLabel: 'Medicine (WIS)',
        dc: 11,
        summary: 'DC 11 WIS: +18 Gold, Potion of Healing, and +65 XP.',
        onSuccess: {
          goldDelta: 18,
          grantConsumableId: 'potion_healing',
          xpGrant: 65,
          narrative:
            'Your field bandages stop the bleeding. Grateful, the courier presses a guild bounty pouch and a spare healing potion into your hand.',
        },
        onFailure: {
          goldDelta: 10,
          xpGrant: 40,
          narrative:
            'The dressing is rough, yet the courier rallies enough to reach safety and tosses you 10 Gold in thanks.',
        },
      },
      {
        id: 'decipher',
        label: 'Read the Scout Cipher Map',
        checkAbility: 'int',
        skillLabel: 'Investigation (INT)',
        dc: 13,
        autoPassBackground: 'sage',
        summary: 'DC 13 INT (Sage auto-passes): +105 Roster XP & Magic Item cache.',
        onSuccess: {
          xpGrant: 105,
          grantGearRarity: ['common', 'uncommon'],
          narrative:
            'You crack the goblin patrol cipher, uncovering a hidden supply drop and priceless tactical insights for the party.',
        },
        onFailure: {
          xpGrant: 45,
          narrative:
            'Half the ink is rain-smudged, yielding modest patrol notes (+45 XP).',
        },
      },
      {
        id: 'salvage',
        label: 'Claim the Spare Oil & Move On',
        summary: 'Guaranteed Oil of Sharpness + 8 Gold.',
        onSuccess: {
          goldDelta: 8,
          grantConsumableId: 'oil_sharpness',
          xpGrant: 25,
          narrative:
            'The courier nods weakly as you take an extra vial of Oil of Sharpness and 8 Gold for the road ahead.',
        },
      },
    ],
  },
  {
    id: 'goblin_dice_den',
    title: 'The Lantern Dice Den',
    subtitle: 'Smugglers’ Roadhouse Cellar',
    artPath: './assets/art/event_dice.png',
    prompt:
      'Three cloaked borderland gamblers rattle carved bone dice beneath a swinging brass lantern. "Ten gold buys a throw, heroes—double or dust!"',
    choices: [
      {
        id: 'wager',
        label: 'Wager 10 Gold on High Bone',
        costGold: 10,
        checkAbility: 'cha',
        skillLabel: 'Deception (CHA)',
        dc: 12,
        autoPassBackground: 'charlatan',
        summary: 'Pay 10G, DC 12 CHA (Charlatan auto-passes): Win +30 Gold & Uncommon Gear!',
        onSuccess: {
          goldDelta: 30,
          grantGearRarity: ['uncommon'],
          xpGrant: 55,
          narrative:
            'Your deadpan bluff rattles the house shark into raising the pot—the bone dice land double-sixes, sweeping 30 Gold and a prize trinket!',
        },
        onFailure: {
          xpGrant: 30,
          narrative:
            'Snake eyes clatter across the oak boards. The gamblers grin and pocket your 10 Gold.',
        },
      },
      {
        id: 'spot_cheat',
        label: 'Call Out the Weighted Dice',
        checkAbility: 'int',
        skillLabel: 'Sleight of Hand (INT)',
        dc: 12,
        summary: 'DC 12 INT: +16 Gold & +55 XP; fail sparks a scuffle (-3 HP).',
        onSuccess: {
          goldDelta: 16,
          xpGrant: 55,
          narrative:
            'You catch the lead-cored die mid-roll. Embarrassed, the table pays 16 Gold hush money to keep the peace.',
        },
        onFailure: {
          damageAll: 3,
          xpGrant: 30,
          narrative:
            'A false accusation triggers a brief chair-throwing brawl (-3 HP) before you slip out the back door.',
        },
      },
      {
        id: 'drink',
        label: 'Share a Quiet Mug & Listen',
        summary: 'Safe option: Gain +1 DM Inspiration charge & +35 XP.',
        onSuccess: {
          inspirationDelta: 1,
          xpGrant: 35,
          narrative:
            'Over warm spiced cider you overhear patrol routes to the War-Chief’s fortress (+1 DM Inspiration).',
        },
      },
    ],
  },
  {
    id: 'moonlit_forge',
    title: 'The Smoldering Wayside Forge',
    subtitle: 'Abandoned Ironworks Pass',
    artPath: './assets/art/event_forge.png',
    prompt:
      'Red embers still pulse inside a stone smithy cut into the cliffside. Masterwork tongs, quenching oil, and unfinished iron ingots line the workbench.',
    choices: [
      {
        id: 'temper',
        label: 'Temper a Blade on the Anvil',
        checkAbility: 'str',
        skillLabel: 'Smithing (STR)',
        dc: 12,
        autoPassBackground: 'soldier',
        summary: 'DC 12 STR (Soldier auto-passes): Forge an Uncommon/Rare Magic Item + 55 XP.',
        onSuccess: {
          grantGearRarity: ['uncommon', 'rare'],
          xpGrant: 55,
          narrative:
            'Sparks rain across the hearth as you fold borderland steel into a battle-ready enchanted armament!',
        },
        onFailure: {
          grantConsumableId: 'oil_sharpness',
          xpGrant: 35,
          narrative:
            'The billet cracks on the quench, yet you salvage a potent flask of Oil of Sharpness.',
        },
      },
      {
        id: 'brew_oil',
        label: 'Distill Quench Oil (8 Gold)',
        costGold: 8,
        summary: 'Pay 8G: Claim a Potion of Speed & +40 XP.',
        onSuccess: {
          grantConsumableId: 'potion_speed',
          xpGrant: 40,
          narrative:
            'Using alchemical salts from the smithy shelf, you bottle a sparkling Potion of Speed.',
        },
      },
      {
        id: 'warmth',
        label: 'Warm Up by the Dying Coals',
        summary: 'Safe option: Restore 30% HP to all living heroes.',
        onSuccess: {
          healPct: 0.3,
          xpGrant: 30,
          narrative:
            'A quiet breather beside the forge fire eases sore muscles and restores 30% HP across the roster.',
        },
      },
    ],
  },
  {
    id: 'cursed_obelisk',
    title: 'The Whispering Waystone',
    subtitle: 'Twilight Rune Glade',
    artPath: './assets/art/event_obelisk.png',
    prompt:
      'An obsidian monolith hums with sapphire runes in a ring of standing stones. Arcane whispers promise strength to any hero bold enough to touch the glyphs.',
    choices: [
      {
        id: 'arcana',
        label: 'Decipher the Eldritch Glyphs',
        checkAbility: 'int',
        skillLabel: 'Arcana (INT)',
        dc: 13,
        autoPassBackground: 'sage',
        summary: 'DC 13 INT (Sage auto-passes): +115 Roster XP & Uncommon/Rare Magic Item.',
        onSuccess: {
          xpGrant: 115,
          grantGearRarity: ['uncommon', 'rare'],
          narrative:
            'The runes align into an ancient ley-diagram, showering the party with arcane insight and unearthing a buried talisman.',
        },
        onFailure: {
          damageAll: 3,
          xpGrant: 45,
          narrative:
            'A discordant surge jars your minds (-3 HP), though fragments of the glyph linger (+45 XP).',
        },
      },
      {
        id: 'endure',
        label: 'Channel the Stone’s Vitality',
        checkAbility: 'con',
        skillLabel: 'Endurance (CON)',
        dc: 12,
        summary: 'DC 12 CON: Permanently grant +2 Max HP to all living heroes; fail deals 4 HP.',
        onSuccess: {
          maxHpBonusAll: 2,
          healPct: 0.2,
          xpGrant: 55,
          narrative:
            'Obsidian vigor courses through your veins—every living hero permanently gains +2 Max HP!',
        },
        onFailure: {
          damageAll: 4,
          xpGrant: 30,
          narrative:
            'The raw current proves too fierce, searing the party for 4 damage before fading.',
        },
      },
      {
        id: 'shatter',
        label: 'Shatter the Rune Capstone',
        summary: 'Safe option: Collect 15 Gold in runic shards + 40 XP.',
        onSuccess: {
          goldDelta: 15,
          xpGrant: 40,
          narrative:
            'A clean blow cracks the sapphire capstone into glowing shards worth 15 Gold to any guild merchant.',
        },
      },
    ],
  },
];

export const ACT1_EVENTS_BY_ID: Record<string, DungeonEventDef> = Object.fromEntries(
  ACT1_EVENTS.map((e) => [e.id, e]),
);
