import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadPresets, startPreset, type FocusPreset } from './presets';

const base: FocusPreset = {
  id: 'p1',
  name: 'Deep work',
  minMinutes: 3,
  maxMinutes: 12,
  sound: 'bell',
  createdAt: 0,
};

function stubChrome(stored: Record<string, unknown> = {}) {
  const sent: unknown[] = [];
  vi.stubGlobal('chrome', {
    runtime: { sendMessage: vi.fn(async (m: unknown) => { sent.push(m); return { success: true }; }) },
    storage: { local: { get: vi.fn(async () => stored) } },
  });
  return sent;
}

afterEach(() => vi.unstubAllGlobals());

describe('startPreset', () => {
  it('swaps in the preset blocklist before starting the timer', async () => {
    const sites = [{ id: 's', url: 'youtube.com', addedAt: 0 }];
    const sent = stubChrome();
    await startPreset({ ...base, blockedSites: sites });
    expect(sent).toEqual([
      { type: 'UPDATE_BLOCKLIST', sites },
      {
        type: 'START_TIMER',
        minMinutes: 3,
        maxMinutes: 12,
        selectedSound: 'bell',
        sessionMode: 'FOCUS',
        deepFocusConfig: undefined,
      },
    ]);
  });

  it('starts presets saved before Deep Focus existed in Standard mode, keeping the blocklist', async () => {
    const sent = stubChrome();
    await startPreset(base);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ type: 'START_TIMER', sessionMode: 'FOCUS' });
  });

  it('passes the task and check-in settings to the session', async () => {
    const sent = stubChrome();
    await startPreset(base, { task: 'write the report', checkInsEnabled: false, speakTask: true });
    expect(sent[0]).toMatchObject({
      type: 'START_TIMER',
      task: 'write the report',
      checkInsEnabled: false,
      speakTask: true,
    });
  });
});

describe('loadPresets', () => {
  it('reads focusPresets and defaults to an empty list', async () => {
    stubChrome({ focusPresets: [base] });
    expect(await loadPresets()).toEqual([base]);
    stubChrome({});
    expect(await loadPresets()).toEqual([]);
  });
});
