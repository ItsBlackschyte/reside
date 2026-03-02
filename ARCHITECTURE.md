# RISIDE Architecture Documentation

This document describes the folder structure and single responsibility of each module following SOLID principles.

---

## Monorepo Root Structure

```
opencode/
├── packages/           # All workspace packages
├── sdks/              # SDK packages (VS Code extension)
├── .opencode/         # OpenCode config (commands, skills, agents)
└── specs/             # Project specifications
```

---

## Packages Overview

```
packages/
├── opencode/          # Core backend - CLI, server, AI logic
├── app/               # Frontend - Web UI (SolidJS)
├── desktop/           # Desktop app wrapper (Tauri)
├── ui/                # Shared UI component library
├── sdk/js/            # TypeScript SDK for API communication
├── util/              # Shared utility functions
├── plugin/            # Plugin system core
├── script/            # Build and utility scripts
├── function/          # Cloud functions
├── enterprise/        # Enterprise features
├── docs/              # Documentation site
└── web/               # Marketing website
```

---

## Package: `packages/opencode` (Core Backend)

**Responsibility:** Core business logic, AI agent orchestration, LSP, file operations, and HTTP server.

```
src/
├── index.ts              # Entry point, exports all public modules
│
├── server/               # HTTP Server Layer
│   ├── server.ts         # Hono server setup and configuration
│   ├── middleware/       # Request/response middleware (auth, logging, CORS)
│   └── routes/           # REST API endpoints (Single Responsibility per route file)
│       ├── app.ts        # App configuration endpoints
│       ├── auth.ts       # Authentication routes
│       ├── config.ts     # Project configuration
│       ├── debug.ts      # Debug/diagnostic endpoints
│       ├── event.ts      # Server-sent events
│       ├── extension.ts  # Extension management
│       ├── file.ts       # File CRUD operations
│       ├── git.ts        # Git operations
│       ├── lsp.ts        # Language Server Protocol endpoints
│       ├── mcp.ts        # Model Context Protocol
│       ├── permission.ts # Permission checks
│       ├── project.ts    # Project management
│       ├── provider.ts   # LLM provider configuration
│       ├── pty.ts        # Pseudo-terminal management
│       ├── question.ts   # User question handling
│       ├── session.ts    # Chat session management
│       ├── task.ts       # Task/run script management
│       └── tui.ts        # Terminal UI communication
│
├── session/              # AI Chat Session Management
│   └── index.ts          # Session creation, message handling, context management
│
├── agent/                # AI Agent Core
│   ├── prompt/           # System prompts and instructions
│   └── index.ts          # Agent loop, tool calling, decision making
│
├── provider/             # LLM Provider Abstraction
│   ├── sdk/              # Provider-specific SDK integrations
│   │   └── copilot/      # GitHub Copilot integration
│   └── index.ts          # Provider factory, unified interface
│
├── lsp/                  # Language Server Protocol
│   └── index.ts          # LSP client management, completions, diagnostics
│
├── mcp/                  # Model Context Protocol
│   └── index.ts          # MCP server connections and tool execution
│
├── file/                 # File System Operations
│   └── index.ts          # Read, write, delete, watch, patch files
│
├── git/                  # Git Operations
│   └── index.ts          # Status, diff, commit, branch operations
│
├── pty/                  # Pseudo-Terminal
│   └── index.ts          # Shell spawning, I/O, process management
│
├── config/               # Configuration Management
│   └── index.ts          # Load/parse opencode.json, validation
│
├── auth/                 # Authentication
│   └── index.ts          # API key storage, OAuth flows
│
├── permission/           # Permission System
│   └── index.ts          # Tool/feature permission checks
│
├── bus/                  # Event Bus
│   └── index.ts          # Pub/sub for cross-module communication
│
├── storage/              # Data Persistence
│   └── index.ts          # SQLite operations via Drizzle ORM
│
├── plugin/               # Plugin System
│   └── index.ts          # Plugin loading, lifecycle management
│
├── extension/            # Extension Management
│   └── index.ts          # Extension discovery, installation
│
├── skill/                # Agent Skills
│   └── index.ts          # Skill discovery from SKILL.md files
│
├── command/              # CLI Commands
│   └── index.ts          # Command parsing, execution
│
├── cli/                  # CLI Entry Point
│   └── index.ts          # Argument parsing, command routing
│
├── project/              # Project Management
│   └── index.ts          # Project detection, worktree handling
│
├── worktree/             # Git Worktree
│   └── index.ts          # Worktree creation/management
│
├── ide/                  # IDE Integration
│   └── index.ts          # IDE-specific features
│
├── share/                # Session Sharing
│   └── index.ts          # Generate shareable links
│
├── question/             # User Questions
│   └── index.ts          # Prompt user for input
│
├── scheduler/            # Task Scheduling
│   └── index.ts          # Background job scheduling
│
├── snapshot/             # State Snapshots
│   └── index.ts          # Save/restore application state
│
├── patch/                # Code Patching
│   └── index.ts          # Apply/parse unified diffs
│
├── format/               # Code Formatting
│   └── index.ts          # Prettier, formatters integration
│
├── flag/                 # Feature Flags
│   └── index.ts          # Toggle experimental features
│
├── global/               # Global State
│   └── index.ts          # Application-wide state
│
├── id/                   # Identifier Generation
│   └── id.ts             # ULID generation for entities
│
├── env/                  # Environment
│   └── index.ts          # Environment variable handling
│
├── installation/         # Installation Detection
│   └── index.ts          # Detect how app was installed
│
├── shell/                # Shell Integration
│   └── index.ts          # Shell detection, RC file modification
│
├── debug/                # Debug Utilities
│   └── index.ts          # Logging, debugging helpers
│
├── bun/                  # Bun-Specific
│   └── index.ts          # Bun runtime utilities
│
└── util/                 # Shared Utilities
    └── index.ts          # Helper functions, types
```

