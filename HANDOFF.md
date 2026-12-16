# Auto Party (*Nat 1 Chronicles*) — Handoff Card

> **Living Status Card (`≤ 45 lines`):** Keep concise! Full changelog (M1–M11.7) lives in `docs/HISTORY.md` (do not read unless needed).

## Snapshot
| Field | Value |
| :--- | :--- |
| **Title / Stack** | *Auto Party* (`src/app/config.ts`) — TypeScript, Vite 6, Three.js, tsx, Web Audio |
| **Repo / Live URL** | `https://github.com/hembree8991-design/nat-1-chronicles` · `https://hembree8991-design.github.io/nat-1-chronicles/` |
| **Current Milestone** | **Milestone 13** — 4&4 Shop & Economy Curve, Auto-Equip All, No Expedition Rally, Evil Rival Shading, Asymmetric Floor Scaling, Fullscreen & Zero-Scroll (`main`) |
| **Verify / Build Status** | `typecheck` (0 err), `npm test` (M1–13 pass), `npm run build` (`0` sim/data DOM/Three.js imports, `0` scrollbars) |
| **Last Updated** | 2026-12-16 |

## Non-Negotiable Invariants
- **Cloud-only & strict `main`-only git:** Always commit and push directly to `origin main` (never create branches or PRs).
- **Headless isolation:** `src/sim/` and `src/data/` must have zero `three`, `document`, or `window` imports (`tsconfig.sim.json`).
- **Relative assets:** Keep `base: './'` in `vite.config.ts`; use `./assets/...` inline/runtime URLs, never inside CSS.
- **Testing split:** Agent runs CLI checks + confirms `.github/workflows/deploy.yml` succeeds. User performs all browser QA on live GitHub Pages — do NOT start dev servers or browser subagents unless explicitly asked.
- **UI invariants:** Pure `#000000` ink (`Caveat`/`Patrick Hand`), `pointer-events: none` wrappers / `auto` controls, zero scrollbars (`overflow: hidden`), exact 3 Camp/Town stops/Act (Ranks 4/8/12).

## Low-Token Session Protocol
1. Run `bash scripts/status.sh` **once** to orient (`git log -n 5`, pending root uploads, `HANDOFF.md`).
2. Never read `docs/HISTORY.md` or whole `src/data/*.ts` files — use `rg` + targeted line slices.
3. Processed raw uploads live in `raw_archive/` (all 3 slicers fall back there via `resolve_raw_path`). Any new upload at repo root stands out immediately; move newly sliced folders to `raw_archive/` with `git mv` before pushing.
4. Run `npm test` only during final verification.

## Current Status & Next Steps
- **Completed (M13):** Focused Town shops to 4 gear slots (+ Act Health Potion/Revive) & 4 recruits with First-Town <=20G curve & 10/14/18G*1.75^n rerolls; removed Expedition Rally (`null` until Act 2/3 Patron Boon); removed Character Sheet Items tab and added inline 4-slot Pouch + `autoEquipBestLoadoutForHero`; added dark crimson-violet shading to enemy rival 3D rigs & portraits; reshaped Acts 1–3 into asymmetric 2v4–6v4 encounters (1× creature + 5× `sewer_rat` swarms) with `floorRank` scaling; added DPR + `--ui-scale` fullscreen scaling and eliminated all UI scrollbars via pagination.
- **Next:** User live QA on GitHub Pages; expand Act 1–3 enemy pools when new sheets arrive; pre-publish D&D name pass; frame-synced weapon SFX.

## Verification & Deploy Commands
```bash
npm run typecheck && npm test && npm run build
! rg -n "from ['\"]three|import.*['\"]three|\b(document|window)\b" src/sim/ src/data/
git add -A && git commit -m "<msg>" && git push origin main
gh run list -R hembree8991-design/nat-1-chronicles --limit 3
```
