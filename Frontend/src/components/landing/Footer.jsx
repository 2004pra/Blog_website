import { Link } from 'react-router-dom';
import Logo from '../ui/Logo.jsx';

/* The end of the page: the mark, what the place is, the links people
   look for down here, and the name huge on the floor. Four columns on desktop,
   stacked on phones, then a hairline and the small print. */

const COLUMNS = [
  [
    'Explore',
    [
      ['Stories', '/explore'],
      ['Videos', '/videos'],
      ['Communities', '/communities'],
    ],
  ],
  [
    'Koma',
    [
      ['About', '/about'],
      ['Terms and policies', '/terms-policies'],
    ],
  ],
  [
    'Join',
    [
      ['Sign up', '/signup'],
      ['Log in', '/login'],
    ],
  ],
];

export default function Footer() {
  return (
    <footer className="overflow-hidden border-t border-accent/15">
      <div className="mx-auto grid w-[min(73.75rem,100%)] gap-10 px-5 py-14 text-[0.875rem] sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div>
          <Logo size={24} withWord />
          <p className="mt-4 max-w-[32ch] leading-relaxed text-muted">
            Stories and video blogs, in the order they were posted.
          </p>
        </div>

        {COLUMNS.map(([heading, links]) => (
          <div key={heading}>
            <p className="eyebrow mb-4">{heading}</p>
            <ul className="space-y-2.5 text-muted">
              {links.map(([label, to]) => (
                <li key={to}>
                  <Link to={to} className="transition-colors hover:text-text">
                    {label}
                  </Link>
                </li>
              ))}
              {heading === 'Koma' && (
                <li>
                  <a href="mailto:support@koma.app" className="transition-colors hover:text-text">
                    Support
                  </a>
                </li>
              )}
            </ul>
          </div>
        ))}
      </div>

      {/* The name, huge, standing on the same wet floor as the drawings */}
      <div aria-hidden="true" className="relative mx-auto w-fit select-none pt-6">
        <p className="wordmark font-display leading-[0.78] text-accent">koma</p>
        <p className="wordmark sketch-reflection absolute left-0 top-full font-display leading-[0.78] text-accent">koma</p>
      </div>

      <div className="relative border-t border-line">
        <div className="mx-auto flex w-[min(73.75rem,100%)] flex-wrap items-center gap-x-4 gap-y-2 px-5 py-6 text-[0.75rem] text-subtle">
          <p>© {new Date().getFullYear()} Koma</p>
          <p>Pose references include work by @nong_commi222 and Douyin 60163520692</p>
          <p className="ml-auto">Made for people who write, draw and film.</p>
        </div>
      </div>
    </footer>
  );
}
