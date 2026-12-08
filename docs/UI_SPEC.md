# Nat 1 Chronicles — Complete 14-Screen UI, Environment & Interaction Bible

## PART 2: COMPLETE 14-SCREEN UI, ENVIRONMENT & INTERACTION BIBLE

PERSISTENT IN-RUN TOP BAR (48px, visible on Map, Staging, Combat, Recruitment, Campfire, Events):
- Left: Act & Node location, Difficulty badge (`Story`/`Normal`/`Hard`/`Hell`), Gold counter.
- Center-Left: Guild Tier badge (hover for odds), Auto DM Inspiration pips (`X/Y`).
- Center-Right: Active Patron Blessing medallions (hover tooltips) | 4-Slot Consumable Belt (clickable in Staging, hoverable anywhere).
- Right Quick Buttons: Party & Pack (I), Act Map (M), Bestiary (B), Pause Menu (Esc).

ALL 15 SCREENS (Application State Machine Router):
1. MAIN_MENU: Live HD-2D dusk tavern courtyard diorama paired with custom title key art (`./assets/art/title_keyart.png`) framed in carved walnut and gilded parchment. Vertical menu: Continue Run, New Run, Combat Sandbox, Adventurer's Guild, Bestiary, Settings, Credits. Bottom-right version + Mute icon.
2. TAVERN_DRAFT: Live HD-2D tavern interior (fireplace, oak bar, bartender, 4 tables). Six rolled Level 1 hero sprites sit at tables; hovering a parchment candidate card illuminates a gold ring under that exact 3D sprite and triggers a flourish. Top strip: Difficulty selector (`Story`/`Normal`/`Hard`/`Hell`), Rerolls left (2/2). Center: 6 parchment cards (portrait, 4d6 stats, spells, Alignment, Background, Trait/Flaw, 3-segment Offense/Support/Defense Behavior Bar, Lock toggle, Inspect "?" icon). Bottom dock: 4 Party Slots + Role Coverage + Background perks + Reroll Tavern + Embark (4/4) -> `BLESSING_SELECT` + Back.
3. BLESSING_SELECT: Illustrated Patron Shrine (`./assets/art/blessing_shrine.jpg`) presenting 1-of-3 D&D Patron Blessings at Run Start (after Tavern Draft) and Post-Act Victory (after Act 1 Boss). Shows Blessing sigil, flavor lore, and exact combat/economy rules.
4. ACT_MAP: Illustrated parchment Act 1 map (`./assets/art/act1_map_bg.png`) framed in carved oak and gold borders with SVG ink trails, 9 Ranks (Rank 1–2 easy openers, branching Combat/Elite/Event/Outpost nodes, **guaranteed Campfire ranks at Rank 4 and Rank 8**, Rank 9 Act 1 Boss), pulsing reachable medallions, selected-node inspector, and live party vitality/XP strip.
5. STAGING: Full HD-2D Act arena with translucent Hero/Enemy floor divider. Top Staging banner + Quick Formation Presets (2F/2B, 1T/3B, Spread) + Act 1 Map return button. Drag-and-drop hero positioning with live Reach/Range rings; hover enemy for Intent Tether + stats; hover hero for AI Action Probability breakdown; right-edge collapsible Bench Drawer; bottom classic RPG 4-hero HUD; pulsing gold ROLL INITIATIVE (Space) button.
6. COMBAT (**100% Hands-Off**): Seamless transition from Staging. Top-left Speed (0.5x/1x/2x) + Pause (Space); Top-center Boss Strip (HP bar + 50% Phase 2 notch + Legendary Action timer + Legendary Resistance shield pips); diegetic sprite rings (team/class ring, spinning Concentration halo that shatters on break, lit Reaction diamond pip); non-clickable 0.6s cast wind-up callout bubbles (`pointer-events: none`); floating d20/damage/crit popups; Bottom-left Corner Pixel Dice Tray; Bottom-right collapsible d20 Combat Log (L) with All/Rolls/AI filters; Bottom-center 4-hero Retro HUD + read-only `DM INSPIRATION: AUTO SAFETY NET ACTIVE` status indicator (zero mid-fight clicking).
7. POST_COMBAT: Surviving heroes celebrate in the live HD-2D arena behind a centered parchment Victory card (with `./assets/art/boss_banner.png` header on Act 1 Boss Victory): Gold & Roster-Wide XP roll-up (`READY TO LEVEL AT CAMPFIRE` badges), loot drops, collapsible Battle Stats drawer (Damage/Healing/Mitigated/Spells + single worst AI blunder), and contextual CTA (`Claim Act 1 Victory Blessing ▶`, `Continue on Act 1 Map ▶`, or `Chronicle Summary`).
8. RECRUITMENT (Outpost Waystation): Live HD-2D Guild Waystation interior (wooden corkboard, Guildmaster counter, hearth, standing mercenary sprites). Header: Guild Tier Upgrade, Reroll Board, Return to Act 1 Map. Left 70%: 4-5 Mercenary Contract cards (Pin toggle, Hire directly to Active/Bench — **no Guild Promotions**, Hover Dossier). Right 30%: Field Medic Patch-Up (`+50%` HP) & Guild Services. Bottom Dock: 4 Active + 2 Bench roster with Dismiss (+50% Gold + zero-loss gear strip).
9. CAMPFIRE (Sole Level-Up Hub): Illustrated torchlit camp (`./assets/art/campfire_scene.png`) framed in carved walnut/gold. Top banner: `Take Long Rest & Level Up` (100% HP, cash in banked XP into Levels & Level-Up Points, clear Wounded). Center Level-Up Desk: Hero tabs with Level-Up Point badges, spend points on `+2 Ability Score` or `Campfire Feats` (`Tough`, `Alert`, `War Caster`), Prune AI spells/abilities with live 3-segment Behavior Bar preview, and 1 Camp Action (`Sharpen Blades`, `Tactical Briefing`, `Forage & Brew`) before `Break Camp & Continue`.
10. EVENT: Illustrated vignette (`./assets/art/event_*.png` for all 6 Act 1 events) paired with aged parchment journal, 2-3 choice buttons showing Background auto-passes (`[CRIMINAL — AUTO-SUCCESS]`) or party-best d20 Ability Check odds, automated roll outcome card, and `Return to Act 1 Map`.
11. RELIC_DRAFT: Reserved for future multi-Act Boss Relic Pedestal (Milestone 4).
12. ROSTER_DRAWER (Overlay, Hotkey I): Two-pane Tabletop Rulebook over any in-run screen. Top 4 Active + 2 Bench tabs + Active Patron Blessings strip; Left full character sheet + XP/Campfire Level-Up status + Campfire Feats + proficiencies + Behavior Bar; Right equipped Weapon/Armor/3 Attunement slots + shared Party Pack grid with drag-and-drop, red proficiency warnings, and Strip All Gear button.
13. GUILD_HUB & BESTIARY (Hotkey B): Guild Hall meta-unlocks and leather-bound Monster Manual (previewing encountered foes).
14. PAUSE_MODAL (Esc) & SETTINGS_MODAL: Pause menu (Resume, Retry Battle, Settings, Return to Title). Settings tabs: Audio (Master/SFX/Music/Ambient/Mute), Display (UI Scale slider 80%-140% via root --ui-scale, Fullscreen, Screen Shake, Damage Flash), Gameplay (Difficulty Mode selector, Default Speed, Auto-Pause triggers, Floating Numbers, Exact d20 Rolls, Reset Tooltips).
15. RUN_SUMMARY: Illustrated Act 1 Victory (`./assets/art/boss_banner.png`) or Defeat (`./assets/art/title_keyart.png`) parchment chronicle showing Active Patron Blessings, Nodes Cleared, Campfires Visited, Gold, Difficulty, Final Party Roster, and New Run / Main Menu buttons.

