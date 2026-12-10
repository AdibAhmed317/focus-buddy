import type { FocusPreset } from '@/lib/presets';

const MAX_PRESETS_SHOWN = 4;

interface ReadyViewProps {
  summary: { interval: string; details: string };
  presets: FocusPreset[];
  starting: boolean;
  onStart: () => void;
  onStartPreset: (preset: FocusPreset) => void;
  onChange: () => void;
  onSavePreset: () => void;
  onAllPresets: () => void;
}

export function ReadyView({
  summary,
  presets,
  starting,
  onStart,
  onStartPreset,
  onChange,
  onSavePreset,
  onAllPresets,
}: ReadyViewProps) {
  const shown = presets.slice(0, MAX_PRESETS_SHOWN);

  return (
    <div>
      <section className='px-4 pt-5 pb-4'>
        <h1 className='font-display uppercase text-[2.074rem] leading-[1.02] max-w-none'>
          {summary.interval}
        </h1>
        <p className='mt-2 text-base'>{summary.details}</p>
        <button
          type='button'
          onClick={onChange}
          className='mt-3 text-sm font-semibold underline decoration-2 underline-offset-4 hover:decoration-[3px]'
        >
          Change setup
        </button>
      </section>

      <div className='px-4 pb-5'>
        <button
          type='button'
          onClick={onStart}
          disabled={starting}
          className='w-full h-14 disabled:opacity-50 bg-foreground text-background text-base font-semibold uppercase hover:bg-foreground/90'
        >
          Start
        </button>
      </div>

      <section className='border-t-bar border-foreground'>
        <div className='flex items-baseline justify-between px-4 pt-3 pb-2'>
          <h2 className='font-sans text-sm font-semibold normal-case tracking-normal text-muted-foreground'>
            Presets
          </h2>
          {presets.length > MAX_PRESETS_SHOWN && (
            <button
              type='button'
              onClick={onAllPresets}
              className='text-sm font-semibold underline decoration-2 underline-offset-4'
            >
              All {presets.length}
            </button>
          )}
        </div>
        {shown.length === 0 ? (
          <div className='px-4 pb-4'>
            <button
              type='button'
              onClick={onSavePreset}
              className='whitespace-nowrap text-sm font-semibold underline decoration-2 underline-offset-4'
            >
              Save this setup as a preset
            </button>
          </div>
        ) : (
          <ul className='grid grid-cols-2 border-t border-foreground'>
            {shown.map((preset, i) => (
              <li
                key={preset.id}
                className={`border-b border-foreground ${i % 2 === 0 ? 'border-r' : ''}`}
              >
                <button
                  type='button'
                  onClick={() => onStartPreset(preset)}
                  disabled={starting}
                  title={`Start ${preset.name}`}
                  className='w-full h-14 px-4 text-left hover:bg-accent disabled:opacity-50'
                >
                  <span className='block truncate font-semibold'>
                    {preset.name}
                  </span>
                  <span className='block text-sm text-muted-foreground tabular-nums'>
                    {preset.minMinutes} to {preset.maxMinutes} min
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
