# NAT 1 CHRONICLES (v3.0) — Technical Architecture & Roadmap

## 8. Technical Architecture & File Tree

1. **Strict Headless Simulation (`src/sim/`):** Zero Three.js or DOM imports. All 5e math, d20 rolls, Action Timers, 2D coordinates, body-blocking physics, Weighted AI tables, Spell Slots, Concentration, Reactions, Boss Legendary Actions, Death Saves, and Sudden Death live here.
2. **Typed Visual Event Queue:** Emits events (`INITIATIVE_ROLLED`, `CAST_WINDUP_START`, `SPELL_CAST`, `ATTACK_ROLLED`, `DAMAGE_DEALT`, `HEAL_APPLIED`, `CONCENTRATION_BROKEN`, `REACTION_TRIGGERED`, `LEGENDARY_ACTION`, `DEATH_SAVE_ROLLED`, `INSPIRATION_REROLL`) consumed by `src/render/`, `src/ui/`, and `src/audio/`.
3. **HD-2D Renderer (`src/render/`):** Procedural pixel-art sprite sheets drawn onto offscreen `<canvas>` (`24×24` Heroes/Goblins, `32×32`–`40×40` Elites/Bosses), `THREE.NearestFilter`, `generateMipmaps = false`, upright `PlaneGeometry` with `MeshStandardMaterial` (`alphaTest: 0.5`), real cast shadows under flickering `PointLight` torches, 2-frame idle bob, lunge attack, raised-hands cast pose, hit flash, knocked-down Death Save pose, diegetic ground rings (team/class, spinning Concentration halo, lit Reaction diamond pip), AoE floor telegraphs, and generous invisible raycast hitboxes.
4. **Procedural Retro Audio (`src/audio/audioManager.ts`):** Swappable Web Audio API synth SFX (dice clatter, sword hit, spell wind-up chime, Nat 20 impact, Nat 1 clunk, heal shimmer, concentration shatter, boss roar, UI cursor blips) wired to Settings volume/mute controls.
5. **App Router & Persistence (`src/app/`):** Clean `stateMachine.ts` handling all 14 ScreenIds and `saveManager.ts` persisting Settings, Meta-Profile, and Run State to `localStorage`.

```text
docs/
  GDD.md
  UI_SPEC.md
  ROADMAP.md
src/
  app/
    stateMachine.ts
    saveManager.ts
    config.ts
  audio/
    audioManager.ts
  sim/
    types.ts
    dice.ts
    rules5e.ts
    ai.ts
    combatEngine.ts
    characterGen.ts
  data/
    classes.ts
    spells.ts
    traits.ts
    enemies.ts
    encounters.ts
    keywords.ts
  render/
    sceneManager.ts
    spriteFactory.ts
    arenaBuilder.ts
    interactionController.ts
    vfxManager.ts
  ui/
    uiRoot.ts
    mainMenu.ts
    hud.ts
    stagingToolbar.ts
    callouts.ts
    diceTray.ts
    combatLog.ts
    inspector.ts
    postCombat.ts
    modals.ts
    tooltips.ts
    toasts.ts
  main.ts
```

---

## 9. Parallel Swarm Execution Plan (Milestone 1 Complete)

* **Track A (Headless 5e Simulation & Data — `src/sim/`, `src/data/`):**
  * Pure-TypeScript real-time 2D-plane 5e combat engine, d20 math, 6s Action Timers, body-blocking & reach/range collision, spatial AoEs (Cones/Lines/Circles with friendly fire), Concentration, Reactions, Death Saves, Wounded stacks, Sudden Death (75s), Alignment stat modifiers, and Weighted AI with exact probability inspection (`getActionProbabilities(unit)`).
  * 4 Level 3 Heroes: Fighter (*Stalwart*, *Lawful Good*), Cleric (*Glory Hound*, *Chaotic Good*), Rogue (*Opportunist*, *True Neutral*), Wizard (*Trigger-Happy*, *Chaotic Neutral*).
  * 2 Sandbox Encounters: Standard Skirmish (`goblin_warband`) and Mini-Boss Test (`bugbear_miniboss`).
  * Unit tests verifying AI weight probabilities, Concentration breaks, DM Inspiration rerolls, Death Saves, zone clamping, and Boss mechanics.
