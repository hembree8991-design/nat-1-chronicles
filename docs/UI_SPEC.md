# Nat 1 Chronicles — Tabletop Parchment UI Specification

## 1. Visual Theme
- **Tabletop Parchment & Wax-Seal Aesthetic:** Illuminated parchment folios (`#efe2c4` / warm vellum), dark ironwood framing, serif headings (`Cinzel` / `Georgia`), and stamped wax seals (Gold = Boon / Level-Up / Treasury, Emerald = Proficient / Active / Ready, Crimson = Danger / Non-Proficient Warning, Cracked Crimson = Sacrificial Dark-God Pact).
- **Zero-Clutter Map Surface (`ACT_MAP`):**
  - Pure, solid unmarked parchment canvas (`#efe2c4`) with **zero compass overlays, zero light-blue grid lines, and zero background artwork clutter**.
  - Node-to-node trails are rendered exclusively as **solid black ink lines** (`#111111`).
  - 10-Rank Act layout highlighting **Ranks 3, 6, and 9** as unified **TOWN** hubs and **Rank 10** as **ACT BOSS**.

## 2. God & Dark-God Visitation (`BLESSING_SELECT`)
- Displays 3 tarot-styled parchment boon cards (at least 1 Standard Godly Boon + 1 Sacrificial Dark-God Pact).
- **Standard Boons:** Gold wax seal, patron sigil medallion, Gold **✦ GODLY BOON** callout box.
- **Sacrificial Dark-God Pacts:** **Cracked Crimson Wax Seal**, split **Gold "✦ BOON"** block + **Crimson "🩸 PRICE"** block, and crimson oath button.

## 3. Unified Camp / Town Waystation (`CAMPFIRE`)
- Three cohesive parchment ribbon tabs:
  1. **Long Rest & Level-Up Folio:** Hero cards with glowing gold **★ LEVEL UP!** wax-seal badges, live Behavior Bar, 1-click **AI Tactical Bias** pills (*Aggressive / Balanced / Protective*), and the **Tabletop Parchment Level-Up Folio** modal (automatic HP/unlocks, `+2` / `+1/+1` ASI buttons, `1 of 3` Feat cards, `3-card` Spellbook Scroll Draft, and Prepared Spell unprepare pills).
  2. **Town Tavern:** 12-class mercenary corkboard rolled at party level with Pin, Reroll (free under *Asmodeus's Infernal Ledger*), Hire, Active/Bench Swap, and Dismiss (+50% Gold refund & gear return).
  3. **Town Outfitter & Armory:** Weapons, shields, armor, foci, trinkets & consumables displaying real-time **Proficient (Emerald)** vs **Non-Proficient Warning (Crimson)** badges against the active party.
- Doubles as the **Endless Caravan Pit Stop** every 3 waves (+35% HP recovery, Traveling Merchant, Endless Boon draft, and Next Wave launch).

## 4. Roster & Inventory Overlay (`ROSTER_DRAWER` [I])
- **Two Top Tabs:** `Hero Sheet & Gear` and `Items & Potions` (4-slot Consumable Belt + square SVG icon inventory tiles).
- **Starter Subclass Swap:** Before Fight 1, displays a one-time free Subclass Swap selector right on each hero's parchment sheet.
- **Dynamic Attunement:** Supports 3 Attunement slots by default and expands cleanly to **4 Attunement slots** when *Asmodeus's Infernal Ledger* is active.
