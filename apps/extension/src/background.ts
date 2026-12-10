// Chrome extension background service worker using alarms + offscreen audio
import { SessionManager, type CheckInAnswer } from './lib/sessionManager';
import { checkInQuestion } from './lib/checkIns';
import { DeepFocusBlocker } from './lib/deepFocusBlocker';
import { SessionMode, DeepFocusConfig } from './lib/deepFocusTypes';

interface State {
  isRunning: boolean;
  isPaused: boolean;
  minMinutes: number;
  maxMinutes: number;
  selectedSound: string;
  customSounds: any[];
  nextSoundAt: number | null;
  pausedRemainingMs: number | null;
  soundTriggerId?: string;

  // Deep Focus Mode support
  sessionMode?: SessionMode;
  deepFocusConfig?: DeepFocusConfig;
  emergencyLockActive?: boolean;
  emergencyLockEndTime?: number | null;

  // Task check-ins
  currentTask: string;
  checkInsEnabled: boolean;
  speakTask: boolean;
  pendingCheckIn: PendingCheckIn | null;
}

interface PendingCheckIn {
  id: string;
  sessionId: string;
  windowId: number | null;
  notificationId: string | null;
}

interface BlockedSite {
  id: string;
  url: string;
  addedAt: number;
  isWildcard?: boolean;
}

// Initialize session manager and deep focus blocker
const sessionManager = new SessionManager();
const deepFocusBlocker = new DeepFocusBlocker(sessionManager);

// Website blocking management
const BLOCKING_RULE_ID_START = 1000;

const updateBlockingRules = async (sites: BlockedSite[], isActive: boolean) => {
  try {
    // Get existing rules to remove them
    const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
    const ruleIdsToRemove = existingRules.map((rule) => rule.id);

    if (sites.length === 0 || !isActive) {
      // Just remove all rules if blocking inactive or no sites
      if (ruleIdsToRemove.length > 0) {
        await chrome.declarativeNetRequest.updateDynamicRules({
          removeRuleIds: ruleIdsToRemove,
        });
        console.log('Website blocking disabled, removed all rules');
      }
      return;
    }

    // Create TWO blocking rules per site - one for exact domain, one for subdomains
    const rules = sites.flatMap((site, index) => [
      {
        id: BLOCKING_RULE_ID_START + index * 2,
        priority: 1,
        action: {
          type: chrome.declarativeNetRequest.RuleActionType.BLOCK,
        },
        condition: {
          // Match the exact domain (e.g., youtube.com)
          urlFilter: `*://${site.url}/*`,
          resourceTypes: [chrome.declarativeNetRequest.ResourceType.MAIN_FRAME],
        },
      },
      {
        id: BLOCKING_RULE_ID_START + index * 2 + 1,
        priority: 1,
        action: {
          type: chrome.declarativeNetRequest.RuleActionType.BLOCK,
        },
        condition: {
          // Match all subdomains (e.g., www.youtube.com, m.youtube.com)
          urlFilter: `*://*.${site.url}/*`,
          resourceTypes: [chrome.declarativeNetRequest.ResourceType.MAIN_FRAME],
        },
      },
    ]);

    // Update rules
    const updateResult = await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: ruleIdsToRemove,
      addRules: rules,
    });

    console.log(
      `✅ Website blocking ACTIVE: ${sites.length} sites blocked with ${rules.length} rules`,
    );
    console.log(
      'Blocking rules:',
      rules.map((r) => ({ id: r.id, domain: r.condition.urlFilter })),
    );
  } catch (error) {
    console.error('❌ Failed to update blocking rules:', error);
    throw error;
  }
};

const enableBlocking = async () => {
  try {
    const result = await chrome.storage.local.get(['blockedSites']);
    const sites = result.blockedSites || [];
    if (sites.length > 0) {
      console.log(
        `🔒 Enabling website blocking with ${sites.length} blocked sites...`,
      );
      await updateBlockingRules(sites, true);
    } else {
      console.log('✅ Website blocking enabled but no sites to block');
    }
  } catch (error) {
    console.error('Failed to enable blocking:', error);
  }
};

