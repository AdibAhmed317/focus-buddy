# Task Check-ins Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** At each random reminder, ask "Still on: <task>?" in a small window (with a notification fallback), record the answer on the session, and show the on-task rate in Stats.

**Architecture:** Pure helpers (copy, summaries) live in `src/lib/checkIns.ts`. `SessionManager` gains a restore-after-restart step and check-in counters. The background service worker opens and tracks one pending check-in (persisted in `chrome.storage.local`, timed out with a `chrome.alarms` alarm) and speaks the question through the offscreen document. A new `checkin.html` entry renders the window. The UI sends the task and the two settings with `START_TIMER`.

**Tech Stack:** Chrome MV3, Vite 5, React 18, TypeScript, Tailwind, Vitest 2.

**Spec:** `docs/superpowers/specs/2026-12-10-task-checkins-design.md`

## Global Constraints

- No manifest permission changes. `chrome.windows`, `chrome.notifications`, `chrome.alarms` and the offscreen document are already available.
- Every new persisted state key goes into `DEFAULT_STATE` in `src/background.ts` with a default, so `getState` reads it back: `currentTask: ''`, `checkInsEnabled: true`, `speakTask: true`, `pendingCheckIn: null`.
- New session fields are optional and read with defaults: `task?: string`, `onTaskCount?`, `driftedCount?`, `missedCount?` (default 0).
- Copy is exact: `Still on: <task>?`, `Still on task?` (no task), `Back to: <task>.`, `Back to it.` (no task), buttons `On task` and `Drifted`, settings `Ask if I'm on task` and `Read my task aloud`, field label `What are you working on?`, session row `<n> of <m> on task`, Analytics figure label `On task`. Sentence case, no em or en dashes.
- The check-in window answers on one click or one key; nothing has focus on open.
- Unanswered timeout is 60 seconds. The focus check runs about 1 second after the window opens.
- UI uses the existing tokens and classes (Nunito, `bg-primary`, `rounded-full` buttons, `border-bar border-foreground`).
- Type check: `node ../../node_modules/typescript/bin/tsc --noEmit -p tsconfig.app.json` must show no errors outside the 7 pre-existing ones in `src/background.ts`.
- Run commands from `apps/extension`.

## Review Focus

1. Service worker restarts between the window opening and the answer: the answer or the timeout must still land on the right session (Task 1 restore test, Task 3 pending check-in in storage).
2. The user stops the session while a check-in is open: the window and notification close, nothing is counted, and a late answer is ignored (Task 1 `recordCheckIn` with a mismatched session id).
3. A second reminder fires while a check-in is open: the first counts as missed and the window is reused (Task 3).
4. The user answers both the window and the fallback notification: only the first answer counts (Task 3, `CHECKIN_ANSWER` ignores an id that is no longer pending).
5. Old sessions without check-in fields show no "of on task" row and do not skew the rate (Task 2 summary test).

---

### Task 1: SessionManager restore and check-in counters

**Files:**
- Modify: `src/lib/sessionManager.ts`
- Test: `src/lib/sessionManager.test.ts` (stub `chrome.storage.local` the way `src/lib/presets.test.ts` does)

**Interfaces:**
- Produces:
  - `startSession(mode?, deepFocusConfig?, task?: string): Promise<FocusSession>`, which stores `task` when it is non-empty after trimming.
  - `recordCheckIn(sessionId: string, answer: 'on' | 'drifted' | 'missed'): Promise<boolean>`, which returns false and writes nothing when `sessionId` is not the active session's id.
  - Every method that reads `currentSession` first calls a private `restore()`. When `currentSession` is null, `restore()` adopts the first stored session whose status is `active` or `paused`.

- [ ] **Step 1: Write the failing tests**

```ts
it('restores the active session after a restart', async () => {
  const a = new SessionManager();
  const s = await a.startSession('FOCUS');
  const b = new SessionManager(); // simulates a fresh service worker
  await b.incrementSoundCount();
  expect((await b.getSessions()).find((x) => x.id === s.id)!.soundsPlayed).toBe(1);
});
it('records check-ins only for the active session', async () => {
  const m = new SessionManager();
  const s = await m.startSession('FOCUS', undefined, '  write the report ');
  expect(await m.recordCheckIn(s.id, 'on')).toBe(true);
  expect(await m.recordCheckIn(s.id, 'drifted')).toBe(true);
  expect(await m.recordCheckIn('other-id', 'on')).toBe(false);
  const saved = (await m.getSessions())[0];
  expect([saved.task, saved.onTaskCount, saved.driftedCount, saved.missedCount ?? 0]).toEqual(['write the report', 1, 1, 0]);
});
it('ignores check-ins after the session ended', async () => {
  const m = new SessionManager();
  const s = await m.startSession('FOCUS');
  await m.endSession('completed');
  expect(await m.recordCheckIn(s.id, 'on')).toBe(false);
});
```

