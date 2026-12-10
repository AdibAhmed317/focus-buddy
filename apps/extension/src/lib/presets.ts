import type { DeepFocusConfig, SessionMode } from './deepFocusTypes';

export interface BlockedSite {
  id: string;
  url: string;
  addedAt: number;
}

export interface FocusPreset {
  id: string;
  name: string;
  minMinutes: number;
  maxMinutes: number;
  sound: string;
  blockedSites?: BlockedSite[];
  createdAt: number;
  // Deep Focus Mode support
  mode?: SessionMode;
  deepFocusConfig?: DeepFocusConfig;
}

export async function loadPresets(): Promise<FocusPreset[]> {
  const result = await chrome.storage.local.get(['focusPresets']);
  return result.focusPresets || [];
}

// Starts a session from a preset. Callers handle errors (e.g. show a message).
export interface CheckInOptions {
  task?: string;
  checkInsEnabled?: boolean;
  speakTask?: boolean;
}

export async function startPreset(preset: FocusPreset, checkIns: CheckInOptions = {}): Promise<void> {
  // Update blocklist if preset has blocked sites
  const blockedSites = preset.blockedSites || [];
  if (blockedSites.length > 0) {
    await chrome.runtime.sendMessage({
      type: 'UPDATE_BLOCKLIST',
      sites: blockedSites,
    });
  }

  // Default to FOCUS for presets saved before Deep Focus existed
  const mode: SessionMode = preset.mode || 'FOCUS';

  await chrome.runtime.sendMessage({
    type: 'START_TIMER',
    minMinutes: preset.minMinutes,
    maxMinutes: preset.maxMinutes,
    selectedSound: preset.sound,
    sessionMode: mode,
    deepFocusConfig: preset.deepFocusConfig,
    ...checkIns,
  });
}
