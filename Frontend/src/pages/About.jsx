import { Link } from 'react-router-dom';
import { Code2, Construction, ListChecks, Mail, ShieldCheck } from 'lucide-react';
import PageHeader from '../app/PageHeader.jsx';
import { Page, Reveal } from '../components/ui/bits.jsx';

const SECTIONS = [
  {
    icon: Code2,
    title: 'How Koma is built',
    items: [
      'Frontend: React, Vite, Tailwind CSS, Motion and Lenis',
      'Backend: a Node API on Cloudflare Workers',
      'Database: MongoDB collections for users, posts, videos, likes and profiles',
      'Media: Backblaze B2 storage, served through the API',
      'Auth: Google Sign-In',
    ],
  },
  {
    icon: ListChecks,
    title: 'What you can do',
    items: [
      'Write, edit and delete stories',
      'Upload and watch video blogs',
      'Like and comment on videos',
      'Set a profile photo',
      'Follow people and browse their profiles',
    ],
  },
  {
    icon: ShieldCheck,
    title: 'Ground rules',
    items: [
      'No hate speech, harassment or abuse',
      'No explicit or illegal material',
      'Don’t impersonate other people',
      'Respect copyright and ownership',
      'No spam, scams or misleading promotion',
    ],
  },
  {
    icon: Construction,
    title: 'In progress',
    items: [
      'Real-time chat',
      'Stronger moderation and reporting',
      'More ways to discover people',
      'Notifications',
    ],
  },
];

export default function About() {
  return (
    <Page size="medium">
      <PageHeader title="About" />

      <Reveal>
        <div className="border-b border-line pb-10">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-subtle">About Koma</p>
          <h2 className="mt-3 max-w-xl text-[clamp(1.75rem,4vw,2.5rem)] leading-[1.15]">
            A place to put stories and video blogs where people will actually read them.
          </h2>
          <p className="mt-4 max-w-lg text-[0.9375rem] leading-relaxed text-muted">
            Koma is a social app for sharing thoughts as written stories and video blogs. It is still
            being built, with more coming.
          </p>
          <p className="mt-4 text-sm text-subtle">
            Created by Prashant Mishra ·{' '}
            <a href="https://github.com/2004pra" target="_blank" rel="noreferrer" className="text-ember hover:underline">
              github.com/2004pra
            </a>
          </p>
        </div>
      </Reveal>

      <div className="grid gap-x-12 gap-y-9 sm:grid-cols-2">
        {SECTIONS.map(({ icon: Icon, title, items }, i) => (
          <Reveal key={title} delay={i * 0.04}>
            <section className="pt-9">
              <h3 className="flex items-center gap-2 text-[1.1875rem]">
                <Icon size={17} className="text-subtle" />
                {title}
              </h3>
              <ul className="mt-2.5 space-y-1.5">
                {items.map((item) => (
                  <li key={item} className="text-[0.9062rem] leading-relaxed text-muted">
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          </Reveal>
        ))}
      </div>

      <Reveal>
        <div className="mt-10 flex flex-col gap-4 border-t border-line pt-8 sm:flex-row sm:items-center">
          <Mail size={17} className="text-subtle" />
          <div className="flex-1 text-[0.9062rem] text-muted">
            Report something:{' '}
            <a href="mailto:support@koma.app" className="text-ember hover:underline">support@koma.app</a>
            <br />
            Business and partnerships:{' '}
            <a href="mailto:prashant37364@gmail.com" className="text-ember hover:underline">prashant37364@gmail.com</a>
          </div>
          <Link to="/terms-policies" className="text-sm text-ember hover:underline">
            Read the full policies →
          </Link>
        </div>
      </Reveal>
    </Page>
  );
}