const disableBlocking = async () => {
  try {
    console.log('🔓 Disabling website blocking...');
    await updateBlockingRules([], false);
  } catch (error) {
    console.error('Failed to disable blocking:', error);
  }
};

const enableDeepFocusBlocking = async () => {
  try {
    const result = await chrome.storage.local.get(['blockedSites']);
    const sites = (result.blockedSites || []) as BlockedSite[];

    if (sites.length > 0) {
      console.log(
        `🔒 Enabling Deep Focus blocking with ${sites.length} blocked sites...`,
      );

      // Create blocking rules with wildcard support
      const baseRuleId = 1000;
      const rules = deepFocusBlocker.createWildcardRules(sites, baseRuleId);

      // Get existing rules to remove
      const existingRules =
        await chrome.declarativeNetRequest.getDynamicRules();
      const ruleIdsToRemove = existingRules.map((rule) => rule.id);

      // Update rules
      await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: ruleIdsToRemove,
        addRules: rules,
      });

      console.log(
        `✅ Deep Focus blocking ACTIVE: ${sites.length} sites with ${rules.length} rules`,
      );
    } else {
      console.log('✅ Deep Focus blocking enabled but no sites to block');
    }
  } catch (error) {
    console.error('Failed to enable Deep Focus blocking:', error);
  }
};

const DEFAULT_STATE: State = {
  isRunning: false,
  isPaused: false,
  minMinutes: 2,
  maxMinutes: 10,
  selectedSound: 'chime',
  customSounds: [],
  nextSoundAt: null,
  pausedRemainingMs: null,
  currentTask: '',
  checkInsEnabled: true,
  speakTask: true,
  pendingCheckIn: null,
};

const OFFSCREEN_URL = chrome.runtime.getURL('offscreen.html');
const ALARM_NAME = 'focus-buddy-tick';
const DEFAULT_FOCUS_WINDOW_BOUNDS = { width: 420, height: 520 };

let focusWindowId: number | null = null;
let focusWindowBounds = { ...DEFAULT_FOCUS_WINDOW_BOUNDS };

const getState = (): Promise<State> =>
  new Promise((resolve) => {
    // The Deep Focus keys are optional (not in DEFAULT_STATE) but must still be read back.
    const keys = [...Object.keys(DEFAULT_STATE), 'sessionMode', 'deepFocusConfig', 'emergencyLockActive', 'emergencyLockEndTime'];
    chrome.storage.local.get(keys, (items) => {
      resolve({ ...DEFAULT_STATE, ...items });
    });
  });

const setState = (partial: Partial<State>): Promise<void> =>
  new Promise((resolve) => {
    chrome.storage.local.set(partial, () => resolve());
  });

// While a Deep Focus lock (emergency lock or tab-switch penalty) is running,
// the session can't be stopped or paused (pausing would also lift blocking).
// Returns the message to show the user, or null when not locked.
const getSessionLockError = (
  state: State,
  action: 'stop' | 'pause',
): string | null => {
  if (
    !state.emergencyLockActive ||
    !state.emergencyLockEndTime ||
    Date.now() >= state.emergencyLockEndTime
  ) {
    return null;
  }
  const minutesLeft = Math.ceil(
    (state.emergencyLockEndTime - Date.now()) / 60_000,
  );
  return `This session is locked. You can ${action} it in ${minutesLeft} minute${minutesLeft === 1 ? '' : 's'}.`;
};

const ensureOffscreen = async () => {
  try {
    // Check if offscreen API is available
    if (!chrome.offscreen) {
      console.warn('Offscreen API not available');
      return;
    }

    const existingContexts = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT'],
      documentUrls: [OFFSCREEN_URL],
    });

    if (existingContexts.length === 0) {
      console.log('Creating offscreen document for audio playback');
      await chrome.offscreen.createDocument({
        url: OFFSCREEN_URL,
        reasons: ['AUDIO_PLAYBACK'],
        justification: 'Play focus reminder audio',
      });
      console.log('Offscreen document created successfully');
    }
  } catch (error) {
    console.error('Error ensuring offscreen document:', error);
  }
};

