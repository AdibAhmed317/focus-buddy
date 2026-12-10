import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ProFeatureLock } from '@/components/ProFeatureLock';
import { usePro } from '@/contexts/ProContext';
import type { FocusSession, SessionStats } from '@/lib/sessionManager';
import { sessionCheckInLabel } from '@/lib/checkIns';

export default function Analytics() {
  const navigate = useNavigate();
  const { isPro } = usePro();
  const [stats, setStats] = useState<SessionStats | null>(null);
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isPro) {
      setLoading(false);
      return;
    }

    loadData();
  }, [isPro]);

  const loadData = async () => {
    try {
      // Get stats
      const statsResponse = await chrome.runtime.sendMessage({
        type: 'GET_STATS',
      });
      if (statsResponse?.stats) {
        setStats(statsResponse.stats);
      }

      // Get recent sessions
      const sessionsResponse = await chrome.runtime.sendMessage({
        type: 'GET_SESSIONS',
      });
      if (sessionsResponse?.sessions) {
        setSessions(sessionsResponse.sessions.slice(0, 10)); // Show last 10 sessions
      }
    } catch (error) {
      console.error('Failed to load analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDuration = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    }
    return `${minutes}m`;
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return `Today at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } else if (date.toDateString() === yesterday.toDateString()) {
      return `Yesterday at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } else {
      return date.toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  };

  const handleUpgrade = () => {
    navigate('/upgrade');
  };

  const heading = (
    <header className='px-4 pt-5 pb-4'>
      <h1 className='font-display font-extrabold text-[1.728rem] leading-tight'>
        Focus analytics
      </h1>
    </header>
  );

  if (loading) {
    return (
      <div aria-busy='true'>
        {heading}
        <p className='px-4'>Loading…</p>
      </div>
    );
  }

  const figure = (value: string | number, label: string) => (
    <div className='rounded-xl bg-well border border-rule px-4 py-3'>
      <p className='font-display font-extrabold text-[1.728rem] leading-none tabular-nums'>
        {value}
      </p>
      <p className='mt-1 text-sm text-muted-foreground'>{label}</p>
    </div>
  );

  const sectionHead =
    'px-4 pt-3 pb-2 font-sans text-sm font-semibold normal-case tracking-normal text-muted-foreground';

  return (
    <div>
      {heading}

      <ProFeatureLock
        featureName='Focus Analytics & History'
        description='Track your focus sessions, view detailed statistics, and see your progress over time.'
        onUpgrade={handleUpgrade}
        isLocked={!isPro}
      >
        {stats && (
          <>
            <section className='border-t border-rule'>
              <div className='grid grid-cols-2 gap-2 px-4 py-3'>
                {figure(
                  formatDuration(stats.todayFocusTime),
                  'Focus time today',
                )}
                {figure(
                  formatDuration(stats.weekFocusTime),
                  'Focus time this week',
                )}
                {figure(
                  stats.currentStreak,
                  `Day${stats.currentStreak !== 1 ? 's' : ''} in a row`,
                )}
                {figure(stats.totalSessions, 'Completed sessions')}
                {figure(
                  formatDuration(stats.totalFocusTime),
                  'Total focus time',
                )}
                {figure(
                  formatDuration(stats.longestSession),
                  'Longest session',
                )}
                {figure(
                  stats.onTaskRate == null ? 'None yet' : `${stats.onTaskRate}%`,
                  'On task',
                )}
                {figure(stats.missedCheckIns || 0, 'Missed check-ins')}
              </div>
            </section>

            {(stats.deepFocusSessions || 0) > 0 && (
              <section className='border-t border-rule'>
                <h2 className={sectionHead}>Deep Focus</h2>
                <div className='grid grid-cols-2 border-t border-foreground [&>*:nth-child(2n)]:border-r-0'>
                  {figure(stats.deepFocusSessions || 0, 'Deep Focus sessions')}
                  {figure(
                    stats.distractionAttempts || 0,
                    'Distraction attempts',
                  )}
                </div>
                {stats.focusIntegrityScore !== undefined && (
                  <div className='px-4 py-3'>
                    <p className='font-display font-extrabold text-[1.728rem] leading-none tabular-nums'>
                      {stats.focusIntegrityScore}%
                    </p>
                    <p className='mt-1 text-sm text-muted-foreground'>
                      Focus integrity, the completion rate of sessions:{' '}
                      {stats.focusIntegrityScore >= 80
                        ? 'excellent'
                        : stats.focusIntegrityScore >= 60
                          ? 'good'
                          : stats.focusIntegrityScore >= 40
                            ? 'fair'
                            : 'needs work'}
                    </p>
                  </div>
                )}
              </section>
            )}

            <section className='border-t border-rule'>
              <h2 className={sectionHead}>Your last 10 focus sessions</h2>
              {sessions.length === 0 ? (
                <p className='px-4 pb-4'>
                  No sessions yet. Start focusing to see your history.
                </p>
              ) : (
                <ul className='border-t border-rule'>
                  {sessions.map((session) => (
                    <li
                      key={session.id}
                      className='flex items-start gap-3 border-b border-rule px-4 py-2'
                    >
                      <div className='min-w-0 flex-1'>
                        <p className='font-semibold'>
                          {formatDate(session.startTime)}
                        </p>
                        {session.task && (
                          <p className='[overflow-wrap:anywhere]'>{session.task}</p>
                        )}
                        <p className='text-sm text-muted-foreground'>
                          <span className='capitalize'>{session.status}</span>
                          {', '}
                          {session.soundsPlayed} reminder
                          {session.soundsPlayed !== 1 ? 's' : ''}
                          {sessionCheckInLabel(session) && `, ${sessionCheckInLabel(session)}`}
                        </p>
                      </div>
                      {session.mode === 'DEEP_FOCUS' && (
                        <span className='rounded-full bg-deep text-deep-foreground px-2.5 text-sm font-semibold'>
                          Deep Focus
                        </span>
                      )}
                      <p className='font-semibold tabular-nums'>
                        {formatDuration(session.duration)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </ProFeatureLock>
    </div>
  );
}
