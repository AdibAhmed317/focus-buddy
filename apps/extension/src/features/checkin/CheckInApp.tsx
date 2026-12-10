import { useEffect, useRef, useState } from 'react';
import { driftedLine } from '@/lib/checkIns';
import type { CheckInAnswer } from '@/lib/sessionManager';

interface Pending {
  id: string;
  question: string;
  task: string;
}

const DRIFTED_LINE_MS = 2000;

export function CheckInApp() {
  const [pending, setPending] = useState<Pending | null>(null);
  const [drifted, setDrifted] = useState(false);
  // One answer per window: a double click or a late Escape must not send a second one.
  const answered = useRef(false);

  useEffect(() => {
    chrome.runtime.sendMessage({ type: 'GET_PENDING_CHECKIN' }, (reply: Pending | null) => {
      if (!reply) window.close();
      else setPending(reply);
    });
  }, []);

  const answer = async (a: CheckInAnswer) => {
    if (!pending || answered.current) return;
    answered.current = true;
    await chrome.runtime.sendMessage({ type: 'CHECKIN_ANSWER', id: pending.id, answer: a });
    if (a === 'drifted') {
      setDrifted(true);
      setTimeout(() => window.close(), DRIFTED_LINE_MS);
    } else {
      window.close();
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') answer('missed');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!pending) return null;

  return (
    <main className='min-h-screen flex flex-col justify-center gap-4 px-5 py-4'>
      <div className='flex items-center gap-3'>
        <img src='/buddy.png' alt='' className='h-10 w-auto' />
        <h1 className='font-display font-extrabold text-xl leading-tight [overflow-wrap:anywhere]'>
          {drifted ? driftedLine(pending.task) : pending.question}
        </h1>
      </div>
      {!drifted && (
        <div className='grid grid-cols-2 gap-3'>
          <button
            type='button'
            onClick={() => answer('on')}
            className='h-12 rounded-full bg-primary text-primary-foreground font-semibold'
          >
            On task
          </button>
          <button
            type='button'
            onClick={() => answer('drifted')}
            className='h-12 rounded-full border-bar border-foreground font-semibold hover:bg-accent'
          >
            Drifted
          </button>
        </div>
      )}
    </main>
  );
}
