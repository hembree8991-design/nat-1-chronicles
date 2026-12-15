# Auto Party (*Nat 1 Chronicles*) — Handoff Card

> **Living Status Card (`≤ 45 lines`):** Keep concise! Full changelog (M1–M11.7) lives in `docs/HISTORY.md` (do not read unless needed).

## Snapshot
| Field | Value |
| :--- | :--- |
| **Title / Stack** | *Auto Party* (`src/app/config.ts`) — TypeScript, Vite 6, Three.js, tsx, Web Audio |
| **Repo / Live URL** | `https://github.com/hembree8991-design/nat-1-chronicles` · `https://hembree8991-design.github.io/nat-1-chronicles/` |
| **Current Milestone** | **Milestone 11.10** — Displacement-based walk animations, true random duplicate-capable starter parties & pure-caster 20% weapon-weight cap (`main`) |
| **Verify / Build Status** | `typecheck` (0 err), `npm test` (M1–11.10 pass), `npm run build` (`29` enemy files, `202` spell files, `53` hero files), `0` sim/data DOM/Three.js imports |
| **Last Updated** | 2026-12-15 |

## Non-Negotiable Invariants
- **Cloud-only & strict `main`-only git:** Always commit and push directly to `origin main` (never create branches or PRs).
- **Headless isolation:** `src/sim/` and `src/data/` must have zero `three`, `document`, or `window` imports (`tsconfig.sim.json`).
- **Relative assets:** Keep `base: './'` in `vite.config.ts`; use `./assets/...` inline/runtime URLs, never inside CSS.
- **Testing split:** Agent runs CLI checks + confirms `.github/workflows/deploy.yml` succeeds. User performs all browser QA on live GitHub Pages — do NOT start dev servers or browser subagents unless explicitly asked.
- **UI invariants:** Pure `#000000` ink (`Caveat`/`Patrick Hand`), `pointer-events: none` wrappers / `auto` controls, exact 3 Camp/Town stops/Act (Ranks 4/8/12), leave `src/screens/spriteTesterScreen.ts` untouched unless asked.

## Low-Token Session Protocol
1. Run `bash scripts/status.sh` **once** to orient (`git log -n 5`, pending root uploads, `HANDOFF.md`).
2. Never read `docs/HISTORY.md` or whole `src/data/*.ts` files — use `rg` + targeted line slices.
3. Processed raw uploads live in `raw_archive/` (all 3 slicers fall back there via `resolve_raw_path`). Any new upload at repo root stands out immediately; move newly sliced folders to `raw_archive/` with `git mv` before pushing.
4. Run `npm test` only during final verification.

## Current Status & Next Steps
- **Completed (M11.10):** `UnitView` displacement walk tracker (`moveAnimTimer` prevents idle sliding during `pending`/repositioning); `createStarterLevel3Party` samples with replacement allowing duplicate classes (`buildCustomHeroUnits` prevents spawn overlaps); pure-caster (`wizard`/`sorcerer`/`warlock`) weapon weights capped `≤ 20%`, out-of-combat `previewActionOdds` uses virtual target/ally context (fixes `"Weapon Attack — 100%"` fallback), and randomized pure casters guarantee `≥ 1` damage cantrip.
- **Next:** User live QA on GitHub Pages; expand `#sprites` tester when asked; pre-publish D&D name pass; frame-synced weapon SFX.

## Verification & Deploy Commands
```bash
npm run typecheck && npm test && npm run build
! rg -n "from ['\"]three|import.*['\"]three|\b(document|window)\b" src/sim/ src/data/
git add -A && git commit -m "<msg>" && git push origin main
gh run list -R hembree8991-design/nat-1-chronicles --limit 3
```
