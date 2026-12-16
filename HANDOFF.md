# Auto Party (*Nat 1 Chronicles*) — Handoff Card

> **Living Status Card (`≤ 45 lines`):** Keep concise! Full changelog (M1–M11.7) lives in `docs/HISTORY.md` (do not read unless needed).

## Snapshot
| Field | Value |
| :--- | :--- |
| **Title / Stack** | *Auto Party* (`src/app/config.ts`) — TypeScript, Vite 6, Three.js, tsx, Web Audio |
| **Repo / Live URL** | `https://github.com/hembree8991-design/nat-1-chronicles` · `https://hembree8991-design.github.io/nat-1-chronicles/` |
| **Current Milestone** | **Milestone 12.1** — Reverted old M13 to M12; added 10 new creature/boss sheets + 36 VFX, centered Act 1 boss arenas, buffed Mummy Boss summoner + telegraph fix, outline-free enemy armor tinting, Fighter/Paladin/Cleric Red/Blue/White cloths (`main`) |
| **Verify / Build Status** | `typecheck` (0 err), `npm test` (M1–12.1 pass), `npm run build` (`59` enemy files / `29` sheets, `246` spell files / `245` VFX, `53` hero files, `11` arenas), `0` sim/data DOM/Three.js imports |
| **Last Updated** | 2026-12-16 |

## Non-Negotiable Invariants
- **Cloud-only & strict `main`-only git:** Always commit and push directly to `origin main` (never create branches or PRs).
- **Headless isolation:** `src/sim/` and `src/data/` must have zero `three`, `document`, or `window` imports (`tsconfig.sim.json`).
- **Relative assets:** Keep `base: './'` in `vite.config.ts`; use `./assets/...` inline/runtime URLs, never inside CSS.
- **Testing split:** Agent runs CLI checks + confirms `.github/workflows/deploy.yml` succeeds. User performs all browser QA on live GitHub Pages — do NOT start dev servers or browser subagents unless explicitly asked.
- **UI invariants:** Pure `#000000` ink (`Caveat`/`Patrick Hand`), `pointer-events: none` wrappers / `auto` controls, exact 3 Camp/Town stops/Act (Ranks 4/8/12).

## Low-Token Session Protocol
1. Run `bash scripts/status.sh` **once** to orient (`git log -n 5`, pending root uploads, `HANDOFF.md`).
2. Never read `docs/HISTORY.md` or whole `src/data/*.ts` files — use `rg` + targeted line slices.
3. Processed raw uploads live in `raw_archive/` (all 3 slicers fall back there via `resolve_raw_path`). Any new upload at repo root stands out immediately; move newly sliced folders to `raw_archive/` with `git mv` before pushing.
4. Run `npm test` only during final verification.

## Current Status & Next Steps
- **Completed (M12.1):** Reverted old M13 (`f20e48e`) cleanly back to M12; sliced & wired 10 new enemies/bosses (`plague_mosquito`, `sand_scorpion`, `reef_crab`, `anubis_guardian`, `risen_skeleton`, `shade_claw`, `necromancer_lord`, `molten_forge_giant`, `gatling_construct`, `chronophage_warden`) + 36 VFX strips across Acts 1–3; centered Act 1 boss arena `floorShiftUp` offsets so units spawn on the platforms; buffed `pharaoh_mummy_lord` HP/legendary summon rate + added active `awaken_dynasty` & fixed `brutal_cleave` cone telegraphs; added outline-free enemy rival armor tinting; recolored Fighter/Paladin/Cleric cloths to Red/Blue/White.
- **Next:** Integrate replacement Wizard & Warlock sprite sheets once uploaded by user; user live QA on GitHub Pages.

## Verification & Deploy Commands
```bash
npm run typecheck && npm test && npm run build
! rg -n "from ['\"]three|import.*['\"]three|\b(document|window)\b" src/sim/ src/data/
git add -A && git commit -m "<msg>" && git push origin main
gh run list -R hembree8991-design/nat-1-chronicles --limit 3
```
