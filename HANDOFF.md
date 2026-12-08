# Nat 1 Chronicles — Project Handoff Document

> **Living Status Document:** This file sits at the top level of the `nat-1-chronicles` GitHub repository as the single source of truth for project history, current status, and upcoming plans. Keep it updated on every milestone, commit to `main`, deployment, or verification pass.

---

## 1. Project Snapshot

| Field | Value |
| :--- | :--- |
| **Working Title** | *Nat 1 Chronicles* (`GAME_TITLE` in `src/app/config.ts`) |
| **Tech Stack** | TypeScript, Vite 6, Three.js, tsx, Web Audio API |
| **Environment** | **Cloud-only** (remote Linux VM; no local workstation, no local-only workflows or paths) |
| **GitHub Repository** | `https://github.com/hembree8991-design/nat-1-chronicles` *(public repository, strict `main`-only — never create other branches or PRs)* |
| **GitHub Workflow** | Pre-authenticated cloud `git` & `gh` CLI; **always commit and push directly to `main`** (no feature branches, no PRs); auto-deploys via `.github/workflows/deploy.yml` |
| **Live Site (GitHub Pages)** | `https://hembree8991-design.github.io/nat-1-chronicles/` *(deployed from `main` via `.github/workflows/deploy.yml`)* |
| **Current Milestone** | **Milestone 2 + Wave 1 Rebalance & Difficulty Modes (Story / Normal / Hard / Hell)** *(pushed to `main`)* |
| **Build & Test Status** | `npm run typecheck` (`0` errors across `tsconfig.json` & `tsconfig.sim.json`), `npm test` (`tsx scripts/simSmoke.ts`, all checks passing — Wave 1 Story Lvl 1 `100.0%` win rate), `npm run build` (`73 modules`, built cleanly), decoupling check (`0` violations) |
| **Testing Procedures** | **Agent:** automated CLI verification (`typecheck`, `test`, `build`, decoupling) + verify GitHub Actions Pages deploy. **User:** performs **all** functional/browser testing on live GitHub Pages (`https://hembree8991-design.github.io/nat-1-chronicles/`) |
| **Last Updated** | 2026-12-07 |

---

## 2. Handoff Maintenance Protocol

Every contributor or session working on this repository in the cloud environment MUST keep `HANDOFF.md` up to date before pushing to `main`:
1. **Update Section 1 (Project Snapshot):** Refresh Current Milestone, Build & Test Status, Testing Procedures/Live Site status, and Last Updated date.
2. **Append to Section 4 (Project History & Changelog):** Record a dated entry summarizing changes pushed to `main`, verification results, and deployment status.
3. **Update Section 5 (Current Status & Open Checklist):** Check off completed deliverables and list any open issues or regressions.
4. **Refresh Section 6 (Plans & Next Steps):** Keep immediate next actions and milestone plans accurate so the next cloud session can pick up seamlessly from `origin/main`.

---

## 3. Architecture & Non-Negotiable Design Rules

Full design and UI specifications live in the repository:
- [docs/GDD.md](docs/GDD.md) — Core 5e adaptation rules, Tabletop Brain AI, Alignment perks, 3-Act bestiary, Boss mechanics, Economy & Promotion rules, Difficulty Modes, Wave 1 tuning, Roguelike loop.
- [docs/UI_SPEC.md](docs/UI_SPEC.md) — Dual HD-2D aesthetic, Pointer-Events Layering Law, Viewport Safe-Zone Budget, 14-screen UI bible, hotkeys.
- [docs/ROADMAP.md](docs/ROADMAP.md) — Milestone 1–4 progress checklist and deliverables.

