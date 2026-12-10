import type { RefObject, ChangeEvent } from 'react';
import type { EnforcementLevel, SessionMode } from '@/lib/deepFocusTypes';
import { ENFORCEMENT_LABELS } from '@/lib/sessionView';

type SoundOption = { id: string; name: string };

interface SetupPanelProps {
  minMinutes: number;
  maxMinutes: number;
  setMinMinutes: (n: number) => void;
  setMaxMinutes: (n: number) => void;
  selectedSound: string;
  setSelectedSound: (id: string) => void;
  builtInSounds: SoundOption[];
  customSounds: SoundOption[];
  onPreviewSound: () => void;
  fileInputRef: RefObject<HTMLInputElement>;
  onFileUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  sessionMode: SessionMode;
  setSessionMode: (m: SessionMode) => void;
  enforcementLevel: EnforcementLevel;
  setEnforcementLevel: (l: EnforcementLevel) => void;
  emergencyLockEnabled: boolean;
  setEmergencyLockEnabled: (on: boolean) => void;
  emergencyLockDuration: number;
  setEmergencyLockDuration: (n: number) => void;
  checkInsEnabled: boolean;
  setCheckInsEnabled: (on: boolean) => void;
  speakTask: boolean;
  setSpeakTask: (on: boolean) => void;
  onDone: () => void;
}

const label = 'block text-sm font-semibold text-muted-foreground mb-1';
const field =
  'w-full h-10 px-3 bg-well border-bar border-foreground rounded-lg text-base tabular-nums';
const smallButton =
  'h-10 px-3 border-bar border-foreground text-sm font-semibold hover:bg-accent rounded-full';
const row = 'border-b border-rule px-4 py-3';

// Clamp typed minutes to 1–60; an emptied field falls back to the given default.
const toMinutes = (value: string, fallback: number) => {
  if (value === '') return fallback;
  const num = parseInt(value, 10);
  return isNaN(num) ? null : Math.max(1, Math.min(60, num));
};

export function SetupPanel(p: SetupPanelProps) {
  return (
    <div>
      <div className={row}>
        <div className='flex gap-3'>
          <div className='flex-1'>
            <label htmlFor='min-input' className={label}>
              Min minutes
            </label>
            <input
              id='min-input'
              type='number'
              min={1}
              max={60}
              value={p.minMinutes}
              onChange={(e) => {
                const n = toMinutes(e.target.value, 1);
                if (n !== null) p.setMinMinutes(n);
              }}
              className={field}
            />
          </div>
          <div className='flex-1'>
            <label htmlFor='max-input' className={label}>
              Max minutes
            </label>
            <input
              id='max-input'
              type='number'
              min={1}
              max={60}
              value={p.maxMinutes}
              onChange={(e) => {
                const n = toMinutes(e.target.value, 10);
                if (n !== null) p.setMaxMinutes(n);
              }}
              className={field}
            />
          </div>
        </div>
      </div>

      <div className={row}>
        <label htmlFor='sound-select' className={label}>
          Sound
        </label>
        <div className='flex gap-2'>
          <select
            id='sound-select'
            value={p.selectedSound}
            onChange={(e) => p.setSelectedSound(e.target.value)}
            className={`${field} flex-1 min-w-0`}
          >
            <optgroup label='Built-in sounds'>
              {p.builtInSounds.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </optgroup>
            {p.customSounds.length > 0 && (
              <optgroup label='Your sounds'>
                {p.customSounds.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <button
            type='button'
            onClick={p.onPreviewSound}
            className={smallButton}
          >
            Play
          </button>
          <button
            type='button'
            onClick={() => p.fileInputRef.current?.click()}
            title='Upload an .mp3 or .wav file'
            className={smallButton}
          >
            Upload
          </button>
          <input
            ref={p.fileInputRef}
            type='file'
            accept='.mp3,.wav,audio/mpeg,audio/wav'
            onChange={p.onFileUpload}
            className='hidden'
            aria-hidden='true'
          />
        </div>
      </div>

      <fieldset className={row}>
        <legend className={`${label} float-left w-full`}>Mode</legend>
        <div className='grid grid-cols-2 border-bar border-foreground rounded-full overflow-hidden clear-both'>
          <button
            type='button'
            aria-pressed={p.sessionMode === 'FOCUS'}
            onClick={() => p.setSessionMode('FOCUS')}
            className={`h-10 text-sm font-semibold border-r-bar border-foreground ${
              p.sessionMode === 'FOCUS'
                ? 'bg-standard text-standard-foreground'
                : 'hover:bg-accent'
            }`}
          >
            Standard
          </button>
          <button
            type='button'
            aria-pressed={p.sessionMode === 'DEEP_FOCUS'}
            onClick={() => p.setSessionMode('DEEP_FOCUS')}
            className={`h-10 text-sm font-semibold ${
              p.sessionMode === 'DEEP_FOCUS'
                ? 'bg-deep text-deep-foreground'
                : 'hover:bg-accent'
            }`}
          >
            Deep Focus
          </button>
        </div>
      </fieldset>

      {p.sessionMode === 'DEEP_FOCUS' && (
        <>
          <div className={row}>
            <label htmlFor='enforcement-select' className={label}>
              When I open a blocked site
            </label>
            <select
              id='enforcement-select'
              value={p.enforcementLevel}
              onChange={(e) =>
                p.setEnforcementLevel(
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

          <div className={row}>
            <label className='flex items-center gap-3 cursor-pointer'>
              <input
                type='checkbox'
                id='emergency-lock'
                checked={p.emergencyLockEnabled}
                onChange={(e) => p.setEmergencyLockEnabled(e.target.checked)}
                className='w-5 h-5 accent-[var(--color-ink)]'
              />
              <span className='font-semibold'>
                Lock: can’t stop or pause for {p.emergencyLockDuration} min
              </span>
            </label>
            {p.emergencyLockEnabled && (
              <input
                type='range'
                min='1'
                max='60'
                value={p.emergencyLockDuration}
                onChange={(e) =>
                  p.setEmergencyLockDuration(parseInt(e.target.value))
                }
                aria-label='Lock duration in minutes'
                className='mt-3 w-full accent-[var(--color-ink)]'
              />
            )}
          </div>
        </>
      )}

      <div className={`${row} flex flex-col gap-3`}>
        <label className='flex items-center gap-3 cursor-pointer'>
          <input
            type='checkbox'
            checked={p.checkInsEnabled}
            onChange={(e) => p.setCheckInsEnabled(e.target.checked)}
            className='w-5 h-5 accent-[var(--color-ink)]'
          />
          <span className='font-semibold'>Ask if I’m on task</span>
        </label>
        <label
          className={`flex items-center gap-3 ${p.checkInsEnabled ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'}`}
        >
          <input
            type='checkbox'
            checked={p.speakTask}
            disabled={!p.checkInsEnabled}
            onChange={(e) => p.setSpeakTask(e.target.checked)}
            className='w-5 h-5 accent-[var(--color-ink)]'
          />
          <span className='font-semibold'>Read my task aloud</span>
        </label>
      </div>

      <div className='px-4 py-4'>
        <button
          type='button'
          onClick={p.onDone}
          className='w-full h-12 bg-primary text-primary-foreground font-semibold hover:bg-primary/90 rounded-full'
        >
          Done
        </button>
      </div>
    </div>
  );
}
