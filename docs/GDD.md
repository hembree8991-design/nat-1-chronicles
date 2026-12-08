# Nat 1 Chronicles — Game Design Document (GDD)

## 1. Core Identity & Combat Pillar
- **Genre:** HD-2D Tabletop D&D 5e Party Autobattler & Roguelike Campaign.
- **100% Hands-Off Active Combat:** Once initiative is rolled, heroes act autonomously using authentic 5e rules, traits, alignments, and optional AI Tactical Bias (*Aggressive / Balanced / Protective*). Players never click mid-fight sprites, bubbles, or legendary actions—the automatic DM Inspiration Safety Net vetoes catastrophic AI blunders on its own.
- **Tactical Mastery Lives Between Fights:** Party formation, gear & proficiency optimization, consumable staging, Interactive Level-Up Folios, Godly Boons & Sacrificial Dark-God Pacts, and route selection across Acts 1–3 and the Endless Wave Simulator.

---

## 2. Campaign Structure & Level 3 → 12 Progression
- **Run Start (`MAIN_MENU` → `GOD_BLESSING` → `ACT_MAP`):**
  - Clicking **Start Adventure** assembles the signature **Level 3** starter party (Fighter, Cleric, Rogue, Wizard) with `4d6 drop lowest` stats, Alignment modifiers, Backgrounds, Traits/Flaws, and a procedurally rolled Level 3 subclass.
  - Immediately presents the **God / Patron Visitation** (`GOD_BLESSING`) offering 3 Boons (guaranteed at least 1 Rule-Bending Godly Boon + 1 Sacrificial Dark-God Pact), then enters `ACT_MAP`.
  - Before the first combat, each starter hero gets a **one-time free Subclass Swap** on their parchment sheet (`[I] Roster & Items`).
- **3 Acts × 3 Unified Camp/Town Hubs = Levels 3 → 12:**
  - **Act 1:** *The Shattered Borderlands* (Lvl 3 → 6; Opener I/II, Standard, Elite, Boss: *Bugbear War-Chief*).
  - **Act 2:** *The Sunken Catacombs* (Lvl 6 → 9; Standard, Elite, Boss: *Ossuary Dread-Chief*).
  - **Act 3:** *The Obsidian Spire* (Lvl 9 → 12; Standard, Elite, Boss: *Obsidian Arch-Warlord*).
  - Ranks **3, 6, and 9** of every Act are guaranteed unified **Camp / Town Waystations** in lockstep across all lanes (9 stops total; zero standalone Outpost nodes and zero duplicate Guild Promotions).
  - Active heroes earn **+1 guaranteed Level** per Rest/Town stop (`3 → 6 → 9 → 12`). Bench heroes receive **80% passive XP catch-up**. Town Tavern recruits roll at the **current party level** across all 12 classes, priced strictly by Level.
  - **Stepped Encounter Tiers** (`OPENER`, `STANDARD`, `ELITE`, `BOSS`) scale per Act and multiply cleanly with `Story`, `Normal`, `Hard`, and `Hell` difficulty modifiers.

---

## 3. Unified Camp / Town Waystation
1. **Long Rest & Interactive Level-Up Folio:**
   - Restores 100% HP, clears all `Wounded` stacks, refreshes spell slots, and unlocks glowing gold **Level Up** wax seals.
   - Opens the **Tabletop Parchment Level-Up Folio**: automatic Hit Die HP + proficiency/feature unlocks (`+3` at L5, `+4` at L9, *Extra Attack*, *Uncanny Dodge*), **Interactive ASI/Feat Draft** (Levels 4, 6 Fighter, 8, 12: `+2` one stat, `+1/+1` split, or `1 of 3` drafted Feats from the 10-Feat catalog), **3-Card Spellbook Scroll Draft** (+ unprepare 1 older spell), and 1-click **AI Tactical Bias** (*Aggressive / Balanced / Protective*).
2. **Town Tavern (Recruitment & Bench):**
   - 4–5 candidates across all 12 classes rolled at current party level, priced strictly by Level; 4 Active + 2 Bench slots; dismissal refunds 50% Gold with zero-loss gear return to the shared Party Pack.
