import { useEffect, useState } from 'react';

const DISMISSED = 'pinHintDismissed';

// Asks new users to pin the extension. Hides itself once it is pinned or dismissed.
export function PinHint() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const check = async () => {
      const settings = await chrome.action?.getUserSettings?.();
      if (!settings) return; // older Chrome: cannot tell, so stay quiet
      const { [DISMISSED]: dismissed } = await chrome.storage.local.get(DISMISSED);
      setShow(!settings.isOnToolbar && !dismissed);
    };
    check();
    window.addEventListener('focus', check);
    return () => window.removeEventListener('focus', check);
  }, []);

  if (!show) return null;

  return (
    <aside className='mx-4 mt-4 rounded-xl bg-well border border-rule px-4 py-3'>
      <p className='font-semibold'>Pin Focus Buddy so it is one click away</p>
      <p className='mt-1 text-sm'>
        Click the puzzle piece at the top right of Chrome, then the pin next to
        Focus Buddy.
      </p>
      <button
        type='button'
        onClick={() => {
          setShow(false);
          chrome.storage.local.set({ [DISMISSED]: true });
        }}
        className='mt-2 text-sm font-semibold underline decoration-2 underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 rounded-sm'
      >
        Not now
      </button>
    </aside>
  );
}
