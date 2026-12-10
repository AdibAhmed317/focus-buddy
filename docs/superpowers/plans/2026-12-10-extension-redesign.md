# Focus Buddy Extension Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the extension UI around two states (Ready, In session) in the Hallmark Werkstatt system, without changing behaviour or stored data.

**Architecture:** Werkstatt tokens become the source for the existing shadcn CSS variables, so every shadcn component restyles through Tailwind. `RandomFocusSound.tsx` keeps all state, effects and message calls and renders one of three new view components. A shared `AppBar` replaces the popup tab strip and the full-page nav. Pure display logic lives in `src/lib/sessionView.ts`, covered by Vitest.

**Tech Stack:** React 18, Vite 5, Tailwind 3.4, shadcn/ui, `@fontsource/jost`, `@fontsource/karla`, Vitest (new dev dependency, for the pure helpers only).

**Spec:** `docs/superpowers/specs/2026-12-10-extension-redesign-design.md`

## Global Constraints

- `background.ts` is not edited. Message types and payloads are unchanged.
- `chrome.storage.local` keys and shapes are unchanged: `minMinutes`, `maxMinutes`, `selectedSound`, `customSounds`, `sessionMode`, `enforcementLevel`, `emergencyLockEnabled`, `emergencyLockDuration`, `blockedSites`, `focusPresets`, `focusSessions`.
- The popup is 400px wide. Ready and In session each fit without scrolling at 400×600.
- Zero radius, zero shadow, no gradients. Colours only through tokens. Ultramarine = Standard session and focus ring; vermilion = Deep Focus and a running lock; yellow = paused. Nothing else coloured.
- Heads and countdown: Jost 700 capitals. Body, labels, controls: Karla. Labels are sentence case, never tracked capitals.
- Never `transition: all`; animate only `transform` and `opacity`; every control has `:focus-visible`.
- `ProContext` stays `isPro = true`; no new gating.
- Enforcement labels, exact: 0 "Block sites only", 1 "Warn me when I open a blocked tab", 2 "Close blocked tabs", 3 "Close blocked tabs and lock the session". Lock toggle: "Lock: can't stop or pause for N min".

## Review Focus

1. Opening the popup mid-session must not flash the Ready screen before the first `GET_STATE` reply. Task 5 test.
2. A lock that expires while the popup is open: Pause/Stop must re-enable at the end time without reopening. Task 2 test (`lockLabel` at and after end time) and Task 5 manual check.
3. A selected sound id that no longer exists (custom sound removed): the summary must still render. Task 2 test.
4. Long names in 400px (a long preset name, a long blocked URL): truncate with ellipsis, never widen the popup. Task 5 and Task 6 manual check.
5. Zero blocked sites: the summary and In session say "No sites blocked", not "0 sites" or "Blocking + -1 more". Task 2 test.

---

### Task 1: Visual system foundation

**Files:**
- Modify: `apps/extension/package.json` (add `@fontsource/jost`, `@fontsource/karla`; dev: `vitest`; script `"test": "vitest run"`)
- Create: `apps/extension/src/styles/tokens.css`, `apps/extension/src/styles/base.css` (from `theme.mjs scaffold werkstatt --scope app --redesign full --dealt "2/3, seed focus-timer-interrupts-you-1df9·05ea8eec·2026-12-10·r0"`, run in `src/styles/`)
- Modify: `apps/extension/src/index.css`, `apps/extension/tailwind.config.ts`

**Interfaces:**
- Produces: Tailwind colour names unchanged (`background`, `foreground`, `primary`, `muted`, `border`, …) plus `deep` (vermilion), `deep-ink`, `paused` (yellow), `rule`, `well` (paper-3); `font-display`, `font-body`; `border-box` width 3px, `border-bar` width 2px.

