# Nat 1 Chronicles — Project Handoff Document

> **Living Status Document:** This file sits at the top level of the `nat-1-chronicles` GitHub repository as the single source of truth for project history, current status, and upcoming plans. Keep it updated on every milestone, pull request, deployment, or verification pass.

---

## 1. Project Snapshot

| Field | Value |
| :--- | :--- |
| **Working Title** | *Nat 1 Chronicles* (`GAME_TITLE` in `src/app/config.ts`) |
| **Tech Stack** | TypeScript, Vite 6, Three.js, Vitest, Web Audio API |
| **GitHub Repository** | `https://github.com/hembree8991-design/nat-1-chronicles` *(public repository live, `main` pushed)* |
| **GitHub Workflow** | `gh` CLI (`2.106.1`) over HTTPS via `gh auth setup-git` as `hembree8991-design` (`repo`, `workflow` scopes); auto-deploys via `.github/workflows/deploy.yml` |
| **Live Site (GitHub Pages)** | `https://hembree8991-design.github.io/nat-1-chronicles/` *(live, Source = GitHub Actions via `.github/workflows/deploy.yml`)* |
| **Current Milestone** | **Milestone 1 — Core 5e Combat Sandbox** *(live on GitHub Pages, initial load verified; interactive gameplay checklist QA pending)* |
| **Build & Test Status** | `npm run typecheck` (0 errors), `npm test` (13/13 passed), `npm run build` (passed) |
| **Live Browser QA Status** | **Initial Load Verified** — live URL loads HTTP 200 with Three.js HD-2D scene, Main Menu UI, and 0 console/network errors; full interactive gameplay checklist pending |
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

### 2026-12-07 — Document Working GitHub CLI & Actions Pages Workflow
- **Workflow Documentation Updated:** Updated `README.md` and `HANDOFF.md` Section 7 to document the verified **GitHub CLI (`gh`) + Git HTTPS (`gh auth setup-git`) + GitHub Actions Pages** workflow (replacing prior GitHub plugin assumptions).

### 2026-12-07 — GitHub Repository Published & GitHub Pages Live
- **Repository & Branch Push:** Created public repository `hembree8991-design/nat-1-chronicles` and pushed `main` (`60b08ea`) via authenticated `gh` CLI.
- **GitHub Pages Enabled:** Configured GitHub Pages with **Source = GitHub Actions** (`build_type: workflow`), serving at `https://hembree8991-design.github.io/nat-1-chronicles/`.
- **Deployment Workflow Verified:** `.github/workflows/deploy.yml` run `47976628200` succeeded (`build` job: `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, artifact upload; `deploy` job: Pages deployment).
- **Live Site Smoke Check:** Verified `https://hembree8991-design.github.io/nat-1-chronicles/` loads cleanly (HTTP `200`, all JS/CSS assets `200`, HD-2D Three.js canvas + Main Menu UI rendered, `0` console/page errors).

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
- [x] **GitHub Publish & Pages Deployment:** Created/pushed `hembree8991-design/nat-1-chronicles` (`main` branch), enabled **GitHub Pages (Source: GitHub Actions)**, and confirmed live deploy + clean load at `https://hembree8991-design.github.io/nat-1-chronicles/`.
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
1. **Verify Live Site Interactive Gameplay (or Advance to Milestone 2):**
   - GitHub repository creation, `main` push, GitHub Pages (`Source = GitHub Actions`), and live initial-load verification are complete.
   - Next decision: walk through the 6-item **Live Site Browser Verification** gameplay checklist in Section 5 against `https://hembree8991-design.github.io/nat-1-chronicles/` (fixing any visual/control issues via commits to `main`), or proceed directly to **Milestone 2**.

### Upcoming Feature Milestones
- **Milestone 2 — Roguelike Loop & Map Progression:** `TAVERN_DRAFT` (4d6 rolled recruits at tavern tables), `ACT_MAP` (14-node branching map), `CAMPFIRE` (Long/Short Rest, Level-Up Desk, Prune AI / Tactical Briefing / Scout Ahead), `EVENT` (`?` skill checks & Background auto-passes), `ROSTER_DRAWER` (`I` equipment/attunement/directives/consumables), and browser-persisted Run state.
- **Milestone 3 — Recruitment, Waystations, Full 3-Act Content & Relics:** `RECRUITMENT` (Guild Tiers 1–5, Pins, Promotions Bronze->Silver->Gold, Inn, Temple Revival), full Act 1–3 Bestiary & Act Bosses, `RELIC_DRAFT`, full class/subclass roster (Levels 1–12).
- **Milestone 4 — Meta-Progression, Ascension & Polish:** `GUILD_HUB`, `BESTIARY` (`B`), DM Challenge Tiers (Ascension 1–10), `RUN_SUMMARY`, and final audio/visual polish.

---

## 7. CI/CD & Repository Workflow

### Local GitHub Tooling & Authentication
This project uses the **GitHub CLI (`gh`)** with Git over HTTPS rather than an Antigravity Marketplace GitHub plugin:
- **Windows CLI path:** `C:\Program Files\GitHub CLI\gh.exe` (add `C:\Program Files\GitHub CLI` to `$env:PATH` if a shell session has not refreshed PATH).
- **Required scopes & Git credential setup:**
  ```powershell
  gh auth login --hostname github.com --git-protocol https --web --scopes repo,workflow
  gh auth setup-git
  ```
  - The `workflow` scope is required whenever commits touch `.github/workflows/`.
- **Verify active auth:** `gh auth status` (must show `hembree8991-design` on `github.com` with `repo` and `workflow` scopes and `https` protocol).

### Standard Commit & Deploy Flow
1. Run local verification before committing:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```
2. Update `HANDOFF.md` per Section 2 (Handoff Maintenance Protocol).
3. Stage, commit, and push to `origin main` (`https://github.com/hembree8991-design/nat-1-chronicles.git`).

### GitHub Actions Pages Pipeline (`.github/workflows/deploy.yml`)
Every push to `main` (or manual `workflow_dispatch`) automatically runs `.github/workflows/deploy.yml` on GitHub Actions (`ubuntu-latest`, Node 22):
1. `npm ci`
2. `npm run typecheck`
3. `npm test`
4. `npm run build` (outputs static bundle to `dist/`)
5. Configures Pages (`actions/configure-pages@v5`), uploads `./dist` (`actions/upload-pages-artifact@v3`), and deploys to the `github-pages` environment (`actions/deploy-pages@v4`).

Manual trigger:
```bash
gh workflow run deploy.yml -R hembree8991-design/nat-1-chronicles --ref main
```

### Operational `gh` Commands
```bash
# List recent workflow runs
gh run list -R hembree8991-design/nat-1-chronicles --limit 5

# Watch a deployment run until completion (exits non-zero on failure)
gh run watch <run-id> -R hembree8991-design/nat-1-chronicles --exit-status

# Verify GitHub Pages is configured for Source = GitHub Actions (build_type: "workflow")
gh api repos/hembree8991-design/nat-1-chronicles/pages
```
