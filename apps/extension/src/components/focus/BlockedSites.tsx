import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePro } from '@/contexts/ProContext';

interface BlockedSite {
  id: string;
  url: string;
  addedAt: number;
}

// The blocklist editor, shown inside the setup panel. Reports every change so the
// Ready screen summary stays current.
export function BlockedSites({ onChange }: { onChange: (sites: BlockedSite[]) => void }) {
  const navigate = useNavigate();
  const { isPro } = usePro();
  const [blockedSites, setSites] = useState<BlockedSite[]>([]);
  const [newSite, setNewSite] = useState('');
  const [error, setError] = useState('');

  const setBlockedSites = (sites: BlockedSite[]) => {
    setSites(sites);
    onChange(sites);
  };

  useEffect(() => {
    loadBlockedSites();
  }, []);

  const loadBlockedSites = async () => {
    try {
      const result = await chrome.storage.local.get(['blockedSites']);
      setSites(result.blockedSites || []);
    } catch (error) {
      console.error('Failed to load blocked sites:', error);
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
    <div className='border-b border-rule px-4 py-3'>
      <label htmlFor='new-site' className='block text-sm font-semibold text-muted-foreground mb-1'>
        Blocked sites
      </label>
      <div className='flex gap-2'>
        <input
          id='new-site'
          placeholder='youtube.com'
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
        <p role='alert' className='mt-2 text-sm font-semibold text-destructive'>
          {error}
        </p>
      )}
      {!isPro && (
        <p className='mt-2 text-sm text-muted-foreground tabular-nums'>
          Free: {blockedSites.length} of {freeLimit} sites used
        </p>
      )}
      {!canAddMore && (
        <p className='mt-2 text-sm'>
          Free users can block up to {freeLimit} sites.{' '}
          <button
            type='button'
            onClick={handleUpgrade}
            className='font-semibold underline decoration-2 underline-offset-4'
          >
            Upgrade to Pro
          </button>
        </p>
      )}
      {blockedSites.length > 0 && (
        <ul className='mt-2'>
          {blockedSites.map((site) => (
            <li key={site.id} className='flex items-center gap-3'>
              <p className='min-w-0 flex-1 truncate font-semibold'>{site.url}</p>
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
    </div>
  );
}
