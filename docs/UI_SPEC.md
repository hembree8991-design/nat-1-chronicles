# NAT 1 CHRONICLES (v3.0) — UI, Layout & Interaction Specification

## 1. Dual UI Aesthetic & Typography

* **Combat HUD, Top Bar & Menus:** Classic retro RPG deep navy-blue panels (`#0d152a` at 92% opacity) framed by 2px pixel-beveled gold/ivory borders (`#d8b46a` outer, `#f7efd8` inner) with `image-rendering: pixelated`.
* **Non-Combat Sheets, Shops, Events & Map:** Warm aged-parchment cards (`#efe2c4`) with dark sepia ink (`#241911`), wax seals for rarity/tier, gold stat highlights (`16+`), and crimson low-stat warnings (`8 or under`).
* **Typography:** Pixel-fantasy serif strictly for Screen Titles, Act Banners, and Boss Names; clean high-contrast pixel/monospace sans-serif for all numbers (HP, AC, Gold, d20 rolls, Spell Slots, Timers).

---

## 2. Viewport Layout, Anti-Clutter Laws & Bulletproof Controls (CRITICAL)

### A. Pointer-Events Layering Law (Prevents Unclickable Battlefield)

* The Three.js WebGL `<canvas>` fills 100% of the viewport behind all UI overlays.
* Every full-screen UI container wrapper MUST enforce `pointer-events: none;`.
* ONLY specific interactive UI widgets (buttons, compact cards, open modals, open drawers) may set `pointer-events: auto;`.
* Empty transparent areas of the HUD layer must NEVER intercept mouse clicks, hover events, or drags meant for the 3D battlefield.

### B. Bulletproof Drag-and-Drop & Raycasting (Staging Phase)

* **Generous 3D Hitboxes:** Do NOT raycast solely against thin 2D sprite planes. Attach an invisible cylindrical or box collider mesh (`height: 1.6, radius: 0.55`) to every hero and enemy sprite group so picking works reliably from the ~28° angled camera.
* **Floor-Plane Dragging:** On `pointerdown` over a hero hitbox during Staging, capture the pointer and raycast continuously against an invisible mathematical floor plane (`THREE.Plane(new THREE.Vector3(0, 1, 0), 0)`). Handle `pointermove`, `pointerup`, `pointercancel`, and window blur cleanly so drags never stick or drop.
* **Strict Zone Clamping & Unit Separation:** Clamp dragged heroes strictly inside the **Hero Deployment Zone (Right Half of Arena)** with visible boundary glow when approaching edges, and apply smooth soft-separation so two heroes cannot be stacked on the exact same coordinates.
* **Click-to-Move Fallback (Trackpad / Accessibility Support):** Clicking a hero selects them (bright gold base ring); clicking any open floor spot in the Hero Deployment Zone moves them there cleanly.
* **Immediate Visual Cursor & Ground Feedback:**
  * Hovering a draggable hero sets `cursor: grab`, lights a gold hover ring under them, and displays their AI Action Probability summary tooltip.
  * While dragging, sets `cursor: grabbing`, renders a crisp floor landing reticle, and projects translucent **Reach/Range Rings** (Melee Reach = amber, Touch Spell = emerald, Ranged/Spell = cyan).
  * Right-clicking (or clicking the small Inspect icon) opens the Hero Inspector without triggering a drag.

### C. Strict Viewport Safe-Zone Budget (Battlefield Must Always Be Fully Visible)

