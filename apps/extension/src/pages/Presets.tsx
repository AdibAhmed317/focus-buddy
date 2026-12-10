import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ProFeatureLock } from '@/components/ProFeatureLock';
import { usePro } from '@/contexts/ProContext';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  SessionMode,
  DeepFocusConfig,
  EnforcementLevel,
} from '@/lib/deepFocusTypes';
import { ENFORCEMENT_LABELS } from '@/lib/sessionView';
import {
  loadPresets,
  startPreset,
  type BlockedSite,
  type FocusPreset,
} from '@/lib/presets';

export default function Presets() {
  const navigate = useNavigate();
  const { isPro } = usePro();
  const [presets, setPresets] = useState<FocusPreset[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newWebsite, setNewWebsite] = useState('');
  const [presetMode, setPresetMode] = useState<SessionMode>('FOCUS');
  const [presetEnforcementLevel, setPresetEnforcementLevel] =
    useState<EnforcementLevel>(0);
  const [presetEmergencyLock, setPresetEmergencyLock] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    minMinutes: 2,
    maxMinutes: 10,
    sound: 'chime',
    blockedSites: [] as BlockedSite[],
  });

  useEffect(() => {
    if (!isPro) return;
    refreshPresets();
  }, [isPro]);

  const refreshPresets = async () => {
    try {
      setPresets(await loadPresets());
    } catch (error) {
      console.error('Failed to load presets:', error);
    }
  };

  const savePreset = async () => {
    if (!formData.name.trim()) return;

    // Prepare Deep Focus config if needed
    const deepFocusConfig: DeepFocusConfig | undefined =
      presetMode === 'DEEP_FOCUS'
        ? {
            enforcementLevel: presetEnforcementLevel,
            allowUnlock: true,
            penaltyMinutes: 5,
            maxUnlockAttempts: 3,
            emergencyLock: presetEmergencyLock,
            emergencyLockDuration: 5,
          }
        : undefined;

    if (editingId) {
      // Update existing preset
      const updatedPresets = presets.map((p) =>
        p.id === editingId
          ? { ...p, ...formData, mode: presetMode, deepFocusConfig }
          : p,
      );
      setPresets(updatedPresets);
      await chrome.storage.local.set({ focusPresets: updatedPresets });
      setEditingId(null);
    } else {
      // Create new preset
      const newPreset: FocusPreset = {
        id: crypto.randomUUID(),
        ...formData,
        createdAt: Date.now(),
        mode: presetMode,
        deepFocusConfig: deepFocusConfig,
      };
      const updatedPresets = [...presets, newPreset];
      setPresets(updatedPresets);
      await chrome.storage.local.set({ focusPresets: updatedPresets });
    }

    setIsDialogOpen(false);
    resetForm();
  };

  const deletePreset = async (id: string) => {
    const updatedPresets = presets.filter((p) => p.id !== id);
    setPresets(updatedPresets);
    await chrome.storage.local.set({ focusPresets: updatedPresets });
  };

  const applyPreset = async (preset: FocusPreset) => {
    try {
      await startPreset(preset);
      navigate('/');
    } catch (error) {
      console.error('Failed to apply preset:', error);
    }
  };

  const startEdit = (preset: FocusPreset) => {
    setEditingId(preset.id);
    setFormData({
      name: preset.name,
      minMinutes: preset.minMinutes,
      maxMinutes: preset.maxMinutes,
      sound: preset.sound,
      blockedSites: [...(preset.blockedSites || [])],
    });
    setPresetMode(preset.mode || 'FOCUS');
    setPresetEnforcementLevel(preset.deepFocusConfig?.enforcementLevel || 0);
    setPresetEmergencyLock(preset.deepFocusConfig?.emergencyLock || false);
    setIsDialogOpen(true);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      minMinutes: 2,
      maxMinutes: 10,
      sound: 'chime',
      blockedSites: [],
    });
    setNewWebsite('');
    setEditingId(null);
    setPresetMode('FOCUS');
    setPresetEnforcementLevel(0);
    setPresetEmergencyLock(false);
  };

  const addBlockedSiteToPreset = () => {
    if (!newWebsite.trim()) return;

    let url = newWebsite.trim().toLowerCase();
    url = url.replace(/^https?:\/\//, '');
    url = url.replace(/^www\./, '');
    url = url.replace(/\/$/, '');

    if (!url.includes('.')) return;

    if (formData.blockedSites.some((site) => site.url === url)) return;

    const newSite: BlockedSite = {
      id: crypto.randomUUID(),
      url,
      addedAt: Date.now(),
    };

    setFormData({
      ...formData,
      blockedSites: [...formData.blockedSites, newSite],
    });
    setNewWebsite('');
  };

  const removeBlockedSiteFromPreset = (id: string) => {
    setFormData({
      ...formData,
      blockedSites: formData.blockedSites.filter((site) => site.id !== id),
    });
  };

  const handleUpgrade = () => {
    navigate('/upgrade');
  };

  const freeLimit = 2;
  const canAddMore = isPro || presets.length < freeLimit;

  const label = 'block text-sm font-semibold text-muted-foreground mb-1';
  const field = 'w-full h-10 px-3 bg-well border-bar border-foreground rounded-lg';
  const textButton =
    'h-10 px-2 text-sm font-semibold underline decoration-2 underline-offset-4';
  const segment = (selected: boolean, fill: string) =>
    `h-10 text-sm font-semibold ${selected ? fill : 'hover:bg-accent'}`;

  return (
    <div>
      <header className='px-4 pt-5 pb-4'>
        <h1 className='font-display font-extrabold text-[1.728rem] leading-tight'>
          Focus presets
        </h1>
        <p className='mt-2'>
          Save and quickly apply your favorite focus settings
        </p>
      </header>

      <ProFeatureLock
        featureName='Focus Presets'
        description='Save unlimited focus presets with custom intervals and sounds. Free users get 2 presets.'
        onUpgrade={handleUpgrade}
        isLocked={false}
      >
        <div className='flex items-center justify-between gap-3 border-t border-rule px-4 py-3'>
          <p className='text-sm text-muted-foreground tabular-nums'>
            {!isPro && `${presets.length} of ${freeLimit} presets used`}
          </p>
          <Dialog
            open={isDialogOpen}
            onOpenChange={(open) => {
              setIsDialogOpen(open);
              if (!open) resetForm();
            }}
          >
            <DialogTrigger asChild>
              <button
                type='button'
                disabled={!canAddMore}
                className='h-10 px-4 bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 rounded-full'
              >
                New preset
              </button>
            </DialogTrigger>
            <DialogContent className='rounded-2xl border-bar border-foreground max-h-[90vh] overflow-y-auto'>
              <DialogHeader>
                <DialogTitle className='font-display font-extrabold text-[1.2rem]'>
                  {editingId ? 'Edit preset' : 'New preset'}
                </DialogTitle>
                <DialogDescription>
                  Save a preset for quick access to your favorite focus
                  settings.
                </DialogDescription>
              </DialogHeader>
              <div className='space-y-4 py-2'>
                <div>
                  <label htmlFor='name' className={label}>
                    Preset name
                  </label>
                  <input
                    id='name'
                    placeholder='e.g., Deep Focus, Quick Break'
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    className={field}
                  />
                </div>
                <div className='grid grid-cols-2 gap-3'>
                  <div>
                    <label htmlFor='min' className={label}>
                      Min minutes
                    </label>
                    <input
                      id='min'
                      type='number'
                      min='1'
                      value={formData.minMinutes}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          minMinutes: parseInt(e.target.value) || 1,
                        })
                      }
                      className={`${field} tabular-nums`}
                    />
                  </div>
                  <div>
                    <label htmlFor='max' className={label}>
                      Max minutes
                    </label>
                    <input
                      id='max'
                      type='number'
                      min='1'
                      value={formData.maxMinutes}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          maxMinutes: parseInt(e.target.value) || 1,
                        })
                      }
                      className={`${field} tabular-nums`}
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor='sound' className={label}>
                    Sound
                  </label>
                  <select
                    id='sound'
                    className={field}
                    value={formData.sound}
                    onChange={(e) =>
                      setFormData({ ...formData, sound: e.target.value })
                    }
                  >
                    <option value='chime'>Chime</option>
                    <option value='bell'>Bell</option>
                    <option value='gong'>Gong</option>
                    <option value='ding'>Ding</option>
                  </select>
                </div>

                <fieldset>
                  <legend className={label}>Mode</legend>
                  <div className='grid grid-cols-2 border-bar border-foreground rounded-full overflow-hidden'>
                    <button
                      type='button'
                      aria-pressed={presetMode === 'FOCUS'}
                      onClick={() => setPresetMode('FOCUS')}
                      className={`${segment(presetMode === 'FOCUS', 'bg-standard text-standard-foreground')} border-r-bar border-foreground`}
                    >
                      Standard
                    </button>
                    <button
                      type='button'
                      aria-pressed={presetMode === 'DEEP_FOCUS'}
                      onClick={() => setPresetMode('DEEP_FOCUS')}
                      className={segment(
                        presetMode === 'DEEP_FOCUS',
                        'bg-deep text-deep-foreground',
                      )}
                    >
                      Deep Focus
                    </button>
                  </div>
                </fieldset>

                {presetMode === 'DEEP_FOCUS' && (
                  <>
                    <div>
                      <label htmlFor='enforcement' className={label}>
                        When I open a blocked site
                      </label>
                      <select
                        id='enforcement'
                        value={presetEnforcementLevel}
                        onChange={(e) =>
                          setPresetEnforcementLevel(
                            parseInt(e.target.value) as EnforcementLevel,
                          )
                        }
                        className={field}
                      >
                        {([0, 1, 2, 3] as EnforcementLevel[]).map((level) => (
                          <option key={level} value={level}>
                            {ENFORCEMENT_LABELS[level]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <label className='flex items-center gap-3 cursor-pointer'>
                      <input
                        type='checkbox'
                        id='preset-emergency-lock'
                        checked={presetEmergencyLock}
                        onChange={(e) =>
                          setPresetEmergencyLock(e.target.checked)
                        }
                        className='w-5 h-5 accent-[var(--color-ink)]'
                      />
                      <span className='font-semibold'>
                        Lock: can’t stop or pause for 5 min
                      </span>
                    </label>
                  </>
                )}

                <div>
                  <label htmlFor='preset-site' className={label}>
                    Websites to block (optional)
                  </label>
                  <div className='flex gap-2'>
                    <input
                      id='preset-site'
                      placeholder='e.g., youtube.com'
                      value={newWebsite}
                      onChange={(e) => setNewWebsite(e.target.value)}
                      onKeyDown={(e) =>
                        e.key === 'Enter' && addBlockedSiteToPreset()
                      }
                      className={`${field} flex-1 min-w-0`}
                    />
                    <button
                      type='button'
                      onClick={addBlockedSiteToPreset}
                      className='h-10 px-3 border-bar border-foreground text-sm font-semibold hover:bg-accent rounded-full'
                    >
                      Add
                    </button>
                  </div>
                  {formData.blockedSites.length > 0 && (
                    <ul className='mt-2 border-t border-rule'>
                      {formData.blockedSites.map((site) => (
                        <li
                          key={site.id}
                          className='flex items-center justify-between gap-2 border-b border-rule py-1'
                        >
                          <span className='truncate font-semibold'>
                            {site.url}
                          </span>
                          <button
                            type='button'
                            onClick={() => removeBlockedSiteFromPreset(site.id)}
                            aria-label={`Remove ${site.url}`}
                            className={textButton}
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              <DialogFooter className='gap-2'>
                <button
                  type='button'
                  onClick={() => {
                    setIsDialogOpen(false);
                    resetForm();
                  }}
                  className='h-10 px-4 border-bar border-foreground text-sm font-semibold hover:bg-accent rounded-full'
                >
                  Cancel
                </button>
                <button
                  type='button'
                  onClick={savePreset}
                  className='h-10 px-4 bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 rounded-full'
                >
                  {editingId ? 'Update' : 'Create'} preset
                </button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {!canAddMore && (
          <div className='mx-4 mb-3 rounded-xl border-bar border-foreground p-3'>
            <p className='text-sm'>
              Free users can save up to {freeLimit} presets. Upgrade to Pro for
              unlimited presets.
            </p>
            <button
              type='button'
              onClick={handleUpgrade}
              className={`${textButton} px-0`}
            >
              Upgrade to Pro
            </button>
          </div>
        )}

        {presets.length === 0 ? (
          <p className='border-t border-foreground px-4 py-4'>
            No presets yet. Create your first one with New preset.
          </p>
        ) : (
          <ul className='border-t border-rule'>
            {presets.map((preset) => (
              <li key={preset.id} className='border-b border-rule px-4 py-3'>
                <div className='flex items-start gap-3'>
                  <div className='min-w-0 flex-1'>
                    <p className='truncate font-semibold'>{preset.name}</p>
                    <p className='text-sm text-muted-foreground'>
                      <span className='tabular-nums'>
                        {preset.minMinutes} to {preset.maxMinutes} min
                      </span>
                      , <span className='capitalize'>{preset.sound}</span>
                      {(preset.blockedSites?.length ?? 0) > 0 &&
                        `, ${preset.blockedSites?.length} blocked site${preset.blockedSites?.length === 1 ? '' : 's'}`}
                    </p>
                  </div>
                  {preset.mode === 'DEEP_FOCUS' && (
                    <span className='rounded-full bg-deep text-deep-foreground px-2.5 text-sm font-semibold'>
                      Deep Focus
                    </span>
                  )}
                </div>
                <div className='mt-2 flex items-center gap-2'>
                  <button
                    type='button'
                    onClick={() => applyPreset(preset)}
                    className='h-10 px-4 bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 rounded-full'
                  >
                    Start
                  </button>
                  <button
                    type='button'
                    onClick={() => startEdit(preset)}
                    className={textButton}
                  >
                    Edit
                  </button>
                  <button
                    type='button'
                    onClick={() => deletePreset(preset.id)}
                    className={`${textButton} hover:text-destructive`}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </ProFeatureLock>
    </div>
  );
}
