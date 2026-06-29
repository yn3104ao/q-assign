# Q-Assign Project Handoff

## Project Overview
Q-Assign is a browser-based SPA for workforce assignment optimization using WASM/WebGPU.
- **Architectural Paradigm**: Clean Architecture (Domain -> Usecases -> Infrastructure -> Presentation)
- **Data-Oriented Design (DOD)**: No classes, no Map/Set/Date in core data, plain JSON-serializable objects only.
- **Coding Style**: Strict TypeScript, React 18+ (Vite), Zustand, Tailwind CSS, shadcn/ui.
- **Rule Constraints**: All UI texts, comments, and commit messages MUST be in Japanese. No `any` type. No `React.FC`. Individual Zustand selectors must be used to prevent redundant re-renders.

## Current Progress & Status
We have completed Phase 1 and most of Phase 2.

- **Vite & Tailwind v3 Scaffold**: Completed. shadcn/ui initialized with Radix + Nova preset.
- **UI Shell**: Completed. Left sidebar tabs (Matrix, Dashboard, Roadmap, Diff), header, theme toggle, and KPI states are implemented in `src/App.tsx`.
- **Domain Models**: Defined in `src/domain/types.ts`.
- **Zustand Store & Mock Data**: Created in `src/usecases/store.ts` and `src/usecases/mockData.ts`. Connected to `App.tsx` for KPI and Alert summary calculations.
- **Build Status**: **SUCCESS / PASSING**. The previous `verbatimModuleSyntax` errors (import type issues) have been fixed, and `package.json` renamed to `"q-assign"`.

## Project Structure
- `.ai/`: Contains agent instructions (`00_persona.md`, `02_tech_rules.md`) and the phased plan (`01_plan.md`).
- `docs/`: Specification, Architecture, and Algorithm detailed docs.
- `src/domain/types.ts`: Core data structures (Employee, Project, Assignment, AppState).
- `src/usecases/`:
  - `store.ts`: Zustand store for state management & selector functions (selectTotalCost, selectAlerts, selectAIConfidenceScore).
  - `mockData.ts`: Initial dummy data and mockup optimizer.
- `src/App.tsx`: Main SPA entry point layout.

## Next Steps
Resume from **Phase 3 (Step 5)**:
1. **Implement AG Grid Matrix View**:
   - Replace the placeholder in the Matrix tab with AG Grid Community (`ag-grid-react`, `ag-grid-community`).
   - Display a grid of Employees (rows) vs. Projects (columns) containing assignment hours.
   - Bind inline cell edits to update hours using the store's `updateAssignment` action.
   - Use `valueFormatter` instead of `cellRenderer` for cell formatting per performance rules.
2. **Implement Cell Formatters**:
   - Apply currency formatting (`¥1,200,000` / `¥1,800,000`) and hourly formatting (`160h`).
3. **Connect Solver (Future Phase)**:
   - Wire up the optimization engine (currently mocked by `solveOptimization` simulating WebGPU/WASM delay).

## Caveats & Notes
- Direct `npx` or `npm` commands may be blocked by PowerShell execution policies on the user's system. Use `cmd /c npm ...` for all terminal executions.
- Do not run `npx shadcn init` again, as it will overwrite Tailwind configuration with Tailwind v4 features that clash with the v3 setup.
- If styling needs fixing around borders/focus, note that `outline-ring/50` is removed from `src/index.css` to prevent Tailwind v3 errors. Keep `@apply border-border;` as is.
