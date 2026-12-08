# Nat 1 Chronicles — Project Handoff Document

> **Living Status Document:** This file sits at the top level of the `nat-1-chronicles` GitHub repository as the single source of truth for project history, current status, and upcoming plans. Keep it updated on every milestone, pull request, deployment, or verification pass.

---

## 1. Project Snapshot

| Field | Value |
| :--- | :--- |
| **Working Title** | *Nat 1 Chronicles* (`GAME_TITLE` in `src/app/config.ts`) |
| **Tech Stack** | TypeScript, Vite 6, Three.js, Vitest, Web Audio API |
| **GitHub Repository** | `https://github.com/hembree8991-design/nat-1-chronicles` *(initial `main` branch staged for publish via GitHub plugin)* |
| **Live Site (GitHub Pages)** | `https://hembree8991-design.github.io/nat-1-chronicles/` *(auto-deployed on push to `main` via `.github/workflows/deploy.yml`)* |
| **Current Milestone** | **Milestone 1 — Core 5e Combat Sandbox** *(code complete, CI checks passing, live GitHub Pages deployment & browser verification pending)* |
| **Build & Test Status** | `npm run typecheck` (0 errors), `npm test` (13/13 passed), `npm run build` (passed) |
| **Live Browser QA Status** | **Pending** — to be verified against the deployed GitHub Pages site once published |
| **Last Updated** | 2026-12-07 |

---

## 2. Handoff Maintenance Protocol

Every contributor or session working on this repository via GitHub MUST keep `HANDOFF.md` up to date before concluding:
1. **Update Section 1 (Project Snapshot):** Refresh Current Milestone, Build & Test Status, Live Browser QA Status, Live Site status, and Last Updated date.
2. **Append to Section 4 (Project History & Changelog):** Record a dated entry summarizing changes merged, verification results, and deployment status.
3. **Update Section 5 (Current Status & Open Checklist):** Check off completed deliverables and browser checks, and list any open issues or regressions.
4. **Refresh Section 6 (Plans & Next Steps):** Keep immediate next actions and milestone plans accurate so the next session can pick up seamlessly from GitHub.

---

## 3. Architecture & Non-Negotiable Design Rules

Full design and UI specifications live in the repository:
- [docs/GDD.md](docs/GDD.md) — Core 5e adaptation rules, Tabletop Brain AI, Alignment perks, 3-Act bestiary, Boss mechanics, Roguelike loop.
- [docs/UI_SPEC.md](docs/UI_SPEC.md) — Dual aesthetic, Pointer-Events Layering Law, Viewport Safe-Zone Budget, 14-screen UI bible, hotkeys.
- [docs/ROADMAP.md](docs/ROADMAP.md) — File tree and Milestone 1–4 breakdown.

### Core Technical Invariants (Do Not Regress)
1. **100% Client-Side & Zero Generative AI:** All combat AI runs in the browser off local weighted probability tables (`src/sim/ai.ts`) and deterministic/seedable 5e math (`src/sim/dice.ts`, `src/sim/rules5e.ts`). No external fonts, API keys, or runtime network calls—ideal for static GitHub Pages hosting.
2. **Headless Simulation Isolation:** `src/sim/` and `src/data/` must contain **zero** Three.js or DOM imports. All communication with rendering, UI, and audio flows through `ICombatEngine` snapshots and the typed `CombatEvent` queue.
3. **Pointer-Events Layering Law:** `#ui-root` and all full-screen UI container wrappers enforce `pointer-events: none;`. Only interactive widgets (buttons, compact cards, open modals, open drawers, expanded log, clickable hero cast callout bubbles) set `pointer-events: auto;`.
4. **3D Raycast Hitboxes (`src/render/interactionController.ts`):** Every unit carries an invisible cylinder collider (`r = 0.55, h = 1.65`; `r = 0.78, h = 2.1` for boss). Keep `visible = true` with `opacity: 0, depthWrite: false, colorWrite: false` so Three.js `Raycaster` always picks units cleanly.
5. **Viewport Safe-Zone Budget:** Top Bar max `48px * var(--ui-scale)`, Bottom HUD max `155px * var(--ui-scale)`, Combat Log starts **collapsed** (`Log [L]`, max `290px` wide / `42vh` tall when expanded with `−` minimize), Unit Inspector max `260px` wide at top-left, Bench Drawer collapsed by default in Staging.
6. **GitHub Pages Relative Asset Base:** `vite.config.ts` sets `base: './'` so built assets resolve cleanly under `https://hembree8991-design.github.io/nat-1-chronicles/`.