### Core Technical & Workflow Invariants (Do Not Regress)
1. **100% Client-Side, Hands-Off Combat & Zero Generative AI:** Once combat starts (`Roll Initiative`), the player cannot issue manual movement/attack/spell commands (only DM Inspiration cast vetoes). All AI decisions run client-side via weighted probability tables (`src/sim/ai.ts`) and seeded 5e math (`src/sim/dice.ts`, `src/sim/rules5e.ts`).
2. **Headless Simulation Isolation:** `src/sim/` and `src/data/` must contain **zero** `three`, `document`, or `window` imports (enforced via `tsconfig.sim.json` and `rg`/`grep` checks).
3. **Pointer-Events Layering Law:** `#ui`, `#ui-world`, `.tavern-screen`, `.recruitment-screen`, and full-screen wrappers enforce `pointer-events: none;`. All interactive controls (`.retro-panel`, `.parchment`, `.retro-btn`, modals, drawers, expanded logs, clickable callout bubbles) must keep `pointer-events: auto;` so both Three.js arena raycasting (`src/ui/stagingControls.ts`) and DOM buttons (`.roll-init-cta`, `Hide Log (L)`) work cleanly.
4. **Viewport Safe-Zone Budget:** Top Bar max `48px * var(--ui-scale)`, Bottom HUD max `155px * var(--ui-scale)`, `.roll-init-cta` cleared cleanly above `.hud-dock`, Combat Log collapsed by default (`Log [L]`), and `.tavern-bottom-dock` wrapping cleanly at `1280x800`.
5. **GitHub Pages Relative Asset Base:** `vite.config.ts` keeps `base: './'` and audio/public asset paths use relative URLs (`./assets/audio/music/title%20theme/first_light_particles.wav`) so deployed assets resolve cleanly under `https://hembree8991-design.github.io/nat-1-chronicles/`.
6. **Cloud-Only Environment & Strict `main`-Only Git Policy:** All development, automated checks, builds, and GitHub operations run strictly in the cloud environment (no local anything). Every GitHub push MUST go directly to `main` — **never create other branches and never open Pull Requests**.
7. **Testing Split (Automated CLI vs. User Live Pages QA):** All functional and browser testing is performed **exclusively by the user on the live GitHub Pages site** (`https://hembree8991-design.github.io/nat-1-chronicles/`). Do **not** start dev servers or launch browser subagents for functional QA unless the user explicitly asks; instead, verify via CLI (`npm run typecheck`, `npm test`, `npm run build`, decoupling check), push to `main`, and confirm the GitHub Actions deploy succeeds.

---

## 4. Project History & Changelog

### 2026-12-07 — Testing Procedures Policy Codified (`main`)
- **Testing Split Documented (`HANDOFF.md` Sections 1, 3 & 7):** Codified that agents perform automated CLI checks (`npm run typecheck`, `npm test`, `npm run build`, sim/DOM decoupling) and verify `.github/workflows/deploy.yml` succeeds, while **all functional and browser testing is performed by the user directly on the live GitHub Pages site** (`https://hembree8991-design.github.io/nat-1-chronicles/`).

### 2026-12-07 — Wave 1 Rebalance & 4 Selectable Difficulty Modes (`main`)
- **Difficulty Modes (`src/sim/difficulty.ts`, `combatEngine.ts`, `economy.ts`, `saveManager.ts`):** Added four selectable difficulty modes — **Story** (default), **Normal**, **Hard**, and **Hell** — persisted in active `RunState`, `Settings`, and documented in `docs/GDD.md`:
  - **Story (Default):** `0.70x` enemy HP, `0.65x` enemy damage, `-2` enemy attack/DC penalty, `1.15x` slower enemy action timers, `+20%` hero HP cushion, `1.25x` Gold/XP gain.
  - **Normal:** `1.00x` enemy HP/damage/timers, `+0` attack/DC mod, standard Gold/XP.
  - **Hard:** `1.25x` enemy HP, `1.20x` enemy damage, `+1` enemy attack/DC bonus, `0.90x` faster enemy timers, `1.20x` Gold gain.
  - **Hell:** `1.50x` enemy HP, `1.40x` enemy damage, `+2` enemy attack/DC bonus, `0.80x` faster enemy timers, `1.35x` Gold gain.
