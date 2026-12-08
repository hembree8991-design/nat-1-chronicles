# Nat 1 Chronicles — Complete 14-Screen UI, Environment & Interaction Bible

## PART 2: COMPLETE 14-SCREEN UI, ENVIRONMENT & INTERACTION BIBLE

PERSISTENT IN-RUN TOP BAR (48px, visible on Map, Staging, Combat, Recruitment, Campfire, Events):
- Left: Act & Node location, DM Challenge Tier badge, Gold counter.
- Center-Left: Guild Tier badge (hover for odds), DM Inspiration pips (X/Y).
- Center-Right: Active Boss Relic icons (hover tooltips) | 4-Slot Consumable Belt (clickable in Staging, hoverable anywhere).
- Right Quick Buttons: Party & Pack (I), Act Map (M), Bestiary (B), Pause Menu (Esc).

ALL 14 SCREENS (Application State Machine Router):
1. MAIN_MENU: Live HD-2D dusk tavern courtyard diorama (4 idle heroes right, distant silhouettes left, flickering torches). Vertical navy-and-gold menu with pixel cursor: Continue Run (if save exists, hover shows saved party/Act/Gold), New Run, Combat Sandbox, Adventurer's Guild, Bestiary, Settings, Credits. Bottom-right version + Mute icon.
2. TAVERN_DRAFT: Live HD-2D tavern interior (fireplace, oak bar, bartender, 4 tables). Six rolled Level 1 hero sprites sit at tables; hovering a parchment candidate card illuminates a gold ring under that exact 3D sprite and triggers a flourish. Top strip: Module selector, DM Challenge Tier selector, Rerolls left (2/2). Center: 6 parchment cards (portrait, 4d6 stats, spells, Alignment, Background, Trait/Flaw, 3-segment Offense/Support/Defense Behavior Bar, Lock toggle, Inspect "?" icon). Bottom dock: 4 Party Slots + Role Coverage + Background perks + Reroll Tavern + Embark (4/4) + Back.
3. ACT_MAP: Angled ~55 deg overhead tabletop camera looking down at an illustrated parchment map on a dark oak DM desk with flickering corner candles and a pixel party token. Top Boss Medallion (hover for damage/save scouting). Scrollable 14-row branching ink road map; pulsing valid next nodes; right-edge clickable Node Legend filter.
4. STAGING: Full HD-2D Act arena with translucent Hero/Enemy floor divider. Top Staging banner + Quick Formation Presets (2F/2B, 1T/3B, Spread). Drag-and-drop hero positioning with live Reach/Range rings; hover enemy for Intent Tether + stats; hover hero for AI Action Probability breakdown; right-edge collapsible Bench Drawer; bottom classic RPG 4-hero HUD; pulsing gold ROLL INITIATIVE (Space) button.
5. COMBAT: Seamless transition from Staging. Top-left Speed (0.5x/1x/2x) + Pause (Space); Top-center Boss Strip (HP bar + 50% Phase 2 notch + Legendary Action timer + Legendary Resistance shield pips); diegetic sprite rings (team/class ring, spinning Concentration halo that shatters on break, lit Reaction diamond pip); 0.6s cast wind-up rings + clickable overhead callout bubbles; floating d20/damage/crit popups; Bottom-left Corner 3D/Pixel Dice Tray (appears 1.5s only for Initiative, Death Saves, Boss Saves, DM Inspiration); Bottom-right collapsible d20 Combat Log (L) with All/Rolls/AI filters; Bottom-center 4-hero Retro HUD + DM Inspiration button.
6. POST_COMBAT: Surviving heroes celebrate in the live HD-2D arena behind a centered parchment Victory card: Roster-Wide XP fill strip (READY TO LEVEL badges), Gold roll-up, Take All loot drops, 1-of-3 Magic Item Draft (for Elites/Chests/Bosses, with proficiency checkmarks + Skip for Gold), collapsible Battle Stats drawer (Damage/Healing/Mitigated/Spells + single worst AI blunder), Continue button.
7. RECRUITMENT: Live HD-2D Guild Waystation interior (wooden corkboard, Guildmaster counter, hearth, standing mercenary sprites). Header: Guild Tier Upgrade, Reroll Board, Leave Waystation. Left 70%: 4-5 Mercenary Contract cards (Pin toggle, Hire, PROMOTE! gold badge, Hover Dossier). Right 30%: 2-3 Guild Services + Paid Inn Long Rest + conditional Temple Revival. Bottom Dock: 4 Active + 2 Bench roster with Dismiss (+50% Gold + gear strip confirmation).
8. CAMPFIRE: Live HD-2D night campsite with all 4-6 heroes seated around a crackling fire. Sub-State A: Two large parchment cards — Long Rest (100% HP/Slots, clear Wounded, Level-Up Desk) vs Short Rest + 1 of 3 Camp Actions (Prune AI, Tactical Briefing, Scout Ahead). Sub-State B (Level-Up Desk): Hero tab bar (READY TO LEVEL badges), Left column with live-updating 3-segment Behavior Bar & exact cast odds, Right column with Level-Up Points, Subclass/Spell/Feature/ASI-Feat pickers, Prepared Spell checkboxes, Undo, and Break Camp.
9. EVENT: Left 40% live HD-2D event vignette; Right 60% parchment journal with 2-3 choice buttons explicitly showing Background auto-passes ([CRIMINAL - AUTO-SUCCESS]) or Skill Check odds ([ARCANA +5 vs DC 14 - 60%]), Corner Dice Tray resolution, and Continue.
10. RELIC_DRAFT: Post-Boss illuminated stone pedestal; 3 ornate Boss Relic cards + between-Act transition summary + Confirm / Skip (+25G).
11. ROSTER_DRAWER (Overlay, Hotkey I): Two-pane Tabletop Rulebook over any in-run screen. Top 4 Active + 2 Bench tabs; Left full character sheet + proficiencies + Behavior Bar; Right equipped Weapon/Armor/3 Attunement/Tactical Directives + shared Party Pack grid with drag-and-drop, red proficiency warnings, and Strip All Gear button.
12. GUILD_HUB & BESTIARY (Hotkey B): Guild Hall meta-unlocks (Renown currency + 4 category tabs); leather-bound Monster Manual (Act 1-3 + Boss tabs, unseen silhouettes, unlocked AC/Saves/Resistances/AI Archetype/kill count).
13. PAUSE_MODAL (Esc) & SETTINGS_MODAL: Pause menu (Resume, Retry Battle on Tier 0-2, Settings, Save & Return to Title, Abandon Run w/ confirmation). Settings tabs: Audio (Master/SFX/Music/Ambient/Mute), Display (UI Scale slider 80%-140% via root --ui-scale, Fullscreen, Screen Shake, Damage Flash), Gameplay (Default Speed, Auto-Pause triggers for 0 HP / Boss Phase 2 / Nat 1 Fumble, Floating Numbers, Exact d20 Rolls, Reset Tooltips).
14. RUN_SUMMARY: Victory sunrise or Wipe moonlit tavern; final party strip, run stats, Run MVP, Hall of Infamy (worst AI blunder), Renown earned & unlocks, New Run / Main Menu buttons.