const registerFocusWindow = (
  windowId: number,
  width?: number,
  height?: number,
) => {
  focusWindowId = windowId;
  focusWindowBounds = {
    width: width ?? DEFAULT_FOCUS_WINDOW_BOUNDS.width,
    height: height ?? DEFAULT_FOCUS_WINDOW_BOUNDS.height,
  };
};

const enforceFocusWindowState = async (windowId: number) => {
  if (focusWindowId === null || windowId !== focusWindowId) {
    return;
  }
  try {
    await chrome.windows.update(windowId, {
      state: 'normal',
      width: focusWindowBounds.width,
      height: focusWindowBounds.height,
    });
  } catch (error) {
    console.warn('Failed to enforce focus window size:', error);
  }
};

const scheduleNextSound = async (state: State) => {
  console.log('scheduleNextSound called, state:', {
    isRunning: state.isRunning,
    isPaused: state.isPaused,
  });

  if (!state.isRunning || state.isPaused) {
    await chrome.alarms.clear(ALARM_NAME);
    await setState({ nextSoundAt: null });
    console.log('Cleared alarms - not running or paused');
    return;
  }

  const delayMinutes =
    Math.random() * (state.maxMinutes - state.minMinutes) + state.minMinutes;
  const nextSoundAt = Date.now() + delayMinutes * 60_000;

  // IMPORTANT: Clear alarm BEFORE creating new one to avoid race condition
  await chrome.alarms.clear(ALARM_NAME);

  chrome.alarms.create(ALARM_NAME, { delayInMinutes: delayMinutes });

  await setState({ nextSoundAt });

  console.log(
    `Scheduled next sound in ${delayMinutes.toFixed(2)} minutes (${(delayMinutes * 60).toFixed(0)}s) at ${new Date(nextSoundAt).toLocaleTimeString()}`,
  );

  // Debug: List all alarms
  const allAlarms = await chrome.alarms.getAll();
  console.log(
    'All active alarms:',
    allAlarms.map((a) => ({
      name: a.name,
      scheduledTime: new Date(a.scheduledTime).toLocaleTimeString(),
    })),
  );
};

const triggerSound = async () => {
  try {
    // Always ensure offscreen document exists before playing sound
    await ensureOffscreen();

    // Wait longer to ensure offscreen document is fully ready and AudioContext is initialized
    await new Promise((resolve) => setTimeout(resolve, 300));

    const state = await getState();

    console.log('Triggering sound:', state.selectedSound);

    // PRIMARY: Always use storage-based trigger (most reliable when popup is closed)
    // This works even when popup is closed and is the most consistent method
    const triggerId = Date.now().toString() + Math.random();
    await setState({
      soundTriggerId: triggerId,
    });

    console.log('Sound triggered via storage ID:', triggerId);

    // SECONDARY: Also try message-based approach for redundancy (in case storage method fails)
    // This provides a backup mechanism
    await new Promise((resolve) => setTimeout(resolve, 50));
    try {
      await chrome.runtime.sendMessage({
        type: 'PLAY_SOUND',
        payload: {
          selectedSound: state.selectedSound,
          customSounds: state.customSounds,
        },
      });
      console.log('Sound message sent as backup');
    } catch (error) {
      console.warn(
        'Backup message failed (storage trigger will handle it):',
        error,
      );
    }
  } catch (error) {
    console.error('Error in triggerSound:', error);
  }
};

// ---- Task check-ins ----

const CHECKIN_TIMEOUT_ALARM = 'focus-buddy-checkin-timeout';
const CHECKIN_NOTIFICATION_PREFIX = 'checkin-';

const closeCheckInSurfaces = async (p: PendingCheckIn, closeWindow: boolean) => {
  await chrome.alarms.clear(CHECKIN_TIMEOUT_ALARM);
  if (closeWindow && p.windowId !== null) {
    chrome.windows.remove(p.windowId).catch(() => {});
  }
  if (p.notificationId) chrome.notifications.clear(p.notificationId);
};

