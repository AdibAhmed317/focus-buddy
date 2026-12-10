import type { CheckInAnswer } from './sessionManager';

export interface PendingCheckIn {
  id: string;
  sessionId: string;
  windowId: number | null;
  notificationId: string | null;
}

// Everything the coordinator needs from Chrome, passed in so tests can drive the races.
export interface CheckInDeps {
  checkInUrl: string;
  getPending(): Promise<PendingCheckIn | null>;
  setPending(p: PendingCheckIn | null): Promise<void>;
  recordCheckIn(sessionId: string, answer: CheckInAnswer): Promise<boolean>;
  createWindow(url: string): Promise<number | null>;
  windowUrl(windowId: number): Promise<string | null>;
  isWindowFocused(windowId: number): Promise<boolean>;
  removeWindow(windowId: number): Promise<void>;
  showNotification(id: string, question: string): Promise<string | null>;
  clearNotification(notificationId: string): void;
  startTimeout(): Promise<void>;
  clearTimeout(): Promise<void>;
  speak(text: string): Promise<void>;
  wait(ms: number): Promise<void>;
}

const FOCUS_CHECK_DELAY_MS = 1000;

export function createCheckIns(d: CheckInDeps) {
  // One queue for every step that reads and writes the pending check-in, so a double click,
  // a stop or a timeout can never interleave with another step.
  let chain: Promise<unknown> = Promise.resolve();
  const serial = <T>(fn: () => Promise<T>): Promise<T> => {
    const run = chain.then(fn);
    chain = run.catch(() => {});
    return run;
  };

  // Window ids restart after a browser restart, so only close a window showing our page.
  const isOurWindow = async (windowId: number) =>
    (await d.windowUrl(windowId).catch(() => null))?.startsWith(d.checkInUrl) ?? false;

  const closeSurfaces = async (p: PendingCheckIn, closeWindow: boolean) => {
    await d.clearTimeout();
    if (closeWindow && p.windowId !== null && (await isOurWindow(p.windowId))) {
      await d.removeWindow(p.windowId).catch(() => {});
    }
    if (p.notificationId) d.clearNotification(p.notificationId);
  };

  // First answer wins: an id that is no longer pending is ignored.
  const resolveNow = async (id: string, answer: CheckInAnswer, closeWindow: boolean) => {
    const p = await d.getPending();
    if (!p || p.id !== id) return false;
    await d.setPending(null);
    await d.recordCheckIn(p.sessionId, answer);
    await closeSurfaces(p, closeWindow);
    return true;
  };

  return {
    resolve: (id: string, answer: CheckInAnswer, closeWindow: boolean) =>
      serial(() => resolveNow(id, answer, closeWindow)),

    // Stop, pause or a new start: close any open check-in without counting it.
    discard: () =>
      serial(async () => {
        const p = await d.getPending();
        if (!p) return;
        await d.setPending(null);
        await closeSurfaces(p, true);
      }),

    onTimeout: () =>
      serial(async () => {
        const p = await d.getPending();
        if (p) await resolveNow(p.id, 'missed', true);
      }),

    onWindowRemoved: (windowId: number) =>
      serial(async () => {
        const p = await d.getPending();
        if (p && p.windowId === windowId) await resolveNow(p.id, 'missed', false);
      }),

    // Saved window ids mean nothing after a browser restart; keep the check-in for its timeout.
    onBrowserStartup: () =>
      serial(async () => {
        const p = await d.getPending();
        if (p && p.windowId !== null) await d.setPending({ ...p, windowId: null });
      }),

    async open({ sessionId, question, speak }: { sessionId: string; question: string; speak: boolean }) {
      const pending = await serial(async () => {
        // A check-in still open when the next reminder fires counts as missed.
        const previous = await d.getPending();
        if (previous) await resolveNow(previous.id, 'missed', true);
        const p: PendingCheckIn = {
          id: crypto.randomUUID(),
          sessionId,
          windowId: null,
          notificationId: null,
        };
        p.windowId = await d.createWindow(`${d.checkInUrl}?id=${p.id}`).catch(() => null);
        await d.setPending(p);
        await d.startTimeout();
        return p;
      });

      if (speak) await d.speak(question).catch(() => {});

      // Windows often cannot raise Chrome over another app; then show a notification too.
      await d.wait(FOCUS_CHECK_DELAY_MS);
      await serial(async () => {
        const current = await d.getPending();
        if (current?.id !== pending.id) return; // answered, stopped or replaced meanwhile
        const inFront =
          pending.windowId !== null &&
          (await d.isWindowFocused(pending.windowId).catch(() => false));
        if (inFront) return;
        const notificationId = await d.showNotification(pending.id, question);
        await d.setPending({ ...current, notificationId });
      });
    },
  };
}
