# Nat 1 Chronicles — Development Roadmap

## Milestone 1: Combat Sandbox Vertical Slice *(Done)*
- [x] TypeScript + Vite + Three.js project with strict headless sim/render separation (`tsconfig.sim.json`)
- [x] Headless 5e simulation (`src/sim/`): seeded dice/RNG, bounded accuracy, Action/Bonus/Reaction economy, Spell Slots, Concentration & Haste lethargy, Death Saves & anti-yo-yo Wounded stacks
- [x] Real-time 2D-plane arena physics: edge-to-edge reach/range, circle separation & physical body-blocking, Zones of Control, Opportunity Attacks
- [x] Weighted "Tabletop Brain" AI + Personality Traits/Flaws (*Stalwart*, *Glory Hound*, *Opportunist*, *Trigger-Happy*)
- [x] 4 Level 3 Heroes: Fighter (*Bram*), Cleric (*Sister Hilde*), Rogue (*Vex*), Wizard (*Ozric*)
- [x] Standard Skirmish (Goblin Warband) & Mini-Boss Test (Bugbear War-Chief + 2 Dire Wolves)
- [x] Automated headless smoke test (`scripts/simSmoke.ts`), typecheck, and production build

## Milestone 1.5: HD-2D Retro Upgrade & Global App Shell *(Done)*
- [x] Sync `docs/GDD.md`, `docs/UI_SPEC.md`, `docs/ROADMAP.md`, and `implementation_plan.md`
- [x] Sim upgrades: Alignment modifiers, `AI_BLUNDER` detection, `SUDDEN_DEATH` 75s stalemate fatigue, `BattleStatsTracker`, `previewActionOdds`, `predictInitialTarget`, formation presets, keyword glossary
- [x] Core app infrastructure: `AppStateMachine` (14-screen router), `SaveManager` (`localStorage`), `WebAudioManager` (procedural retro SFX + fire ambient), centralized hotkey router, global keyword tooltips, toast system
- [x] Dual UI CSS theme: Retro Navy (`#0d152a` + gold/ivory pixel bevel) & Tabletop Parchment (`#efe2c4` + sepia ink + wax seals) + live `--ui-scale`
- [x] HD-2D Retro renderer: procedural pixel-art sprite sheets (`spriteFactory.ts`), `UnitView` with real cast shadows + ground class ring + spinning/shattering Concentration halo + Reaction diamond pip, `arenaDiorama`, `courtyardDiorama`, dust/ember particles, UnrealBloomPass
- [x] Global shell & upgraded Combat Sandbox screens: `MAIN_MENU`, `STAGING` (formations, reach/touch/range rings, intent tethers, hero AI odds, bench drawer), `COMBAT` (boss strip w/ 50% notch, corner pixel Dice Tray, clickable wind-up bubbles + 1-4 hotkeys + ARMED Inspiration, `All/Rolls/AI` log filters), `POST_COMBAT` (Battle Stats table + Worst AI Blunder), `PAUSE_MODAL`, `SETTINGS_MODAL`, and milestone placeholders
- [x] Verify typecheck, determinism & smoke tests, Vite build, and Browser QA

