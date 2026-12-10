import type { EnforcementLevel, SessionMode } from './deepFocusTypes';

const MODE_NAMES: Record<SessionMode, string> = {
  FOCUS: 'Standard',
  DEEP_FOCUS: 'Deep Focus',
};

export const ENFORCEMENT_LABELS: Record<EnforcementLevel, string> = {
  0: 'Block sites only',
  1: 'Warn me when I open a blocked tab',
  2: 'Close blocked tabs',
  3: 'Close blocked tabs and lock the session',
};

export function formatCountdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function describeSetup(s: {
  minMinutes: number;
  maxMinutes: number;
  soundName: string | null;
  mode: SessionMode;
  siteCount: number;
}): { interval: string; details: string } {
  const sites =
    s.siteCount === 0
      ? 'no sites blocked'
      : `${s.siteCount} site${s.siteCount === 1 ? '' : 's'} blocked`;
  return {
    interval: `Every ${s.minMinutes} to ${s.maxMinutes} min`,
    details: `${s.soundName ?? 'Custom sound'}, ${MODE_NAMES[s.mode]}, ${sites}`,
  };
}

export function describeBlocking(sites: { url: string }[]): string {
  if (sites.length === 0) return 'No sites blocked';
  const rest = sites.length - 1;
  return rest === 0
    ? `Blocking ${sites[0].url}`
    : `Blocking ${sites[0].url} and ${rest} more`;
}

export function lockLabel(
  lockEndTime: number | null | undefined,
  now: number,
): string | null {
  if (!lockEndTime || now >= lockEndTime) return null;
  return `Locked for ${Math.ceil((lockEndTime - now) / 60_000)} more min`;
}