---

## 4. Project History & Changelog

### 2026-12-07 — Initial Build, Milestone 1 Combat Sandbox & GitHub Pages Pipeline
- **Specifications Persisted:** Authored `docs/GDD.md`, `docs/UI_SPEC.md`, and `docs/ROADMAP.md`, plus shared constants (`src/app/config.ts`) and TypeScript contracts (`src/sim/types.ts`).
- **5e Simulation & Data (`src/sim/`, `src/data/`, `tests/`):** Implemented seedable d20/dice engine, 5e rules & Alignment perks, weighted Tabletop Brain AI (`getActionProbabilities`), spatial AoEs/body-blocking/reach/reactions/Concentration/Death Saves/Wounded stacks/75s Sudden Death, 4 Level 3 heroes (Fighter *Stalwart*, Cleric *Glory Hound*, Rogue *Opportunist*, Wizard *Trigger-Happy*), 2 Sandbox encounters (`goblin_warband`, `bugbear_miniboss` w/ Phase 2, 1.2s Cone Cleave, 12s Legendary Action, 1 Legendary Resistance), and `keywords.ts`. All **13/13** unit tests pass in `tests/combatEngine.test.ts`.
- **HD-2D Three.js Renderer (`src/render/`):** Implemented procedural 16-bit pixel-art sprites (`spriteFactory.ts`, `NearestFilter`), lit HD-2D stone dungeon diorama & dynamic safe-zone camera framing (`arenaBuilder.ts`), floor-plane drag-and-drop + click-to-move + Reach/Range rings + Intent Tethers (`interactionController.ts`), diegetic rings/halos/telegraphs/projectiles (`vfxManager.ts`), and `SceneManager` integration.
- **Retro UI & Audio (`src/app/`, `src/audio/`, `src/ui/`, `src/styles/`, `src/main.ts`):** Implemented dual navy-gold / parchment theme (`--ui-scale` `0.8–1.4`), `StateMachine`, `SaveManager`, Web Audio retro synth SFX (`AudioManager`), live HD-2D `MAIN_MENU`, `STAGING` & `COMBAT` toolbars, Boss HP strip, Bottom 4-hero HUD, clickable staggered cast callouts, selective Corner Dice Tray, collapsed-by-default Combat Log, compact Inspector, Post-Combat stats + worst AI blunder modal, Settings/Pause/Credits/`F9` Debug modals, keyword tooltips, toasts, and `window.__NAT1_DEBUG__`.
- **GitHub & Pages Configuration:** Configured `vite.config.ts` (`base: './'`), `.gitignore`, `.github/workflows/deploy.yml`, `README.md`, and this `HANDOFF.md`. Verified `npm run typecheck` (0 errors), `npm test` (13/13), and `npm run build` (`./dist`). Ready to publish to GitHub via the GitHub plugin and deploy to GitHub Pages.

---

## 5. Current Status & Open Checklist

