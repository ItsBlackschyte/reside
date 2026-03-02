# Code Index (for AI navigation)

This document highlights the high-level structure of RISIDE so an AI or human reviewer can jump straight to the feature they care about. Run `bun code:index` to refresh `CODE_INDEX.json` whenever the codebase changes; the generated JSON file contains the enumerated folders/files that RI-side agents should read first.

## Key Domains

- **Backend (`packages/opencode/src`)**
  - `server/` – The Hono server bootstraps middleware (`middleware/`) and then routes (`routes/`). Each route module (e.g., `git.ts`, `extension.ts`, `debug.ts`) maps to a REST endpoint namespace such as `/git`, `/extension`, and `/debug`.
  - `git/`, `debug/`, `extension/`, `task/`, `tool/` – Implementation details for each feature are namespaced inside their own directories; DTOs (Zod schemas) live in `types.ts`, helpers (theme/keybinding manager) are in dedicated modules, and the main namespace file re-exports only the public API.
  - `flag/flag.ts` & `config/` – Feature flags, environment variables, and project-wide configuration.

- **SDK (`packages/sdk/js/src/v2`)**
  - `sdk.gen.ts` exposes namespaced clients (`client.git`, `client.debug`, `client.extension`) which wrap the backend routes.
  - `types.gen.ts` defines the Zod-generated response/parameter types used by the clients and frontend contexts.

- **Frontend (`packages/app/src`)**
  - `context/` – Each feature has a Solid context hook. Example: `git.tsx` provides `GitProvider/useGit`, `extension.tsx` provides `ExtensionProvider/useExtension`, `debug.tsx` provides `DebugProvider/useDebug`, etc.
  - `components/` – UI pieces consume the contexts (e.g., `git-status-panel.tsx`, `git-status-bar.tsx`, `extension-panel.tsx`). Helpers like dialogs and diff utils live in `util/`.
  - `pages/session/` contains the main editor surface; the side panel now houses `GitStatusPanel` + `GitStatusBar` plus the Files/Git tab switch.
  - `app.tsx` wires all providers (`GitProvider`, `LSPProvider`, `DebugProvider`, ... ) inside the session route so every page can `use*` as needed.

## Navigation Tips

1. Find the API you need by namespace: `packages/opencode/src/routes/git.ts` ↔ `client.git`; `extension/index.ts` re-exports the theme/keybinding manager.
2. Frontend logic lives near components: git UI is under `components/` and `context/git.tsx` (status, staged list, actions). The `session-side-panel.tsx` orchestrates tabs and now renders Git UI + status bar.
3. When adding a new feature, keep the same pattern: backend namespace + route + SDK client + context + component.

Use this file as the AI’s entry point before loading other files—reading this once establishes the token-efficient layout that keeps every feature mapped to a single responsibility.
