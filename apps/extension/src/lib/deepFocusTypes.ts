/**
 * Deep Focus Mode Types
 * Extends the basic focus mode with enhanced blocking, enforcement triggers,
 * and emergency lock capabilities.
 */

/**
 * Session type: Controls which mode the session runs in
 */
export type SessionMode = 'FOCUS' | 'DEEP_FOCUS';

/**
 * Enforcement level for Deep Focus Mode
 * 0: None (Deep Focus blocking only)
 * 1: Basic (tab switching detection)
 * 2: Advanced (tab switching + idle detection)
 * 3: Strict (all triggers enabled)
 */
export type EnforcementLevel = 0 | 1 | 2 | 3;

/**
 * Deep Focus configuration stored with session
 */
export interface DeepFocusConfig {
  /**
   * Level of enforcement (0-3)
   * 0 = blocking only, no enforcement
   * 1 = tab switching alerts
   * 2 = tab + idle alerts
   * 3 = all enforcement triggers
   */
  enforcementLevel: EnforcementLevel;

  /**
   * Allow temporary unlock with penalty
   */
  allowUnlock: boolean;

  /**
   * Minutes to add as penalty when unlocking
   */
  penaltyMinutes: number;

  /**
   * Maximum unlock attempts per session
   */
  maxUnlockAttempts: number;

  /**
   * Emergency lock enabled (paid feature)
   */
  emergencyLock: boolean;

  /**
   * Minutes before unlock is allowed after emergency lock
   */
  emergencyLockDuration: number;
}

/**
 * Blocked site rule with enhanced Deep Focus support
 */
export interface BlockedSite {
  id: string;
  url: string;
  addedAt: number;
  /**
   * Whether this rule supports wildcards (*.example.com)
   * Only used in Deep Focus mode
   */
  isWildcard?: boolean;
}

/**
 * Log entry for blocked attempts in Deep Focus mode
 */
export interface BlockAttemptLog {
  id: string;
  sessionId: string;
  timestamp: number;
  url: string;
  blockedSiteId: string;
  userAction: 'dismissed' | 'attempted_unlock' | null;
}

/**
 * Enforcement trigger event in Deep Focus mode
 */
export interface EnforcementEvent {
  id: string;
  sessionId: string;
  timestamp: number;
  type: 'tab_switch' | 'idle_timeout' | 'repeated_block_attempts';
  action?: 'warning_shown' | 'sound_played' | 'countdown_started';
  details?: Record<string, any>;
}

/**
 * Extended session stats including distraction metrics
 */
export interface ExtendedSessionStats {
  totalSessions: number;
  totalFocusTime: number; // milliseconds
  longestSession: number; // milliseconds
  currentStreak: number; // consecutive days with at least one session
  todayFocusTime: number; // milliseconds
  weekFocusTime: number; // milliseconds

  // Deep Focus specific stats
  distractionAttempts?: number; // Total blocked attempts across all sessions
  focusIntegrityScore?: number; // 0-100 score based on successful completion rate
  deepFocusSessions?: number; // Count of sessions run in Deep Focus mode
}
