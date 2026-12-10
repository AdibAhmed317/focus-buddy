import { describe, expect, it } from 'vitest';
import { createCheckIns, type CheckInDeps, type PendingCheckIn } from './checkInCoordinator';
import type { CheckInAnswer } from './sessionManager';

const CHECKIN_URL = 'chrome-extension://x/checkin.html';

// In-memory stand-ins for chrome.storage, windows, notifications and alarms.
// Every call yields to the event loop, like the real async Chrome APIs do.
function fakeChrome() {
  const tick = () => new Promise((r) => setTimeout(r, 0));
  let pending: PendingCheckIn | null = null;
  const windows = new Map<number, string>(); // id -> url
  let nextWindowId = 1;
  const recorded: [string, CheckInAnswer][] = [];
  const notifications = new Set<string>();
  let focused = true;
  let releaseCreate: (() => void) | null = null;
  const deps: CheckInDeps = {
    checkInUrl: CHECKIN_URL,
    getPending: async () => { await tick(); return pending && { ...pending }; },
    setPending: async (p) => { await tick(); pending = p && { ...p }; },
    recordCheckIn: async (sessionId, answer) => { await tick(); recorded.push([sessionId, answer]); return true; },
    createWindow: async (url) => {
      if (releaseCreate === null) await tick();
      else await new Promise<void>((r) => (releaseCreate = r));
      const id = nextWindowId++;
      windows.set(id, url);
      return id;
    },
    windowUrl: async (id) => { await tick(); return windows.get(id) ?? null; },
    isWindowFocused: async () => { await tick(); return focused; },
    removeWindow: async (id) => { await tick(); windows.delete(id); },
    showNotification: async (id) => { await tick(); notifications.add('checkin-' + id); return 'checkin-' + id; },
    clearNotification: (nid) => { notifications.delete(nid); },
    startTimeout: async () => { await tick(); },
    clearTimeout: async () => { await tick(); },
    speak: async () => { await tick(); },
    wait: async () => { await tick(); },
  };
  return {
    deps,
    windows,
    recorded,
    notifications,
    pending: () => pending,
    setFocused: (f: boolean) => (focused = f),
    holdNextCreate: () => (releaseCreate = () => {}),
    releaseCreate: () => releaseCreate?.(),
    seed: (p: PendingCheckIn, url?: string) => {
      pending = p;
      if (p.windowId !== null && url) windows.set(p.windowId, url);
    },
  };
}

const open = (c: ReturnType<typeof createCheckIns>) =>
  c.open({ sessionId: 's1', question: 'Still on task?', speak: false });

describe('check-in coordinator', () => {
  it('counts only the first of two simultaneous answers', async () => {
    const f = fakeChrome();
    const c = createCheckIns(f.deps);
    await open(c);
    const id = f.pending()!.id;
    const results = await Promise.all([c.resolve(id, 'on', false), c.resolve(id, 'on', true)]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(f.recorded).toEqual([['s1', 'on']]);
  });

  it('a stop during window creation leaves no check-in behind', async () => {
    const f = fakeChrome();
    const c = createCheckIns(f.deps);
    f.holdNextCreate();
    const opening = open(c);
    await new Promise((r) => setTimeout(r, 5));
    const stopping = c.discard();
    f.releaseCreate();
    await Promise.all([opening, stopping]);
    expect(f.pending()).toBeNull();
    expect(f.windows.size).toBe(0);
    expect(f.notifications.size).toBe(0);
    expect(f.recorded).toEqual([]);
  });

  it('does not show the fallback notification for a check-in stopped during the focus wait', async () => {
    const f = fakeChrome();
    f.setFocused(false);
    const c = createCheckIns(f.deps);
    const opening = open(c);
    await new Promise((r) => setTimeout(r, 20));
    await c.discard();
    await opening;
    expect(f.notifications.size).toBe(0);
    expect(f.pending()).toBeNull();
  });

  it('never closes a window that is not a check-in window', async () => {
    const f = fakeChrome();
    // After a browser restart, a saved window id can belong to one of the user's own windows.
    f.seed({ id: 'old', sessionId: 's1', windowId: 7, notificationId: null }, 'https://example.com/');
    const c = createCheckIns(f.deps);
    await c.discard();
    expect(f.windows.has(7)).toBe(true);
  });

  it('forgets saved window ids on browser startup but keeps the check-in', async () => {
    const f = fakeChrome();
    f.seed({ id: 'old', sessionId: 's1', windowId: 7, notificationId: null });
    const c = createCheckIns(f.deps);
    await c.onBrowserStartup();
    expect(f.pending()).toMatchObject({ id: 'old', windowId: null });
    await c.onWindowRemoved(7); // the user closing their own window must not count
    expect(f.recorded).toEqual([]);
  });

  it('counts a check-in still open at the next reminder as missed, once', async () => {
    const f = fakeChrome();
    const c = createCheckIns(f.deps);
    await open(c);
    const first = f.pending()!.id;
    await Promise.all([open(c), c.resolve(first, 'missed', true)]);
    expect(f.recorded).toEqual([['s1', 'missed']]);
    expect(f.windows.size).toBe(1);
  });
});
