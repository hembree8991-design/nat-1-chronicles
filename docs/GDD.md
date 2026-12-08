# NAT 1 CHRONICLES (v3.0) — Game Design Document (GDD)

## 1. High-Level Concept, Aesthetic & Non-Negotiable Rules

* **Working Title:** *Nat 1 Chronicles* (defined in one config constant `GAME_TITLE` in `src/app/config.ts` for easy renaming).
* **Core Hook:** A roguelike autobattler built on adapted **Dungeons & Dragons 5th Edition** rules combining:
  1. **HD-2D Retro Presentation:** Crisp 16-bit *Final Fantasy*-inspired pixel-art sprites standing upright inside a real-time 3D lit Three.js dungeon diorama (fixed low-angle side camera at ~28° pitch, warm flickering torchlight, real cast shadows, atmospheric dust/embers, subtle spell bloom).
  2. **Real-Time 2D-Plane Clash (*Slotbound*-Style Combat Only):** Free pre-fight 2D unit placement, physical body-blocking, weapon reach vs. spell range, and live simultaneous brawling. Do NOT include any slot-machine UI or slot-based recruitment.
  3. **Autonomous "Tabletop Brain" AI (100% Offline, Zero Generative AI):** Once combat starts, the player has no manual unit commands. Characters act off **local weighted probability tables** and deterministic 5e rule checks skewed by Personality Traits and Flaws—creating tense, hilarious blunders (e.g., a Cleric casting *Spiritual Weapon* while the Fighter bleeds out at 2 HP). Zero LLMs, zero API keys, zero external network calls.
  4. **Strategic Drafting, Pivoting & Attrition:** Inspired by *Storybook Brawl* (banking gold, reading power spikes, scouting cheap busted low-level recruits, zero-loss gear stripping) and *Slay the Spire* (3-Act branching map, Campfire Long Rest leveling, Boss Relics, and resource attrition).

* **Alignment (Tertiary Stat Modifier Only):** Rolled per character as a lightweight sheet perk rather than a primary team-synergy system:
  * **Lawful:** +1 Saving Throws and tighter AI decision variance.
  * **Chaotic:** +1 Initiative and wider crit/damage variance.
  * **Good:** +10% healing received or +1 Death Saving Throws.
  * **Evil:** +1 bonus damage against targets under 50% HP.
  * **Neutral:** +1 AC or resistance to alignment curses/events.

---

## 3. Real-Time 2D-Plane 5e Combat & "Tabletop Brain" AI

### A. Initiative, 6-Second Round Timers & Spatial Movement

* **d20 Initiative Seeding:** At second 0, every unit rolls visible `d20 + DEX` (plus Feats/Background/Alignment bonuses). Higher rolls seed fuller starting **Action Timers** (acting first); low rolls start near empty—preserving tabletop variance where a Rogue can roll low and act late.
* **Live Action Timers:** Each unit runs an individual 3–6 second Action Timer (modified by DEX, *Haste*, *Slow*). When full, the unit rolls its local **Weighted Decision Table** for its 5e Action + Bonus Action.
* **Movement, Reach & Physical AoE:**
  * Melee fighters physically advance and body-block enemy frontliners; reach weapons poke behind tanks; archers and casters hold distance or kite.
  * Spells obey real physical distances (*Cure Wounds* requires moving to Touch range; *Healing Word* casts at range) and spatial AoE shapes (Cones, Lines, Circles) with friendly-fire risk on reckless casters.
* **Automated Reactions:** Every unit has **1 Reaction Charge** refreshing each round cycle (~6s). Triggers automatically based on battlefield state and AI weights: *Opportunity Attack* (enemy slips past melee reach), *Shield* (+5 AC flash on incoming hit), *Uncanny Dodge* (halve hit damage), *Counterspell* (interrupt nearby enemy wind-up).

### B. Weighted Local AI, Personality Flaws & Concentration

* **Weighted Decision Tables:** Every prepared spell, cantrip, weapon attack, and class feature has a dynamic priority weight adjusted by HP thresholds, range, Spell Slots, and Personality Quirks:
  * *Glory Hound:* Doubles high-damage/finisher weights; halves support/healing weights.
  * *Over-Preparer:* Prioritizes buffs/setup spells even when enemies are nearly dead.
  * *Trigger-Happy:* Burns highest-level spell slots immediately against weak foes.
  * *Self-Preservationist:* Prioritizes self-heals, Dodging, or defensive Reactions over allies.
  * *Protector:* Strongly boosts healing/peel weights when allies drop below 40% HP.
  * *Methodical:* Heavily penalizes casting a second Concentration spell while concentrating.
