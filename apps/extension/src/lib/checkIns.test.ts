import { describe, expect, it } from 'vitest';
import { checkInQuestion, checkInSummary, driftedLine, sessionCheckInLabel } from './checkIns';
import type { FocusSession } from './sessionManager';

const base: FocusSession = {
  id: 's',
  startTime: 0,
  endTime: 1,
  duration: 1,
  soundsPlayed: 0,
  status: 'completed',
};

describe('check-in copy', () => {
  it('asks about the task, or about the session when there is none', () => {
    expect(checkInQuestion('write the report')).toBe('Still on: write the report?');
    expect(checkInQuestion('  ')).toBe('Still on task?');
    expect(checkInQuestion()).toBe('Still on task?');
  });

  it('sends you back to the task after drifting', () => {
    expect(driftedLine('write the report')).toBe('Back to: write the report.');
    expect(driftedLine()).toBe('Back to it.');
  });
});

describe('check-in stats', () => {
  it('labels a session by its answered check-ins', () => {
    expect(
      sessionCheckInLabel({ ...base, onTaskCount: 5, driftedCount: 1, missedCount: 2 }),
    ).toBe('5 of 6 on task');
    expect(sessionCheckInLabel(base)).toBeNull(); // old session, no fields
  });

  it('computes the on-task rate from answered check-ins only', () => {
    expect(
      checkInSummary([{ ...base, onTaskCount: 3, driftedCount: 1, missedCount: 2 }, base]),
    ).toEqual({ onTaskRate: 75, missed: 2 });
    expect(checkInSummary([base])).toEqual({ onTaskRate: null, missed: 0 });
  });
});