* **Track B (HD-2D Three.js Renderer & Bulletproof Drag Controls — `src/render/`):**
  * `spriteFactory.ts`, `arenaBuilder.ts`, `interactionController.ts`, `vfxManager.ts`, `sceneManager.ts`.
  * Generous invisible 3D hitboxes, `y=0` floor plane raycasting, pointer capture drag-and-drop with Right-Half clamping + separation, click-to-select + click-to-move fallback, Reach/Range rings, Enemy Intent Tethers, dynamic viewport safe-zone camera framing.
* **Track C (App Shell, Retro UI, Audio & Polish — `src/app/`, `src/audio/`, `src/ui/`):**
  * `pointer-events: none` wrapper discipline, `--ui-scale` (`80%–140%`), Web Audio synth SFX, `MAIN_MENU`, `SETTINGS_MODAL`, `PAUSE_MODAL`, Global Keyword Tooltips, Toasts, Staging & Combat Toolbars, Boss HP Strip, Bottom 4-Hero Retro HUD, clickable staggered 0.6s Cast Callout Bubbles, Corner Dice Tray, collapsed-by-default Combat Log (`Log [L]`, max 290px wide, `−` minimize), compact Inspector, Post-Combat modal.
* **Track D (Independent Verifier — Build, Unit Tests & Interactive `/browser` QA):**
  * `tsc --noEmit`, `vitest run`, `vite build`, and live Browser Preview validation of every check in Section 10.

---

## 10. Mandatory Interactive Browser Verification Gate (Milestone 1)

1. **Main Menu & Settings:** Live HD-2D backdrop renders cleanly; opening Settings and dragging the UI Scale slider visibly rescales UI elements and persists across reload; Audio Mute toggles cleanly.
2. **Unobstructed Battlefield & Collapsed Log:** Entering Combat Sandbox shows all 4 heroes on the right and all 5 enemies on the left completely unobstructed between the Top Bar and Bottom HUD. The Combat Log starts **collapsed** to a small bottom-right pill, expands to at most 290px wide on click or `L`, and minimizes cleanly via its `−` button.
3. **Working Drag-and-Drop & Click-to-Move:** Clicking and dragging a hero sprite across the right half of the arena visibly moves the sprite, projects Reach/Range ground rings during drag, clamps cleanly to the right half, and updates the hero's simulation coordinates. Clicking a hero and clicking an open right-half spot also moves them.
4. **Hover Affordances:** Hovering an enemy displays their dotted Initial Target Intent Tether and stats; hovering a hero shows their AI Action Probability breakdown; Quick Formation Presets rearrange all 4 heroes immediately.
5. **Live Combat, Cast Bubbles & DM Inspiration:** Clicking **Roll Initiative** (or pressing `Space`) triggers the Corner Dice Tray Initiative roll, starts real-time movement/combat with crisp pixel sprites and cast shadows, pops readable overhead 0.6s spell callout bubbles, and clicking a callout bubble (or pressing `1–4` / DM Inspiration) pauses briefly, rolls a veto die, and forces an AI reroll.
6. **Controls, Boss Toggle & Post-Combat:** Speed buttons (`0.5x/1x/2x/3x`), `Space` Pause, `Esc` Pause Menu, Mini-Boss Encounter toggle (showing Boss HP strip + 1.2s red AoE telegraph), and the Post-Combat Victory/Defeat screen with collapsible Battle Stats + Play Again all function cleanly.

---

## Future Milestones (Post-Milestone 1)

* **Milestone 2 — Roguelike Loop & Map Progression:** Tavern Draft (`TAVERN_DRAFT`), 14-Node 3-Act Branching Map (`ACT_MAP`), Campfire Long/Short Rest & Level-Up Desk (`CAMPFIRE`), Dungeon Events (`EVENT`), Equipment/Attunement/Directives/Consumables (`ROSTER_DRAWER`), and Run Persistence.
* **Milestone 3 — Recruitment, Waystations, Full 3-Act Content & Relics:** Recruitment Office (`RECRUITMENT`), Guild Tier Promotions, Full Act 1–3 Bestiary & Act Bosses, Boss Relic Draft (`RELIC_DRAFT`), and full class/subclass roster (Levels 1–12).
* **Milestone 4 — Meta-Progression, Ascension & Polish:** Adventurer's Guild Hub (`GUILD_HUB`), Bestiary Monster Manual (`BESTIARY`), DM Challenge Tiers (Ascension 1–10), Run Summary (`RUN_SUMMARY`), and full audio/visual polish.