HOTKEYS: Space (Roll Initiative / Pause), Q/E (Speed down/up), L (Combat Log), I (Roster/Pack), M (Act 1 Map), B (Bestiary), Esc (Close modal / Pause). *(1–4 mid-combat manual Inspiration keys intentionally removed for 100% hands-off combat.)*

---

## Implementation Notes (Act 1 Demo Architecture)

### CSS Theme Tokens (`src/style.css`)
- `--navy`: `rgba(13, 21, 42, 0.92)`
- `--gold`: `#d8b46a`
- `--ivory`: `#f7efd8`
- `--parchment`: `#efe2c4`
- `--ink`: `#241911`
- `--crimson`: `#9b1c1c`
- `--stat-gold`: `#b8860b`
- `--ui-scale`: `1` (controlled live from Settings 0.80–1.40)
- `--font-title`: `'Palatino Linotype', 'Book Antiqua', Georgia, serif`
- `--font-num`: `Consolas, 'Cascadia Mono', 'Courier New', monospace`

### Screen & Overlay Mapping
- **ScreenId** (`src/app/stateMachine.ts`): `MAIN_MENU`, `TAVERN_DRAFT`, `BLESSING_SELECT`, `ACT_MAP`, `STAGING`, `COMBAT`, `POST_COMBAT`, `RECRUITMENT`, `CAMPFIRE`, `EVENT`, `RELIC_DRAFT`, `GUILD_HUB`, `BESTIARY`, `RUN_SUMMARY`
- **OverlayId**: `ROSTER_DRAWER`, `PAUSE_MODAL`, `SETTINGS_MODAL`