* **Dynamic Camera Framing:** Compute camera distance/offset dynamically on window resize so the entire playable arena (both Enemy Left Half and Hero Right Half, with comfortable side margins) fits cleanly inside the unobstructed center viewport between the Top Bar and Bottom HUD at 16:9, 16:10, ultrawide, and windowed sizes.
* **Top Bar:** Pinned to top edge, strictly **44–48px max height**.
* **Bottom Classic Retro Party HUD:** Pinned to bottom edge, strictly **135–155px max height**, centered horizontal 4-hero strip with clean compact spacing.
* **Combat Log (Collapsed by Default):** NEVER mount an always-open giant sidebar blocking the battlefield. Start combat with the Combat Log **collapsed** into a compact floating pill button in the bottom-right corner (`Log [L]` with unread badge). When expanded, render as a sleek translucent overlay (**max 290px wide, max 42% viewport height**) with a prominent **Minimize (`−`)** button, filter tabs (`All`, `Rolls`, `AI`), and auto-scroll pause on manual scroll.
* **Bench Drawer (Staging Only — Collapsed by Default):** Render as a slim right-edge pull tab (`Bench 2/2`) that slides open cleanly on click and closes automatically when clicking outside or pressing Roll Initiative.
* **Inspector Card:** Clicking any hero or enemy opens a compact floating card anchored to the top-left corner (**max 260px wide**) with a clear close (`×`) button so center combat is never covered.
* **Global UI Scale:** Drive all HUD sizing off a CSS root `--ui-scale` variable (`80%` to `140%`) adjusted live in Settings.

### D. Complete Combat Controls, Overlays & Quality-of-Life Toolkit

* **Staging Toolbar (Compact Top-Center Strip beneath Top Bar):**
  * Encounter Title & Threat Badge (e.g., *Goblin Warband* / *Mini-Boss: Bugbear War-Chief*).
  * **Quick Formation Presets:** `2F / 2B`, `1 Tank / 3 Back`, `Spread`, and `Reset Positions`.
  * **Overlay Toggles:** Range Rings (`R`), Enemy Intent Tethers (`T`), Floating Dice Math (`D`).
  * **Sandbox Switcher** *(Combat Sandbox mode only)*: Instant dropdown/toggle to swap between Standard Skirmish and Mini-Boss Test + **Reset Fight** button.
* **Combat Toolbar (Compact Top-Left Strip beneath Top Bar):**
  * **Pause / Play (`Space`)** with unmistakable active state indicator.
  * **Speed Selector (`0.5x`, `1x`, `2x`, `3x`)** with hotkeys `Q` / `E`.
  * **Quick Retry Fight** *(Sandbox & Challenge Tiers 0–2)* and **Quick Audio Mute** icon.
* **Smart Anti-Overlap Popups:** Stagger overhead spell callout bubbles and floating damage/d20 popups vertically/horizontally when multiple units act near each other so text never turns into unreadable overlapping stacks.
* **Dismissible Control Hint Pill:** Show a subtle, single-line helper pill in the bottom-left during Staging (`Drag heroes or click-to-place • Hover enemies for intent • Space to Roll Initiative`) with an `×` dismiss button; auto-hides once combat starts.
* **Non-Blocking Toast Notifications:** Brief 2.5s top-center banners for status feedback (*"Run Auto-Saved"*, *"Equipment returned to Party Pack"*, *"No DM Inspiration left"*, *"Proficiency required"*).
* **Confirmation Guards:** Require confirmation before destructive actions (Dismissing a Hero, Abandoning a Run, Leaving Campfire with unspent Level-Up Points, Starting Combat with under 4 heroes while healthy Bench heroes wait).
* **Global Keyword Tooltip Registry:** Hovering any game keyword anywhere in the UI (*Concentration*, *Advantage*, *Disadvantage*, *Wounded*, *Reach*, *Opportunity Attack*, *Glory Hound*, *Legendary Resistance*) displays a crisp 1–2 line definition anchored cleanly inside viewport bounds.
* **Debug / QA State Toggle (`F9`):** Optional lightweight developer overlay showing FPS, active state ID, and unit coordinates/weights for rapid playtesting.

---

## 7. Complete 14-Screen UI, Environment & Interaction Bible

### Persistent In-Run Top Bar (44–48px, Visible Across All Run Screens)