* **Strict 5e Concentration:** Casting a new Concentration spell immediately shatters active Concentration (e.g., Wizard breaks *Haste* to cast *Web*, inflicting Haste lethargy). Taking damage triggers a Constitution Saving Throw (`DC = max(10, floor(damage / 2))`).
* **Death Saving Throws & Anti-Yo-Yo Recovery:** Units at 0 HP collapse onto the dungeon floor and roll visible Death Saves on their timer cycles (3 successes = stabilize; 3 failures = permanent death unless revived via *Revivify* + 300gp Diamond or Temple Revival). Standing up from 0 HP skips their next Bonus Action and applies 1 *Wounded* stack (`-10%` Max HP until Long Rest).
* **Stalemate Failsafe:** At 75 seconds elapsed, trigger **Sudden Death Fatigue** (+25% global damage, -25% healing stacking every 10s) so fights never soft-lock.

### C. Cast Wind-Ups, DM Inspiration & Corner Dice Tray

* **0.6s Cast Wind-Ups:** Spells and major features display a glowing floor cast circle and a color-coded **Overhead Callout Bubble** (`CLERIC: SPIRITUAL WEAPON!`, Heal = emerald, Offense = crimson, Buff = gold, Control = violet) with a shrinking progress bar.
* **DM Inspiration Veto (1–3 Charges per Act):**
  * Click directly on a hero's active 0.6s cast callout bubble, press hero hotkey `1–4` during their wind-up, OR click the bottom **DM Inspiration** button (which pauses combat and highlights all active wind-ups to choose from).
  * Triggers a 0.4s golden freeze-frame, rolls a dramatic d20 in the **Corner Dice Tray**, cancels the queued action, and forces an immediate reroll on that hero's local AI table (excluding the vetoed choice if alternatives exist).
* **Selective Corner Dice Tray (Bottom-Left):** Translucent mini dice tray appearing cleanly for 1.5s strictly for **Opening Initiative**, **Death Saving Throws**, **Boss Saves**, and **DM Inspiration Vetoes**, then fading out cleanly.

---

## 4. Pragmatic D&D 5e Adaptation Guidelines

* **Keep & Spotlight:** d20 Initiative, Bounded Accuracy (no bloated thousands-of-HP scaling), AC & Saving Throws, Advantage/Disadvantage, Nat 20/Nat 1 drama, Action/Bonus/Reaction economy, Spell Slots, Concentration, Damage Types/Resistances/Immunities, Level 1–12 progression.
* **Adapt Heavily:**
  * Standardize in-combat spell durations to 1–3 cycles or End of Combat; convert long buffs (*Mage Armor*, *Aid*, *Goodberry*) into automatic post-Campfire passives.
  * Cap hard crowd control (*Hold Person*, *Hypnotic Pattern*) to 1–2 cycles or break-on-damage.
  * Keep non-combat utility spells (*Identify*, *Pass Without Trace*, *Knock*) off combat AI tables; convert into Map/Event/Shop perks.
  * Lock multi-choice spells (*Polymorph*, *Chromatic Orb*) to 1–2 crisp presets.
  * Balance Spell Slots for 2–4 intense fights per Campfire so Short-Rest and Long-Rest classes both shine.
* **Cut Outright:** Tile grids, Vancian verbal/somatic/material tracking (except 300gp Diamonds for *Revivify*), encumbrance, ammo, rations, lighting/darkvision math, grapple/shove sub-rules, DM-fiat illusions (*Minor Illusion*, *Wish*).

---

## 5. Enemy Archetypes, 3-Act High-Fantasy Bestiary & Boss Mechanics

### Enemy AI Archetypes

* **Frontline Bruisers:** March directly toward nearest hero and body-block.
* **Backline Snipers:** Hold max range on left edge; target lowest-AC hero or active concentrating casters.
* **Flankers / Divers:** Fast units or teleporters skirting outer lanes to assassinate backline healers/mages.
* **Support Shamans / Cultists:** Buff (*Bless*, *Shield of Faith*), heal, or summon behind bruisers.
* **Area Controllers:** Drop persistent hazard zones (*Web*, *Grease*, *Cloudkill*) or telegraphed AoEs.

### 3-Act Bestiary

* **Act 1 — The Shattered Borderlands (Lvls 1–4):** Goblin Bruisers, Goblin Archers, Goblin Shamans, Kobold Slingers, Dire Wolves, Bandit Cutthroats, Orc Raiders, Hobgoblin Soldiers.
  * *Elites:* Bugbear War-Chief (telegraphed cleave + minions), Owlbear Matriarch (frontline breaker), Hobgoblin Iron Shadow (teleporting backline diver).
  * *Act Bosses (1 per run, visible on Map):* Klarg the Siege-Lord, The Blighted Treant (roots + Vulnerable to Fire), Ogre Magi Warlock (backline dive + *Cone of Cold*).
* **Act 2 — The Sunken Catacombs (Lvls 5–8):** Skeleton Archers, Zombie Hulks, Ghasts (Paralysis touch), Cult Necromancers, Wraiths (non-magical resistance), Drow Skirmishers, Giant Web Spiders, Gargoyles.
  * *Elites:* Minotaur Skeleton & Bone Archers, Mind Flayer Arcanist (WIS-save Mind Blast cone), Vampire Spawn Twins (Radiant-halted regen).
  * *Act Bosses:* Arch-Necromancer Malakor, The Spectator Tyrant (random Eye Rays + Anti-Magic lane), Drider Matriarch (*Web* zones + poison volleys).
