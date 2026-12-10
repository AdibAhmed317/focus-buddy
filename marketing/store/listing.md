# Chrome Web Store listing: Focus Buddy 1.1.1

## Summary (from manifest, 114 chars)
A friendly buddy that checks if you are still on task, blocks distracting sites and locks you into focus sessions.

## Category
Productivity (Workflow & planning)

## Description
Ever sit down to work and look up two hours later with 17 tabs open? Focus Buddy is a small, friendly buddy that keeps you honest.

STILL ON TASK?
At random moments during a session, your buddy pops up and asks one question: still on task? One click: On task, or Drifted. If you drifted, it pulls you right back.

BLOCK THE USUAL SUSPECTS
Add the sites that eat your time (YouTube, Reddit, X, anything). While you focus, they simply do not load.

LOCK YOURSELF IN
Deep Focus mode blocks distractions and nudges you when you wander off. Turn on the lock and you cannot pause or quit early, no matter how tempting.

RANDOM REMINDERS
Choose a range like every 5 to 15 minutes and a calm sound. The random timing keeps you present instead of watching the clock.

SEE IF YOU REALLY FOCUSED
Focus time today and this week, your streak, your longest session, and how often you were actually on task when your buddy asked.

PRESETS
Save setups like "Deep work" or "Study" and start them in one click.

FREE, PRIVATE, SIMPLE
No account. No ads. Your sessions and stats stay in your own browser.

Made by Adib Ahmed. Need a website, app or extension built? See the About tab.

## Privacy tab
Single purpose: Help the user stay focused on their work with timed focus sessions, check-ins and blocking of sites the user chooses.

Permission justifications:
- storage: Saves the user's settings, blocked sites, presets and session history on their own device.
- alarms: Times the random focus reminders, check-ins and the session lock.
- declarativeNetRequest: Blocks the sites the user adds to their blocklist during a focus session.
- offscreen: Plays the reminder sounds, since the background service worker cannot play audio.
- tabs: Opens the app page and the check-in window, and in Deep Focus mode notices when the user switches to a blocked site.
- notifications: Shows check-in prompts and Deep Focus alerts.
- Host permission (<all_urls>): The user can block any site they choose, so blocking has to be able to apply to any site.
- Remote code: No, the extension does not use remote code.

Data usage: Does not collect or transmit any user data. Certify: not sold, not used for unrelated purposes, not used for creditworthiness.

## Images (marketing/store)
- Screenshots 1280x800: 1-checkin, 2-setup, 3-lock, 4-stats, 5-free
- Small promo tile 440x280: promo-small-440x280.png
- Marquee 1400x560: promo-marquee-1400x560.png
- Store icon 128x128: apps/extension/public/icon-128.png

Sources: src/comp.html and src/stub.js render the real extension UI with sample data (serve the built dist/ plus these files, then screenshot with headless Chrome).
