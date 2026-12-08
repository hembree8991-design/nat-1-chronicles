# Nat 1 Chronicles — Game Design Document (v2.1)

> **Note:** Part 1 below is the authoritative v2.1 core design. Where the v2.0 Appendix differs (e.g., low-poly 3D miniatures vs. HD-2D pixel-art sprites, title placeholder, DM Inspiration UX & Corner Dice Tray, Alignment rules, and Sudden Death Fatigue), **v2.1 overrides the v2.0 Appendix**.

---

## Part 1 — Finalized Core Design (v2.1, Authoritative)

### 1. CORE CONCEPT & AESTHETIC
- Title Placeholder: "Nat 1 Chronicles" (configurable in one constant).
- Aesthetic: Strictly HD-2D Retro (16-bit Final Fantasy-inspired pixel-art sprites standing upright inside a real-time 3D lit Three.js dungeon diorama with warm flickering torchlight, real cast shadows, atmospheric dust/embers, subtle spell bloom, and a fixed low-angle side camera ~28 deg pitch).
- Dual UI Theme:
  - Combat HUD & Top Bar: Classic retro navy-blue (#0d152a at 92% opacity) with crisp 2px pixel-beveled gold/ivory borders (#d8b46a / #f7efd8) and pixelated rendering.
  - Non-Combat Sheets, Shops, Events & Map: Aged tabletop parchment (#efe2c4) with sepia ink (#241911), wax seals for rarity/tier, gold highlights for 16+ stats, crimson highlights for <=8 stats.
  - Typography: Pixel-fantasy serif for Screen Titles/Act Banners/Boss Names; crisp high-contrast pixel/monospace sans-serif for all numbers (HP, AC, Gold, d20 rolls, Spell Slots, Timers).
- Zero Generative AI: All character decision-making runs 100% locally offline via deterministic 5e rule checks and weighted probability tables. Zero LLMs, zero external API calls.

### 2. REAL-TIME 2D-PLANE 5e COMBAT & AI
- Pre-Fight Staging: Free 2D drag-and-drop placement on the right half of the arena; enemies staged on the left. Shows translucent ground reach/range rings while dragging (Melee amber, Touch green, Ranged/Spell cyan) and dotted Enemy Initial Target Intent Tethers on enemy hover.
- Real-Time Execution: Visible d20 + DEX Initiative seeds starting Action Timers (~3-6s cycles). Characters physically move, body-block frontlines, respect weapon reach vs spell range, cast real spatial AoEs (Cones, Lines, Circles with friendly-fire risk on reckless casters), and spend 1 Reaction Charge per cycle (Opportunity Attack, Shield, Uncanny Dodge, Counterspell).
- Weighted "Tabletop Brain" AI: Local weighted decision tables skewed by Personality Traits/Flaws (Glory Hound, Over-Preparer, Trigger-Happy, Self-Preservationist, Protector, Methodical). Strict 5e Concentration tracking (casting a second Concentration spell breaks the first). Visible Death Saving Throws (3 fails = permanent run death unless Revivify + 300gp Diamond or Temple Revival; standing up from 0 HP adds 1 Wounded stack [-10% Max HP until Long Rest] and skips next Bonus Action).
- Combat Stalemate Failsafe: If any fight exceeds 75 seconds, trigger "Sudden Death Fatigue" (+25% global damage, -25% healing stacking every 10s).
- Alignment (Tertiary Rolled Stat Modifier Only): Lawful (+1 Saves, tighter AI variance), Chaotic (+1 Initiative, wider crit variance), Good (+10% healing received or +1 Death Saves), Evil (+1 damage vs targets under 50% HP), Neutral (+1 AC or curse resistance).
- DM Inspiration (100% Hands-Off Automatic Safety Net): Active combat is **100% hands-off** — zero mid-fight clicking on sprites, overhead bubbles, or action buttons. Players carry 1–3 Inspiration pips per Act (`refilled at Campfire Tactical Briefing`), and when a hero is about to make a catastrophic blunder (ignoring a downed/critical ally while holding an affordable heal, dropping active *Haste* Concentration, or blasting allies with friendly-fire *Fireball*), a pip automatically fires to force a local AI reroll with a gold `AUTO-INSPIRATION!` callout and Corner Dice Tray d20 roll.

### 3. PROGRESSION, BLESSINGS, CAMPFIRES, RECRUITMENT & REWARDS (FULL 3-ACT SCOPE)
- 3-Act Branching Map (Party Levels 1-12):
  - **Act 1 Demo (The Shattered Borderlands, 9 Ranks, Lvls 1-4):** Opens with 2 gentle starter fights (Rank 1 `Borderland Scouts`, Rank 2 `Goblin Ambush`), branches across Standard Combat, Elite Packs (`Goblin Warband`, `Dire Wolf Pack`), Outpost Waystations, and 6 Act 1 `?` Events with D&D ability/background checks, guarantees **exact 2 Campfire Ranks across every branch** (Rank 4 mid-act and Rank 8 pre-boss), and culminates at Rank 9 in the **Act 1 Boss: Bugbear War-Chief**.
  - Act 2 (Sunken Catacombs, Lvls 5-8): Skeletons, Zombies, Ghasts, Necromancers, Wraiths, Drow, Web Spiders | Elites: Minotaur Skeleton, Mind Flayer Arcanist, Vampire Spawn Twins | Bosses: Arch-Necromancer Malakor, Spectator Tyrant, Drider Matriarch.
  - Act 3 (Obsidian Spire, Lvls 9-12): Cult Fanatics, Hell Hounds, Shield Guardians, Salamanders, Shadow Assassins, Iron Golems, Wyrmlings | Elites: Oathbreaker Death Knight, Twin Fire Giants, Elder Beholder | Bosses: Ignis Rex (Young Red Dragon), Lich Sovereign, Abyssal Balor Avatar.
  - Boss Mechanics: 1.2s red floor AoE telegraphs, off-cycle Legendary Actions (12-15s timer), visible Legendary Resistance shield pips (1-3), Phase 2 shift at 50% HP.
- **Patron Blessings (Run Start & Post-Act):** Selectable godly/patron D&D boons offered after Tavern Draft (`Start of Run`) and after defeating each Act Boss (`Post-Act Victory`). Six distinct Blessings (`Shadow`, `Mercy`, `War`, `Arcane`, `Iron Bulwark`, `Fortune`) are wired directly into `src/sim/` and displayed on the persistent Top Bar and Character Sheet:
  - *Blessing of Shadow:* `+3` piercing/skirmisher damage, expanded `19–20` crit range on skirmishers/ranged attacks, and `+2` Initiative.
  - *Blessing of Mercy:* `+30%` healing output and the first downed revival each fight ignores Wounded penalties and Bonus Action skips.
  - *Blessing of War:* `+1` weapon attack rolls, `+2` melee damage, and `+1` AC for frontline heroes.
  - *Blessing of Arcane Insight:* `+2` Spell Attack & Save DC, and `+3` bonus spell damage.
  - *Blessing of the Iron Bulwark:* `+15%` Hero Max HP and `+1` to all Saving Throws.
  - *Blessing of Fortune:* `+25%` Gold from encounters and once per fight automatically rerolls a Nat 1 attack roll.
- **Roster-Wide XP & Campfire Level-Up Hub (Exact 2 Campfires Per Act; No Guild Promotions):** Duplicate-archetype "Guild Promotions" have been removed completely. All leveling up, Ability Score Increases (`+2` stat), Camp Feats (`Tough`, `Alert`, `War Caster`), Prepared Spell / AI Pruning, and Long Rest recovery happen exclusively at **Campfires**. Every branching route through Act 1 passes through **exact 2 guaranteed Campfire ranks** (Rank 4 mid-act and Rank 8 pre-boss), ensuring path equity. Each Campfire also grants 1 Camp Action (`Sharpen Blades`, `Tactical Briefing`, or `Forage & Brew`).
- **Outpost Waystation (Recruitment & Field Services):** 4-5 procedurally rolled 4d6 Mercenary Contracts priced strictly by Level and Guild Tier (hiring enters Active/Bench roster directly with zero duplicate-class promotions) + Field Medic Patch-Up (`+50%` HP), Gear/Consumables, Reroll, Pin/Lock, Guild Tier Upgrades (Tiers 1-5), and `50%` Gold Severance Refund with automatic zero-loss gear stripping.
- Equipment & Consumables: Weapon, Armor, 3 Attunement slots (proficiency-gated with clear warnings), plus a 4-slot Party Consumable Belt usable during Staging. Dead heroes automatically return all gear to the Party Pack post-combat.
- Horizontal Meta-Progression: Guild Renown unlocks Classes/Subclasses, Magic Items, Boss Relics, Tavern Perks, Adventure Modules, Bestiary entries, and DM Challenge Tiers (Ascension 1-10). Zero permanent vertical stat creep.

---

## Implementation Decisions (v2.1)

- **Alignment Mechanics:** Each hero carries a `LawAxis` (`lawful | neutral | chaotic`) and `MoralAxis` (`good | neutral | evil`).
  - *Lawful:* `+1` to all Saving Throws; tighter AI noise range (`0.85–1.15`).
  - *Chaotic:* `+1` Initiative; wider AI noise range (`0.60–1.40`); Nat 20 crits deal `+1d6` bonus damage; Nat 1 attack fumbles forfeit the unit's Reaction for the cycle.
  - *Good:* `+10%` healing received (rounded up).
  - *Evil:* `+1` bonus damage against targets at `<= 50% HP`.
  - *Neutral:* `+1 AC` (applied once even for True Neutral).
  - Sandbox Heroes: Bram (*Lawful Good*), Sister Hilde (*Neutral Good*), Vex (*Chaotic Neutral*), Ozric (*Chaotic Evil*). Enemies use `alignment: null`.
- **AI Blunder Detection:** The simulation emits `AI_BLUNDER` events with severity `1–4` whenever a hero:
  1. Chooses a non-healing action while having an affordable heal and an ally is downed (severity `3`) or `< 25% HP` (severity `2`),
  2. Breaks their own active Concentration by casting another Concentration spell (`Haste` drop severity `3`, others severity `1`), or
  3. Hits allies with friendly-fire *Fireball* (severity `2`, `+2` if an ally is downed).
- **App Router Split:** Screens map cleanly to `ScreenId` (`MAIN_MENU`, `TAVERN_DRAFT`, `BLESSING_SELECT`, `ACT_MAP`, `STAGING`, `COMBAT`, `POST_COMBAT`, `RECRUITMENT`, `CAMPFIRE`, `EVENT`, `RELIC_DRAFT`, `GUILD_HUB`, `BESTIARY`, `RUN_SUMMARY`) and `OverlayId` (`ROSTER_DRAWER`, `PAUSE_MODAL`, `SETTINGS_MODAL`).
- **Offline Typography, Custom Fantasy Art & Title Audio:** Zero external font CDNs; title display uses `'Palatino Linotype', 'Book Antiqua', Georgia, serif` (small-caps, hard shadow) and numeric/HUD elements use `Consolas, 'Cascadia Mono', 'Courier New', monospace`. Custom HD-2D fantasy scene and event illustrations live under `public/assets/art/` (relative `./assets/art/...` URLs for GitHub Pages) framing Title, Blessings Shrine, Act 1 Parchment Map, Campfire, Boss Banner, and all 6 `?` Events. Main Menu plays the looping title theme `public/assets/audio/music/title theme/first_light_particles.wav` via `WebAudioManager` with graceful fallbacks for unloaded tracks.
- **Difficulty Modes (Persisted in Active `RunState` & Settings; Defaults to `Story`):** Selectable from New Run / Tavern Draft (`TAVERN_DRAFT`) and Settings (`SETTINGS_MODAL` → Gameplay) via `src/sim/difficulty.ts`:
  - **Story (Default):** `0.70x` enemy HP, `0.65x` enemy damage, `-2` enemy attack/DC penalty, `1.15x` slower enemy action timers, `+20%` hero HP cushion, and `1.25x` Gold/XP gain (tuned for `~90–95%+` Wave 1 win rate and smooth Act 1 Boss playthrough).
  - **Normal:** `1.00x` enemy HP, `1.00x` enemy damage, `+0` attack/DC mod, `1.00x` enemy action timers, `1.00x` hero HP, and standard Gold/XP (`1.00x`).
  - **Hard:** `1.25x` enemy HP, `1.20x` enemy damage, `+1` enemy attack/DC bonus, `0.90x` faster enemy action timers, `1.00x` hero HP, and `1.20x` Gold gain (`1.00x` XP).
  - **Hell:** `1.50x` enemy HP, `1.40x` enemy damage, `+2` enemy attack/DC bonus, `0.80x` faster enemy action timers, `1.00x` hero HP, and `1.35x` Gold gain (`1.00x` XP).
- **Wave 1 Opener (`wave1` — Borderland Scouts):** New Runs from Tavern Draft open on Wave 1 against 3 light enemies — 2× `Goblin Scout` (`11` base HP, `AC 12`, `+3` to hit, `1d4+1` piercing) and 1× `Goblin Slinger` (`9` base HP, `AC 11`, `+3` to hit, `1d4+1` bludgeoning) — staged with clean spacing (`x: -16, y: ±10` and `x: -34, y: 0`) so fresh Level 1 parties reliably clear Wave 1 on Story mode while feeling clear escalation on Hard and Hell.
- **Act 1 `?` Events (`src/data/events.ts`, `src/sim/eventResolver.ts`):** Six illustrated events (`The Trapped Border Vault`, `Shrine of the Weeping Knight`, `The Wounded Guild Courier`, `Goblin Bone-Dice Den`, `The Moonlit Wayfarer Forge`, `The Cursed Runestone Obelisk`) supporting party-best d20 ability/proficiency checks and Background auto-passes (`Criminal`, `Acolyte`, `Sage`, `Noble`, `Soldier`, `Outlander`).

---

## Appendix — v2.0 Detailed Specification

## 1. High-Level Concept & Core Hook

A roguelike autobattler built on adapted **Dungeons & Dragons 5th Edition** rules, combining four core pillars:

1. **Classic Retro RPG Presentation:** Side-by-side party combat (4 heroes on the right, enemies on the left) with crisp retro HUD panels (HP, AC, Spell Slots, Concentration, Death Saves) and visible tabletop math.
2. **Real-Time 2D-Plane Clash (*Slotbound*-Style Combat):** Free pre-fight 2D unit placement, physical body-blocking, weapon reach vs. spell range, and live simultaneous brawling (using *only* this combat style—no slot machine UI or slot-based recruitment).
3. **Autonomous "Tabletop Brain" AI:** Once combat begins, the player cannot manually input commands. Characters act autonomously from **Weighted 5e Decision Tables** skewed by Personality Traits and Flaws—creating tense, hilarious emergent moments (e.g., a Cleric casting *Spiritual Weapon* while the Fighter is dying at 2 HP).
4. **Strategic Drafting, Pivoting & Attrition:** Inspired by *Storybook Brawl* (reading power spikes, banking gold, pivoting into high-roll recruits) and *Slay the Spire* (3-Act branching dungeon map, Campfire checkpoints, Boss Relics, and resource attrition).

---

## 2. Combat Engine Specification (Real-Time 2D-Plane 5e Clash)

### A. Pre-Fight Staging Phase

* **Free 2D Placement:** Drag and drop your 4 active heroes anywhere on the right half of a flat 2D battle arena facing enemies staged on the left.
* **Spatial Tactics:** Positioning directly controls tank interception, lane coverage, body-blocking against enemy divers, and melee/reach/ranged spacing.
* **Bench, Consumables & Gear Prep:** Swap heroes in/out of the 2-slot Camp Bench, equip/trade Magic Items, drink pre-combat Potions, and inspect enemy silhouettes (or full enemy rosters/weights depending on party **Perception**) before pressing **Roll Initiative**.

### B. Live 6-Second Round Timers & d20 Initiative

* **d20 Initiative Seeding:** At second 0, every unit rolls visible `d20 + DEX` (plus Feats/Background bonuses). High rolls start with an almost-full **Action Timer** (acting immediately); low rolls start near empty—preserving tabletop variance where a high-DEX Rogue can roll a 2 and act late.
* **Action Timer Cycles:** Each unit operates on an individual live Action Timer (~3–6 seconds, modified by Dexterity, *Haste*, or *Slow*). When full, the unit executes a turn using its 5e **Action** and **Bonus Action**.
* **Movement, Reach & Physical AoE:**
  * Melee fighters march to close distance and physically block advancing enemies; polearm/reach fighters strike behind tanks; ranged archers and casters hold distance or kite.
  * Spells and attacks use true physical ranges (*Cure Wounds* requires moving into Touch range; *Healing Word* casts at 60 ft) and real spatial AoE geometry (Cones, Lines, Circles) with friendly-fire risk on reckless casters.
* **Automated Reactions:** Each unit holds **1 Reaction Charge** that refreshes every round cycle (~6 seconds). Reactions trigger automatically based on battlefield events and AI weights (*Opportunity Attack* when an enemy slips past a frontline tank, *Shield*, *Uncanny Dodge*, *Counterspell*).

### C. "Tabletop Brain" Weighted AI System

* **Weighted Decision Tables:** Every prepared spell, cantrip, weapon attack, and class feature carries a dynamic priority weight. On each Action Timer cycle, the AI rolls probabilistically against its weights—never guaranteeing optimal play.
* **Personality Traits & Flaws:** Every character spawns with quirks that skew weights:
  * *Glory Hound:* Doubles weight of high-damage attacks/finishers; halves support/healing weights.
  * *Over-Preparer:* Prioritizes buffs and setup spells even late in a fight.
  * *Trigger-Happy:* Burns highest-level spell slots on Turn 1 against weak targets.
  * *Self-Preservationist:* Prioritizes self-heals, Dodging, or defensive Reactions over helping allies.
  * *Protector:* Strongly boosts healing/peel weights when allies drop below 40% HP.
  * *Methodical:* Heavily penalizes breaking active Concentration.
* **Concentration Disasters:** Strict 5e Concentration tracking—casting a second Concentration spell immediately drops the first (e.g., Wizard casts *Haste* on Fighter, then rolls *Web* next cycle, inflicting Haste lethargy).
* **Death Saving Throws & Defeat:** Units hitting 0 HP drop and roll visible Death Saves on their timer cycles. Three failures mean permanent death for the run unless revived via *Revivify* (+ 300gp Diamond) or a Temple node. If all 4 active heroes fall to 0 HP simultaneously, the party wipes and the run ends.

### D. Combat Readability & Player Interaction

* **Spell Cast Wind-Ups (0.5–0.8s):** Spells and major features trigger a brief glowing cast bar and an **overhead callout bubble** (e.g., `CLERIC: SPIRITUAL WEAPON!`, `PALADIN: SMITE LVL 2!`, `NAT 20!`) with clear audio/visual cues so bad AI decisions are immediately legible.
* **DM Inspiration (Sole Mid-Combat Control):** Players hold 1–3 Inspiration charges per Act. Triggering DM Inspiration during a hero's cast wind-up briefly freezes combat and forces that hero to **reroll their AI decision** (vetoing a disaster without letting the player manually pick the spell).
* **Controls & HUD:**
  * Speed toggles: `0.5x / 1x / 2x` plus `Spacebar` tactical pause (for inspecting buffs, Concentration, and the combat log).
  * Floating combat text (`HIT`, `MISS`, `CRIT!`, `SAVED!`, damage numbers) over sprites.
  * Classic retro bottom-screen Party HUD showing HP, AC, Spell Slots by level, Action Timer gauge, active Concentration icon, and Death Save markers.
  * Collapsible detailed d20 Combat Log showing exact roll breakdowns (`14 + 5 = 19 vs AC 18`).

---

## 3. D&D 5e Adaptation Guidelines (Spirit Over 1-to-1 Simulation)

* **Keep & Spotlight:** d20 Initiative, Bounded Accuracy, AC & Saving Throws, Advantage/Disadvantage, Nat 20/Nat 1 drama, Action/Bonus/Reaction economy, Spell Slots, Concentration, Damage Types/Resistances/Immunities, and Level 1–12 Tier 1–3 progression.
* **Adapt Heavily:** Short standardized spell durations; long-duration buffs converted to Campfire passives; hard CC capped to 1–2 cycles; non-combat utility spells converted to passive Map/Event/Economy perks; multi-choice spells locked into crisp presets; 2–4 dangerous fights per Campfire; Anti-Yo-Yo Healing (`Wounded` stacks + skipped Bonus Action).
* **Cut Outright:** Grid tiles, Vancian component juggling (except 300gp Diamonds), encumbrance, ammo, rations, lighting/darkvision math, grapple/shove sub-rules, and DM-fiat illusions.

---

## 4. Enemy Roster, Tactical Archetypes & 3-Act Boss Design

### A. Enemy Tactical AI Archetypes

* **Frontline Bruisers**, **Backline Snipers**, **Flankers / Divers**, **Support Shamans / Cultists**, and **Area Controllers & Hazards**.

### B. 3-Act High-Fantasy Bestiary

| Act & Theme | Party Levels | Standard Encounter Pool | Elite Encounters (Guaranteed Magic Item) | Act Boss Pool (1 Selected Per Run, Visible on Map) |
| --- | --- | --- | --- | --- |
| **Act 1: The Shattered Borderlands** | Levels 1–4 | Goblin Bruisers, Goblin Archers, Goblin Shamans, Kobold Slingers, Dire Wolves, Bandit Cutthroats, Orc Raiders, Hobgoblin Soldiers | **Bugbear War-Chief**, **Owlbear Matriarch**, **Hobgoblin Iron Shadow** | **Klarg the Siege-Lord**, **The Blighted Treant**, **Ogre Magi Warlock** |
| **Act 2: The Sunken Catacombs** | Levels 5–8 | Skeleton Archers, Zombie Hulks, Ghasts, Cult Necromancers, Wraiths, Drow Skirmishers, Giant Web Spiders, Gargoyles | **Minotaur Skeleton & Bone Archers**, **Mind Flayer Arcanist**, **Vampire Spawn Twins** | **Arch-Necromancer Malakor**, **The Spectator Tyrant**, **Drider Matriarch** |
| **Act 3: The Obsidian Spire** | Levels 9–12 | Cult Fanatics, Hell Hounds, Shield Guardians, Salamander Spearmen, Shadow Assassins, Iron Golems, Red Dragon Wyrmlings | **Oathbreaker Death Knight**, **Twin Fire Giants**, **Elder Beholder** | **Ignis Rex, Young Red Dragon**, **The Lich Sovereign**, **Abyssal Balor Avatar** |

### C. Boss Mechanics

* **Telegraphed Signature Abilities (1.2s Wind-Up)**, **Legendary Actions (12–15s off-cycle)**, **Legendary Resistance (1–3 charges)**, and **Phase 2 Enrage (50% HP)**.

---

## 5–8. Progression, Economy, Recruitment & Meta-Progression

Detailed in Part 1 above and delivered across Milestones 2–4 in `docs/ROADMAP.md`.
