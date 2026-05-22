# CP4 Work Log — Paired Layout Engine

## What was done

- Built `src/utils/layout.ts`: fully custom PRT layout engine (no Dagre)
  - Kahn's topological sort on IO→IO / IO→Objective edges; reversed so the IO closest to the objective appears at the top of the spine
  - Single obstacle: placed at `OBSTACLE_X` (100) on the same row as its IO at `IO_X` (400)
  - Multiple obstacles for one IO: stacked vertically at `NODE_HEIGHT + 20` (100px) spacing, IO vertically centred relative to the group
  - Obstacle-to-IO pairing: obstacle picks the IO closest to the objective when it has edges to multiple IOs
  - Entity nodes connected to a spine node: placed `NODE_WIDTH + 20` (260px) to the right; disconnected entities → staging
  - Unpaired obstacles → staging grid below the tree (16:9 aspect ratio grid, same pattern as FRT)
  - `manuallyPositioned: true` nodes skipped entirely
- Created `src/utils/layout.test.ts`: 12 tests covering all required cases
  - Empty input, single objective, 3-sequenced IOs (spine order check), paired obstacle, multi-obstacle stacking, unpaired obstacles in staging, manual position preservation, mixed connected/disconnected, disconnected entity staging, entity near spine, obstacle-to-multiple-IOs pairing, all-disconnected staging
- Updated `src/components/LayoutControls.tsx`: added Re-layout and Reset buttons alongside existing Fit button
- Updated `src/components/Canvas.tsx`:
  - Added `import { computeLayout }` from layout utils
  - Replaced `didAutoSpreadRef` / auto-spread effect with `didInitialLayoutRef` + initial layout on mount (fires once per session, calls `fitView` after 100ms)
  - Added `applyLayout(resetManual)` callback — dispatches position updates; with `resetManual=true` also dispatches `RESET_MANUAL_POSITIONS`
  - Added `handleRelayout` and `handleResetLayout` callbacks wired to LayoutControls
  - `manuallyPositioned: true` on drag-end was already in place from CP3

## Design decisions

- **Visual IO order = reverse of Kahn's topo sort**: Kahn's produces prerequisites first (IOs done earliest = lowest visually). Reversed so the IO directly contributing to the objective sits at the top of the spine, matching PRT visual convention.
- **Obstacle pairing picks IO closest to objective** (lowest visual index after reversal), not lowest topo sort index — "first in sequence order" in the guide was interpreted as "first visually" i.e. closest to the goal.
- **`applyLayout(true)` dispatches RESET_MANUAL_POSITIONS after computing positions** — positions are computed from a temporary nodes array with all `manuallyPositioned: false`, then the store is updated with both the new positions and the cleared flags in the same React batch.
- **No auto-relayout on edge changes** — as specified; layout is manually triggered only.

## Verification

- `tsc -b --noEmit`: clean (no output)
- `vitest run`: 80/80 tests pass (12 new layout tests)

## Files created/modified

Created:
- `prt-builder/src/utils/layout.ts`
- `prt-builder/src/utils/layout.test.ts`

Modified:
- `prt-builder/src/components/LayoutControls.tsx` (stub → full 3-button component)
- `prt-builder/src/components/Canvas.tsx` (import layout, replace auto-spread, add layout callbacks, wire LayoutControls)