// First answer wins: anything carrying an id that is no longer pending is ignored.
const resolveCheckIn = async (
  id: string,
  answer: CheckInAnswer,
  closeWindow: boolean,
): Promise<boolean> => {
  const { pendingCheckIn } = await getState();
  if (!pendingCheckIn || pendingCheckIn.id !== id) return false;
  // Clear first, so the window close this causes is not counted again as missed.
  await setState({ pendingCheckIn: null });
  await sessionManager.recordCheckIn(pendingCheckIn.sessionId, answer);
  await closeCheckInSurfaces(pendingCheckIn, closeWindow);
  return true;
};

// Stop, pause or a new start: close any open check-in without counting it.
const discardCheckIn = async () => {
  const { pendingCheckIn } = await getState();
  if (!pendingCheckIn) return;
  await setState({ pendingCheckIn: null });
  await closeCheckInSurfaces(pendingCheckIn, true);
};

const showCheckInNotification = async (id: string, question: string): Promise<string | null> => {
  const notificationId = CHECKIN_NOTIFICATION_PREFIX + id;
  try {
    await chrome.notifications.create(notificationId, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icon-128.png'),
      title: 'Focus Buddy',
      message: question,
      buttons: [{ title: 'On task' }, { title: 'Drifted' }],
      requireInteraction: true,
    });
    return notificationId;
  } catch (error) {
    console.warn('Check-in notification failed:', error);
    return null;
  }
};

const openCheckIn = async () => {
  const state = await getState();
  if (!state.checkInsEnabled) return;
  const session = sessionManager.getCurrentSession();
  if (!session) return;

  // A check-in still open when the next reminder fires counts as missed.
  const previous = state.pendingCheckIn;
  if (previous) {
    await sessionManager.recordCheckIn(previous.sessionId, 'missed');
    if (previous.notificationId) chrome.notifications.clear(previous.notificationId);
  }

  const pending: PendingCheckIn = {
    id: crypto.randomUUID(),
    sessionId: session.id,
    windowId: null,
    notificationId: null,
  };
  // Stored before the old window closes, so its onRemoved no longer matches.
  await setState({ pendingCheckIn: pending });
  if (previous?.windowId != null) {
    chrome.windows.remove(previous.windowId).catch(() => {});
  }

  const question = checkInQuestion(state.currentTask);
  try {
    const win = await chrome.windows.create({
      url: chrome.runtime.getURL(`checkin.html?id=${pending.id}`),
      type: 'popup',
      width: 360,
      height: 220,
      focused: true,
    });
    pending.windowId = win?.id ?? null;
  } catch (error) {
    console.warn('Check-in window failed:', error);
  }
  await setState({ pendingCheckIn: { ...pending } });
  await chrome.alarms.create(CHECKIN_TIMEOUT_ALARM, { delayInMinutes: 1 });

  if (state.speakTask && state.currentTask.trim()) {
    try {
      await ensureOffscreen();
      await chrome.runtime.sendMessage({ type: 'SPEAK', text: question });
    } catch (error) {
      console.warn('Speaking the check-in failed:', error);
    }
  }

  // Windows often cannot raise Chrome over another app; fall back to a notification too.
  await new Promise((resolve) => setTimeout(resolve, 1000));
  let inFront = false;
  if (pending.windowId !== null) {
    try {
      inFront = (await chrome.windows.get(pending.windowId)).focused;
    } catch {
      inFront = false;
    }
  }
  if (!inFront) {
    const current = (await getState()).pendingCheckIn;
    if (current?.id !== pending.id) return; // already answered
    const notificationId = await showCheckInNotification(pending.id, question);
    await setState({ pendingCheckIn: { ...current, notificationId } });
  }
};

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== CHECKIN_TIMEOUT_ALARM) return;
  const { pendingCheckIn } = await getState();
  if (pendingCheckIn) await resolveCheckIn(pendingCheckIn.id, 'missed', true);
});

