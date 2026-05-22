# CP1 Work Log — Setup Phase: Goal + Import + Obstacle Entry

## What was done

- Created `src/utils/importFRT.ts` — parses FRT JSON export, validates structure, extracts `type='injection'` nodes, returns `{id, text, injectionKind}[]`; handles malformed JSON, missing fields, and empty injection sets with descriptive errors
- Created `src/components/IOEditor.tsx` — editable IO row with collapsible FRT source injection reference; shows source inline when unedited, collapses to "Show source injection" toggle once text is changed
- Created `src/components/SetupPanel.tsx` — three-section setup panel:
  - Section 1: Goal textarea + Success Criteria textarea
  - Section 2: Intermediate Objectives — FRT import button → injection checklist with core/supplementary badges → selected injections become IOEditor rows; "Add IO manually" button for ad-hoc rows; manual textarea (one per line) for additional IOs not from FRT
  - Section 3: Obstacles — batch textarea (one per line)
  - "Start Building" guard: goal non-empty AND (≥1 obstacle OR ≥1 IO); dispatches `BATCH_ADD_NODES` + `UPDATE_META` on confirm
- Updated `src/components/App.tsx` — phase state (`'setup' | 'build'`), topbar with title input + save status label, auto-create tree on mount if none exists, auto-skip to build if localStorage tree has nodes, Ctrl+S global save handler, build-phase placeholder
- Updated `src/styles/app.css` — full dark-mode setup panel styles: topbar, buttons (primary/secondary/large/small), injection checklist with kind badges, IOEditor, setup actions; build-phase placeholder

## Design decisions

- **Manual IOs stay as textarea:** The guide specifies "manual IO entry textarea (one per line)" as distinct from the IOEditor rows that imported injections create. Manual IOs go through a textarea and are parsed at start-building time, not editable row-by-row. Keeps setup lightweight.
- **Goal/criteria in SetupPanel local state:** Goal and success criteria live as local state in SetupPanel (not in the tree store during setup). On "Start Building", they're dispatched as both an objective node (`BATCH_ADD_NODES`) and tree-level metadata (`UPDATE_META`). This avoids partial tree state during setup.
- **`UPDATE_META` for tree-level sync:** `BATCH_ADD_NODES` doesn't trigger the objective→tree sync (that only fires via `UPDATE_NODE`), so an explicit `UPDATE_META` call follows to keep `tree.goal` and `tree.successCriteria` consistent from the start.

## Verification

- `tsc -b --noEmit`: clean
- `npm run build`: clean (204 kB bundle)
- `vitest run`: 58/58 tests pass (no new tests — CP1 is UI-only)

## Files created/modified

**Created:**
- `src/utils/importFRT.ts`
- `src/components/IOEditor.tsx`
- `src/components/SetupPanel.tsx`
- `CP1-work-log.md`

**Modified:**
- `src/components/App.tsx`
- `src/styles/app.css`