3. **Town Outfitter & Armory:**
   - Stocks `+1/+2` simple & martial weapons, shields, Light/Medium/Heavy armor upgrades, arcane foci, magic trinkets, and consumables.
   - **Proficiency Enforcement:** Proficient gear adds Proficiency Bonus and shows an emerald/gold badge; non-proficient weapons lose Proficiency Bonus; non-proficient armor imposes Disadvantage on STR/DEX rolls and blocks spellcasting.

---

## 4. All 12 D&D 5e Classes, 10 Feats & Full Spell Catalog
- **12 Classes + Level 3 Subclasses & Fighting Skills:** Barbarian, Bard, Cleric (4 domains), Druid, Fighter (Fighting Styles + Battle Master Maneuvers), Monk (Ki), Paladin (Lay on Hands + Divine Smite), Ranger (Hunter's Mark + Fighting Style), Rogue (2d6–6d6 Sneak Attack + Uncanny Dodge), Sorcerer (Metamagic), Warlock (Pact Magic + Invocations), Wizard (Evocation/Abjuration/Illusion).
- **10 D&D Feats:** *Great Weapon Master*, *Sharpshooter*, *War Caster*, *Tough*, *Sentinel*, *Alert*, *Resilient*, *Lucky*, *Spell Sniper*, *Heavy Armor Master*.
- **Full Cantrip & Level 1–6 Spell Catalog:** 9 scaling Cantrips + full Level 1–6 spells (*Bless*, *Shield*, *Magic Missile*, *Guiding Bolt*, *Entangle*, *Hex*, *Hunter's Mark*, *Spiritual Weapon*, *Web*, *Misty Step*, *Hold Person*, *Moonbeam*, *Shatter*, *Fireball*, *Haste*, *Counterspell*, *Spirit Guardians*, *Revivify*, *Hypnotic Pattern*, *Banishment*, *Greater Invisibility*, *Wall of Fire*, *Cone of Cold*, *Hold Monster*, *Mass Cure Wounds*, *Chain Lightning*, *Heal*).
- **12 Damage Types & Real Status Conditions:** `Slashing`, `Piercing`, `Bludgeoning`, `Fire`, `Cold`, `Lightning`, `Acid`, `Poison`, `Necrotic`, `Radiant`, `Psychic`, `Force`, with resistances/immunities/vulnerabilities and `Burning`, `Poisoned`, `Frightened`, `Prone`, `Restrained`, `Stunned`, `Wounded`.

---

## 5. Rule-Bending Godly Boons & Sacrificial Dark-God Pacts
- **11 Standard Rule-Bending Boons:** *Tymora's Wild Re-Roll*, *Beshaba's Loaded Dice*, *Oghma's Forbidden Grimoire*, *Talona's Virulent Plague*, *Kossuth's Pyrebrand*, *Umberlee's Crashing Tide*, *Myrkul's Death Harvest*, *Mask's Shadow Twin*, *Helm's Bastion Tether*, *Tempus's Bloodrush*, *Mystra's Spell-Echo*.
- **6 Sacrificial Dark-God Pacts (`sacrificial: true`):** *Bhaal's Crimson Tithe*, *Loviatar's Agony Pact*, *Vecna's Severed Eye*, *Asmodeus's Infernal Ledger*, *Ilmater's Martyrdom*, *Cyric's Fractured Mind*.

---

## 6. Endless Wave Simulator Mode
- Unlocked upon defeating the Act 3 Boss at Level 12 (continuing with your victorious party) AND directly selectable from the Main Menu with a fresh Level 12 drafted party.
- Escalates infinitely (`Wave 1, 2, 3...`), scaling enemy HP `+12%` and damage `+8%` per wave, with an **Elite Wave every 3 waves**, a **Boss + Arena Hazard Modifier every 5 waves**, a **Between-Wave Caravan Pit Stop every 3 waves** (+35% HP heal, traveling merchant, Endless Boon draft), and persistent **Highest Wave Reached** tracking.
