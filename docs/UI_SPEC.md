# Nat 1 Chronicles — Complete 14-Screen UI, Environment & Interaction Bible

## PART 2: TABLETOP PARCHMENT & ILLUMINATED TOME UI BIBLE (NON-COMBAT SCREENS)

> **Design Split:** Active 3D HD-2D combat (`STAGING` / `COMBAT` arena diorama, pixel-art unit sprites, diegetic rings, and bottom retro combat HUD) remains **untouched** and 100% hands-off. All **non-combat screens and overlays** share a unified **Tabletop Parchment & Illuminated Tome** aesthetic built on layered aged vellum (`./assets/art/ui/parchment_tile.png` + radial vignette), double-ruled sepia ink borders (`#3b2616`), corner brass/gold filigree brackets, embossed wax seals (crimson, gold, emerald), tattered ribbon headers, and beveled bronze/gold tabletop plaque buttons.

### Tabletop Art & Texture Kit (`public/assets/art/ui/`)
- `title_backdrop.png`: Atmospheric dark-fantasy tavern & stone dungeon archway with warm torchlight, gold filigree framing, and central negative space for the ornate title crest.
- `parchment_tile.png`: Seamless warm aged vellum texture (`#efe2c4` / `#e3d0a8`) with subtle paper grain, deckled aging tones, and faint manuscript ledger lines.
- `altar_visitation.png`: Candlelit stone patron shrine & astral vault with dramatic chiaroscuro lighting for Start-of-Run & Post-Boss God Visitation (`BLESSING_SELECT`).
- `map_parchment.png`: Antique hand-drawn fantasy cartography backdrop (compass rose, sepia-ink mountain ridges, stippled forests, winding river) for `ACT_MAP`.
- `camp_town_bg.png`: Lantern-lit medieval outpost courtyard with a crackling campfire on the left and a half-timbered stone tavern facade on the right for the unified `CAMPFIRE & TOWN WAYSTATION`.

PERSISTENT IN-RUN TOP BAR (48px, visible on Map, Staging, Combat, Recruitment, Campfire, Events):
- Left: Act & Node location, Difficulty badge (`Story`/`Normal`/`Hard`/`Hell`), Gold counter.
- Center-Left: Guild Tier badge (hover for odds), Auto DM Inspiration pips (`X/Y`).
- Center-Right: Active Patron Blessing medallions (hover tooltips) | 4-Slot Consumable Belt (clickable in Staging, hoverable anywhere).
- Right Quick Buttons: Party & Pack (I), Act Map (M), Bestiary (B), Pause Menu (Esc).

ALL 15 SCREENS (Application State Machine Router):
1. MAIN_MENU: Full-bleed `./assets/art/ui/title_backdrop.png` with subtle flickering torch/ember accents, ornate gold-and-iron `GAME_TITLE` crest, interactive **wax-seal Difficulty selector** (`Story`/`Normal`/`Hard`/`Hell`), and framed tabletop menu plaques inside an illuminated parchment folio. Bottom-right version wax seal + Audio mute button.
2. TAVERN_DRAFT: Live HD-2D tavern interior (fireplace, oak bar, bartender, 4 tables). Six rolled Level 1 hero sprites sit at tables; hovering a parchment candidate card illuminates a gold ring under that exact 3D sprite and triggers a flourish. Top strip: Difficulty selector, Rerolls left (2/2). Center: 6 aged-vellum cards (portrait, 4d6 stats, spells, Alignment, Background, Trait/Flaw, 3-segment Offense/Support/Defense Behavior Bar, Lock toggle). Bottom dock: 4 Party Slots + Embark (4/4) -> `BLESSING_SELECT` + Back.
3. BLESSING_SELECT (GOD_BLESSING): Full-bleed `./assets/art/ui/altar_visitation.png` behind an illuminated parchment banner and 3 tarot/manuscript Boon cards with embossed deity sigil medallions, wax-seal domain ribbons, lore quotes, and exact mechanical stat callouts (Start-of-Run & Post-Act Boss).
4. ACT_MAP: Antique cartography board (`./assets/art/ui/map_parchment.png`) with curved hand-inked dotted SVG trails, illustrated SVG landmark icons (crossed swords, horned elite skull, glowing `?` scroll, blazing campfire + town crest, crowned boss citadel), pulsing reachable nodes, and an embossed crimson **wax ring** marking the party's current node.
5. STAGING: Untouched 3D HD-2D arena with translucent Hero/Enemy floor divider, drag-and-drop placement, Reach/Range rings, Intent Tethers, Bench Drawer, and ROLL INITIATIVE (`Space`).
6. COMBAT (**100% Hands-Off**, untouched): Seamless live battle with Speed (`0.5x/1x/2x`), Boss Strip, non-clickable overhead wind-up bubbles (`pointer-events: none`), Corner Pixel Dice Tray, Combat Log (`L`), and read-only `DM INSPIRATION: AUTO SAFETY NET ACTIVE` status indicator.
7. POST_COMBAT: Illustrated parchment ledger scroll (`./assets/art/boss_banner.png` header on Act 1 Boss Victory) with tattered ribbon header, gold/XP spoils tally ledger, embossed wax seals, collapsible Battle Stats, Worst AI Blunder box, and contextual continue buttons.
8. CAMPFIRE (Unified CAMPFIRE & TOWN WAYSTATION): Lockstep across every path on the 2 guaranteed rest ranks per Act (Rank 4 & Rank 8). Framed by `./assets/art/ui/camp_town_bg.png` with 3 cohesive parchment ribbon tabs:
   - **Long Rest & Level-Up:** Recover 100% HP, cash in banked XP into Levels & Level-Up Points, spend points on `+2` Ability Scores or Campfire Feats (`Tough`, `Alert`, `War Caster`), Prune AI actions with live 3-segment Behavior Bar, and take 1 Camp Action.
   - **Tavern Recruitment & Bench:** Live Mercenary Corkboard (Pin, Reroll, Hire directly to Active/Bench — zero Guild Promotions, Guild Tier Upgrades, Active ↔ Bench swapping, and 50% Severance Dismissal with zero-loss gear return).
   - **Outfitter Supplies:** Magic Gear (sent to Party Pack `[I]`), Consumables, and Field Medic services.
