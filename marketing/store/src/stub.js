// Stand-in for chrome.* so the real extension UI renders with sample data for store screenshots.
(function () {
  const q = new URLSearchParams(location.search), s = q.get('s') || 'ready';
  if (q.get('route')) history.replaceState(null, '', q.get('route'));
  const now = Date.now(), min = 60000, day = 86400000;
  const store = {
    minMinutes: 5, maxMinutes: 15, selectedSound: 'chime', sessionMode: 'DEEP_FOCUS', enforcementLevel: 1,
    emergencyLockEnabled: true, emergencyLockDuration: 10, checkInsEnabled: true, pinHintDismissed: true,
    blockedSites: ['youtube.com', 'reddit.com', 'x.com', 'instagram.com'].map((url, i) => ({ id: 'b' + i, url, addedAt: now })),
    focusPresets: [
      { id: 'p1', name: 'Deep work', minMinutes: 10, maxMinutes: 25, sound: 'chime', createdAt: now, mode: 'DEEP_FOCUS' },
      { id: 'p2', name: 'Study', minMinutes: 5, maxMinutes: 15, sound: 'bell', createdAt: now, mode: 'FOCUS' },
    ],
  };
  const sess = (dAgo, h, m, mins, on, dr, task) => ({ id: 's' + dAgo + h, startTime: now - dAgo * day - (24 - h) * 3600000 + m * min,
    endTime: now - dAgo * day - (24 - h) * 3600000 + (m + mins) * min, duration: mins * min, soundsPlayed: 4, status: 'completed',
    mode: 'DEEP_FOCUS', onTaskCount: on, driftedCount: dr, missedCount: 0, task });
  const replies = {
    GET_STATE: s === 'session'
      ? { isRunning: true, isPaused: false, timeUntilNextSound: 7 * min + 42000, sessionMode: 'DEEP_FOCUS', maxMinutes: 15,
          emergencyLockActive: true, emergencyLockEndTime: now + 8 * min + 30000, currentTask: '' }
      : { isRunning: false, isPaused: false, timeUntilNextSound: 0 },
    GET_STATS: { stats: { totalSessions: 23, totalFocusTime: 1140 * min, longestSession: 95 * min, currentStreak: 6,
      todayFocusTime: 135 * min, weekFocusTime: 690 * min, distractionAttempts: 31, focusIntegrityScore: 88,
      deepFocusSessions: 17, onTaskRate: 83, missedCheckIns: 2 } },
    GET_SESSIONS: { sessions: [sess(0, 15, 10, 50, 4, 1), sess(0, 10, 0, 85, 6, 1), sess(1, 21, 30, 40, 3, 0), sess(1, 14, 0, 95, 7, 2)] },
    GET_PENDING_CHECKIN: { id: 'c1', question: 'Still on task?', task: '' },
  };
  const ev = { addListener() {}, removeListener() {} };
  const get = (keys, cb) => {
    const ks = keys == null ? Object.keys(store) : [].concat(keys), out = {};
    ks.forEach((k) => k in store && (out[k] = store[k]));
    cb && setTimeout(() => cb(out)); return Promise.resolve(out);
  };
  window.chrome = {
    runtime: { sendMessage(msg, cb) { const r = replies[msg.type] ?? { success: true }; cb && setTimeout(() => cb(r)); return Promise.resolve(r); },
      onMessage: ev, onInstalled: ev, getURL: (p) => '/' + p },
    storage: { local: { get, set: (o, cb) => { Object.assign(store, o); cb && cb(); return Promise.resolve(); }, remove: () => Promise.resolve(), onChanged: ev }, onChanged: ev },
    action: { getUserSettings: () => Promise.resolve({ isOnToolbar: true }) },
    tabs: { create() {}, query: () => Promise.resolve([]) }, windows: { create: () => Promise.resolve({}) },
  };
  window.close = () => {};
})();