HOTKEYS: Space (Roll Initiative / Pause), 1-4 (DM Inspiration veto on Hero 1-4), Q/E (Speed down/up), L (Combat Log), I (Roster/Pack), M (Act Map), B (Bestiary), Esc (Close modal / Pause).

---

## Implementation Notes (Milestone 1.5 Architecture)

### CSS Theme Tokens (`src/style.css`)
- `--navy`: `rgba(13, 21, 42, 0.92)`
- `--gold`: `#d8b46a`
- `--ivory`: `#f7efd8`
- `--parchment`: `#efe2c4`
- `--ink`: `#241911`
- `--crimson`: `#9b1c1c`
- `--stat-gold`: `#b8860b`
- `--ui-scale`: `1` (controlled live from Settings 0.80–1.40)
- `--font-title`: `'Palatino Linotype', 'Book Antiqua', Georgia, serif` (an OFL pixel font can be dropped into `public/fonts/` and swapped in via these variables)
- `--font-num`: `Consolas, 'Cascadia Mono', 'Courier New', monospace`

### Screen & Overlay Mapping
- **ScreenId** (`src/app/stateMachine.ts`): `MAIN_MENU`, `TAVERN_DRAFT`, `ACT_MAP`, `STAGING`, `COMBAT`, `POST_COMBAT`, `RECRUITMENT`, `CAMPFIRE`, `EVENT`, `RELIC_DRAFT`, `GUILD_HUB`, `BESTIARY`, `RUN_SUMMARY`
- **OverlayId**: `ROSTER_DRAWER`, `PAUSE_MODAL`, `SETTINGS_MODAL`
- Screen #12 splits into `GUILD_HUB` + `BESTIARY`; Screen #13 splits into `PAUSE_MODAL` + `SETTINGS_MODAL`.

### Live vs. Placeholder Status in Milestone 2
| Screen / Overlay | M2 Status | Target Milestone |
| --- | --- | --- |
| `MAIN_MENU` | **Live** (HD-2D Courtyard + Title Music + Menu + Credits) | M1.5 / M2 |
| `TAVERN_DRAFT` | **Live** (HD-2D Tavern + 6 4d6 Candidates + Lock/Reroll/Embark) | M2 |
| `RECRUITMENT` | **Live** (HD-2D Waystation + Contracts + Promotions + Services + Dismiss) | M2 |
| `ROSTER_DRAWER` | **Live** (`I` Overlay: Parchment 2-Pane Sheet, Gear/Pack, Behavior Bar) | M2 |
| `STAGING` / `COMBAT` / `POST_COMBAT` | **Live** (HD-2D Arena + Bench Swaps + Consumable Belt + Battle Stats) | M1.5 / M2 |
| `PAUSE_MODAL` / `SETTINGS_MODAL` | **Live** (Audio w/ Music Track, UI Scale, Shake/Flash, Auto-Pause) | M1.5 / M2 |
| `CAMPFIRE` (Level-Up Desk & Short Rest) | Placeholder | M3 |
| `ACT_MAP`, `EVENT`, `RELIC_DRAFT`, `GUILD_HUB`, `BESTIARY`*, `RUN_SUMMARY` | Placeholder (*Bestiary previews seen sandbox foes) | M4 |

### Pointer-Events Layering Invariant
- `#ui`, `#ui-world`, and all full-screen screen/modal wrappers enforce `pointer-events: none`. Only interactive cards, panels, buttons, and open modals declare `pointer-events: auto` so 3D diorama raycasting and clicks never get swallowed.

### Z-Index & Container Layers
1. `#app` (`z-index: 0`): Three.js HD-2D canvas.
2. `#ui-world` (`z-index: 5`, unscaled): Projected overhead callouts, floating combat text, damage vignette, inspiration gold freeze flash.
3. `#ui` (`z-index: 10`, scaled by `--ui-scale`): Persistent Top Bar, Screen UI, Combat HUD, Dossier (`z: 30`), Modals (`z: 40`), Tooltips (`z: 60`), Toasts (`z: 70`).
