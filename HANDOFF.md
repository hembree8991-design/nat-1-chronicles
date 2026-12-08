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
| **Current Milestone** | **Milestone 2 — Character Sheet, Loot, Recruitment & Tavern Draft** *(pushed to `main`, verified)* |
| **Build & Test Status** | `npm ci` (`exit 0`), `npm run typecheck` (`0` errors across `tsconfig.json` & `tsconfig.sim.json`), `npm test` (`tsx scripts/simSmoke.ts`, all checks passing), `npm run build` (`72 modules`, built in `1.74s`), decoupling check (`0` violations) |
| **Live Browser QA Status** | **Milestone 2 E2E Verified** (`0` console/page errors across Main Menu + `first_light_particles.wav` title music, Settings volume/mute, Tavern Draft at `1280x800`, Roster Drawer, Consumable Belt, Recruitment Waystation, Bench Swap, and `2x` hands-off Combat); GitHub Pages smoke check next |
| **Last Updated** | 2026-12-07 |

---

## 2. Handoff Maintenance Protocol

Every contributor or session working on this repository in the cloud environment MUST keep `HANDOFF.md` up to date before pushing to `main`:
1. **Update Section 1 (Project Snapshot):** Refresh Current Milestone, Build & Test Status, Live Browser QA Status, Live Site status, and Last Updated date.
2. **Append to Section 4 (Project History & Changelog):** Record a dated entry summarizing changes pushed to `main`, verification results, and deployment status.
3. **Update Section 5 (Current Status & Open Checklist):** Check off completed deliverables and browser checks, and list any open issues or regressions.
4. **Refresh Section 6 (Plans & Next Steps):** Keep immediate next actions and milestone plans accurate so the next cloud session can pick up seamlessly from `origin/main`.

---

## 3. Architecture & Non-Negotiable Design Rules

Full design and UI specifications live in the repository:
- [docs/GDD.md](docs/GDD.md) — Core 5e adaptation rules, Tabletop Brain AI, Alignment perks, 3-Act bestiary, Boss mechanics, Economy & Promotion rules, Roguelike loop.
- [docs/UI_SPEC.md](docs/UI_SPEC.md) — Dual HD-2D aesthetic, Pointer-Events Layering Law, Viewport Safe-Zone Budget, 14-screen UI bible, hotkeys.
- [docs/ROADMAP.md](docs/ROADMAP.md) — Milestone 1–4 progress checklist and deliverables.

### Core Technical & Workflow Invariants (Do Not Regress)
1. **100% Client-Side, Hands-Off Combat & Zero Generative AI:** Once combat starts (`Roll Initiative`), the player cannot issue manual movement/attack/spell commands (only DM Inspiration cast vetoes). All AI decisions run client-side via weighted probability tables (`src/sim/ai.ts`) and seeded 5e math (`src/sim/dice.ts`, `src/sim/rules5e.ts`).
2. **Headless Simulation Isolation:** `src/sim/` and `src/data/` must contain **zero** `three`, `document`, or `window` imports (enforced via `tsconfig.sim.json` and `rg`/`grep` checks).
3. **Pointer-Events Layering Law:** `#ui`, `#ui-world`, `.tavern-screen`, `.recruitment-screen`, and full-screen wrappers enforce `pointer-events: none;`. All interactive controls (`.retro-panel`, `.parchment`, `.retro-btn`, modals, drawers, expanded logs, clickable callout bubbles) must keep `pointer-events: auto;` so both Three.js arena raycasting (`src/ui/stagingControls.ts`) and DOM buttons (`.roll-init-cta`, `Hide Log (L)`) work cleanly.
4. **Viewport Safe-Zone Budget:** Top Bar max `48px * var(--ui-scale)`, Bottom HUD max `155px * var(--ui-scale)`, `.roll-init-cta` cleared cleanly above `.hud-dock`, Combat Log collapsed by default (`Log [L]`), and `.tavern-bottom-dock` wrapping cleanly at `1280x800`.
5. **GitHub Pages Relative Asset Base:** `vite.config.ts` keeps `base: './'` and audio/public asset paths use relative URLs (`./assets/audio/music/title%20theme/first_light_particles.wav`) so deployed assets resolve cleanly under `https://hembree8991-design.github.io/nat-1-chronicles/`.
6. **Cloud-Only Environment & Strict `main`-Only Git Policy:** All development, testing, builds, and GitHub operations run strictly in the cloud environment (no local anything). Every GitHub push MUST go directly to `main` — **never create other branches and never open Pull Requests**.

