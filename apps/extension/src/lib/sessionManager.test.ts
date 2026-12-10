import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionManager } from './sessionManager';

// A shared in-memory chrome.storage.local, so two SessionManagers see the same data
// the way a restarted service worker sees what the previous one saved.
beforeEach(() => {
  const store: Record<string, unknown> = {};
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: vi.fn(async (keys: string[]) =>
          Object.fromEntries(keys.filter((k) => k in store).map((k) => [k, structuredClone(store[k])])),
        ),
        set: vi.fn(async (o: Record<string, unknown>) => {
          Object.assign(store, structuredClone(o));
        }),
      },
    },
  });
});

afterEach(() => vi.unstubAllGlobals());

describe('SessionManager', () => {
  it('restores the active session after a restart', async () => {
    const a = new SessionManager();
    const s = await a.startSession('FOCUS');
    const b = new SessionManager(); // simulates a fresh service worker
    await b.incrementSoundCount();
    expect((await b.getSessions()).find((x) => x.id === s.id)!.soundsPlayed).toBe(1);
  });

  it('keeps both updates when two handlers wake up together after a restart', async () => {
    const s = await new SessionManager().startSession('FOCUS');
    const b = new SessionManager(); // fresh service worker, two events at once
    // Real storage replies arrive separately: let the second read come back later.
    const get = vi.mocked(chrome.storage.local.get).getMockImplementation() as unknown as (
      k: string[],
    ) => Promise<unknown>;
    let calls = 0;
    vi.mocked(chrome.storage.local.get).mockImplementation((async (k: string[]) => {
      const snapshot = await get(k);
      if (++calls === 2) await new Promise((r) => setTimeout(r, 5));
      return snapshot;
    }) as never);
    await Promise.all([b.incrementSoundCount(), b.recordCheckIn(s.id, 'missed')]);
    const saved = (await b.getSessions()).find((x) => x.id === s.id)!;
    expect([saved.soundsPlayed, saved.missedCount]).toEqual([1, 1]);
  });

  it('records check-ins only for the active session', async () => {
    const m = new SessionManager();
    const s = await m.startSession('FOCUS', undefined, '  write the report ');
    expect(await m.recordCheckIn(s.id, 'on')).toBe(true);
    expect(await m.recordCheckIn(s.id, 'drifted')).toBe(true);
    expect(await m.recordCheckIn('other-id', 'on')).toBe(false);
    const saved = (await m.getSessions())[0];
    expect([saved.task, saved.onTaskCount, saved.driftedCount, saved.missedCount ?? 0]).toEqual([
      'write the report',
      1,
      1,
      0,
    ]);
  });

  it('reports the on-task rate and missed check-ins in stats', async () => {
    const m = new SessionManager();
    const s = await m.startSession('FOCUS');
    for (const a of ['on', 'on', 'on', 'drifted', 'missed'] as const) await m.recordCheckIn(s.id, a);
    await m.endSession('completed');
    const stats = await m.getStats();
    expect([stats.onTaskRate, stats.missedCheckIns]).toEqual([75, 1]);
  });

  it('ignores check-ins after the session ended', async () => {
    const m = new SessionManager();
    const s = await m.startSession('FOCUS');
    await m.endSession('completed');
    expect(await m.recordCheckIn(s.id, 'on')).toBe(false);
  });
});
