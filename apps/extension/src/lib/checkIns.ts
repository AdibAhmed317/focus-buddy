import type { FocusSession } from './sessionManager';

export function checkInQuestion(task?: string): string {
  const t = task?.trim();
  return t ? `Still on: ${t}?` : 'Still on task?';
}

export function driftedLine(task?: string): string {
  const t = task?.trim();
  return t ? `Back to: ${t}.` : 'Back to it.';
}

// Only answered check-ins count; missed ones are reported separately.
export function sessionCheckInLabel(s: FocusSession): string | null {
  const on = s.onTaskCount ?? 0;
  const answered = on + (s.driftedCount ?? 0);
  return answered > 0 ? `${on} of ${answered} on task` : null;
}

export function checkInSummary(sessions: FocusSession[]): {
  onTaskRate: number | null;
  missed: number;
} {
  let on = 0;
  let drifted = 0;
  let missed = 0;
  for (const s of sessions) {
    on += s.onTaskCount ?? 0;
    drifted += s.driftedCount ?? 0;
    missed += s.missedCount ?? 0;
  }
  return { onTaskRate: on + drifted > 0 ? Math.round((on / (on + drifted)) * 100) : null, missed };
}