* **Left:** Act & Node Location, Active DM Challenge Tier badge, Gold counter.
* **Center-Left:** Guild Tier badge (hover for odds), DM Inspiration d20 pips.
* **Center-Right:** Boss Relic strip (hover tooltips) | 4-Slot Consumable Belt (clickable in Staging, hoverable anywhere).
* **Right:** Party & Pack (`I`), Act Map (`M`), Bestiary (`B`), Mute Audio, Pause Menu (`Esc`).

### All 14 Application State Machine Screens

1. **`MAIN_MENU`:** Live HD-2D dusk tavern courtyard diorama (4 idle pixel heroes right, distant monster silhouettes left, stone archway, flickering torches, drifting embers). Pixel-embossed Title + animated d20 crest; vertical navy-and-gold RPG command menu with animated gauntlet cursor: **Continue Run** *(only if save exists; hover shows Act, Node, Gold, 4 mini portraits)*, **New Run**, **Combat Sandbox**, **Adventurer's Guild**, **Bestiary**, **Settings**, **Credits**. Bottom-right version + Mute icon.
2. **`TAVERN_DRAFT`:** Live HD-2D tavern interior (roaring fireplace, oak bar, pixel bartender, 4 wooden tables). Six rolled Level 1 candidate sprites sit at tables; hovering a candidate card spotlights that exact 3D sprite with a gold ring + flourish. Top strip: Module selector, DM Challenge Tier selector, Free Rerolls left (`2/2`). Center: 6 parchment cards (animated portrait, 4d6 stats, spells, Alignment, Background, Trait/Flaw, 3-segment Offense/Support/Defense Behavior Bar, Lock toggle, Inspect `?`). Bottom dock: 4 Party Slots + Role Coverage + Background summary + Reroll Tavern + Embark (`4/4`) + Back.
3. **`ACT_MAP`:** Angled ~55° overhead tabletop view of an illustrated parchment map on a dark oak DM desk with flickering corner candles and pixel party token. Top Boss Medallion (hover for scouting). Scrollable 14-row branching ink map; pulsing valid next nodes; collapsible right-edge clickable Node Legend filter.
4. **`STAGING`:** Full HD-2D Act dungeon arena with translucent Hero/Enemy floor divider. Compact top Staging toolbar (Encounter Title, Quick Formation Presets, Overlay Toggles `R/T/D`, Sandbox encounter switcher). Drag-and-drop hero positioning with Reach/Range rings + click-to-move fallback; hover enemy for Intent Tether + stats; hover hero for AI Action Probability breakdown; collapsed right-edge Bench Drawer tab; bottom compact 4-hero Retro HUD; pulsing gold **ROLL INITIATIVE (`Space`)** button; dismissible bottom-left control hint pill.
5. **`COMBAT`:** Seamless transition from Staging. Top-left compact Speed (`0.5x/1x/2x/3x`) + Pause (`Space`) + Retry/Mute; Top-center Boss Strip (HP bar + 50% Phase 2 notch + Legendary Action timer + Legendary Resistance shield pips); diegetic sprite base rings (team/class ring, spinning Concentration halo that shatters on break, lit Reaction diamond pip); thin crisp sprite HP bars; staggered 0.6s cast wind-up rings + clickable overhead callout bubbles; anti-overlap floating d20/damage/crit popups; Bottom-left selective Corner Dice Tray; Bottom-right **collapsed-by-default** d20 Combat Log pill (`Log [L]`, max 290px wide when expanded with minimize `−` button and `All/Rolls/AI` filters); Bottom-center compact 4-hero Retro HUD + DM Inspiration button.
6. **`POST_COMBAT`:** Surviving heroes celebrate in the live HD-2D arena behind a centered parchment Victory card: Roster-Wide XP strip (`READY TO LEVEL` badges), Gold roll-up, Take All loot drops, 1-of-3 Magic Item Draft (Elites/Chests/Bosses, with proficiency checkmarks + Skip for Gold), collapsible **Battle Stats** drawer (Damage/Healing/Mitigated/Spells + single worst AI blunder), and **Continue** (or **Play Again** in Sandbox).
7. **`RECRUITMENT`:** Live HD-2D Guild Waystation (corkboard wall, Guildmaster counter, hearth, standing mercenary sprites). Header: Guild Tier Upgrade, Reroll Board, Leave Waystation. Left 70%: 4–5 Mercenary Contract cards (Pin, Hire, `PROMOTE!` badge, Hover Dossier). Right 30%: 2–3 Guild Services + Paid Inn Long Rest + conditional Temple Revival. Bottom Dock: 4 Active + 2 Bench roster with Dismiss (`+50% Gold` + gear strip confirmation).
8. **`CAMPFIRE`:** Live HD-2D night campsite with all 4–6 heroes seated around a crackling fire. Sub-State A: Two large parchment cards — **Long Rest** (100% HP/Slots, clear Wounded, open Level-Up Desk) vs. **Short Rest + 1 of 3 Camp Actions** (*Prune AI*, *Tactical Briefing*, *Scout Ahead*). Sub-State B (Level-Up Desk): Hero tab bar (`READY TO LEVEL` badges), Left column live-updating 3-segment Behavior Bar & exact cast odds, Right column Level-Up Points, Subclass/Spell/Feature/ASI-Feat pickers, Prepared Spell checkboxes, Undo, and Break Camp (warns on unspent points).
9. **`EVENT`:** Left 40% live HD-2D event vignette; Right 60% parchment journal with 2–3 choice buttons displaying Background auto-passes (`[CRIMINAL — AUTO-SUCCESS]`) or Skill Check odds (`[ARCANA +5 vs DC 14 — 60%]`), Corner Dice Tray roll, and Continue.
10. **`RELIC_DRAFT`:** Post-Boss illuminated stone pedestal; 3 ornate Boss Relic cards + between-Act transition summary + Confirm / Skip (`+25G`).
11. **`ROSTER_DRAWER` (Overlay, Hotkey `I`):** Two-pane Tabletop Rulebook over any in-run screen. Top 4 Active + 2 Bench tabs; Left full sheet + proficiencies + Behavior Bar; Right Weapon/Armor/3 Attunement/Tactical Directives + shared Party Pack grid with drag-and-drop, red proficiency warnings, and Strip All Gear button.
12. **`GUILD_HUB` & `BESTIARY` (Hotkey `B`):** Guild Hall meta-unlocks (Renown + 4 category tabs); leather-bound Monster Manual (Act 1–3 + Boss tabs, unseen silhouettes, unlocked AC/Saves/Resistances/AI Archetype/kill count).
13. **`PAUSE_MODAL` (`Esc`) & `SETTINGS_MODAL`:** Pause menu (Resume, Retry Battle on Sandbox/Tier 0–2, Settings, Save & Return to Title, Abandon Run w/ confirmation). Settings tabs: **Audio** (Master/SFX/Music/Ambient/Mute), **Display** (Live UI Scale `80%–140%` via `--ui-scale`, Fullscreen, Screen Shake, Damage Flash), **Gameplay** (Default Speed, Auto-Pause on 0 HP / Boss Phase 2 / Nat 1 Fumble, Floating Numbers, Exact d20 Rolls, Reset Tooltips).
14. **`RUN_SUMMARY`:** Victory sunrise or Wipe moonlit tavern; final party strip, run stats, Run MVP, Hall of Infamy (worst AI blunder), Renown earned & unlocks, New Run / Main Menu buttons.

### Hotkeys

* `Space` — Roll Initiative (Staging) / Pause & Resume (Combat)
* `1–4` — DM Inspiration veto on Hero 1–4
* `Q` / `E` — Combat Speed down / up (`0.5x`, `1x`, `2x`, `3x`)
* `R` — Toggle Range Rings
* `T` — Toggle Enemy Intent Tethers
* `D` — Toggle Floating Dice Math
* `L` — Toggle Combat Log
* `I` — Toggle Roster / Party Pack
* `M` — Toggle Act Map
* `B` — Toggle Bestiary
* `Esc` — Close Modal / Pause Menu
* `F9` — Toggle Developer Debug Overlay