* **Act 3 — The Obsidian Spire (Lvls 9–12):** Cult Fanatics, Hell Hounds, Shield Guardians, Salamander Spearmen (Reach + fire aura), Shadow Assassins, Iron Golems (Magic Resistance), Red Dragon Wyrmlings.
  * *Elites:* Oathbreaker Death Knight (Hellfire Orb), Twin Fire Giants, Elder Beholder.
  * *Act Bosses:* Ignis Rex (Young Red Dragon — Fire Breath cones, Wing Attack knockback, magma pools), The Lich Sovereign (*Counterspell*, *Finger of Death*), Abyssal Balor Avatar (fire aura + whip pull).

### Boss Set-Piece Mechanics

* **Telegraphed AoEs (1.2s Wind-Up):** Pulsing red floor cones/lines/circles before impact.
* **Legendary Actions:** Dedicated timer bar firing extra off-cycle moves every 12–15s with gold callout banners.
* **Legendary Resistance (1–3 Shield Pips):** Visible pips under Boss HP bar converting failed hard-CC saves into successes.
* **Phase 2 Enrage (50% HP Notch):** Distinct mid-fight shift marked clearly on the Boss HP bar.

---

## 6. Roguelike Loop, Recruitment Office, Campfire, Loot & Meta-Progression

* **3-Act Branching Map (14 Nodes/Act):** Standard Combat, Elite Combat (guaranteed Magic Item), Treasure Chest, Optional Outpost/Town (parallel to Elites), Campfire, Dungeon Events (`?` with Background auto-passes and automated d20 skill checks), Guaranteed Mid-Act Waystation (Node 6), Guaranteed Pre-Boss Campfire (Node 13), Act Boss (Node 14).
* **Roster-Wide XP & Campfire Long Rests:** Every fight awards flat XP across all **4 Active + 2 Bench** heroes (5e exponential XP curve naturally accelerates cheap low-level recruits). Zero post-combat spell drafting. Banked levels cash in only on **Long Rest** (Campfires or paid Town Inns), granting **Level-Up Points** for Spells, Subclasses (Lvl 3), Features, ASIs/Feats (Lvls 4/8/12), and Prepared Spell pruning. **Short Rest + Camp Action** spends Hit Dice + 1 Camp Action (*Prune AI*, *Tactical Briefing*, or *Scout Ahead*).
* **Recruitment Office (Waystations & Outposts):** Mixed board of 4–5 procedurally rolled (`4d6 drop lowest`) Mercenary Contracts priced **strictly by Level and Guild Tier** (never stat roll quality) + 2–3 Guild Services (Training Manuals, Spell Tomes, AI Re-education, Consumables) + Paid Inn Long Rest + conditional Temple Revival. Supports Reroll, Pin/Lock, Early Guild Tier Upgrades (Tiers 1–5), 50% Gold Severance Refund with automatic zero-loss gear stripping, and **Guild Promotions** (hiring a duplicate upgrades Bronze → Silver → Gold, grants a free Feat, trims AI clutter, and triggers a 1-of-3 Magic Item Draft). Hiring with all 6 roster slots full prompts to dismiss 1 hero cleanly.
* **Background Passives:** *Noble* (cheaper rerolls/contracts), *Criminal* (+20% Gold, auto-disarm traps), *Sage* (free Campfire AI prune), *Soldier* (+2 Party Initiative), *Outlander* (+25% Hit Dice healing), *Acolyte* (half-price revivals + stronger heal-downed weights), *Charlatan* (reveals extra shop slot).
* **Equipment, Attunement & Consumables:** Weapon, Armor, **3 Attunement Slots**, **1–3 Tactical Directive Slots** (*Triage*, *Hold Focus*, *Boss Killer*)—proficiency-gated with clear warnings—plus a **4-Slot Consumable Belt** usable during Staging. Dead heroes return all gear to the Party Pack post-combat.
* **Act Completion Rewards:** 1-of-3 Party-Wide **Boss Relic Draft** (*Tome of the Tactician*, *Crown of the Guildmaster*, *Hourglass of Quickening*, *Cursed Idol of Slaughter*, *Aegis of the Archmage*, *Philosopher's Satchel*), Rare/Very Rare Magic Item chest, 30–45 Gold, free Full Long Rest, Guild Tier advancement, DM Inspiration refill, and Transition Waystation.
* **Horizontal Meta-Progression:** Guild Renown unlocks remaining Classes/Subclasses, Magic Items, Boss Relics, Tavern Perks, Adventure Modules, Bestiary entries, and stackable **DM Challenge Tiers (Ascension 1–10)**. Zero vertical stat creep.