9. RECRUITMENT (Standalone Outpost): Live HD-2D Guild Waystation interior with aged-vellum mercenary contracts, Field Medic Patch-Up, and Bench management.
10. EVENT: Open illustrated adventure-module layout (`./assets/art/event_*.png` left, illuminated parchment chronicle ledger right) with wax-seal gold counter, Background auto-passes, d20 Skill Check buttons, and resolution ledger.
11. RELIC_DRAFT: Reserved for Milestone 4 multi-Act Boss Relic pedestal.
12. ROSTER_DRAWER (Overlay, Hotkey I): True D&D parchment two-pane character folio over any in-run screen — Active Patron Blessings strip, gold highlight on `16+` stats, crimson highlight on `<=8` stats, engraved Weapon/Armor/3 Attunement slots, 3-segment Behavior Tendency bar, and shared Party Pack drag-and-drop grid.
13. GUILD_HUB & BESTIARY (Hotkey B): Illuminated parchment Monster Manual folio displaying encountered foes (with embossed archetype seals, AC/HP/kills) and unseen silhouettes.
14. PAUSE_MODAL (Esc) & SETTINGS_MODAL: Ornate Tabletop Parchment & Wax-Seal folios for Pause (`Resume`, `Retry Battle`, `Settings`, `Return to Title`) and Settings (`Audio`, `Display` w/ live `--ui-scale` 80%–140%, `Gameplay` w/ Difficulty selector).
15. RUN_SUMMARY: Illustrated Act 1 Victory (`./assets/art/boss_banner.png`) or Defeat (`./assets/art/ui/title_backdrop.png`) chronicle ledger with embossed wax seals, sworn Patron Blessings, run tallies, and surviving roster.

HOTKEYS: Space (Roll Initiative / Pause), Q/E (Speed down/up), L (Combat Log), I (Roster/Pack), M (Act 1 Map), B (Bestiary), Esc (Close modal / Pause).

---

## PART 3: RECURSIVE AUDIO DISCOVERY & FILENAME-FIRST ROUTING

- **Build-Time Recursive Scanner (`vite.config.ts` → `virtual:audio-manifest`):** Recursively scans `public/assets/audio/` across all folders and nested subfolders (`combat`, `event`, `interface`, `inventory`, `misc`, `npc`, `title menu`, `world`, `world/sound effects/`, etc.), gracefully handling spaces in directory names and empty folders with zero missing-asset warnings.
- **Supported Formats:** `.wav`, `.mp3`, `.ogg`, `.m4a`, `.flac`.
- **Filename-First Matching (`src/audio/audioManifest.ts`):** Matches discovered files primarily by normalized filename stem (so e.g. `map_theme` or `map theme` inside `world/sound effects/` still routes accurately to `'map'` music!) and secondarily by folder path hints.
- **Playback & Fallbacks (`src/audio/audioManager.ts`):** Smooth fade-in/crossfade music looping (`title`, `map`, `combat`, `boss`, `campfire`, `tavern`, `waystation`, `event`, `npc`), file-backed SFX with **±8% pitch variation (`0.92–1.08`)** on repeated weapon/combat hits, live Master/Music/SFX/Ambient volume sliders & Mute toggle, and Web Audio API procedural fallbacks for any cue without a matching file.

---

## Implementation Invariants
- **Pointer-Events Layering Law:** `#ui`, `#ui-world`, `.title-ember-layer`, `.callout-bubble.hero-windup`, and all full-screen wrappers enforce `pointer-events: none`. Only interactive plaques, cards, buttons, and open modals declare `pointer-events: auto`.
- **UI Scale Support:** `#ui` scales cleanly via `--ui-scale` (`0.80–1.40`) from Settings → Display.
- **Z-Index Layers:** `#app` (`0`) < `#ui-world` (`5`, unscaled) < `#ui` (`10`, scaled) < Dossier (`30`) < Modals (`40–45`) < Tooltips (`60`) < Toasts (`70`).
