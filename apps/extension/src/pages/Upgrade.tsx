import { useNavigate } from 'react-router-dom';
import { ProBadge } from '@/components/ProBadge';
import { usePro } from '@/contexts/ProContext';
const features = [
  {
    title: 'Unlimited Analytics',
    description:
      'Track all your focus sessions with detailed statistics, charts, and insights.',
    free: 'No access',
    pro: 'Unlimited history',
  },
  {
    title: 'Website Blocking',
    description:
      'Block distracting websites during focus sessions to stay on track.',
    free: 'Up to 3 sites',
    pro: 'Unlimited sites',
  },
  {
    title: 'Focus Presets',
    description: 'Save and quickly apply your favorite focus configurations.',
    free: 'Up to 2 presets',
    pro: 'Unlimited presets',
  },
  {
    title: 'Priority Support',
    description: 'Get fast responses and help from our dedicated support team.',
    free: 'Community support',
    pro: 'Priority email support',
  },
];

export default function Upgrade() {
  const navigate = useNavigate();
  const { isPro, setProStatus } = usePro();

  const handleUpgrade = async () => {
    // TODO: Integrate with payment provider (ExtensionPay or Paddle)
    // For now, just enable Pro locally for testing
    await setProStatus(true);
    navigate('/');
  };

  const handleManageLicense = () => {
    // TODO: Open license management page
    console.log('Manage license clicked');
  };

  const primary =
    'h-12 px-6 bg-primary text-primary-foreground font-semibold hover:bg-primary/90 rounded-full';
  const secondary =
    'h-12 px-6 border-bar border-foreground font-semibold hover:bg-accent rounded-full';

  if (isPro) {
    return (
      <div className='px-4 py-6'>
        <h1 className='font-display font-extrabold text-[1.728rem] leading-tight'>
          You’re a Pro
        </h1>
        <p className='mt-2'>
          Thank you for supporting Focus Buddy. You have access to all premium
          features.
        </p>
        <div className='mt-5 flex flex-wrap gap-3'>
          <button
            type='button'
            onClick={() => navigate('/')}
            className={secondary}
          >
            Back to focus
          </button>
          <button
            type='button'
            onClick={handleManageLicense}
            className={secondary}
          >
            Manage license
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <header className='px-4 pt-5 pb-4'>
        <ProBadge />
        <h1 className='mt-3 font-display font-extrabold text-[1.728rem] leading-tight'>
          Upgrade to Focus Buddy Pro
        </h1>
        <p className='mt-2'>
          Unlimited blocking, presets and stats for one payment
        </p>
      </header>

      <section className='border-t border-rule px-4 py-4'>
        <p className='font-display font-extrabold text-[2.488rem] leading-none tabular-nums'>
          $4.99
        </p>
        <p className='mt-1'>One-time payment, lifetime access</p>
        <button
          type='button'
          onClick={handleUpgrade}
          className={`${primary} mt-4 w-full`}
        >
          Upgrade now
        </button>
        <p className='mt-2 text-sm text-muted-foreground'>
          30-day money-back guarantee
        </p>
      </section>

      <section className='border-t border-rule'>
        <h2 className='px-4 pt-3 pb-2 font-sans text-sm font-semibold normal-case tracking-normal text-muted-foreground'>
          What’s included
        </h2>
        <table className='w-full border-t border-rule text-left'>
          <thead>
            <tr className='text-sm text-muted-foreground'>
              <th scope='col' className='px-4 py-2 font-semibold'>
                Feature
              </th>
              <th scope='col' className='px-2 py-2 font-semibold'>
                Free
              </th>
              <th scope='col' className='px-4 py-2 font-semibold'>
                Pro
              </th>
            </tr>
          </thead>
          <tbody>
            {features.map((feature) => (
              <tr
                key={feature.title}
                className='border-t border-rule align-top'
              >
                <th scope='row' className='px-4 py-3 font-normal'>
                  <span className='block font-semibold'>{feature.title}</span>
                  <span className='block text-sm text-muted-foreground'>
                    {feature.description}
                  </span>
                </th>
                <td className='px-2 py-3 text-sm'>{feature.free}</td>
                <td className='px-4 py-3 text-sm font-semibold'>
                  {feature.pro}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className='mx-4 my-4 rounded-2xl bg-primary text-primary-foreground px-4 py-6'>
        <h2 className='font-display font-extrabold text-[1.2rem] leading-tight'>
          Ready to level up your focus?
        </h2>
        <p className='mt-2'>
          Join thousands of productive users who upgraded to Pro and transformed
          their workflow.
        </p>
        <button
          type='button'
          onClick={handleUpgrade}
          className='mt-4 h-12 px-6 bg-primary-foreground text-primary font-semibold hover:bg-primary-foreground/90 rounded-full'
        >
          Get Pro for $4.99
        </button>
      </section>
    </div>
  );
}