### Milestone 1 Deliverables
- [x] Master Spec persisted (`docs/GDD.md`, `docs/UI_SPEC.md`, `docs/ROADMAP.md`)
- [x] Pure TypeScript 5e Combat Engine & Data (`src/sim/`, `src/data/`)
- [x] HD-2D Three.js Renderer & Drag-and-Drop (`src/render/`)
- [x] Retro Navy/Parchment UI, Audio, Settings & Persistence (`src/ui/`, `src/audio/`, `src/app/`)
- [x] Unit Tests (`13/13` passing in `tests/combatEngine.test.ts`)
- [x] TypeScript Typecheck & Vite Production Build (`dist/` verified)
- [x] GitHub Pages CI/CD Workflow (`.github/workflows/deploy.yml`) & `HANDOFF.md`
- [ ] **GitHub Publish & Pages Deployment:** Create/push `hembree8991-design/nat-1-chronicles` (`main` branch) via GitHub plugin, enable **GitHub Pages (Source: GitHub Actions)**, and confirm live deploy at `https://hembree8991-design.github.io/nat-1-chronicles/`.
- [ ] **Live Site Browser Verification (on deployed GitHub Pages URL):**
  - [ ] Main Menu HD-2D backdrop, Settings UI Scale persistence across reload, Audio Mute toggle
  - [ ] Unobstructed battlefield safe-zones (Top Bar <=48px, Bottom HUD <=155px), collapsed Combat Log pill (`Log [L]`), expand <=290px & minimize (`−`)
  - [ ] Hero drag-and-drop (Right-Half clamp, Reach/Range rings, sim coordinate update) & Click-to-Move fallback
  - [ ] Enemy hover Intent Tether + stats, Hero hover AI Action Probabilities, Formation presets (`2F / 2B`, `1 Tank / 3 Back`, `Spread`, `Reset`)
  - [ ] Roll Initiative (`Space`) -> Corner Dice Tray, live pixel combat + shadows, 0.6s cast callout bubbles, DM Inspiration veto & AI reroll
  - [ ] Speed (`0.5x–3x`), `Space` Pause, `Esc` Pause Menu, Mini-Boss encounter toggle (Boss HP strip + 1.2s red AoE telegraph), Post-Combat Victory/Defeat modal + Battle Stats + Play Again

---

## 6. Plans & Next Steps

### Immediate Next Steps
1. **Publish & Deploy to GitHub Pages (via GitHub Plugin):**
   - Create public repo `hembree8991-design/nat-1-chronicles` and push `main`.
   - Enable GitHub Pages with **Source: GitHub Actions** so `.github/workflows/deploy.yml` runs `typecheck`, `test`, `build`, and deploys `./dist`.
   - Verify the live site at `https://hembree8991-design.github.io/nat-1-chronicles/` loads cleanly with zero console errors.
2. **Verify Live Site Interactive Gameplay:**
   - Walk through the Live Site Browser Verification checklist above directly against the deployed GitHub Pages URL, fix any visual/control issues via commits to `main`, and update Section 1 & Section 5 here.

### Upcoming Feature Milestones
- **Milestone 2 — Roguelike Loop & Map Progression:** `TAVERN_DRAFT` (4d6 rolled recruits at tavern tables), `ACT_MAP` (14-node branching map), `CAMPFIRE` (Long/Short Rest, Level-Up Desk, Prune AI / Tactical Briefing / Scout Ahead), `EVENT` (`?` skill checks & Background auto-passes), `ROSTER_DRAWER` (`I` equipment/attunement/directives/consumables), and browser-persisted Run state.
- **Milestone 3 — Recruitment, Waystations, Full 3-Act Content & Relics:** `RECRUITMENT` (Guild Tiers 1–5, Pins, Promotions Bronze->Silver->Gold, Inn, Temple Revival), full Act 1–3 Bestiary & Act Bosses, `RELIC_DRAFT`, full class/subclass roster (Levels 1–12).
- **Milestone 4 — Meta-Progression, Ascension & Polish:** `GUILD_HUB`, `BESTIARY` (`B`), DM Challenge Tiers (Ascension 1–10), `RUN_SUMMARY`, and final audio/visual polish.

---

## 7. CI/CD & Repository Workflow

Every push to `main` automatically runs `.github/workflows/deploy.yml` on GitHub Actions (`ubuntu-latest`, Node 22):
1. `npm ci`
2. `npm run typecheck`
3. `npm test`
4. `npm run build` (outputs static bundle to `dist/`)
5. Uploads `./dist` and deploys to GitHub Pages (`github-pages` environment).