- **Wave 1 Opener Rebalance (`src/data/enemies.ts`, `src/data/encounters.ts`, `src/screens/combatScreen.ts`):** Added `wave1` (*Wave 1: Borderland Scouts*) as the default New Run opening battle against 3 light enemies — 2× `Goblin Scout` (`11` base HP, `AC 12`, `+3`, `1d4+1` piercing) and 1× `Goblin Slinger` (`9` base HP, `AC 11`, `+3`, `1d4+1` bludgeoning) — cleanly spaced at `x: -16, y: ±10` and `x: -34, y: 0`.
- **UI & Live Sync (`tavernDraftScreen.ts`, `settingsModal.ts`, `mainMenuScreen.ts`, `topBar.ts`, `postCombatModal.ts`, `main.ts`, `style.css`):** Added interactive Difficulty selectors in Tavern Draft and Settings → Gameplay (with live modifier summaries), active difficulty pill on Main Menu (`New Run`), Top Bar, and Post-Combat modal (alongside `+Gold` and `+XP` spoils), and live Staging refresh when switching difficulty.
- **Verification (`nat-1-chronicles` on `main`):**
  - `npm run typecheck`: `0` errors (`tsconfig.json` & `tsconfig.sim.json`).
  - `npm test`: passed (`Wave 1` Story Lvl 1 party `100.0%` win rate across `100` runs; strict Story/Normal/Hard/Hell HP, timer, Atk/DC, Hero HP cushion, and Gold/XP assertions passing; `Skirmish` Normal `77.5%`, `Mini-Boss` Normal `46.5%`).
  - `npm run build`: `exit 0` (`73 modules`).
  - Decoupling check (`src/sim/`, `src/data/`): `0` DOM/Three.js references.

### 2026-12-07 — Cloud-Only Environment & Strict `main`-Only Git Policy (`main`)
- **Cloud-Only Workflow:** Transitioned project operations to a strictly cloud-only environment — removed all local workstation, Windows CLI (`C:\Program Files\GitHub CLI\gh.exe`), and local-only setup assumptions from `HANDOFF.md`.
- **Strict `main`-Only GitHub Policy:** Mandated that all GitHub operations commit and push directly to `origin main` with zero feature/topic branches and zero Pull Requests.

### 2026-12-07 — Milestone 1.5 & Milestone 2: HD-2D Shell, Title Music, Tavern Draft, Recruitment & Roster Drawer (`main`)
- **Title Music & Audio Pipeline (`src/audio/audioManager.ts`, `public/assets/audio/music/title theme/first_light_particles.wav`):** Added `first_light_particles.wav` (~24.1 MB) and wired looping `'title'` playback into `WebAudioManager` (`playMusic`, `getMusicState`), hooked up to `MAIN_MENU` with live Master/Music slider & Mute support and graceful fallbacks for unloaded tracks.
- **HD-2D Retro App Shell (Milestone 1.5):** Upgraded to full 14-screen `AppStateMachine` + `Router` (`src/app/stateMachine.ts`, `src/app/router.ts`), persistent `SaveManager` (`localStorage`), global `hotkeys.ts`, global keyword tooltips (`tooltips.ts`), retro toast system (`toast.ts`), dual navy-gold (`#0d152a`) / aged parchment (`#efe2c4`) CSS theme (`src/style.css`), `UnitView` + procedural pixel sprites + lighting/particles/bloom (`src/render/`), `arenaDiorama`, `courtyardDiorama`, Boss HP strip, Pixel Dice Tray, clickable wind-up Inspiration bubbles + `1–4` hotkeys, `BattleStatsTracker` + worst `AI_BLUNDER` modal, and `75s` `SUDDEN_DEATH` stalemate fatigue.
- **Procedural Character Gen, Gear & Economy (`src/data/races.ts`, `backgrounds.ts`, `items.ts`, `src/sim/characterGen.ts`, `economy.ts`):**
  - `4d6 drop lowest` stat generation with `16+` gold and `<=8` crimson highlights, 8 Races, 7 Backgrounds + party perks, proficiencies, Traits/Flaws, Alignments, 3-segment Tendency Bar, and live AI action odds.
  - 17 gear items (Common/Uncommon/Rare/Cursed) and 6 consumables, shared Party Pack, 4 Active + 2 Bench roster slots, Weapon/Armor/3 Attunement slots with proficiency checks/warnings, 4-slot Consumable Belt usable in Staging, strict Level + Guild Tier contract pricing, Pin/Lock, Rerolls, Guild Tier upgrades (`1–5`), Bronze → Silver → Gold Promotions + Feat + AI trim + 1-of-3 Magic Item Draft, `50%` Gold Severance Refund, and zero-loss gear return on dismissal or combat death.