- [ ] **Step 1:** Install: `npm i @fontsource/jost @fontsource/karla && npm i -D vitest` in `apps/extension`.
- [ ] **Step 2:** Run the scaffold into `src/styles/`. In `index.css`: the stamp and critique comment as line 1 (scaffold's skeleton, fields filled: nav `top bar`, signature `the countdown`, states `ready, in session, paused, locked, loading`, werkstatt `putty`), then `@import` of `@fontsource/jost/700.css`, `@fontsource/karla/400.css`, `@fontsource/karla/600.css`, `./styles/tokens.css`, `./styles/base.css`, all before `@tailwind`. Delete the Google Fonts `@import` and the `.dark` block.
- [ ] **Step 3:** Map the shadcn variables to tokens in `:root`: `--background`/`--card`/`--popover: var(--color-paper)`; `--foreground` and every `*-foreground` on paper: `var(--color-ink)`; `--primary: var(--color-ink)`, `--primary-foreground: var(--color-paper)`; `--secondary`/`--muted`/`--accent: var(--color-paper-2)`; `--muted-foreground: var(--color-muted)`; `--destructive: var(--color-accent-2-deep)`; `--success: var(--color-accent)`; `--border`/`--input: var(--color-ink)`; `--ring: var(--color-focus)`; `--radius: 0px`.
- [ ] **Step 4:** In `tailwind.config.ts` replace every `hsl(var(--x))` with `color-mix(in oklch, var(--x) calc(<alpha-value> * 100%), transparent)` so `/50` modifiers keep working; add the `deep`, `deep-ink`, `paused`, `rule`, `well` colours from the tokens; `fontFamily.display: ['var(--font-display)']`, `fontFamily.sans: ['var(--font-body)']`; `borderWidth: { bar: 'var(--rule-bar)', box: 'var(--rule-box)' }`; `boxShadow` entries `soft`/`medium`/`button` set to `none`.
- [ ] **Step 5:** Verify: `npx vite build` succeeds with no `@import must precede` warning; reload the extension, and the popup shows putty ground, ink text, square controls.
- [ ] **Step 6:** Commit: `feat(extension): Werkstatt tokens, bundled fonts, Tailwind mapping`.

### Task 2: Display helpers

**Files:**
- Create: `apps/extension/src/lib/sessionView.ts`, `apps/extension/src/lib/sessionView.test.ts`

**Interfaces:**
- Produces:
  - `formatCountdown(ms: number): string` — `"4:12"`, rounds up to the second, never negative.
  - `describeSetup(s: { minMinutes: number; maxMinutes: number; soundName: string | null; mode: SessionMode; siteCount: number }): { interval: string; details: string }`
  - `describeBlocking(sites: { url: string }[]): string`
  - `lockLabel(lockEndTime: number | null | undefined, now: number): string | null` — null when no lock or `now >= lockEndTime`.
  - `ENFORCEMENT_LABELS: Record<EnforcementLevel, string>` (exact copy from Global Constraints).

- [ ] **Step 1: Write the failing tests**

```ts
expect(formatCountdown(251_400)).toBe('4:12');
expect(formatCountdown(-5)).toBe('0:00');
expect(describeSetup({ minMinutes: 2, maxMinutes: 10, soundName: 'Vine boom', mode: 'FOCUS', siteCount: 6 }))
  .toEqual({ interval: 'Every 2–10 min', details: 'Vine boom, Standard, 6 sites blocked' });
expect(describeSetup({ minMinutes: 2, maxMinutes: 10, soundName: null, mode: 'DEEP_FOCUS', siteCount: 1 }).details)
  .toBe('Custom sound, Deep Focus, 1 site blocked');
expect(describeSetup({ minMinutes: 2, maxMinutes: 10, soundName: 'Bell', mode: 'FOCUS', siteCount: 0 }).details)
  .toBe('Bell, Standard, no sites blocked');
expect(describeBlocking([])).toBe('No sites blocked');
expect(describeBlocking([{ url: 'youtube.com' }])).toBe('Blocking youtube.com');
expect(describeBlocking([{ url: 'youtube.com' }, { url: 'x.com' }, { url: 'reddit.com' }])).toBe('Blocking youtube.com and 2 more');
expect(lockLabel(null, 0)).toBeNull();
expect(lockLabel(1000, 1000)).toBeNull();
expect(lockLabel(1000 + 3 * 60_000, 1000)).toBe('Locked for 3 more min');
expect(lockLabel(1000 + 30_000, 1000)).toBe('Locked for 1 more min');
```

- [ ] **Step 2:** `npx vitest run src/lib/sessionView.test.ts` — expect FAIL (module not found).
- [ ] **Step 3:** Implement the five exports in `sessionView.ts`. Mode words: `FOCUS` → "Standard", `DEEP_FOCUS` → "Deep Focus". Minutes round up.
- [ ] **Step 4:** Re-run — expect PASS.
- [ ] **Step 5:** Commit: `feat(extension): session display helpers with tests`.

### Task 3: Shared preset start

**Files:**
- Create: `apps/extension/src/lib/presets.ts`
- Modify: `apps/extension/src/pages/Presets.tsx` (remove the local `FocusPreset`/`BlockedSite` interfaces and the body of `applyPreset`; import from `presets.ts`)

**Interfaces:**
- Produces: `interface FocusPreset` (moved verbatim), `loadPresets(): Promise<FocusPreset[]>` (reads `focusPresets`), `startPreset(preset: FocusPreset): Promise<void>` (the current `applyPreset` body minus `navigate('/')`, moved unchanged: blocklist swap, then `START_TIMER`).

- [ ] **Step 1:** Move the code; `Presets.tsx` calls `await startPreset(preset); navigate('/')`.
- [ ] **Step 2:** Verify: `npx tsc --noEmit -p tsconfig.app.json` shows no new errors in these files; in the extension, starting a preset from the Presets page behaves as before (session runs, preset's sites blocked).
- [ ] **Step 3:** Commit: `refactor(extension): share preset start logic`.

### Task 4: App bar and shells

**Files:**
- Create: `apps/extension/src/components/AppBar.tsx`
- Modify: `apps/extension/src/features/popup/PopupApp.tsx`, `apps/extension/src/pages/Index.tsx`

**Interfaces:**
- Produces: `AppBar(props: { current: 'home' | 'stats' | 'sites' | 'presets' })`. Wordmark "Focus Buddy" (Jost capitals) links home; text links "Presets", "Sites", "Stats" via `useNavigate` to `/presets`, `/blocking`, `/analytics`; the current one marked with `aria-current="page"` and a 3px ink underline. A `--rule-bar` ink line under the bar. When a session runs, the top rule takes the session colour: this is passed as `mode?: 'FOCUS' | 'DEEP_FOCUS' | 'PAUSED'`.
- Consumes: nothing from earlier tasks.

- [ ] **Step 1:** Build `AppBar`; links are real buttons/links with `:focus-visible`, 40px tall, labels only (no icons).
- [ ] **Step 2:** `PopupApp`: delete the logo header and the tab strip; render `AppBar` above `<Routes>`, `current` derived from `useLocation().pathname`. `Index.tsx`: delete the button nav, render `AppBar` and `RandomFocusSound` in a container capped at 480px, centred, no card wrapper.
- [ ] **Step 3:** Verify in the extension: every destination reachable from the popup and from `index.html`; keyboard Tab shows a focus ring on each link.
- [ ] **Step 4:** Commit: `feat(extension): app bar replaces popup tabs and page nav`.

### Task 5: Ready, In session and setup views

**Files:**
- Create: `apps/extension/src/components/focus/ReadyView.tsx`, `SessionView.tsx`, `SetupPanel.tsx`
- Modify: `apps/extension/src/components/RandomFocusSound.tsx` (render only; state, effects, handlers and props stay)

**Interfaces:**
- Consumes: `formatCountdown`, `describeSetup`, `describeBlocking`, `lockLabel`, `ENFORCEMENT_LABELS` (Task 2); `loadPresets`, `startPreset`, `FocusPreset` (Task 3).
- Produces (props are plain values and callbacks from `RandomFocusSound`):
  - `ReadyView({ summary, presets, onStart, onStartPreset, onChange, onSavePreset })`
  - `SessionView({ countdownMs, maxMinutes, isPaused, mode, blocking, lock, onPause, onResume, onStop })` where `lock` is `lockLabel(...)`'s string or null
  - `SetupPanel({ ...the existing setting values and setters, onDone })`, holding the existing inputs, sound select, preview and upload buttons, mode switch and Deep Focus options, with `ENFORCEMENT_LABELS` as option text and the lock label as specified.

- [ ] **Step 1:** In `RandomFocusSound`, add `const [stateLoaded, setStateLoaded] = useState(false)`, set true after the first `GET_STATE` reply in the existing poll effect (or its catch, so a failed first poll still shows Ready). Store `emergencyLockEndTime` and `sessionMode` from the same reply. Read `blockedSites` and `focusPresets` from storage on mount.
- [ ] **Step 2:** Render: `!stateLoaded` → an empty panel the height of the Ready screen; `isRunning` → `SessionView`; otherwise `ReadyView`, or `SetupPanel` while `showSetup`. Remove the old JSX (interval card, mode card, sound card, three-button grid, status block).
- [ ] **Step 3:** `SessionView`: "Next sound in" label, countdown in Jost 700 at `--text-3xl` or larger with `tabular-nums`, progress bar as a `scaleX` transform (no width animation); blocking line; lock line in a vermilion cell when `lock` is set; Pause/Resume and Stop as a two-cell ruled row, both `disabled` with the lock text as their accessible description while locked. Top rule colour: ultramarine Standard, vermilion Deep Focus, yellow paused.
- [ ] **Step 4:** `ReadyView`: interval as a Jost head, details line, "Change" text button, full-width ink Start button, presets as ruled cells (name truncated with ellipsis), or "Save this setup as a preset" when empty (navigates to `/presets`).
- [ ] **Step 5:** Verify in the extension: start from Ready; start from a preset; reopen the popup mid-session (no Ready flash); pause, resume, stop; Deep Focus level 3 lock: buttons disabled with the time, and re-enabled when it ends with the popup still open; long preset name truncates; Ready and In session fit at 400×600 without scrolling.
- [ ] **Step 6:** Commit: `feat(extension): two-state focus screen`.

### Task 6: Secondary screens

**Files:**
- Modify: `apps/extension/src/pages/Blocking.tsx`, `Presets.tsx`, `Analytics.tsx`, `Upgrade.tsx`, `apps/extension/src/components/ProBadge.tsx`, `ProFeatureLock.tsx`

**Interfaces:**
- Consumes: Task 1 tokens and Tailwind names; `ENFORCEMENT_LABELS` (Task 2) for the preset dialog's enforcement select.

- [ ] **Step 1:** Each page: one Jost capitals head, no subtitle card; replace `Card` stacks with ruled sections (`border-t-bar border-foreground`), lists as ruled rows (`border-b border-rule`). Blocking: the add field and button on one row, list rows with URL (truncated) and Remove. Analytics: the existing figures as boxed cells (`border-box`, Jost numerals), session list as ruled rows; the Deep Focus tag is a vermilion cell. Presets: list as ruled rows with Start / Edit / Delete; the dialog keeps its fields, with `ENFORCEMENT_LABELS` and the lock label. Upgrade: same system, no new claims.
- [ ] **Step 2:** Remove emoji, gradients, `rounded-*`, `shadow-*`, `text-orange-*`, `text-red-*`, `bg-gradient-*` from these files; errors use `text-destructive`.
- [ ] **Step 3:** Verify in the extension: add and remove a site (a long URL truncates); stats with and without history; create, edit, start and delete a preset; existing presets, sites and history from before the update are all present.
- [ ] **Step 4:** Commit: `feat(extension): restyle blocking, presets, stats and upgrade`.

### Task 7: Sweep

**Files:** whatever the sweep names.

- [ ] **Step 1:** `npx vite build` succeeds; `npx vitest run` passes; `npx eslint src` reports nothing in files this plan created, and no more errors than before in files it modified.
- [ ] **Step 2:** `node C:/Users/ahmed/.claude/skills/hallmark/scripts/sloplint.mjs dist/popup.html dist/index.html --genre playful --scope app --render`. Fix every FAIL; fix or waive (in the stamp, with a reason) every REFLEX.
- [ ] **Step 3:** Log the build: `theme.mjs log --entry` with `mode: redesign`, `depth: full`, `scope: app`, theme `werkstatt`, signature `the countdown`.
- [ ] **Step 4:** Rebuild `dist.zip` from `dist/` only if the owner asks (it is a release artifact).
- [ ] **Step 5:** Commit: `chore(extension): redesign sweep fixes`.
