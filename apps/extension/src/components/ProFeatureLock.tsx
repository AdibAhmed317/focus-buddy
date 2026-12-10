import { ProBadge } from './ProBadge';

interface ProFeatureLockProps {
  featureName: string;
  description: string;
  onUpgrade: () => void;
  children?: React.ReactNode;
  isLocked: boolean;
}

export function ProFeatureLock({
  featureName,
  description,
  onUpgrade,
  children,
  isLocked,
}: ProFeatureLockProps) {
  if (!isLocked) {
    return <>{children}</>;
  }

  return (
    <section className='border-t-bar border-foreground px-4 py-4'>
      <div className='flex items-center justify-between gap-3'>
        <h2 className='font-display uppercase text-[1.2rem] leading-[1.02]'>
          {featureName}
        </h2>
        <ProBadge />
      </div>
      <p className='mt-2'>{description}</p>
      <button
        type='button'
        onClick={onUpgrade}
        className='mt-3 w-full h-12 bg-foreground text-background font-semibold uppercase hover:bg-foreground/90'
      >
        Upgrade to Pro
      </button>
    </section>
  );
}