### Live vs. Placeholder Status (Act 1 Demo)
| Screen / Overlay | Status | Notes |
| --- | --- | --- |
| `MAIN_MENU` | **Live** | HD-2D Courtyard + `./assets/art/title_keyart.png` + Title Music + Menu |
| `TAVERN_DRAFT` | **Live** | HD-2D Tavern + 6 4d6 Candidates + Difficulty Selector + Embark -> Blessings |
| `BLESSING_SELECT` | **Live** | `./assets/art/blessing_shrine.jpg` + Run Start & Post-Act Patron Blessings |
| `ACT_MAP` | **Live** | `./assets/art/act1_map_bg.png` + 9-Rank Branching Map + Exact 2 Campfire Ranks |
| `STAGING` / `COMBAT` / `POST_COMBAT` | **Live** | 100% Hands-Off Combat + Auto DM Inspiration Safety Net + Boss Victory Banner |
| `CAMPFIRE` | **Live** | `./assets/art/campfire_scene.png` + Long Rest + Level-Up Desk (ASI/Feats/AI Prune) + Camp Actions |
| `EVENT` | **Live** | 6 Act 1 `?` Events w/ `./assets/art/event_*.png` + d20 Checks & Background Auto-Passes |
| `RECRUITMENT` | **Live** | Outpost Waystation (Direct Active/Bench Hiring, Field Medic, Zero Promotions) |
| `ROSTER_DRAWER` | **Live** | `I` Overlay: Parchment Sheet + Active Blessings + XP/Campfire Feats + Gear/Pack |
| `RUN_SUMMARY` | **Live** | Illustrated Act 1 Victory/Defeat Chronicle + Blessings & Party Summary |
| `PAUSE_MODAL` / `SETTINGS_MODAL` | **Live** | Audio, UI Scale, Difficulty, Shake/Flash, Auto-Pause |
| `RELIC_DRAFT`, `GUILD_HUB`, `BESTIARY`* | Placeholder | Multi-Act Meta-Progression (Milestone 4; *Bestiary previews seen foes) |

### Pointer-Events Layering Invariant
- `#ui`, `#ui-world`, `.callout-bubble.hero-windup`, and all full-screen screen/modal wrappers enforce `pointer-events: none`. Only interactive cards, panels, buttons, and open modals declare `pointer-events: auto` so 3D diorama raycasting and clicks never get swallowed and active combat remains 100% hands-off.

### Z-Index & Container Layers
1. `#app` (`z-index: 0`): Three.js HD-2D canvas.
2. `#ui-world` (`z-index: 5`, unscaled): Projected non-clickable overhead callouts, floating combat text, damage vignette, auto-inspiration gold flash.
3. `#ui` (`z-index: 10`, scaled by `--ui-scale`): Persistent Top Bar, Screen UI, Combat HUD, Dossier (`z: 30`), Modals (`z: 40`), Tooltips (`z: 60`), Toasts (`z: 70`).
