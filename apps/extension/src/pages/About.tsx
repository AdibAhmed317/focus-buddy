// Edit these to change what the About page shows.
const MAKER = {
  name: 'Adib Ahmed',
  email: 'adib.ah.official069@gmail.com',
  site: 'https://adibahmed.vercel.app',
  projects: 'https://adibahmed.vercel.app/projects-page',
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
          I build websites, custom software, mobile apps and browser extensions.
          Focus Buddy is one of them.
        </p>
        <ul className='mt-2 flex flex-wrap gap-x-4 gap-y-1'>
          <li>
            <a href={MAKER.site} target='_blank' rel='noreferrer' className={linkClass}>
              Portfolio
            </a>
          </li>
          <li>
            <a href={MAKER.github} target='_blank' rel='noreferrer' className={linkClass}>
              GitHub
            </a>
          </li>
        </ul>
      </section>

      <section className='border-t border-rule px-4 py-4'>
        <div className='rounded-xl bg-well border border-rule px-4 py-3'>
          <h2 className='font-display font-extrabold text-lg'>Need something built?</h2>
          <p className='mt-1'>
            I take freelance projects: websites, custom software, mobile apps and
            Chrome extensions like this one.
          </p>
          <p className='mt-2'>
            <a href={`mailto:${MAKER.email}`} className={`${linkClass} [overflow-wrap:anywhere]`}>
              {MAKER.email}
            </a>
          </p>
          <p className='mt-1'>
            <a href={MAKER.projects} target='_blank' rel='noreferrer' className={linkClass}>
              See my work
            </a>
          </p>
        </div>
      </section>
    </div>
  );
}
