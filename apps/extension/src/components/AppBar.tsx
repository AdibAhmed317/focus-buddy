import { useLocation, useNavigate } from 'react-router-dom';

const LINKS = [
  { path: '/presets', label: 'Presets' },
  { path: '/blocking', label: 'Sites' },
  { path: '/analytics', label: 'Stats' },
] as const;

const linkClass =
  'h-10 px-1 text-sm font-semibold underline-offset-[6px] decoration-[3px] hover:underline';

export function AppBar() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <header className='border-b border-rule'>
      <nav
        aria-label='Main'
        className='flex items-center justify-between gap-4 px-4 h-14'
      >
        <button
          type='button'
          onClick={() => navigate('/')}
          className='flex items-center gap-2 font-display text-lg font-extrabold leading-none tracking-[-0.01em]'
        >
          <img src='/buddy.png' alt='' className='h-8 w-auto' />
          Focus Buddy
        </button>
        <ul className='flex items-center gap-4'>
          {LINKS.map(({ path, label }) => {
            const current = pathname === path;
            return (
              <li key={path}>
                <button
                  type='button'
                  onClick={() => navigate(path)}
                  aria-current={current ? 'page' : undefined}
                  className={`${linkClass} ${current ? 'underline' : ''}`}
                >
                  {label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
