# Nat 1 Chronicles — Tabletop Parchment UI Specification

## 1. Visual Theme
- **Stacked Real-Life Paper & Pencil Binder (`ROSTER_DRAWER` [I]):** Renders a physical stack of overlapping paper pages using `public/assets/sprites/interface/character_sheet/character_sheet.jpg` (applied inline on every top tab, peeking back-page edge, and foreground sheet so GitHub Pages relative paths always resolve cleanly). **Page 1 is `Items`** (Party Pack, Consumable Pouch, Hero Quick-Belts & Equipped Gear), followed by **each Hero's Character Sheet** stacked physically behind the last. Players cycle pages via the top paper tabs, clicking peeking back-page edges, `← Prev / Next →` controls, or `←` / `→` arrow keys. Everything is written in handwritten graphite pencil (`Caveat` / `Patrick Hand`) with zero icons or boxed badges/pills while preserving full hover tooltips (`data-tip-title` / `data-tip`) on every word.
- **Antique Rolled Scroll Map (`ACT_MAP`):** Uses the uploaded unrolled scroll (`public/assets/sprites/interface/map/map.png`) with solid black ink trails (`#111111`), supporting both 13-Rank Act campaigns and the 5-node **Guided Tutorial** (1 of every node type: Skirmish → `?` Event → Town → Elite → Boss).
- **Guided Tutorial Coach (`TutorialGuideUI`):** Accessible from the Title Screen (`Tutorial (Guided Run · 1 of Every Node)`), rendering a contextual handwritten note card with pulsing control highlights (`.tut-pulse`) explaining mechanics on every screen.

## 2. God & Dark-God Visitation & Post-Boss Patron Ascensions (`BLESSING_SELECT`)
- **Run Start:** Displays 3 tarot-styled parchment boon cards (at least 1 Standard Godly Boon + 1 Sacrificial Dark-God Pact) and locks `selectedPatronId` for the campaign.
- **Post-Boss Patron Ascension (`phase: 'post_act'`):** Returns the party's exact bound Patron with 2–3 exclusive **Patron Ascension Blessings** before advancing to Act 2, Act 3, or Endless Mode.

## 3. Interactive `?` Events (`EVENT`)
- Tracks `seenEventIds` across 15 non-repeating events per Act (45 total).
- Displays a disposition wax-seal (`Fortune`, `Peril`, `Crossroads`, `Skill Check`), Act badge, custom event artwork, and inline interactive selectors (*Mirror of Inverted Fates* stat swap, *Profane Anvil* mastery/melt, *Spell-Stitcher* spell graft, *Crossroads Peddler* relic upgrade) plus direct transition to Ambush Battles when triggered.

## 4. Unified Camp / Town Waystation (`CAMPFIRE`)
- Three cohesive parchment ribbon tabs:
  1. **Long Rest & Level-Up Folio:** Restores 100% HP, Spell Slots, and Class Charges; hero cards with Legendary crown frames, Wildcard Subclass tags, glowing gold **★ LEVEL UP!** wax seals, live Behavior Bar, AI Tactical Bias pills, and the **Tabletop Parchment Level-Up Folio** modal.
  2. **Town Tavern:** 12-class Wildcard mercenary corkboard rolled at party level, featuring rare Golden **Legendary Recruits** with crown seal, epithet, signature quirk, and Bonus Feat callout.
  3. **Town Outfitter & Armory:** Slay the Spire–rarity-paced, class-unweighted gear stock (with golden Legendary aura) + expanded Potions/Antitoxins/Scrolls + **Sell Spare Gear (+50% Gold)** strip.
- Doubles as the **Endless Caravan Pit Stop** every 3 waves (+35% HP recovery, Traveling Merchant, Endless Boon draft, and Next Wave launch).

## 5. Roster & Inventory Overlay (`ROSTER_DRAWER` [I]) & Pre-Fight Staging (`StagingBarUI`)
- **Scrollable Tome Layout (`.roster-scroll-body`):** Header and tab strip stay pinned while the entire Hero Sheet and Items/Party Pack content scrolls smoothly with mouse-wheel and parchment-styled scrollbars so no slots, spells, or inventory tiles are ever clipped.
- **Hero Sheet & Gear:** Displays Legendary champion banner, Wildcard Subclass badge + anomaly note, persistent Spell Slot & Class Charge chips, one-time free **Pre-Fight-1 Class & Subclass Swap** dropdowns, 2-slot **Hero Combat Quick-Belt**, and dynamic 3–4 Attunement slots.
- **Items & Quick-Belts:** Manages the hero's 2-slot auto-use Quick-Belt, the 4-slot Party Consumable Pouch (Equip to Quick-Belt / Use Now / Discard), and the shared Party Pack square tile grid.
- **Pre-Fight Staging Bar & Drag-and-Drop Reserve Bench Tray:** Includes a 3-way **AI Resource Stance** toggle (`Unleash All` | `Balanced` | `Cantrips & Steel`), Formation presets, dynamic `Act N Map` button, `ROLL INITIATIVE`, and a bottom **Reserve Bench Tray** (`BenchDrawerUI`) where players drag reserve character cards directly onto the 3D battlefield. When all 4 active slots are filled, dragging over empty ground renders the 3D model **RED**; dragging over any battlefield hero renders **GREEN** and swaps bench ↔ field at that exact position (or deploys **GREEN** into an open slot if `<4` active). Each skirmish automatically restores your last saved battlefield formation (`RunState.savedFormationPositions`).
- **Diegetic Overhead Unit Bars (`OverheadBarsUI`):** During staging and active combat, **all** party member and enemy health totals and spell slot totals render directly above each unit's head inside `#ui-world` (`pointer-events: none`), with **no side enemy health window, no bottom party health window, and no separate boss health panel**:
  - **Red Health Bar:** Displays exact calculated HP (`cur/max`, `cur+temp/max`, or `DOWN` when unconscious). Bosses display a slightly wider golden-crowned nameplate (`👑` + `ENRAGED` in Phase 2).
  - **Blue Spell Slot Bar:** Rendered directly beneath the Red Health Bar for every spellcasting hero or enemy (`maxSlots > 0`), displaying exact total remaining vs. max spell slots calculated across tiers L1–L6 (`cur/max`).
  - Overhead cast callout bubbles and floating combat numbers (`CalloutsUI`) float cleanly above the overhead bars while keeping active combat 100% hands-off.


