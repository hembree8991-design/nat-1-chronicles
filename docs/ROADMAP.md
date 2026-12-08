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
- [x] `RECRUITMENT` screen: 4–5 contracts priced strictly by Level & Guild Tier, Guild Services, Pin/Reroll, Guild Tier upgrades, Guild Promotions (`Bronze → Silver → Gold` + Feat + AI trim + 1-of-3 Magic Item Draft), 50% Severance Refund, and full-roster dismiss prompt
- [x] `ROSTER_DRAWER` (`I` overlay): aged parchment two-pane character sheet & equipment/pack manager with live Behavior Bar & Hover Dossiers
- [x] Verify `tsc --noEmit`, `simtest`, Vite build, and Browser QA with zero console errors

## Milestone 3: Campfire & Roster-Wide XP *(Pending)*
- [ ] `CAMPFIRE` screen + Level-Up Desk (night campsite diorama, live-updating Behavior Bar & cast odds, Level-Up Points, Subclasses at Lvl 3, ASIs/Feats at 4/8/12, Prepared Spell pruning)
- [ ] Short Rest + Camp Actions (*Prune AI*, *Tactical Briefing*, *Scout Ahead*) & Tactical Directives
- [ ] Upgraded `POST_COMBAT` screen with banked Roster-Wide XP strip (`READY TO LEVEL` badges), Gold roll-up, loot drops, and 1-of-3 Magic Item Drafts

## Milestone 4: Full 3-Act Roguelike Loop, Bosses & Relics *(Pending)*
- [ ] `ACT_MAP` screen (55° parchment map desk, 14-row branching 3-Act dungeon map, Boss Medallion scouting)
- [ ] `EVENT` screen (vignette + journal, Background auto-passes, d20 Skill checks via Corner Dice Tray)
- [ ] `RELIC_DRAFT` screen (post-boss pedestal, 1-of-3 Party-Wide Boss Relics, Transition Waystation)
- [ ] `GUILD_HUB`, `BESTIARY`, `RUN_SUMMARY` screens + full `Continue Run` save serialization
- [ ] Full Act 1–3 Enemy Bestiary, Act Bosses, DM Challenge Tiers (Ascension 1–10), Guild Renown unlocks, and music/audio polish