chrome.notifications.onButtonClicked.addListener(
  (notificationId: string, buttonIndex: number) => {
    if (!notificationId.startsWith(CHECKIN_NOTIFICATION_PREFIX)) return;
    const id = notificationId.slice(CHECKIN_NOTIFICATION_PREFIX.length);
    resolveCheckIn(id, buttonIndex === 0 ? 'on' : 'drifted', true);
  },
);

chrome.windows.onRemoved.addListener(async (windowId: number) => {
  const { pendingCheckIn } = await getState();
  if (pendingCheckIn && pendingCheckIn.windowId === windowId) {
    await resolveCheckIn(pendingCheckIn.id, 'missed', false);
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  console.log('===== Alarm triggered =====');
  console.log('Alarm name:', alarm.name);
  console.log(
    'Scheduled time:',
    new Date(alarm.scheduledTime).toLocaleTimeString(),
  );

  if (alarm.name !== ALARM_NAME) {
    console.log('Not our alarm, ignoring');
    return;
  }

  const state = await getState();
  console.log('Current state:', {
    isRunning: state.isRunning,
    isPaused: state.isPaused,
    nextSoundAt: state.nextSoundAt
      ? new Date(state.nextSoundAt).toLocaleTimeString()
      : 'null',
  });

  if (!state.isRunning || state.isPaused) {
    console.log('Skipping sound - not running or paused');
    return;
  }

  console.log('>> Timer reached 0! Playing sound now!');

  // Track sound play in session
  await sessionManager.incrementSoundCount();

  // Trigger sound with offscreen readiness and redundancy
  await triggerSound();

  // Ask whether the user is still on task (after the sound, as the spec orders it)
  await openCheckIn();

  // Schedule next sound
  await scheduleNextSound(state);

  console.log('===== Alarm handler complete =====');
});

chrome.runtime.onMessage.addListener(
  (request: any, _sender: any, sendResponse: any) => {
    (async () => {
      const state = await getState();
      switch (request.action || request.type) {
        case 'REGISTER_FOCUS_WINDOW': {
          if (typeof request.windowId === 'number') {
            registerFocusWindow(
              request.windowId,
              request.width,
              request.height,
            );
            await enforceFocusWindowState(request.windowId);
          }
          sendResponse({ success: true });
          break;
        }

        case 'GET_PENDING_CHECKIN': {
          const pending = state.pendingCheckIn;
          sendResponse(
            pending
              ? { id: pending.id, question: checkInQuestion(state.currentTask), task: state.currentTask }
              : null,
          );
          break;
        }

        case 'CHECKIN_ANSWER': {
          // The page closes its own window (after showing the drifted line), so keep it open here.
          const ok = await resolveCheckIn(request.id, request.answer, false);
          sendResponse({ success: ok });
          break;
        }

        case 'start':
        case 'START_TIMER': {
          console.log('START_TIMER received');

          // Clear any existing alarms first to prevent duplicates
          await chrome.alarms.clear(ALARM_NAME);

          // Extract Deep Focus mode and config
          const sessionMode: SessionMode = request.sessionMode || 'FOCUS';
          const deepFocusConfig: DeepFocusConfig | undefined =
            sessionMode === 'DEEP_FOCUS' ? request.deepFocusConfig : undefined;

          // Start new focus session with mode support
          const currentTask =
            typeof request.task === 'string' ? request.task.trim().slice(0, 80) : state.currentTask;
          await discardCheckIn();
          await sessionManager.startSession(sessionMode, deepFocusConfig, currentTask);

          const nextState: State = {
            ...state,
            isRunning: true,
            isPaused: false,
            sessionMode: sessionMode,
            deepFocusConfig: deepFocusConfig,
            emergencyLockActive: deepFocusConfig?.emergencyLock || false,
            emergencyLockEndTime: deepFocusConfig?.emergencyLock
              ? Date.now() +
                (deepFocusConfig.emergencyLockDuration || 0) * 60 * 1000
              : null,
            minMinutes: request.minMinutes ?? request.min ?? state.minMinutes,
            maxMinutes: request.maxMinutes ?? request.max ?? state.maxMinutes,
            selectedSound: request.selectedSound ?? state.selectedSound,
            customSounds: request.customSounds ?? state.customSounds,
            pausedRemainingMs: null,
            currentTask,
            checkInsEnabled: request.checkInsEnabled ?? state.checkInsEnabled,
            speakTask: request.speakTask ?? state.speakTask,
            pendingCheckIn: null,
          };
          await setState(nextState);

          console.log(
            'Starting new session - Mode:',
            sessionMode,
            'Min:',
            nextState.minMinutes,
            'Max:',
            nextState.maxMinutes,
          );

          await scheduleNextSound(nextState);

          // Enable website blocking (with Deep Focus support)
          if (sessionMode === 'DEEP_FOCUS') {
            await enableDeepFocusBlocking();
          } else {
            await enableBlocking();
          }

          sendResponse({ success: true });
          break;
        }

        case 'stop':
        case 'STOP_TIMER': {
          const stopLockError = getSessionLockError(state, 'stop');
          if (stopLockError) {
            console.log('⛔ Cannot stop: session lock is active');
            sendResponse({ success: false, error: stopLockError });
            return;
          }

          // End focus session
          const endStatus = request.completed ? 'completed' : 'cancelled';
          await discardCheckIn();
          await sessionManager.endSession(endStatus);

          await setState({
            isRunning: false,
            isPaused: false,
            nextSoundAt: null,
            pausedRemainingMs: null,
            sessionMode: undefined,
            deepFocusConfig: undefined,
            emergencyLockActive: false,
            emergencyLockEndTime: null,
          });
          chrome.alarms.clear(ALARM_NAME);

          // Disable website blocking
          await disableBlocking();

          sendResponse({ success: true });
          break;
        }

        case 'pause':
        case 'PAUSE_TIMER': {
          const pauseLockError = getSessionLockError(state, 'pause');
          if (pauseLockError) {
            console.log('⛔ Cannot pause: session lock is active');
            sendResponse({ success: false, error: pauseLockError });
            return;
          }

          // Pause focus session
          await discardCheckIn();
          await sessionManager.pauseSession();

          const now = Date.now();
          const remainingMs = state.nextSoundAt
            ? Math.max(0, state.nextSoundAt - now)
            : 0;
          chrome.alarms.clear(ALARM_NAME);
          await setState({
            isRunning: true,
            isPaused: true,
            nextSoundAt: null,
            pausedRemainingMs: remainingMs,
          });

          // Disable blocking during pause
          await disableBlocking();

          sendResponse({ success: true });
          break;
        }

        case 'resume':
        case 'RESUME_TIMER': {
          // Resume focus session
          await sessionManager.resumeSession();

          const remainingMs = state.pausedRemainingMs ?? 0;
          const nextSoundAt = remainingMs > 0 ? Date.now() + remainingMs : null;

          await setState({
            isRunning: true,
            isPaused: false,
            nextSoundAt,
            pausedRemainingMs: null,
          });

          // Clear any existing alarms first
          await chrome.alarms.clear(ALARM_NAME);

          if (remainingMs > 0) {
            console.log('Resuming with remaining time:', remainingMs, 'ms');
            chrome.alarms.create(ALARM_NAME, {
              delayInMinutes: remainingMs / 60_000,
            });
          } else {
            await scheduleNextSound({ ...state, isPaused: false });
          }

          // Re-enable blocking on resume, with the same rules START_TIMER used
          if (state.sessionMode === 'DEEP_FOCUS') {
            await enableDeepFocusBlocking();
          } else {
            await enableBlocking();
          }

          sendResponse({ success: true });
          break;
        }

        case 'getState':
        case 'GET_STATE': {
          const now = Date.now();
          const timeUntilNextSound = state.isPaused
            ? (state.pausedRemainingMs ?? 0)
            : state.nextSoundAt
              ? Math.max(0, state.nextSoundAt - now)
              : 0;
          sendResponse({
            ...state,
            nextSoundTime: state.nextSoundAt,
            timeUntilNextSound,
          });
          break;
        }

        case 'GET_SESSIONS': {
          const sessions = await sessionManager.getSessions();
          sendResponse({ sessions });
          break;
        }

        case 'GET_STATS': {
          const stats = await sessionManager.getStats();
          sendResponse({ stats });
          break;
        }

        case 'CLEAR_HISTORY': {
          await sessionManager.clearHistory();
          sendResponse({ success: true });
          break;
        }

        case 'UPDATE_BLOCKLIST': {
          try {
            // Always save the blocklist
            await chrome.storage.local.set({
              blockedSites: request.sites || [],
            });

            // Update rules if a session is currently active
            const isBlockingActive = state.isRunning && !state.isPaused;
            if (isBlockingActive) {
              console.log('Updating blocking rules for active session');
              await updateBlockingRules(request.sites || [], true);
            } else {
              console.log(
                'Blocking rules saved (will activate on next session start)',
              );
            }

            sendResponse({ success: true });
          } catch (error) {
            console.error('Error updating blocklist:', error);
            sendResponse({ success: false, error: String(error) });
          }
          break;
        }

        case 'PREVIEW_SOUND': {
          try {
            // Ensure offscreen document exists
            await ensureOffscreen();
            await new Promise((resolve) => setTimeout(resolve, 300));

            // Send play command to offscreen
            await chrome.runtime.sendMessage({
              type: 'PLAY_SOUND',
              payload: request.payload,
            });

            sendResponse({ success: true });
          } catch (error) {
            console.error('Error previewing sound:', error);
            sendResponse({ success: false, error: String(error) });
          }
          break;
        }

        case 'LOG_BLOCK_ATTEMPT': {
          try {
            await deepFocusBlocker.logBlockAttempt(
              request.url,
              request.blockedSiteId,
            );
            sendResponse({ success: true });
          } catch (error) {
            console.error('Error logging block attempt:', error);
            sendResponse({ success: false, error: String(error) });
          }
          break;
        }

        case 'ACTIVATE_EMERGENCY_LOCK': {
          try {
            if (!state.deepFocusConfig?.emergencyLock) {
              sendResponse({
                success: false,
                error: 'Emergency Lock not enabled',
              });
              break;
            }

            await sessionManager.startEmergencyLock();

            const lockDuration =
              (state.deepFocusConfig.emergencyLockDuration || 0) * 60 * 1000;
            const lockEndTime = Date.now() + lockDuration;

            await setState({
              emergencyLockActive: true,
              emergencyLockEndTime: lockEndTime,
            });

            console.log(
              `⛔ Emergency Lock activated for ${state.deepFocusConfig.emergencyLockDuration} minutes`,
            );
            sendResponse({ success: true, lockEndTime });
          } catch (error) {
            console.error('Error activating Emergency Lock:', error);
            sendResponse({ success: false, error: String(error) });
          }
          break;
        }

        case 'CHECK_EMERGENCY_LOCK': {
          const isLocked =
            state.emergencyLockActive &&
            state.emergencyLockEndTime &&
            Date.now() < state.emergencyLockEndTime;
          sendResponse({
            isLocked,
            remainingMs: isLocked
              ? Math.max(0, state.emergencyLockEndTime! - Date.now())
              : 0,
          });
          break;
        }

        default:
          sendResponse({ error: 'Unknown action' });
      }
    })().catch((error) => {
      console.error('Error in message handler:', error);
      sendResponse({ error: 'Internal error' });
    });
    return true;
  },
);

chrome.runtime.onInstalled.addListener(() => {
  console.log(
    'Extension installed/updated - clearing alarms and creating offscreen',
  );
  chrome.alarms.clearAll();
  // Create offscreen document on extension install
  ensureOffscreen();
});

// Also ensure offscreen document exists on startup
chrome.runtime.onStartup.addListener(() => {
  console.log('Extension startup - ensuring offscreen document');
  ensureOffscreen();
});

chrome.windows.onBoundsChanged.addListener((window) => {
  if (!window || typeof window.id !== 'number') {
    return;
  }
  if (
    window.id === focusWindowId &&
    (window.state === 'maximized' || window.state === 'fullscreen')
  ) {
    enforceFocusWindowState(window.id);
  }
});

chrome.windows.onRemoved.addListener((windowId) => {
  if (windowId === focusWindowId) {
    focusWindowId = null;
  }
});

// Periodically ensure offscreen document exists (every 30 seconds)
setInterval(() => {
  ensureOffscreen().catch((err) =>
    console.error('Failed to ensure offscreen:', err),
  );
}, 30000);

// Deep Focus Mode: Tab switching enforcement
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const state = await getState();

    // Only enforce if in active Deep Focus session
    if (
      !state.isRunning ||
      state.isPaused ||
      state.sessionMode !== 'DEEP_FOCUS' ||
      !state.deepFocusConfig
    ) {
      return;
    }

    const enforcementLevel = state.deepFocusConfig.enforcementLevel || 0;

    // Level 0 = no enforcement
    if (enforcementLevel === 0) {
      return;
    }

    // Get the activated tab to check if it's the focus window
    const tab = await chrome.tabs.get(activeInfo.tabId);

    // Don't enforce on focus window tabs
    if (focusWindowId && tab.windowId === focusWindowId) {
      return;
    }

    // Only switching to a tab on a blocked site counts as a distraction.
    // Work tabs (docs, GitHub, etc.) must never be flagged or closed.
    if (!tab.url) {
      return;
    }
    const { blockedSites = [] } = await chrome.storage.local.get([
      'blockedSites',
    ]);
    const blockedSite = deepFocusBlocker.matchesBlockedSite(
      tab.url,
      blockedSites as BlockedSite[],
    );
    if (!blockedSite) {
      return;
    }

    console.log(
      '🚨 Deep Focus: Switched to blocked site',
      blockedSite.url,
      '(Enforcement Level:',
      enforcementLevel,
      ')',
    );

    await deepFocusBlocker.logBlockAttempt(tab.url, blockedSite.id);

    // Level 1: BASIC_TAB_SWITCHING - just notify
    if (enforcementLevel === 1) {
      chrome.notifications.create({
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icon-128.png'),
        title: 'Deep Focus Active',
        message: `Stay focused! ${blockedSite.url} is blocked during this session.`,
        priority: 2,
      });
    }

    // Level 2: STRICT_TAB_CLOSE - close the tab
    if (enforcementLevel === 2) {
      await chrome.tabs.remove(activeInfo.tabId);
      chrome.notifications.create({
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icon-128.png'),
        title: 'Deep Focus: Tab Closed',
        message: `Closed ${blockedSite.url}: it's blocked during this session.`,
        priority: 2,
      });
    }

    // Level 3: NUCLEAR_TAB_CLOSE - close tab + add penalty
    if (enforcementLevel === 3) {
      await chrome.tabs.remove(activeInfo.tabId);

      // Penalty: the session can't be stopped for penaltyMinutes more.
      // Sessions are open-ended, so the stop lock (enforced in STOP_TIMER)
      // is what gets extended. Repeated offenses stack on any lock still running.
      const penaltyMinutes = state.deepFocusConfig.penaltyMinutes || 5;
      const now = Date.now();
      const lockStillRunning =
        state.emergencyLockActive &&
        state.emergencyLockEndTime &&
        state.emergencyLockEndTime > now;
      const lockBase = lockStillRunning ? state.emergencyLockEndTime! : now;
      const newLockEndTime = lockBase + penaltyMinutes * 60 * 1000;

      await setState({
        emergencyLockActive: true,
        emergencyLockEndTime: newLockEndTime,
      });

      console.log(
        `⏱️ Penalty: session locked until ${new Date(newLockEndTime).toLocaleTimeString()}`,
      );

      chrome.notifications.create({
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icon-128.png'),
        title: 'Deep Focus: Tab Closed + Penalty',
        message: `Closed ${blockedSite.url}. Session locked: you can't stop it until ${new Date(newLockEndTime).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`,
        priority: 2,
      });
    }
  } catch (error) {
    console.error('Error in tab activation handler:', error);
  }
});

// Keepalive: Handle messages from offscreen to keep service worker alive
chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.type === 'KEEPALIVE') {
    sendResponse({ ok: true });
  }
});