---

## 4. Project History & Changelog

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
- [x] `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, and E2E Browser QA (`0` console errors)
- [x] **Pushed Milestone 2 directly to `main`** (`origin/main`) triggering `.github/workflows/deploy.yml`
- [ ] **Smoke-check deployed GitHub Pages URL (`https://hembree8991-design.github.io/nat-1-chronicles/`)**

---

## 6. Plans & Next Steps

### Immediate Next Steps
1. **Smoke-Test Deployed GitHub Pages Site:**
   - Confirm `.github/workflows/deploy.yml` completes cleanly in GitHub Actions and smoke-check `https://hembree8991-design.github.io/nat-1-chronicles/` (specifically verifying relative title WAV loading and `1280x800` Tavern Draft -> Combat flow).
2. **Proceed to Milestone 3 — Campfire & Roster-Wide XP (`docs/ROADMAP.md`):**
   - Implement `CAMPFIRE` screen + Level-Up Desk (night campsite diorama, live Behavior Bar & cast odds, Level-Up Points, Subclasses at Lvl 3, ASIs/Feats at 4/8/12, Prepared Spell pruning).
   - Implement Short Rest + Camp Actions (*Prune AI*, *Tactical Briefing*, *Scout Ahead*) & Tactical Directives.
   - Upgrade `POST_COMBAT` with banked Roster-Wide XP strip (`READY TO LEVEL` badges) and 1-of-3 Magic Item Drafts.

### Upcoming Milestones
- **Milestone 3:** Campfire & Roster-Wide XP (`CAMPFIRE`, Level-Up Desk, Short Rest Camp Actions, upgraded `POST_COMBAT` XP strip).
- **Milestone 4:** Full 3-Act Roguelike Loop (`ACT_MAP`, `EVENT`, `RELIC_DRAFT`, `GUILD_HUB`, `BESTIARY` (`B`), `RUN_SUMMARY`, `Continue Run` persistence, Act 1–3 Bestiary & Bosses, Ascension Tiers 1–10).

---

## 7. CI/CD & Cloud-Only Repository Workflow

### Cloud-Only Environment Rules
- **No Local Anything:** All development, testing, builds, browser checks, and GitHub operations happen exclusively inside the cloud environment (remote Linux VM). Never introduce local machine paths, Windows CLI instructions, or local-only workflows.
- **Pre-Authenticated Cloud Tooling:** `git` and the `gh` CLI are pre-authenticated in the cloud environment for `https://github.com/hembree8991-design/nat-1-chronicles.git`. Do not run interactive `gh auth login` flows.

### Strict `main`-Only Git Policy (Mandatory)
- **Always push directly to `main` (`git push origin main`).**
- **Never create other branches** (no feature branches, fix branches, or staging branches).
- **Never open Pull Requests** (`gh pr create` must never be used).

### Standard Commit & Deploy Flow
1. Run verification in the cloud environment before committing:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```
2. Update `HANDOFF.md` per Section 2 (Handoff Maintenance Protocol).
3. Stage, commit on `main`, and push directly to `origin main`:
   ```bash
   git add -A
   git commit -m "<clear commit message>"
   git push origin main
   ```

### GitHub Actions Pages Pipeline (`.github/workflows/deploy.yml`)
Every push to `main` (or manual `workflow_dispatch`) automatically runs `.github/workflows/deploy.yml` on GitHub Actions (`ubuntu-latest`, Node 22):
1. `npm ci`
2. `npm run typecheck`
3. `npm test` (runs `tsx scripts/simSmoke.ts`)
4. `npm run build` (outputs static bundle + `public/assets/` to `dist/`)
5. Uploads `./dist` and deploys to GitHub Pages (`https://hembree8991-design.github.io/nat-1-chronicles/`).
