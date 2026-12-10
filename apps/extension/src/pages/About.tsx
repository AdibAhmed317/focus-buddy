// Edit these to change what the About page shows.
const MAKER = {
  name: 'Adib Ahmed',
  github: 'https://github.com/AdibAhmed317',
};

const linkClass =
  'font-semibold underline underline-offset-4 decoration-2 hover:decoration-[3px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 rounded-sm';

export default function About() {
  return (
    <div className='pb-6'>
      <header className='px-4 pt-5 pb-4 flex items-center gap-3'>
        <img src='/buddy.png' alt='' className='h-12 w-auto' />
        <div>
          <h1 className='font-display font-extrabold text-[1.728rem] leading-tight'>
            About
          </h1>
          <p className='text-sm text-muted-foreground'>
            Focus Buddy is free and made by one person.
          </p>
        </div>
      </header>

      <section className='border-t border-rule px-4 py-4'>
        <h2 className='font-display font-extrabold text-lg'>Made by {MAKER.name}</h2>
        <p className='mt-1'>
          I build Chrome extensions and web apps. Focus Buddy is one of them: a
          small helper that keeps you honest about where your time goes.
        </p>
        <p className='mt-2'>
          <a href={MAKER.github} target='_blank' rel='noreferrer' className={linkClass}>
            GitHub
          </a>
        </p>
      </section>

      <section className='border-t border-rule px-4 py-4'>
        <div className='rounded-xl bg-well border border-rule px-4 py-3'>
          <h2 className='font-display font-extrabold text-lg'>
            Need a Chrome extension built?
          </h2>
          <p className='mt-1'>
            I built this one: timers, site blocking, notifications and check-ins on
            Manifest V3. I take freelance work on extensions and web apps.
          </p>
          <p className='mt-2'>
            <a href={MAKER.github} target='_blank' rel='noreferrer' className={linkClass}>
              Get in touch on GitHub
            </a>
          </p>
        </div>
      </section>
    </div>
  );
}
