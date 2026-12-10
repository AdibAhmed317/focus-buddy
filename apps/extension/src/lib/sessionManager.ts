import { checkInSummary } from './checkIns';
import { SessionMode, DeepFocusConfig } from './deepFocusTypes';

// Types for focus session tracking
export interface FocusSession {
  id: string;
  startTime: number; // Unix timestamp
  endTime: number | null; // Unix timestamp or null if ongoing
  duration: number; // Duration in milliseconds
  soundsPlayed: number; // Number of focus reminders during session
  status: 'active' | 'paused' | 'completed' | 'cancelled';

  // Deep Focus Mode support - default to FOCUS for backward compatibility
  mode?: SessionMode;
  deepFocusConfig?: DeepFocusConfig;

  // Distraction tracking for Deep Focus
  distractionAttempts?: number; // Count of blocked attempts
  unlockAttempts?: number; // Count of unlock attempts in Deep Focus
  emergencyLockStarted?: number | null; // Timestamp when emergency lock started

  // Task check-ins (optional: older sessions have none)
  task?: string;
  onTaskCount?: number;
  driftedCount?: number;
  missedCount?: number;
}

export type CheckInAnswer = 'on' | 'drifted' | 'missed';

export interface SessionStats {
  totalSessions: number;
  totalFocusTime: number; // milliseconds
  longestSession: number; // milliseconds
  currentStreak: number; // consecutive days with at least one session
  todayFocusTime: number; // milliseconds
  weekFocusTime: number; // milliseconds

  // Deep Focus specific stats
  distractionAttempts?: number; // Total blocked attempts across all sessions
  focusIntegrityScore?: number; // 0-100 score based on completion rate
  deepFocusSessions?: number; // Count of sessions run in Deep Focus mode

  // Task check-ins
  onTaskRate?: number | null; // 0-100 over answered check-ins, null when none
  missedCheckIns?: number;
}

// Session manager for background script
export class SessionManager {
  private currentSession: FocusSession | null = null;
  private readonly STORAGE_KEY = 'focusSessions';
  private readonly MAX_SESSIONS = 1000; // Keep last 1000 sessions

  async startSession(
    mode: SessionMode = 'FOCUS',
    deepFocusConfig?: DeepFocusConfig,
    task?: string,
  ): Promise<FocusSession> {
    const trimmedTask = task?.trim();
    const session: FocusSession = {
      id: crypto.randomUUID(),
      startTime: Date.now(),
      endTime: null,
      duration: 0,
      soundsPlayed: 0,
      status: 'active',
      mode: mode || 'FOCUS', // Default to FOCUS for backward compatibility
      deepFocusConfig: mode === 'DEEP_FOCUS' ? deepFocusConfig : undefined,
      distractionAttempts: mode === 'DEEP_FOCUS' ? 0 : undefined,
      unlockAttempts: mode === 'DEEP_FOCUS' ? 0 : undefined,
      emergencyLockStarted: mode === 'DEEP_FOCUS' ? null : undefined,
      ...(trimmedTask ? { task: trimmedTask } : {}),
    };

    this.currentSession = session;
    await this.saveSessions();
    return session;
  }

  async pauseSession(): Promise<void> {
    await this.restore();
    if (this.currentSession && this.currentSession.status === 'active') {
      this.currentSession.status = 'paused';
      this.currentSession.duration = Date.now() - this.currentSession.startTime;
      await this.saveSessions();
    }
  }

  async resumeSession(): Promise<void> {
    await this.restore();
    if (this.currentSession && this.currentSession.status === 'paused') {
      this.currentSession.status = 'active';
      // Adjust start time to account for pause
      this.currentSession.startTime = Date.now() - this.currentSession.duration;
      await this.saveSessions();
    }
  }

  async incrementSoundCount(): Promise<void> {
    await this.restore();
    if (this.currentSession) {
      this.currentSession.soundsPlayed++;
      await this.saveSessions();
    }
  }

  async recordBlockAttempt(): Promise<void> {
    await this.restore();
    if (this.currentSession && this.currentSession.mode === 'DEEP_FOCUS') {
      this.currentSession.distractionAttempts =
        (this.currentSession.distractionAttempts || 0) + 1;
      await this.saveSessions();
    }
  }

  async recordUnlockAttempt(): Promise<void> {
    await this.restore();
    if (this.currentSession && this.currentSession.mode === 'DEEP_FOCUS') {
      this.currentSession.unlockAttempts =
        (this.currentSession.unlockAttempts || 0) + 1;
      await this.saveSessions();
    }
  }

  async startEmergencyLock(): Promise<void> {
    await this.restore();
    if (this.currentSession && this.currentSession.mode === 'DEEP_FOCUS') {
      this.currentSession.emergencyLockStarted = Date.now();
      await this.saveSessions();
    }
  }

  isEmergencyLocked(config?: DeepFocusConfig): boolean {
    if (
      !this.currentSession ||
      !config?.emergencyLock ||
      !this.currentSession.emergencyLockStarted
    ) {
      return false;
    }
    const elapsed = Date.now() - this.currentSession.emergencyLockStarted;
    const lockDuration = (config.emergencyLockDuration || 0) * 60 * 1000;
    return elapsed < lockDuration;
  }

  async endSession(
    status: 'completed' | 'cancelled' = 'completed',
  ): Promise<FocusSession | null> {
    await this.restore();
    if (!this.currentSession) return null;

    this.currentSession.endTime = Date.now();
    this.currentSession.duration =
      this.currentSession.endTime - this.currentSession.startTime;
    this.currentSession.status = status;

    // Save the completed session BEFORE clearing currentSession
    await this.saveSessions();

    const completedSession = { ...this.currentSession };
    this.currentSession = null;

    return completedSession;
  }

