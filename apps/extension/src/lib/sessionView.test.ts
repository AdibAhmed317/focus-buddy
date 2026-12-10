import { describe, expect, it } from 'vitest';
import {
  ENFORCEMENT_LABELS,
  describeBlocking,
  describeSetup,
  formatCountdown,
  lockLabel,
} from './sessionView';

describe('formatCountdown', () => {
  it('rounds up to the next second', () => {
    expect(formatCountdown(251_400)).toBe('4:12');
  });
  it('never goes negative', () => {
    expect(formatCountdown(-5)).toBe('0:00');
  });
});

describe('describeSetup', () => {
  it('summarises interval, sound, mode and site count', () => {
    expect(
      describeSetup({ minMinutes: 2, maxMinutes: 10, soundName: 'Vine boom', mode: 'FOCUS', siteCount: 6 }),
    ).toEqual({ interval: 'Every 2 to 10 min', details: 'Vine boom, Standard, 6 sites blocked' });
  });
  it('falls back to "Custom sound" when the sound is unknown', () => {
    expect(
      describeSetup({ minMinutes: 2, maxMinutes: 10, soundName: null, mode: 'DEEP_FOCUS', siteCount: 1 }).details,
    ).toBe('Custom sound, Deep Focus, 1 site blocked');
  });
  it('says no sites blocked for an empty list', () => {
    expect(
      describeSetup({ minMinutes: 2, maxMinutes: 10, soundName: 'Bell', mode: 'FOCUS', siteCount: 0 }).details,
    ).toBe('Bell, Standard, no sites blocked');
  });
});

describe('describeBlocking', () => {
  it('handles none, one and many sites', () => {
    expect(describeBlocking([])).toBe('No sites blocked');
    expect(describeBlocking([{ url: 'youtube.com' }])).toBe('Blocking youtube.com');
    expect(
      describeBlocking([{ url: 'youtube.com' }, { url: 'x.com' }, { url: 'reddit.com' }]),
    ).toBe('Blocking youtube.com and 2 more');
  });
});

describe('lockLabel', () => {
  it('is null with no lock or once the lock has ended', () => {
    expect(lockLabel(null, 0)).toBeNull();
    expect(lockLabel(1000, 1000)).toBeNull();
  });
  it('counts remaining minutes, rounded up', () => {
    expect(lockLabel(1000 + 3 * 60_000, 1000)).toBe('Locked for 3 more min');
    expect(lockLabel(1000 + 30_000, 1000)).toBe('Locked for 1 more min');
  });
});

describe('ENFORCEMENT_LABELS', () => {
  it('says what each level actually does', () => {
    expect(ENFORCEMENT_LABELS).toEqual({
      0: 'Block sites only',
      1: 'Warn me when I open a blocked tab',
      2: 'Close blocked tabs',
      3: 'Close blocked tabs and lock the session',
    });
  });
});
