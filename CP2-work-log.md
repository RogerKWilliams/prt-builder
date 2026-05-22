# CP2 Work Log — Canvas + Node Rendering + Edge Creation

## What was done

- Created `PRTNodeComponent.tsx`: four node types (objective/IO/obstacle/entity) with distinct dark-theme colors (indigo/teal/amber/gray), type badge, inline double-click text editing, right-click context menu (Change Type submenu + Delete). Objective node renders `successCriteria` in smaller italic text below main label. IO node shows 📝 indicator in badge when `notes` field is non-empty.
- Created `Canvas.tsx`: ReactFlow wrapper with pan, zoom, controls. Handle-to-handle edge creation with self-loop and duplicate rejection. Canvas right-click context menu (Add Obstacle / Add IO / Add Entity at click position). Edge right-click context menu (Delete edge). Delete/Backspace removes selected node or edge; Escape deselects. Centers view on node when selection changes (e.g. from sidebar click). No layout engine yet (CP4).
- Created `Sidebar.tsx`: three inventory sections — Objective (single item), Intermediate Objectives (with path-to-objective connection status via BFS), Obstacles (with addressed status = has outgoing edge to any IO). Summary line shows "X/Y obstacles addressed · Z IOs defined". Click to select/center node on canvas.
- Updated `App.tsx` build phase: replaced placeholder div with `<Sidebar>` + `<div class="canvas-area"><Canvas></div>` grid layout, shared `selectedNodeId` state.
- Updated `app.css`: node color CSS variables with bg + border variants, `--prt-edge-color`; updated `.app-layout--build` to two-column grid (240px sidebar + canvas); added canvas area, PRT node, context menu, edge, and sidebar styles.

## Post-CP2 fixes (same session, debugging)

- **Node pile-up bug**: `BATCH_ADD_NODES` assigned `position: { x: 0, y: 0 }` to every node, causing all nodes to stack at origin. Two-part fix:
  1. `treeStore.tsx`: `BATCH_ADD_NODES` now assigns staggered grid positions (`(i % 3) * 300, Math.floor(i / 3) * 180`)
  2. `Canvas.tsx`: added mount-time `useEffect` with `didAutoSpreadRef` that detects 2+ non-manually-positioned nodes at (0,0) and dispatches `UPDATE_NODE` to spread them — fixes existing localStorage data without data loss.
- **MiniMap → LayoutControls**: Removed `MiniMap` (user preference); created `LayoutControls.tsx` with a Fit button positioned bottom-right, matching the CRT/FRT pattern. Added `fitView` to `useReactFlow` destructuring. Added dark-theme CSS (later superseded by light theme migration).
- **Light theme migration**: Replaced all dark navy variables with a light theme matching CRT/FRT tools. Changes:
  - `:root` variables: backgrounds → white/light gray, text → dark, borders → `#e2e8f0`, accent → `#3b82f6`, edge color → `#94a3b8`
  - Node backgrounds: saturated darks → light tinted (e.g. `#eef2ff` for indigo, `#fff7ed` for orange, `#f0fdfa` for teal)
  - Hardcoded overrides: primary button text → white, green indicators `#34d399` → `#16a34a` (readable on white), canvas dot grid `#2a2a4a` → `#e2e8f0`
  - Font stack updated to match other tools (`-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto`)

## Verification

- `tsc -b --noEmit`: clean (no output)
- `vitest run`: 58/58 tests pass (no new tests — CP2 is UI-only)

## Files created/modified

**Created:**
- `src/components/PRTNodeComponent.tsx`
- `src/components/Canvas.tsx`
- `src/components/Sidebar.tsx`
- `src/components/LayoutControls.tsx`

**Modified:**
- `src/components/App.tsx` — build phase wired to Canvas + Sidebar
- `src/state/treeStore.tsx` — BATCH_ADD_NODES grid positions
- `src/styles/app.css` — full light theme, node variables, build grid layout, all CP2 component styles
