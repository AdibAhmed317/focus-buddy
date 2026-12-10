# Focus Buddy extension redesign

Date: 2026-12-10 · Scope: `apps/extension` UI only

## Intent

Focus Buddy exists because its author (and, it turns out, ~1,400 installers) drift off task. The idea came from videos where an officer bursts into the room at random and shouts: a surprise you can't tune out, unlike a fixed Pomodoro bell. The extension plays a sound at a random moment inside a min–max range, optionally blocks distracting sites, and in Deep Focus mode punishes visiting them.

The current UI was built ad hoc. The rules are right; how the UI presents them is not. The redesign makes the flow obvious and the look deliberate, and prepares the ground for a paid tier that a later project will build.

## Goals

- Starting a session is one tap from opening the popup (the last setup, or a preset).
- During a session the screen shows only the session: time to the next sound, what is blocked, lock status, and the controls that apply right now.
- The settings say what they actually do (see "Wording" below).
- A visual system of its own, replacing the shadcn/Lovable starter look.

## Non-goals

- No change to session rules, sounds, blocking, enforcement or penalties.
- No payments, licensing or new Pro gating. `ProContext` stays `isPro = true`. Existing `ProFeatureLock`/`ProBadge` placements are restyled, not added to.
- No new features (no check-in prompt when the sound fires, no idle detection).
- The marketing site and API are untouched.

## Anti-goals (a failure even if it works)

- An existing user opens the updated extension and their sessions, presets, blocklist or settings are gone or reset.
- Starting takes more taps than today for someone who reuses their last setup.
- It still looks like a template: rounded cards inside cards, a stock green, Inter, tiny grey labels.

## Constraints

- **Data compatibility.** Every `chrome.storage.local` key and shape stays as is: `minMinutes`, `maxMinutes`, `selectedSound`, `customSounds`, `sessionMode`, `enforcementLevel`, `emergencyLockEnabled`, `emergencyLockDuration`, `blockedSites`, `focusPresets`, `focusSessions`. No migrations.
- **Wiring.** Every background message type and payload stays as is (`START_TIMER`, `STOP_TIMER`, `PAUSE_TIMER`, `RESUME_TIMER`, `GET_STATE`, `GET_SESSIONS`, `GET_STATS`, `CLEAR_HISTORY`, `UPDATE_BLOCKLIST`, `PREVIEW_SOUND`, …). `background.ts` is not edited. The `autostart` query param, the `showOpenInTabButton` and `launchesWindowOnStart` props keep working.
- **Popup size.** Chrome caps popups at 800×600; the popup is 400px wide today and stays 400px wide. The Ready screen and the In session screen must each fit without scrolling.
- **Offline and private.** Fonts are bundled with the extension (`@fontsource/jost`, `@fontsource/karla`), not loaded from Google, so no request leaves the user's browser and the UI works offline. This also removes the broken `@import` warning in `index.css`.
- **Same stack.** React, Tailwind, the existing shadcn components where they fit (dialog, switch, slider, select), restyled through tokens. No new UI library.

## Approaches

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | **Two states: Ready and In session.** The popup opens on whichever state the background reports. Settings live behind "Change". | Tweaking a setting costs one extra tap; starting costs one tap. | **Picked** |
| B | Presets as the home screen; tap one to start. | Fewest decisions, but a user with no presets lands on an empty home and must build one before the first session. | Rejected |
| C | Keep the tab layout, restyle only. | Cheapest; keeps every flow problem (settings visible mid-session, countdown below the fold, three buttons always shown). | Rejected |

The owner chose A ("if you think A will be successful, go ahead").

## The design

### Screens

**Ready** (no session running)

```
┌────────────────────────────────────┐
│ FOCUS BUDDY            Stats  Sites│  top bar
├────────────────────────────────────┤
│ EVERY 2–10 MIN                     │  the setup, as one sentence
│ Vine boom · Standard · 6 sites     │  
│ Change                             │
├────────────────────────────────────┤
│ [            START             ]   │  one primary action
├──────────┬──────────┬──────────────┤
│ Deep work│ Light    │ Study        │  presets: tap = start
└──────────┴──────────┴──────────────┘
```

- "Change" opens the setup panel in place (interval, mode, sound with preview and upload, Deep Focus options). It replaces the summary while open; "Done" collapses it. Saving works as today (settings persist on change).
- Presets show as a row of ruled cells; tapping one starts it with today's preset logic (`applyPreset` in `Presets.tsx`: it swaps in the preset's blocklist via `UPDATE_BLOCKLIST`, then sends `START_TIMER`). That function moves to a shared module, unchanged, so both the Ready screen and the Presets page call it. With no presets, the row is replaced by one line: "Save this setup as a preset" (opens the existing save flow).