---

## Package: `packages/app` (Frontend Web UI)

**Responsibility:** User interface built with SolidJS, communicates with backend via SDK.

```
src/
├── index.ts              # App entry point
├── index.css             # Global styles (TailwindCSS)
├── app.tsx               # Root app component, provider setup
│
├── context/              # State Management (SolidJS Context)
│   ├── layout.tsx        # Layout state (panels, sidebar visibility)
│   ├── file.tsx          # File tree state, open files, dirty tracking
│   ├── file/             # File-related sub-contexts
│   ├── lsp.tsx           # LSP diagnostics, completions state
│   ├── task.tsx          # Task/run script state
│   ├── git.tsx           # Git status, branches state
│   ├── terminal.tsx      # Terminal instances state
│   ├── debug.tsx         # Debug panel state
│   ├── extension.tsx     # Extension panel state
│   ├── settings.tsx      # Settings dialog state
│   ├── models.tsx        # Model selection state
│   ├── permission.tsx    # Permission prompts
│   ├── notification.tsx  # Toast notifications
│   ├── prompt.tsx        # AI prompt state
│   ├── server.tsx        # Server connection state
│   ├── sdk.tsx           # SDK client instance
│   ├── platform.tsx      # Platform detection (macOS, Windows)
│   ├── local.tsx         # Local storage state
│   ├── sync.tsx          # State synchronization
│   ├── global-sync/      # Cross-tab sync
│   ├── command.tsx       # Command palette state
│   ├── highlights.tsx    # UI highlight/spotlight
│   └── language.tsx      # Language/i18n
│
├── components/           # Reusable UI Components
│   ├── editor/           # Monaco Editor
│   │   ├── index.tsx     # Editor component
│   │   └── monaco.ts     # Monaco worker setup, LSP providers
│   ├── file-tree.tsx     # File explorer with context menu
│   ├── prompt-input.tsx  # AI chat input with context builder
│   ├── prompt-input/     # Prompt input sub-components
│   ├── terminal.tsx      # Terminal emulator component
│   ├── terminal-search.tsx
│   ├── terminal-context-menu.tsx
│   ├── git-status-bar.tsx      # Git status indicator
│   ├── git-status-panel.tsx    # Git changes panel
│   ├── git-commit-dialog.tsx   # Commit dialog
│   ├── debug-panel.tsx   # Debug information panel
│   ├── extension-panel.tsx     # Extension sidebar
│   ├── titlebar.tsx      # Window title bar
│   ├── status-popover.tsx      # Connection/model status
│   ├── dialog-*.tsx      # Various modal dialogs
│   ├── settings-*.tsx    # Settings sections
│   ├── session/          # Session-specific components
│   ├── server/           # Server selection components
│   └── link.tsx          # External link component
│
├── pages/                # Route Pages
│   ├── layout/           # Layout wrapper
│   └── session/          # Main IDE session page
│       ├── index.tsx     # Session page root
│       ├── file-tabs.tsx # Open file tabs
│       ├── session-side-panel.tsx  # File tree sidebar
│       ├── run-panel.tsx # Task/run panel
│       └── use-session-commands.tsx  # Keyboard commands
│
├── hooks/                # Custom SolidJS Hooks
│   └── *.ts              # Reusable reactive logic
│
├── utils/                # Utility Functions
│   └── *.ts              # Helper functions
│
├── addons/               # Optional Features
│   └── */                # Feature modules
│
├── i18n/                 # Internationalization
│   ├── index.ts          # i18n setup
│   ├── en.ts             # English translations
│   └── *.ts              # Other languages
│
└── public/               # Static assets
```