  // A restarted service worker loses currentSession; adopt the newest unfinished one from storage.
  // Handlers that wake together share one read, so neither overwrites the other's update.
  private restoring: Promise<void> | null = null;
  private restore(): Promise<void> {
    if (this.currentSession) return Promise.resolve();
    this.restoring ??= this.getSessions()
      .then((sessions) => {
        this.currentSession ??=
          sessions.find((s) => s.status === 'active' || s.status === 'paused') ?? null;
      })
      .finally(() => {
        this.restoring = null;
      });
    return this.restoring;
  }

  async recordCheckIn(sessionId: string, answer: CheckInAnswer): Promise<boolean> {
    await this.restore();
    if (!this.currentSession || this.currentSession.id !== sessionId) return false;
    const key = answer === 'on' ? 'onTaskCount' : answer === 'drifted' ? 'driftedCount' : 'missedCount';
    this.currentSession[key] = (this.currentSession[key] ?? 0) + 1;
    await this.saveSessions();
    return true;
  }

  getCurrentSession(): FocusSession | null {
    return this.currentSession;
  }

  async getSessions(): Promise<FocusSession[]> {
    try {
      const result = await chrome.storage.local.get([this.STORAGE_KEY]);
      return result[this.STORAGE_KEY] || [];
    } catch (error) {
      console.error('Failed to get sessions:', error);
      return [];
    }
  }

  async getStats(): Promise<SessionStats> {
    const sessions = await this.getSessions();
    // Count all sessions that have duration (completed or cancelled - both represent actual focus time)
    const focusSessions = sessions.filter(
      (s) =>
        s.duration > 0 &&
        (s.status === 'completed' || s.status === 'cancelled'),
    );

    const totalSessions = focusSessions.length;
    const totalFocusTime = focusSessions.reduce(
      (sum, s) => sum + s.duration,
      0,
    );
    const longestSession = Math.max(...focusSessions.map((s) => s.duration), 0);

    // Calculate today's focus time
    const todayStart = new Date().setHours(0, 0, 0, 0);
    const todayFocusTime = focusSessions
      .filter((s) => s.startTime >= todayStart)
      .reduce((sum, s) => sum + s.duration, 0);

    // Calculate this week's focus time
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    weekStart.setHours(0, 0, 0, 0);
    const weekFocusTime = focusSessions
      .filter((s) => s.startTime >= weekStart.getTime())
      .reduce((sum, s) => sum + s.duration, 0);

    // Calculate streak
    const currentStreak = this.calculateStreak(focusSessions);

    // Deep Focus stats
    const deepFocusSessions = focusSessions.filter(
      (s) => s.mode === 'DEEP_FOCUS',
    );
    const deepFocusSessionCount = deepFocusSessions.length;
    const totalDistractionAttempts = deepFocusSessions.reduce(
      (sum, s) => sum + (s.distractionAttempts || 0),
      0,
    );

    // Focus Integrity Score: percentage of sessions completed vs cancelled
    const completedSessions = focusSessions.filter(
      (s) => s.status === 'completed',
    ).length;
    const focusIntegrityScore =
      totalSessions > 0
        ? Math.round((completedSessions / totalSessions) * 100)
        : 0;

    const checkIns = checkInSummary(sessions);
    return {
      totalSessions,
      totalFocusTime,
      longestSession,
      currentStreak,
      todayFocusTime,
      weekFocusTime,
      distractionAttempts: totalDistractionAttempts,
      focusIntegrityScore,
      deepFocusSessions: deepFocusSessionCount,
      onTaskRate: checkIns.onTaskRate,
      missedCheckIns: checkIns.missed,
    };
  }

  private calculateStreak(sessions: FocusSession[]): number {
    if (sessions.length === 0) return 0;

    // Group sessions by day
    const sessionsByDay = new Map<string, boolean>();
    sessions.forEach((session) => {
      const date = new Date(session.startTime).toDateString();
      sessionsByDay.set(date, true);
    });

    // Check consecutive days from today backwards
    let streak = 0;
    let currentDate = new Date();

    while (true) {
      const dateStr = currentDate.toDateString();
      if (sessionsByDay.has(dateStr)) {
        streak++;
        currentDate.setDate(currentDate.getDate() - 1);
      } else {
        // Allow one day gap only if we haven't started counting yet
        if (
          streak === 0 &&
          currentDate.toDateString() === new Date().toDateString()
        ) {
          currentDate.setDate(currentDate.getDate() - 1);
          continue;
        }
        break;
      }
    }

    return streak;
  }

  private async saveSessions(): Promise<void> {
    try {
      const sessions = await this.getSessions();

      // Add current session if it exists
      let allSessions = sessions;
      if (this.currentSession) {
        // Update or add current session
        const index = sessions.findIndex(
          (s) => s.id === this.currentSession!.id,
        );
        if (index >= 0) {
          allSessions[index] = this.currentSession;
        } else {
          allSessions = [this.currentSession, ...sessions];
        }
      }

      // Keep only recent sessions
      if (allSessions.length > this.MAX_SESSIONS) {
        allSessions = allSessions.slice(0, this.MAX_SESSIONS);
      }

      await chrome.storage.local.set({ [this.STORAGE_KEY]: allSessions });
    } catch (error) {
      console.error('Failed to save sessions:', error);
    }
  }

  async clearHistory(): Promise<void> {
    await chrome.storage.local.set({ [this.STORAGE_KEY]: [] });
    this.currentSession = null;
  }
}