- [ ] **Step 2: Run and watch them fail**

Run: `npx vitest run src/lib/sessionManager.test.ts`
Expected: FAIL. The restore test sees soundsPlayed 0, and `recordCheckIn` is not a function.

- [ ] **Step 3: Implement `restore()`, the `task` parameter and `recordCheckIn` in `src/lib/sessionManager.ts`**, and add the optional fields to `FocusSession`.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run`
Expected: all pass, including the existing 12 tests.

- [ ] **Step 5: Commit**: `feat(extension): restore active session and record check-ins`

### Task 2: Check-in copy and summaries

**Files:**
- Create: `src/lib/checkIns.ts`
- Test: `src/lib/checkIns.test.ts`

**Interfaces:**
- Produces:
  - `checkInQuestion(task?: string): string`
  - `driftedLine(task?: string): string`
  - `sessionCheckInLabel(s: FocusSession): string | null`
  - `checkInSummary(sessions: FocusSession[]): { onTaskRate: number | null; missed: number }`. The rate is a 0 to 100 integer, rounded; it is null when there are no on-task or drifted answers.

- [ ] **Step 1: Write the failing tests**

```ts
expect(checkInQuestion('write the report')).toBe('Still on: write the report?');
expect(checkInQuestion('  ')).toBe('Still on task?');
expect(driftedLine('write the report')).toBe('Back to: write the report.');
expect(driftedLine()).toBe('Back to it.');
expect(sessionCheckInLabel({ ...base, onTaskCount: 5, driftedCount: 1, missedCount: 2 })).toBe('5 of 6 on task');
expect(sessionCheckInLabel(base)).toBeNull(); // old session, no fields
expect(checkInSummary([{ ...base, onTaskCount: 3, driftedCount: 1, missedCount: 2 }, base])).toEqual({ onTaskRate: 75, missed: 2 });
expect(checkInSummary([base])).toEqual({ onTaskRate: null, missed: 0 });
```

- [ ] **Step 2: Run and watch them fail**: `npx vitest run src/lib/checkIns.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** the four functions.
- [ ] **Step 4: Run** `npx vitest run`. Expected: all pass.
- [ ] **Step 5: Commit**: `feat(extension): check-in copy and summaries`

### Task 3: Background check-in flow

**Files:**
- Modify: `src/background.ts`, `src/features/offscreen/offscreen.ts`

**Interfaces:**
- Consumes: Task 1 `startSession(..., task)` and `recordCheckIn`; Task 2 `checkInQuestion`.
- Produces:
  - State keys `currentTask`, `checkInsEnabled`, `speakTask`, `pendingCheckIn: { id: string; sessionId: string; windowId: number | null; notificationId: string | null } | null`.
  - Message `START_TIMER` accepts `task?: string`, `checkInsEnabled?: boolean` and `speakTask?: boolean`, stores them, and passes `task` to `startSession`.
  - Message `GET_PENDING_CHECKIN` returns `{ id, question, task } | null` (`task` from `currentTask`).
  - Message `CHECKIN_ANSWER { id: string; answer: 'on' | 'drifted' | 'missed' }` returns `{ success: boolean }`. It is false when `id` is not the pending check-in's id.
  - Offscreen message `SPEAK { text: string }`.
  - Alarm name `focus-buddy-checkin-timeout`.

- [ ] **Step 1: Add the state keys and accept the new `START_TIMER` fields.** Run the type check (see Global Constraints). Expected: only the 7 pre-existing errors.
- [ ] **Step 2: `openCheckIn(state)`, called from the reminder alarm after `triggerSound()` when `checkInsEnabled` is true.**
  - If a check-in is already pending, record it as `missed`.
  - Otherwise create a window with `chrome.windows.create({ url: 'checkin.html', type: 'popup', width: 360, height: 220, focused: true })`; if one is already open, reuse its window and reload its URL.
  - Store `pendingCheckIn` and create the timeout alarm with `delayInMinutes: 1`.
  - If `speakTask` is on and a task is set, send `SPEAK` with `checkInQuestion(task)` to the offscreen document.
  - After about 1 second, read `chrome.windows.get(windowId)`. If it is not focused, or the window could not be created, create a notification with the buttons `On task` and `Drifted`, and store its id.