- **Milestone 2 Screens, Dioramas & HUD Wiring:** Built `tavernDiorama.ts`, `waystationDiorama.ts`, `TAVERN_DRAFT` (`tavernDraftScreen.ts`), `RECRUITMENT` (`recruitmentScreen.ts`), and `ROSTER_DRAWER` (`I` hotkey overlay in `rosterDrawerOverlay.ts`); wired live `RunState` across `topBar.ts`, `benchDrawer.ts`, `stagingBar.ts`, `postCombatModal.ts`, `combatScreen.ts`, and `main.ts` (`window.__game`).
- **Verification & Build (`nat-1-chronicles` on `main`):**
  - `npm ci`: `exit 0`.
  - `npm run typecheck` (`tsconfig.json` & `tsconfig.sim.json`): `0` errors.
  - `npm test` (`tsx scripts/simSmoke.ts`): passed (`Standard Skirmish` 77.5% win / `41.1s` avg; `Mini-Boss` 46.5% win / `38.2s` avg; determinism, `AppStateMachine`, and M2 CharacterGen/Loot/Bench/Promotion/Economy assertions all passing).
  - `npm run build`: `exit 0` (`72 modules`, `dist/assets/audio/music/title theme/first_light_particles.wav` present).
  - Decoupling check (`src/sim/*.ts`, `src/data/*.ts`): `0` DOM/Three.js references.
  - Browser QA: `0` console/page errors across Main Menu audio/Settings, `TAVERN_DRAFT` at `1280x800`, `ROSTER_DRAWER` equip/proficiency warnings, Consumable Belt usage, `RECRUITMENT` (contracts, promotions, 1-of-3 draft, dismissal + gear return + 50% refund), Bench swaps, and direct mouse click into `2x` autonomous Combat.

### 2026-12-07 — Document Working GitHub CLI & Actions Pages Workflow
- **Workflow Documentation Updated:** Updated `README.md` and `HANDOFF.md` Section 7 to document the verified **GitHub CLI (`gh`) + Git HTTPS (`gh auth setup-git`) + GitHub Actions Pages** workflow.

### 2026-12-07 — GitHub Repository Published & GitHub Pages Live
- **Repository & Branch Push:** Created public repository `hembree8991-design/nat-1-chronicles` and pushed `main` (`60b08ea`) via authenticated `gh` CLI.
- **GitHub Pages Enabled:** Configured GitHub Pages with **Source = GitHub Actions** (`build_type: workflow`), serving at `https://hembree8991-design.github.io/nat-1-chronicles/`.
- **Deployment Workflow Verified:** `.github/workflows/deploy.yml` run `47976628200` succeeded and live site loaded HTTP `200`.

---

## 5. Current Status & Open Checklist

### Milestone 1, 1.5 & 2 Deliverables
- [x] Master Specs synced (`docs/GDD.md`, `docs/UI_SPEC.md`, `docs/ROADMAP.md`)
- [x] Pure TypeScript 5e Simulation & Decoupled Data (`src/sim/`, `src/data/`, `0` Three.js/DOM imports)
- [x] HD-2D Retro Dioramas & Pixel Sprites (`arena`, `courtyard`, `tavern`, `waystation`)
- [x] Title Theme Music (`public/assets/audio/music/title theme/first_light_particles.wav`) integrated & verified
- [x] Milestone 2 CharacterGen, Races, Backgrounds, Items/Consumables, Roster/Bench, Tavern Draft, Recruitment Waystation & Roster Drawer (`I`)
- [x] Wave 1 gentle opener (`wave1`: 3 light enemies) & 4 Difficulty Modes (`Story` default, `Normal`, `Hard`, `Hell`) wired into `src/sim/`, Tavern Draft, Settings, Top Bar, Post-Combat, and `docs/GDD.md`
- [x] `npm run typecheck`, `npm test`, `npm run build`, and decoupling check passing (`0` errors)
- [x] **Pushed directly to `main`** (`origin/main`) triggering `.github/workflows/deploy.yml`
- [ ] **User functional testing on live GitHub Pages (`https://hembree8991-design.github.io/nat-1-chronicles/`)**

---

## 6. Plans & Next Steps

### Immediate Next Steps
1. **User Live Testing on GitHub Pages:**
   - User tests Story vs. Normal/Hard/Hell difficulty modes, Wave 1 victory, and Milestone 2 progression (Waystation recruitment, promotions, gear, bench swap) directly on `https://hembree8991-design.github.io/nat-1-chronicles/`.
