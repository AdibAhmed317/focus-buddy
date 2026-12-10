import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ProFeatureLock } from '@/components/ProFeatureLock';
import { usePro } from '@/contexts/ProContext';

interface BlockedSite {
  id: string;
  url: string;
  addedAt: number;
}

export default function Blocking() {
  const navigate = useNavigate();
  const { isPro } = usePro();
  const [blockedSites, setBlockedSites] = useState<BlockedSite[]>([]);
  const [newSite, setNewSite] = useState('');
  const [isBlockingActive, setIsBlockingActive] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isPro) return;
    loadBlockedSites();
    checkBlockingStatus();
  }, [isPro]);

  const loadBlockedSites = async () => {
    try {
      const result = await chrome.storage.local.get(['blockedSites']);
      setBlockedSites(result.blockedSites || []);
    } catch (error) {
      console.error('Failed to load blocked sites:', error);
    }
  };

  const checkBlockingStatus = async () => {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'GET_STATE' });
      setIsBlockingActive(response?.isRunning && !response?.isPaused);
    } catch (error) {
      console.error('Failed to check blocking status:', error);
    }
  };

  const addSite = async () => {
    setError('');

    if (!newSite.trim()) {
      setError('Please enter a website URL');
      return;
    }

    try {
      // Validate and normalize URL
      let url = newSite.trim().toLowerCase();

      // Remove protocol if present
      url = url.replace(/^https?:\/\//, '');

      // Remove www. prefix
      url = url.replace(/^www\./, '');

      // Remove trailing slash
      url = url.replace(/\/$/, '');

      // Basic validation
      if (!url.includes('.')) {
        setError('Please enter a valid domain (e.g., youtube.com)');
        return;
      }

      // Check if already blocked
      if (blockedSites.some((site) => site.url === url)) {
        setError('This site is already in your blocklist');
        return;
      }

      const newBlockedSite: BlockedSite = {
        id: crypto.randomUUID(),
        url,
        addedAt: Date.now(),
      };

      const updatedSites = [...blockedSites, newBlockedSite];
      setBlockedSites(updatedSites);
      await chrome.storage.local.set({ blockedSites: updatedSites });

      // Notify background script to update blocking rules
      const response = await chrome.runtime.sendMessage({
        type: 'UPDATE_BLOCKLIST',
        sites: updatedSites,
      });

      if (!response?.success) {
        throw new Error('Failed to update blocking rules');
      }

      setNewSite('');
    } catch (err) {
      const errorMsg =
        err instanceof Error ? err.message : 'Failed to add website';
      setError(errorMsg);
      console.error('Error adding blocked site:', err);
    }
  };

  const removeSite = async (id: string) => {
    try {
      const updatedSites = blockedSites.filter((site) => site.id !== id);
      setBlockedSites(updatedSites);
      await chrome.storage.local.set({ blockedSites: updatedSites });

      // Notify background script to update blocking rules
      const response = await chrome.runtime.sendMessage({
        type: 'UPDATE_BLOCKLIST',
        sites: updatedSites,
      });

      if (!response?.success) {
        throw new Error('Failed to update blocking rules');
      }
    } catch (err) {
      console.error('Error removing blocked site:', err);
      // Reload sites on error
      await loadBlockedSites();
    }
  };

  const handleUpgrade = () => {
    navigate('/upgrade');
  };

  const freeLimit = 3;
  const canAddMore = isPro || blockedSites.length < freeLimit;

  return (
    <div>
      <header className='px-4 pt-5 pb-4'>
        <h1 className='font-display font-extrabold text-[1.728rem] leading-tight'>
          Website blocking
        </h1>
        <p className='mt-2'>Block distracting websites during focus sessions</p>
      </header>

      {isBlockingActive && (
        <p className='mx-4 mb-3 rounded-xl bg-standard text-standard-foreground px-4 py-3 font-semibold'>
          Blocking is on. These sites stay blocked until you stop your focus
          session.
        </p>
      )}

      <ProFeatureLock
        featureName='Website Blocking'
        description='Block unlimited distracting websites during focus sessions. Free users can block up to 3 sites.'
        onUpgrade={handleUpgrade}
        isLocked={false} // Always show UI, but limit functionality
      >
        <section className='border-t border-rule px-4 py-4'>
          <label
            htmlFor='new-site'
            className='block text-sm font-semibold text-muted-foreground mb-1'
          >
            Add a website, like youtube.com
          </label>
          <div className='flex gap-2'>
            <input
              id='new-site'
              placeholder='example.com'
              value={newSite}
              onChange={(e) => setNewSite(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && canAddMore && addSite()}
              disabled={!canAddMore}
              className='flex-1 min-w-0 h-10 px-3 bg-well border-bar border-foreground rounded-lg disabled:opacity-50'
            />
            <button
              type='button'
              onClick={addSite}
              disabled={!canAddMore}
              className='h-10 px-4 bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 rounded-full'
            >
              Add
            </button>
          </div>
          {error && (
            <p
              role='alert'
              className='mt-2 text-sm font-semibold text-destructive'
            >
              {error}
            </p>
          )}
          {!isPro && (
            <p className='mt-2 text-sm text-muted-foreground tabular-nums'>
              Free: {blockedSites.length} of {freeLimit} sites used
            </p>
          )}
          {!canAddMore && (
            <div className='mt-3 rounded-xl border-bar border-foreground p-3'>
              <p className='text-sm'>
                Free users can block up to {freeLimit} sites. Upgrade to Pro for
                unlimited blocking.
              </p>
              <button
                type='button'
                onClick={handleUpgrade}
                className='mt-2 text-sm font-semibold underline decoration-2 underline-offset-4'
              >
                Upgrade to Pro
              </button>
            </div>
          )}
        </section>

        <section className='border-t border-rule'>
          <h2 className='px-4 pt-3 pb-2 font-sans text-sm font-semibold normal-case tracking-normal text-muted-foreground'>
            Blocked during sessions ({blockedSites.length})
          </h2>
          {blockedSites.length === 0 ? (
            <p className='px-4 pb-4'>No websites blocked yet. Add one above.</p>
          ) : (
            <ul className='border-t border-rule'>
              {blockedSites.map((site) => (
                <li
                  key={site.id}
                  className='flex items-center gap-3 border-b border-rule px-4 py-2'
                >
                  <div className='min-w-0 flex-1'>
                    <p className='truncate font-semibold'>{site.url}</p>
                    <p className='text-sm text-muted-foreground'>
                      Added {new Date(site.addedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    type='button'
                    onClick={() => removeSite(site.id)}
                    aria-label={`Remove ${site.url}`}
                    className='h-10 px-3 text-sm font-semibold underline decoration-2 underline-offset-4 hover:text-destructive'
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </ProFeatureLock>
    </div>
  );
}
