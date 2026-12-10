# Task check-ins: design

Piece 1 of 4 in the Focus Buddy side-income plan (1 task and check-ins, 2 auto-start schedule, 3 voice packs and escalation, 4 payments and Pro unlock). This piece is free; it exists to make the product worth installing and recommending.

## Intent

Focus Buddy's idea is that someone randomly walks in and checks on you. Today a reminder is only a sound. This piece makes it feel like a person: you say what you are working on, and at each reminder the extension asks whether you are still on it, using your own words. Your answers give the Stats page something honest to show: how often you were actually on task.

## Goals

- **Task.** On the Ready screen, one optional field: "What are you working on?" The last value is prefilled next time. The task is shown on the session screen and saved on the session record.
- **Check-in window.** When a reminder fires (after the sound plays, as today), a small window opens in front: "Still on: write the report?" (or "Still on task?" when no task was given) with two buttons, On task and Drifted.
  - On task closes the window.
  - Drifted shows "Back to: write the report." for about two seconds, then closes. No penalty.
  - Not answered within 60 seconds: the window closes and the check-in counts as missed.
  - If a new reminder fires while a check-in window is still open, the old one counts as missed and the window is reused for the new one.
  - Escape closes the window and counts as missed. Buttons are keyboard reachable, but **nothing has focus on open**, so a keystroke meant for another app can never record a false answer. (My call.)
  - The window is created with `focused: true`. On Windows, Chrome often cannot raise itself over another app and only flashes in the taskbar, so about one second after opening the background checks `chrome.windows.get(id).focused`; if it is not focused, it **also** shows the system notification with the same two buttons. Whichever is answered first wins and closes the other. (My call.)
  - Stop or pause while a check-in is open: the window and any notification close and the check-in is discarded, not counted. An answer that arrives after its session has ended is ignored. (My call.)
- **Read the task aloud.** After the sound, the browser's built-in speech says "Still on: write the report?". Only when a task was given and the setting is on.
- **Settings** (in the existing setup panel): "Ask if I'm on task" (default on) and "Read my task aloud" (default on). Reading aloud only happens with a check-in, so the second setting is disabled while the first is off. (My call.)
- **Stats.**
  - Analytics gets an "On task" figure: on-task answers divided by on-task plus drifted answers, across sessions that have check-ins. Missed check-ins are shown as a count, not part of the rate.
  - Each session row in the list shows its task, if any, and "5 of 6 on task".
- **Fallback.** If the window cannot be created, show a system notification with the same two buttons and handle `chrome.notifications.onButtonClicked`.

## Non-goals

Penalties or escalation for drifting (piece 3). Custom voices (piece 3). Scheduling (piece 2). Payments or Pro gating (piece 4). Any server, account or sync. An overlay injected into web pages.

## Anti-goals

- Adding a permission that shows a new warning and disables the extension for existing users until they accept it.
- Breaking or rewriting sessions already stored in users' `chrome.storage`.
- A check-in that is slow to dismiss: it must take one click or one key.

## Constraints

- Chrome/Edge MV3. Current permissions: storage, alarms, declarativeNetRequest, offscreen, tabs, notifications, host `<all_urls>`. `chrome.windows.create` needs none of these, so no manifest permission changes are expected.
- Background (`src/background.ts`) owns all state; UI pages talk to it only through `chrome.runtime.sendMessage` cases in its `onMessage` switch.
- **Every new persisted state key must be read back by `getState`.** It reads `Object.keys(DEFAULT_STATE)` plus the four Deep Focus keys; this was the cause of Deep Focus never working (fixed in e7d086b). New keys (`currentTask`, `checkInsEnabled`, `speakTask`) go into `DEFAULT_STATE` with defaults.
- New session fields are optional, with defaults when read: `task?: string`, `onTaskCount?`, `driftedCount?`, `missedCount?`.
- **The active session must survive a service-worker restart.** Today `SessionManager.currentSession` lives only in memory and is never restored, so after a restart `incrementSoundCount()` silently records nothing (an existing bug). This piece restores the active session from storage on startup so check-in counts, and the existing sound count, are not lost. Each check-in carries its session id; an answer whose id does not match the active session is ignored. (My call; it makes the work larger than the first draft implied.)
- New HTML entry (`checkin.html`) is added as a Rollup input in `vite.config.ts` alongside popup, index and offscreen.
- The check-in page uses the current look: tokens in `src/styles/tokens.css`, Nunito, rounded controls, sage and forest colours, the buddy image.
- Copy: sentence case, no em or en dashes.

## Approaches considered

Where the check-in question appears:

- **A. System notification with two buttons.** No new permissions, but Windows Focus Assist or Do Not Disturb can hide it silently. Kept as the fallback.
- **B. A small extension window that opens in front.** Closest to "someone walks in"; works whatever page or app you are on. Chosen.
- **C. An overlay injected into the current page.** Would not need a new permission prompt (host access already exists), but it fails on browser pages, PDFs and the new tab page, and adds page-compatibility risk.

The user handed the choice to me ("whatever you choose"); B is my call.

## Left to the builder

- Window size and position (about 360 x 220, centred over the last focused browser window if its bounds are known).
- Whether speech runs in the offscreen document via `speechSynthesis` or through `chrome.tts`. Verify `speechSynthesis` works in an offscreen document first; `chrome.tts` needs the `tts` permission, which must be confirmed to carry no install warning before use.
- How the background tracks the open check-in window (in-memory id plus a pending check-in in storage, so a service-worker restart still records a missed answer).
- Exact message type names for answering (for example `CHECKIN_ANSWER`).