## Milestone 2: Character Sheet, Loot, Recruitment & Tavern Draft *(Done)*
- [x] Main title theme (`public/assets/audio/music/title theme/first_light_particles.wav`) wired into `WebAudioManager` (`playMusic('title')`), looping on Main Menu, respecting Master/Music volume & Mute, graceful fallbacks for unloaded tracks
- [x] Procedural `4d6 drop lowest` Adventurer Generator (`src/sim/characterGen.ts`): Races, Core 4 Classes (+ future class hooks), Backgrounds + perks, Proficiencies, Personality Traits/Flaws, Alignments, 3-segment Behavior Tendency Bar, and live AI odds
- [x] Races (`src/data/races.ts`), Backgrounds (`src/data/backgrounds.ts`), and full Magic Items & Consumables catalog (`src/data/items.ts`) with Common/Uncommon/Rare/Cursed items
- [x] Roster & Economy (`src/sim/economy.ts`): 4 Active + 2 Bench slots, pre-fight Bench swapping, Weapon/Armor/3 Attunement slots + shared Party Pack, proficiency warnings, zero-loss gear return on dismissal or combat death, 4-slot Consumable Belt usable in Staging
- [x] HD-2D Tavern & Guild Waystation dioramas (`src/render/dioramas/tavernDiorama.ts`, `waystationDiorama.ts`)
- [x] `TAVERN_DRAFT` screen: 6 Level 1 candidates, sprite spotlight & flourish on hover, Lock/Pin toggles, Rerolls, 4 Party slots, Embark flow
- [x] `RECRUITMENT` screen: 4–5 contracts priced strictly by Level & Guild Tier, Field Medic & Guild Services, Pin/Reroll, Guild Tier upgrades, 50% Severance Refund, and full-roster dismiss prompt *(duplicate-class Guild Promotions removed in Act 1 Demo; all leveling moved to Campfires)*
- [x] `ROSTER_DRAWER` (`I` overlay): aged parchment two-pane character sheet & equipment/pack manager with Active Blessings, XP/Campfire Feats, live Behavior Bar & Hover Dossiers
- [x] Verify `tsc --noEmit`, `simtest`, Vite build, and Browser QA with zero console errors

## Milestone 3: Complete Playable Act 1 Demo — Blessings, Branching Map, Events, Campfire Level-Up Hub & Boss *(Done)*
- [x] Remove duplicate-archetype Guild Promotions completely; make **Campfires** the sole Level-Up Hub (`CAMPFIRE` screen with Long Rest XP cash-in, Level-Up Points for `+2` Ability Scores & Campfire Feats, Prepared Spell / AI Pruning with live Behavior Bar preview, and Camp Actions)
- [x] Guarantee **exact 2 Campfire ranks across every branch** of Act 1 (Rank 4 mid-act & Rank 8 pre-boss, verified by `verifyAct1CampfireInvariant`)
- [x] **Patron Blessings System** (`BLESSING_SELECT` screen + `src/data/blessings.ts` + `src/sim/`): 6 D&D Blessings (`Shadow`, `Mercy`, `War`, `Arcane`, `Iron Bulwark`, `Fortune`) selectable at Run Start and Post-Act Victory, shown on Top Bar & Character Sheet
- [x] **Full Playable Act 1 Branching Map (`ACT_MAP`):** 9 Ranks from 2 gentle starter fights (`wave1`, `wave2`), branching Standard/Elite/Event/Outpost choices, 2 guaranteed Campfire ranks, to Rank 9 **Act 1 Boss: Bugbear War-Chief**
- [x] **6 Act 1 `?` Events (`EVENT` + `src/data/events.ts` + `src/sim/eventResolver.ts`):** D&D stat/proficiency checks & Background auto-passes with clear narrative & mechanical outcomes
- [x] **100% Hands-Off Active Combat:** Removed all mid-fight clicking on sprites/bubbles/buttons & `1–4` keys; implemented Automatic DM Inspiration Safety Net inside `CombatEngine`
- [x] **Custom Fantasy / HD-2D Art & Framing:** Generated 11 custom scene & event artworks into `public/assets/art/` and styled Title, Blessings, Act 1 Map, Campfire, Events, Boss Victory, and `RUN_SUMMARY` with carved walnut/gold/parchment HD-2D framing
- [x] Full headless E2E Act 1 Story Mode simulation playthrough test in `scripts/simSmoke.ts`, `npm run typecheck`, `npm test`, `npm run build`, and decoupling check passing

## Milestone 4: Acts 2–3, Persistent Save/Continue, Meta-Progression & Boss Relics *(Pending)*
- [ ] Acts 2 & 3 (`Sunken Catacombs` Lvls 5–8, `Obsidian Spire` Lvls 9–12) branching maps, Bestiary & multi-phase Act Bosses
- [ ] `RELIC_DRAFT` screen (post-boss 1-of-3 Party-Wide Boss Relics + Act Transition Waystation)
- [ ] `GUILD_HUB` & full `BESTIARY` screens + full `Continue Run` mid-Act save serialization
- [ ] DM Challenge Tiers (Ascension 1–10), Guild Renown horizontal unlocks, and combat/act music tracks
