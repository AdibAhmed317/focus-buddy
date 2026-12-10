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
    <section className='border-t border-rule px-4 py-4'>
      <div className='flex items-center justify-between gap-3'>
        <h2 className='font-display font-extrabold text-[1.2rem] leading-tight'>
          {featureName}
        </h2>
        <ProBadge />
      </div>
      <p className='mt-2'>{description}</p>
      <button
        type='button'
        onClick={onUpgrade}
        className='mt-3 w-full h-12 bg-primary text-primary-foreground font-semibold hover:bg-primary/90 rounded-full'
      >
        Upgrade to Pro
      </button>
    </section>
  );
}
