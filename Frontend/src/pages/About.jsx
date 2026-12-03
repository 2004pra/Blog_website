import { Link } from 'react-router-dom';
import { Code2, Construction, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import PageHeader from '../app/PageHeader.jsx';
import { Page, Reveal } from '../components/ui/bits.jsx';

const SECTIONS = [
  {
    icon: Code2,
    title: 'How Koma is built',
    tint: 'text-brand bg-brand/12',
    items: [
      'Frontend: React, Vite, Tailwind CSS, Motion and Lenis',
      'Backend: Flask REST APIs',
      'Database: MongoDB collections for users, posts, videos, likes and profiles',
      'Media: Cloudinary signed uploads for images and videos',
      'Auth: JWT-based login and signup',
    ],
  },
  {
    icon: Sparkles,
    title: 'What you can do',
    tint: 'text-violet bg-violet/12',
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
    tint: 'text-mint bg-mint/12',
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
    tint: 'text-sun bg-sun/12',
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
        <div className="relative overflow-hidden rounded-[32px] border border-line bg-surface/60 p-8 sm:p-12">
          <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-violet/25 blur-3xl" />
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">About Koma</p>
          <h2 className="mt-3 max-w-xl text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
            A calmer corner of the internet for{' '}
            <span className="font-serif font-normal italic text-gradient">stories</span> and video blogs.
          </h2>
          <p className="mt-5 max-w-lg text-[16px] leading-relaxed text-muted">
            Koma is a social platform for sharing thoughts through written stories and video blogs. It’s
            growing, with real-time features on the way.
          </p>
          <p className="mt-4 text-sm text-subtle">
            Created by Prashant Mishra ·{' '}
            <a href="https://github.com/2004pra" target="_blank" rel="noreferrer" className="text-brand hover:underline">
              github.com/2004pra
            </a>
          </p>
        </div>
      </Reveal>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {SECTIONS.map(({ icon: Icon, title, tint, items }, i) => (
          <Reveal key={title} delay={i * 0.06}>
            <div className="h-full rounded-[28px] border border-line bg-surface/60 p-6">
              <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${tint}`}>
                <Icon size={20} />
              </span>
              <h3 className="mt-5 text-xl font-semibold">{title}</h3>
              <ul className="mt-3 space-y-2">
                {items.map((item) => (
                  <li key={item} className="flex gap-2.5 text-[15px] leading-relaxed text-soft">
                    <span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-subtle" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        ))}
      </div>

      <Reveal>
        <div className="mt-5 flex flex-col gap-4 rounded-[28px] border border-line bg-surface/60 p-6 sm:flex-row sm:items-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-love/12 text-love">
            <Mail size={20} />
          </span>
          <div className="flex-1 text-[15px] text-soft">
            Report something:{' '}
            <a href="mailto:support@koma.app" className="text-brand hover:underline">support@koma.app</a>
            <br />
            Business and partnerships:{' '}
            <a href="mailto:prashant37364@gmail.com" className="text-brand hover:underline">prashant37364@gmail.com</a>
          </div>
          <Link to="/terms-policies" className="text-sm font-semibold text-muted hover:text-text">
            Read the full policies →
          </Link>
        </div>
      </Reveal>
    </Page>
  );
}