2. **Proceed to Milestone 3 — Campfire & Roster-Wide XP (`docs/ROADMAP.md`):**
   - Implement `CAMPFIRE` screen + Level-Up Desk (night campsite diorama, live Behavior Bar & cast odds, Level-Up Points, Subclasses at Lvl 3, ASIs/Feats at 4/8/12, Prepared Spell pruning).
   - Implement Short Rest + Camp Actions (*Prune AI*, *Tactical Briefing*, *Scout Ahead*) & Tactical Directives.
   - Upgrade `POST_COMBAT` with banked Roster-Wide XP strip (`READY TO LEVEL` badges) and 1-of-3 Magic Item Drafts.

### Upcoming Milestones
- **Milestone 3:** Campfire & Roster-Wide XP (`CAMPFIRE`, Level-Up Desk, Short Rest Camp Actions, upgraded `POST_COMBAT` XP strip).
- **Milestone 4:** Full 3-Act Roguelike Loop (`ACT_MAP`, `EVENT`, `RELIC_DRAFT`, `GUILD_HUB`, `BESTIARY` (`B`), `RUN_SUMMARY`, `Continue Run` persistence, Act 1–3 Bestiary & Bosses, Ascension Tiers 1–10).

---

## 7. CI/CD, Testing Procedures & Cloud-Only Repository Workflow

### Cloud-Only Environment Rules
- **No Local Anything:** All development, automated checks, builds, and GitHub operations happen exclusively inside the cloud environment (remote Linux VM). Never introduce local machine paths, Windows CLI instructions, or local-only workflows.
- **Pre-Authenticated Cloud Tooling:** `git` and the `gh` CLI are pre-authenticated in the cloud environment for `https://github.com/hembree8991-design/nat-1-chronicles.git`. Do not run interactive `gh auth login` flows.

### Testing Procedures (Mandatory Split)
1. **Agent Automated Verification (Pre-Push):** Before every commit to `main`, run the full CLI verification suite:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ! rg -n "\b(three|document|window)\b" src/sim/ src/data/
   ```
   - `npm run typecheck` checks both `tsconfig.json` and `tsconfig.sim.json`.
   - `npm test` runs headless simulation/balance/determinism/economy smoke tests (`scripts/simSmoke.ts`).
   - `npm run build` produces the production Vite bundle in `dist/`.
2. **Agent Deployment Verification (Post-Push):** After pushing to `main`, verify that `.github/workflows/deploy.yml` completes with `conclusion: success` (`gh run list` / `gh run watch`) so the live GitHub Pages site is updated.
3. **User Functional & Browser Testing (Live GitHub Pages Only):**
   - **All functional, interactive, and visual/browser testing is performed by the user on the live GitHub Pages site:** `https://hembree8991-design.github.io/nat-1-chronicles/`.
   - **Do NOT launch dev servers or Browser Preview subagents for functional QA** unless the user explicitly asks for them in that turn.

### Strict `main`-Only Git Policy (Mandatory)
- **Always push directly to `main` (`git push origin main`).**
- **Never create other branches** (no feature branches, fix branches, or staging branches).
- **Never open Pull Requests** (`gh pr create` must never be used).

### Standard Commit & Deploy Flow
1. Run automated verification in the cloud environment (`npm run typecheck`, `npm test`, `npm run build`, decoupling check).
2. Update `HANDOFF.md` per Section 2 (Handoff Maintenance Protocol).
3. Stage, commit on `main`, and push directly to `origin main`:
   ```bash
   git add -A
   git commit -m "<clear commit message>"
   git push origin main
   ```
4. Confirm `.github/workflows/deploy.yml` succeeds and notify the user that the live GitHub Pages site is ready for functional testing.

### GitHub Actions Pages Pipeline (`.github/workflows/deploy.yml`)
Every push to `main` (or manual `workflow_dispatch`) automatically runs `.github/workflows/deploy.yml` on GitHub Actions (`ubuntu-latest`, Node 22):
1. `npm ci`
2. `npm run typecheck`
3. `npm test` (runs `tsx scripts/simSmoke.ts`)
4. `npm run build` (outputs static bundle + `public/assets/` to `dist/`)
5. Uploads `./dist` and deploys to GitHub Pages (`https://hembree8991-design.github.io/nat-1-chronicles/`).
