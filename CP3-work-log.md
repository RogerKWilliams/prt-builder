# CP3 Work Log — File Controls: Save/Load/Export

## What was done

- Built JSON export (`src/utils/exportJson.ts`) — downloads tree as `[title]-prt-[date].json`
- Built JSON import (`src/utils/importJson.ts`) — structural validation with descriptive error messages; dispatches `SET_TREE` on success
- Built Markdown export (`src/utils/exportMarkdown.ts`) — header (title/goal/successCriteria), IO list in topological sequence order with obstacles grouped under their paired IOs, action notes, source injection references, unresolved items section, summary statistics
- Built `FileControls` component (`src/components/FileControls.tsx`) — New / Save / Load / Export JSON / Export MD buttons + last-saved timestamp
- Wired `FileControls` into `App.tsx` — available in both setup and build phases; `handleNew` and `handleImport` callbacks added
- Added `.file-controls`, `.file-btn`, `.last-saved` CSS to `app.css`
- Wrote 10 Markdown export tests in `src/utils/exportMarkdown.test.ts`

## Verification

- `tsc -b --noEmit`: clean
- `vitest run`: 68/68 tests pass (10 new exportMarkdown tests)

## Files created/modified

**Created:**
- `src/utils/exportJson.ts`
- `src/utils/importJson.ts`
- `src/utils/exportMarkdown.ts`
- `src/utils/exportMarkdown.test.ts`
- `src/components/FileControls.tsx`

**Modified:**
- `src/components/App.tsx` — added FileControls to both phases, removed inline save-status span
- `src/styles/app.css` — file-controls styles
