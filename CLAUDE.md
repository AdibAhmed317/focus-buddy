# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository layout

Bun + Turborepo monorepo (`packageManager: bun@1.3.3`, workspaces `apps/*`, `packages/*`):

- `apps/extension` — **the main product**: Focus Buddy, a Chrome MV3 extension (Vite + React 18 + TS + Tailwind + shadcn/ui). Most work happens here.
- `apps/site` — Next.js 14 marketing/landing page (App Router, `app/`), runs on port 3001.
- `apps/api` — NestJS 10 + Prisma (PostgreSQL) backend. Currently a bare skeleton (only `app.*` files and a `User` model); the extension does not call it.
- `packages/shared-utils` — zod schemas/helpers compiled with `tsc` to `dist/`. Not currently imported by any app.

The root `README.md` and the per-app READMEs are leftover Lovable / scaffolding boilerplate (e.g. the extension README's "Move Existing Files" steps are already done); don't treat them as current.

## Commands

From the repo root (Turbo fans out to every workspace):

```bash
bun install
bun run dev          # turbo dev (all apps)
bun run build        # turbo build
bun run lint         # turbo lint
bun run type-check   # only shared-utils defines this task
```

Target one workspace with `--filter`, e.g. `bunx turbo build --filter=@focus-buddy/extension`, or run scripts inside the app directory.

Extension (`apps/extension`):

```bash
bun run build        # vite build -> dist/ (load dist/ as an unpacked extension in chrome://extensions)
bun run build:dev    # development-mode build
bun run lint         # eslint .
```

`bun run dev` starts a Vite server on :8080, but `chrome.*` APIs (storage, alarms, runtime messaging) don't exist there, so verifying real behavior requires `build` + reloading the unpacked extension.

API (`apps/api`): `bun run start:dev` (watch mode; listens on `PORT`, default 5000; see `.env.example` for `DATABASE_URL`). Site: `bun run dev` / `bun run build`.

There are **no tests** in the repo (jest is installed in `apps/api` but there is no config or test files).

## Extension architecture

Build: `vite.config.ts` has four Rollup inputs with fixed output names (`[name].js`): `popup.html`, `index.html`, `offscreen.html` (the HTML entries at the extension root, not the copies in `public/`) and `src/background.ts`. A small custom plugin copies `public/manifest.json` into `dist/` after the bundle is written. The `@` alias maps to `src/`. Bump the version in `public/manifest.json` for releases; `dist.zip` is a committed build artifact.

Runtime contexts and how they talk to each other:

- **Background service worker** (`src/background.ts`) owns all state and logic: the focus timer (driven by `chrome.alarms` with a single alarm `focus-buddy-tick`, firing random-interval "focus reminder" sounds), the site blocklist (implemented as `declarativeNetRequest` dynamic rules), session history via `SessionManager` (`src/lib/sessionManager.ts`), Deep Focus enforcement via `DeepFocusBlocker` (`src/lib/deepFocusBlocker.ts`, types in `src/lib/deepFocusTypes.ts`), notifications, and tab/window listeners. Persistent state lives in `chrome.storage.local` (`getState`/`setState` merge with `DEFAULT_STATE`).
- **UI pages** never mutate timer/session state directly. They send `chrome.runtime.sendMessage({ type, ... })` and the big `switch` in background's `onMessage` handler responds. Message types include `START_TIMER`, `STOP_TIMER`, `PAUSE_TIMER`, `RESUME_TIMER`, `GET_STATE`, `GET_SESSIONS`, `GET_STATS`, `CLEAR_HISTORY`, `UPDATE_BLOCKLIST`, `PREVIEW_SOUND`, `LOG_BLOCK_ATTEMPT`, `ACTIVATE_EMERGENCY_LOCK`, `CHECK_EMERGENCY_LOCK`, `REGISTER_FOCUS_WINDOW` (legacy lowercase aliases like `start`/`stop` are still accepted). A new feature that needs background state means adding a case there.
- **Offscreen document** (`src/features/offscreen/offscreen.ts`, created by `ensureOffscreen()` in background): service workers can't play audio, so background sends `PLAY_SOUND` to the offscreen page, which plays it via Web Audio. It also pings `KEEPALIVE` every 10s to keep the service worker alive during sessions.
- **Popup** (`popup.html` → `src/entries/popup.tsx` → `src/features/popup/PopupApp.tsx`) is the toolbar popup.
- **Full-page app** (`index.html` → `src/entries/main.tsx` → `src/App.tsx`) is a react-router SPA with pages in `src/pages/` (Index, Blocking, Analytics, Presets, Upgrade). The main timer UI is `src/components/RandomFocusSound.tsx`.

Pro gating: `ProContext` (`src/contexts/ProContext.tsx`) hard-codes `isPro = true`, so every feature is currently unlocked; `ProFeatureLock`/`ProBadge` exist for future gating.

Session model: `FocusSession` records carry an optional `mode` (`SessionMode`) and Deep Focus fields (distraction/unlock attempts, emergency lock). These fields are optional for backward compatibility with sessions already stored in users' `chrome.storage`, so keep new session fields optional and give them defaults when reading.

`src/components/ui/` is generated shadcn/ui code (`components.json`); add components with the shadcn CLI rather than hand-writing them.