- [ ] **Step 3: `resolveCheckIn(id, answer)`, shared by `CHECKIN_ANSWER`, the notification button handler, the timeout alarm and window close.**
  - Ignore any id that is not the pending one.
  - Otherwise call `recordCheckIn`, clear `pendingCheckIn`, clear the alarm, and close both the window and the notification.
  - `chrome.windows.onRemoved` for the check-in window resolves it as `missed`. The page closes its own window after a `drifted` answer, and that answer resolves first, so the close is ignored.
- [ ] **Step 4: `STOP_TIMER` and `PAUSE_TIMER` discard any pending check-in** (close the window and notification, clear the state and the alarm) without recording it.
- [ ] **Step 5: Offscreen `SPEAK`.** Speak with `speechSynthesis.speak(new SpeechSynthesisUtterance(text))`. If `speechSynthesis` is undefined in the offscreen document, log a warning and skip. Record this in the ledger as a ruling, and do not add the `tts` permission.
- [ ] **Step 6: Verify.** Run `npx vite build` (expect it to build) and the type check (expect only the 7 pre-existing errors).
- [ ] **Step 7: Commit**: `feat(extension): open and track check-ins in background`

### Task 4: Check-in window

**Files:**
- Create: `checkin.html` (at the extension root, like `popup.html`), `src/entries/checkin.tsx`, `src/features/checkin/CheckInApp.tsx`
- Modify: `vite.config.ts` (add the `checkin` Rollup input)

**Interfaces:**
- Consumes: Task 3 `GET_PENDING_CHECKIN` and `CHECKIN_ANSWER`; Task 2 `driftedLine`.

- [ ] **Step 1: Build `CheckInApp`.**
  - On mount it sends `GET_PENDING_CHECKIN`. If the reply is null, close the window.
  - It shows the buddy image, the question as a heading, and two `rounded-full` buttons: On task (`bg-primary`) and Drifted (outlined).
  - No `autoFocus`.
  - Escape answers `missed` and closes.
  - On task answers and closes.
  - Drifted answers, shows `driftedLine(task)` for 2 seconds, then closes.
  - `checkin.tsx` imports `../index.css` and `../styles/base.css` like `popup.tsx`.
- [ ] **Step 2: Verify.** Run `npx vite build` and confirm `dist/checkin.html` exists. Then serve `dist` with `npx vite preview --port 8095`, stub `chrome.runtime.sendMessage` to return `{ id: 'x', question: 'Still on: write the report?', task: 'write the report' }`, and confirm in a browser that the heading, both buttons and the Drifted message render, and that nothing has focus on load. Stop the preview server and kill its PID.
- [ ] **Step 3: Commit**: `feat(extension): check-in window`

### Task 5: Task field, settings and Stats

**Files:**
- Modify: `src/components/focus/ReadyView.tsx`, `src/components/focus/SetupPanel.tsx`, `src/components/focus/SessionView.tsx`, `src/components/RandomFocusSound.tsx`, `src/pages/Analytics.tsx`, `src/lib/sessionManager.ts` (`getStats`)

**Interfaces:**
- Consumes: Task 2 `checkInSummary` and `sessionCheckInLabel`; Task 3's `START_TIMER` fields and the state keys in the `GET_STATE` reply.

- [ ] **Step 1: Ready screen.**
  - Above Start, add a text input labelled `What are you working on?`, optional, max 80 characters, prefilled from `currentTask` in `GET_STATE`.
  - `RandomFocusSound` keeps it in state and sends `task`, `checkInsEnabled` and `speakTask` with `START_TIMER`.
  - `startPreset` in `src/lib/presets.ts` sends the current task as well; add a `task?: string` parameter.
- [ ] **Step 2: Setup panel.** Add two checkboxes, `Ask if I'm on task` and `Read my task aloud`. The second is `disabled` while the first is off.
- [ ] **Step 3: Session screen.** Show the task under the countdown label when it is set.
- [ ] **Step 4: Stats.**
  - `getStats` adds `onTaskRate` and `missedCheckIns` from `checkInSummary`.
  - Analytics shows an `On task` figure (`<rate>%`, or `None yet` when the rate is null).
  - Each session row shows its task and `sessionCheckInLabel` when it is non-null.
- [ ] **Step 5: Verify.**
  - Run `npx vitest run` (all pass), the type check, `npx eslint` on the changed files (no new problems) and `npx vite build`.
  - Run sloplint on the changed UI files with `--genre playful --scope app`: 0 FAIL.
  - In a browser with the stub from the redesign, confirm the Ready task field, the disabled state of the second setting, and the Stats figure and row.
- [ ] **Step 6: Commit**: `feat(extension): task field, check-in settings and on-task stats`
