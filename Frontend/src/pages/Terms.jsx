import PageHeader from '../app/PageHeader.jsx';
import { Page, Reveal } from '../components/ui/bits.jsx';

const SECTIONS = [
  {
    title: 'Account rules',
    items: [
      'Use accurate, non-misleading account information.',
      'You’re responsible for activity from your account.',
      'Impersonating another person or brand isn’t allowed.',
    ],
  },
  {
    title: 'Content rules',
    items: [
      'No hate speech, harassment, violent threats or abuse.',
      'No illegal, explicit, exploitative or unsafe material.',
      'No spam, scams or deceptive promotion.',
    ],
  },
  {
    title: 'Copyright and ownership',
    items: [
      'Upload only content you own or have the right to share.',
      'Respect creator ownership, credits and licences.',
      'Repeated copyright violations can restrict your account.',
    ],
  },
  {
    title: 'Enforcement',
    items: [
      'Admins can remove content that breaks these rules.',
      'Accounts can be warned, limited or suspended for repeated violations.',
      'Serious violations can lead to immediate removal.',
    ],
  },
  {
    title: 'Privacy and safety',
    items: [
      'Don’t share other people’s private data without consent.',
      'Avoid posting phone numbers, addresses or passwords.',
      'Report suspicious behaviour to support.',
    ],
  },
  {
    title: 'What Koma collects',
    items: [
      'Signing in uses your Google account. Koma receives only your name, email address and profile photo — never your password, contacts, Gmail, Drive or any other Google data.',
      'We store that profile information, the posts, videos and comments you choose to publish, and who you follow.',
      'Videos and images you upload are stored with Cloudinary, our media host. Everything else is stored in our own database.',
      'Your information is never sold, and it is not shared with anyone outside the services needed to run Koma.',
      'To have your account and everything on it deleted, email support@koma.app and we will remove it.',
    ],
  },
  {
    title: 'Product status',
    items: [
      'Followers and following are live.',
      'Chat is the next major feature in progress.',
      'These policies may change as Koma grows.',
    ],
  },
];

export default function Terms() {
  return (
    <Page>
      <PageHeader title="Terms and policies" />

      <Reveal>
        <h2 className="text-4xl font-semibold leading-tight tracking-tight">
          The <span className="font-serif font-normal italic text-gradient">ground rules.</span>
        </h2>
        <p className="mt-3 text-[16px] leading-relaxed text-muted">
          These rules keep Koma safe, respectful and useful for everyone. By using Koma you agree to follow them.
        </p>
      </Reveal>

      <ol className="mt-10 space-y-4">
        {SECTIONS.map(({ title, items }, i) => (
          <Reveal key={title} as="li" delay={i * 0.04}>
            <div className="flex gap-5 rounded-[28px] border border-line bg-surface/60 p-6">
              <span className="font-display text-3xl font-semibold text-subtle/70 tabular-nums">
                {String(i + 1).padStart(2, '0')}
              </span>
              <div>
                <h3 className="text-lg font-semibold">{title}</h3>
                <ul className="mt-2 space-y-1.5">
                  {items.map((item) => (
                    <li key={item} className="text-[15px] leading-relaxed text-soft">{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </Reveal>
        ))}
      </ol>

      <p className="mt-8 text-center text-sm text-muted">
        Need help or want to report abuse?{' '}
        <a href="mailto:support@koma.app" className="text-brand hover:underline">support@koma.app</a>
      </p>
    </Page>
  );
}