---

## Package: `packages/desktop` (Tauri Desktop App)

**Responsibility:** Native desktop wrapper, OS integration, auto-update.

```
src/
├── cli.ts                # CLI entry for desktop
├── bindings.ts           # Tauri-SolidJS bindings
├── menu.ts               # Native menu configuration
├── updater.ts            # Auto-update logic
├── webview-zoom.ts       # Zoom handling
└── i18n/                 # Desktop-specific translations
    ├── index.ts
    └── *.ts

src-tauri/                # Rust Backend
├── src/
│   ├── lib.rs            # Tauri app setup
│   ├── main.rs           # Entry point
│   └── windows.rs        # Window management
├── Cargo.toml            # Rust dependencies
├── tauri.conf.json       # Tauri config (dev)
├── tauri.prod.conf.json  # Tauri config (production)
├── capabilities/         # Security capabilities
├── icons/                # App icons
└── assets/               # Installer assets
```

---

## Package: `packages/sdk/js` (TypeScript SDK)

**Responsibility:** Type-safe API client for frontend-backend communication.

```
src/
├── index.ts              # Public SDK exports
├── client.ts             # HTTP client setup
├── server.ts             # Server-side utilities
├── v2/                   # SDK v2 (current)
│   ├── index.ts          # V2 exports
│   └── gen/              # Auto-generated from OpenAPI
│       ├── sdk.gen.ts    # API client methods
│       └── types.gen.ts  # TypeScript types
└── gen/                  # Legacy generated code
```

---

## Package: `packages/ui` (Shared UI Components)

**Responsibility:** Reusable UI primitives used across packages.

```
src/
└── *.tsx                 # Shared components (buttons, inputs, etc.)
```

---

## Package: `packages/util` (Utilities)

**Responsibility:** Shared utility functions, no UI dependencies.

```
src/
└── *.ts                  # Helper functions
```

---

## Package: `packages/plugin` (Plugin System)

**Responsibility:** Plugin interface and lifecycle management.

```
src/
└── *.ts                  # Plugin loading, hooks
```

---

## Configuration Files

| File | Responsibility |
|------|----------------|
| `package.json` | Dependencies, scripts, workspace config |
| `tsconfig.json` | TypeScript configuration |
| `vite.config.ts` | Vite build configuration |
| `tailwind.config.*` | TailwindCSS configuration |
| `AGENTS.md` | AI agent instructions for this codebase |

---

## Key Architectural Patterns

### Single Responsibility Principle (SRP)
- Each module handles ONE concern (files, git, lsp, etc.)
- Route files map 1:1 to feature domains
- Context files manage single state domains

### Dependency Inversion
- `packages/app` depends on `packages/sdk` (abstraction)
- `packages/sdk` defines the contract
- `packages/opencode` implements the contract

### Open/Closed Principle
- Plugin system allows extension without modification
- Skills can be added via SKILL.md files
- Providers added via config, not code changes

### Interface Segregation
- SDK client exposes only needed methods
- Context providers expose specific state slices

---

## Data Flow

```
User Action → SolidJS Component → Context → SDK Client
    ↓
HTTP Request → Hono Server → Route Handler
    ↓
Business Logic Module (file/, lsp/, git/, etc.)
    ↓
Response → SDK Client → Context → UI Update
```

---

## Event System

The `bus/` module provides pub/sub for cross-module communication:

```typescript
// Publish event
Bus.publish("file.changed", { path: "/src/index.ts" })

// Subscribe to event
Bus.subscribe("file.changed", (data) => { ... })
```

---

## Adding New Features

1. **Backend**: Add module in `packages/opencode/src/feature/`
2. **Route**: Add route in `packages/opencode/src/server/routes/feature.ts`
3. **SDK**: Regenerate with `bun run packages/sdk/js/script/build.ts`
4. **Context**: Add context in `packages/app/src/context/feature.tsx`
5. **UI**: Add components in `packages/app/src/components/`
