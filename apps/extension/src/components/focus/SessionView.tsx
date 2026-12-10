import type { SessionMode } from '@/lib/deepFocusTypes';
import { formatCountdown } from '@/lib/sessionView';

interface SessionViewProps {
  countdownMs: number;
  maxMinutes: number;
  isPaused: boolean;
  mode: SessionMode;
  blocking: string;
  lock: string | null;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}

const cellButton =
  'h-14 text-base font-semibold uppercase hover:bg-accent disabled:opacity-50 disabled:hover:bg-transparent disabled:cursor-not-allowed';

export function SessionView({
  countdownMs,
  maxMinutes,
  isPaused,
  mode,
  blocking,
  lock,
  onPause,
  onResume,
  onStop,
}: SessionViewProps) {
  const progress = Math.max(
    0,
    Math.min(1, 1 - countdownMs / (maxMinutes * 60_000)),
  );
  // One colour per state: yellow paused, vermilion Deep Focus, ultramarine Standard.
  const stripe = isPaused
    ? 'bg-paused'
    : mode === 'DEEP_FOCUS'
      ? 'bg-deep'
      : 'bg-standard';
  const modeName = mode === 'DEEP_FOCUS' ? 'Deep Focus' : 'Standard';

  return (
    <div>
      <div className={`h-2 ${stripe}`} aria-hidden='true' />

      <section className='px-4 pt-5 pb-5'>
        <p className='text-sm font-semibold text-muted-foreground'>
          {isPaused
            ? `${modeName} session, paused`
            : `${modeName} session, next sound in`}
        </p>
        <p
          role='timer'
          className='mt-1 font-display text-[5.5rem] leading-none tabular-nums'
        >
          {formatCountdown(countdownMs)}
        </p>
        <div className='mt-4 h-2 bg-well overflow-hidden' aria-hidden='true'>
          <div
            className='h-full bg-foreground origin-left'
            style={{ transform: `scaleX(${progress})` }}
          />
        </div>
      </section>

      <p className='border-t-bar border-foreground px-4 py-3 truncate'>
        {blocking}
      </p>

      {lock && (
        <p
          id='session-lock'
          className='bg-deep text-deep-foreground px-4 py-3 font-semibold'
        >
          {lock}
        </p>
      )}

      <div className='grid grid-cols-2 border-t-bar border-foreground'>
        {isPaused ? (
          <button
            type='button'
            onClick={onResume}
            className={`${cellButton} border-r-bar border-foreground`}
          >
            Resume
          </button>
        ) : (
          <button
            type='button'
            onClick={onPause}
            disabled={!!lock}
            aria-describedby={lock ? 'session-lock' : undefined}
            className={`${cellButton} border-r-bar border-foreground`}
          >
            Pause
          </button>
        )}
        <button
          type='button'
          onClick={onStop}
          disabled={!!lock}
          aria-describedby={lock ? 'session-lock' : undefined}
          className={cellButton}
        >
          Stop
        </button>
      </div>
    </div>
  );
}