**In session**

```
┌────────────────────────────────────┐
│ FOCUS BUDDY                        │
├────────────────────────────────────┤
│ NEXT SOUND IN                      │
│ 4:12                               │  the signature: set huge, Jost numerals
│ ██████████░░░░░░░░                 │  progress toward the max
├────────────────────────────────────┤
│ Blocking youtube.com + 5 more      │
│ Locked: you can stop at 3:45 PM    │  only when a lock is running
├─────────────────┬──────────────────┤
│ [ PAUSE ]       │ [ STOP ]         │  only the controls that apply
└─────────────────┴──────────────────┘
```

- Paused: the countdown freezes and reads "Paused"; the pair becomes Resume / Stop.
- Locked: Pause and Stop stay visible but say when they unlock, instead of failing with an alert. The UI already polls `GET_STATE` every second, and that response carries `emergencyLockActive`, `emergencyLockEndTime`, `sessionMode` and `isPaused`, so no new message is needed. "Blocking … + N more" reads `blockedSites` from storage.
- The mode is shown by the colour of the top rule (see colour coding).

**Secondary screens**: Stats (Analytics), Sites (Blocking), Presets. Reached from the top bar; each has a back control to the main screen. They keep their content and logic and get the new system: ruled tables for lists (blocked sites, sessions), figures in boxed cells for stats. Upgrade is restyled in place and reached only from where it is linked today.

**Full-page app** (`index.html`): the same Ready / In session component, centred at a capped width, with the same top bar; the secondary pages render beside or below as routes, as today.

### Wording

Settings are relabelled to say what the code does (the current "Advanced (+ Idle)" closes tabs; nothing detects idle):

| Level | Today | New label |
|---|---|---|
| 0 | Blocking Only | Block sites only |
| 1 | Basic (Tab Switching) | Warn me when I open a blocked tab |
| 2 | Advanced (+ Idle) | Close blocked tabs |
| 3 | Strict (All Triggers) | Close blocked tabs and lock the session |

"Emergency Lock (Pro)" becomes "Lock: can't stop or pause for N min". The (Pro) suffix goes, since every user is Pro today; gating is the business project's job.

### Visual system (Hallmark, Werkstatt theme, putty colourway, app scope)

- **Ground and ink:** warm putty paper, near-black ink, square 2px/3px ink rules that box cells. Zero radius, zero shadow, no gradients.
- **Type:** Jost 700 capitals for heads and the countdown numerals (tabular); Karla 400/600 for body, labels and controls. Labels are sentence case in a muted ink, never tracked capitals.
- **Colour coding**, each primary meaning one thing everywhere:
  - ultramarine: a Standard session / the focus ring
  - vermilion: Deep Focus, and a running lock
  - yellow: paused
  Nothing else gets a colour.
- **Motion:** state only. The countdown ticks, the progress bar scales with `transform`, a panel opens without animation. `prefers-reduced-motion` respected.
- **Tokens:** the theme's tokens are mapped onto the existing shadcn CSS variables in `index.css` (`--background`, `--foreground`, `--primary`, …), so untouched shadcn components inherit the system. Dark mode (`.dark`) is dropped from scope unless already exposed in the UI (it isn't toggled anywhere today).

### States per region

- Popup open: one frame of nothing until `GET_STATE` answers, then the right screen. No flash of the Ready screen while a session runs.
- Presets: empty state described above.
- Stats: the existing empty ("no sessions yet") and loading branches restyled; no new states built.
- Sites: empty list says what belongs there and focuses the add field.

## What is left to the builder

- Exact spacing, sizes and the 32–40px control heights within the app scale.
- How the setup panel arranges its fields inside 400px.
- Splitting `RandomFocusSound.tsx` (750 lines) into a Ready view, an In session view and the setup panel, as long as its state, effects and message calls move unchanged.
- Whether the top bar uses icons plus labels or labels only (labels are required either way).

## Verification

- `vite build` succeeds; `tsc` and ESLint report nothing new.
- Hallmark `sloplint --scope app` clean on the built pages.
- Manual run in the loaded extension: start from last setup, start from a preset, pause/resume, stop, a locked stop and pause, add/remove a blocked site, stats with and without history. Settings and history from before the update are still there.
