import { Link } from 'react-router-dom';
import { GitBranch, Heart, PenLine } from 'lucide-react';
import Avatar from '../ui/Avatar.jsx';
import { readPath, storyPath } from '../../lib/story.js';

/* The special pages of a book: covers, title page and the last page.
   Each fills one page box; sizes are in container units (cqw) so they
   scale with the book. */

const TINTS = ['#2d3a4a', '#4a2d2d', '#2d4a3a', '#3f2d4a', '#4a3f2d', '#1f3b44', '#442b1f'];
const tintFor = (text = '') => TINTS[[...text].reduce((n, c) => n + c.charCodeAt(0), 0) % TINTS.length];

// A cover: the uploaded picture, or a plain cloth one with the title set on it.
export function Cover({ work, className = '' }) {
  if (work.cover_url) {
    return (
      <div className={`@container relative h-full w-full overflow-hidden bg-black ${className}`}>
        <img src={work.cover_url} alt={`Cover of ${work.title}`} draggable={false} className="h-full w-full object-cover" />
        <span className="absolute inset-y-0 left-0 w-[3%] bg-black/25" aria-hidden="true" />
      </div>
    );
  }
  return (
    <div
      className={`@container relative flex h-full w-full flex-col justify-between overflow-hidden p-[10%] text-[#f3ead8] ${className}`}
      style={{ background: tintFor(work.title) }}
    >
      <span className="absolute inset-y-0 left-0 w-[3%] bg-black/25" aria-hidden="true" />
      <span className="absolute inset-[5cqw] border border-[#f3ead8]/30" aria-hidden="true" />
      <p className="relative text-[3.2cqw] font-semibold uppercase tracking-[0.3em] opacity-70">{work.format === 'text' ? 'A story' : 'A comic'}</p>
      <h1 className="relative text-balance font-[Literata,Georgia,serif] text-[11cqw] font-semibold leading-[1.05]">{work.title}</h1>
      <p className="relative text-[4cqw] italic opacity-85">{work.username}</p>
    </div>
  );
}

// The inside of the front cover: endpaper, with the blurb if there is one.
export function InsideCover({ work }) {
  return (
    <div className="@container paper-face flex h-full w-full flex-col justify-end p-[11%]">
      {work.blurb && (
        <>
          <p className="mb-[3cqw] text-[2.8cqw] font-semibold uppercase tracking-[0.25em] text-[#8a7a66]">About this story</p>
          <p className="font-[Literata,Georgia,serif] text-[4.2cqw] italic leading-relaxed text-[#3a322b]">{work.blurb}</p>
        </>
      )}
    </div>
  );
}

// The opening page of a chapter (and the title page on the first).
export function TitleFace({ work, chapter, first }) {
  return (
    <div className="@container paper-face flex h-full w-full flex-col items-center justify-center p-[11%] text-center">
      {first ? (
        <>
          <h1 className="text-balance font-[Literata,Georgia,serif] text-[9cqw] font-semibold leading-tight text-[#2b2622]">{work.title}</h1>
          <p className="mt-[4cqw] text-[3.6cqw] italic text-[#6b5d4f]">by {work.username}</p>
          <span className="my-[9cqw] text-[5cqw] text-[#b09a80]">❦</span>
          <p className="text-[3cqw] font-semibold uppercase tracking-[0.3em] text-[#8a7a66]">{chapter.title}</p>
        </>
      ) : (
        <>
          <p className="text-[3cqw] font-semibold uppercase tracking-[0.3em] text-[#8a7a66]">Chapter {chapter.depth + 1}</p>
          <h2 className="mt-[4cqw] text-balance font-[Literata,Georgia,serif] text-[8cqw] font-semibold leading-tight text-[#2b2622]">{chapter.title}</h2>
          <span className="my-[7cqw] text-[5cqw] text-[#b09a80]">❦</span>
          {chapter.user_id !== work.user_id && <p className="text-[3.4cqw] italic text-[#6b5d4f]">continued by {chapter.username}</p>}
        </>
      )}
    </div>
  );
}

/* The last page. A finished book says "The End"; a book with more chapters
   points to the next one; an open story asks what happens next and lists
   the paths others have written. */
export function EndFace({ work, chapter, branches, canContinue }) {
  const continueHref = `${readPath(chapter.id)}/continue`;
  const write = canContinue && (
    <Link
      to={continueHref}
      className="mt-[5cqw] inline-flex items-center gap-[2cqw] rounded-full bg-[#2b2622] px-[6cqw] py-[2.6cqw] text-[3.4cqw] font-semibold text-[#f5efe3] hover:bg-[#ff6b35]"
    >
      <PenLine className="h-[3.6cqw] w-[3.6cqw]" /> {work.mode === 'solo' ? 'Write the next chapter' : 'Continue from here'}
    </Link>
  );

  if (work.mode === 'solo') {
    const next = branches[0];
    return (
      <div className="@container paper-face flex h-full w-full flex-col items-center justify-center p-[11%] text-center">
        {next ? (
          <>
            <p className="text-[3cqw] font-semibold uppercase tracking-[0.3em] text-[#8a7a66]">End of chapter {chapter.depth + 1}</p>
            <Link to={readPath(next.id)} className="mt-[6cqw] font-[Literata,Georgia,serif] text-[6.5cqw] font-semibold text-[#2b2622] underline-offset-4 hover:underline">
              {next.title} →
            </Link>
          </>
        ) : (
          <>
            <p className="font-[Literata,Georgia,serif] text-[12cqw] italic text-[#2b2622]">The End</p>
            <span className="my-[6cqw] text-[5cqw] text-[#b09a80]">❦</span>
            {work.end_page?.note && (
              <p className="whitespace-pre-line font-[Literata,Georgia,serif] text-[3.8cqw] leading-relaxed text-[#3a322b]">{work.end_page.note}</p>
            )}
            {work.end_page?.note && <p className="mt-[3cqw] text-[3.4cqw] italic text-[#6b5d4f]">— {work.username}</p>}
            {write}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="@container paper-face flex h-full w-full flex-col p-[10%]">
      <p className="flex items-center gap-[2cqw] text-[3cqw] font-semibold uppercase tracking-[0.25em] text-[#8a7a66]">
        <GitBranch className="h-[3.4cqw] w-[3.4cqw]" /> What happens next?
      </p>
      {branches.length ? (
        <ol className="mt-[5cqw] space-y-[3cqw]">
          {branches.slice(0, 4).map((b) => (
            <li key={b.id}>
              <Link to={readPath(b.id)} className="group flex items-center gap-[3cqw] border-b border-[#2b2622]/15 pb-[3cqw]">
                <Avatar name={b.username} src={b.profile_pic_url} size={28} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-[Literata,Georgia,serif] text-[4.4cqw] font-semibold text-[#2b2622] group-hover:text-[#c4501f]">{b.title}</span>
                  <span className="block text-[3cqw] text-[#6b5d4f]">by {b.username}</span>
                </span>
                {b.likes > 0 && (
                  <span className="flex items-center gap-1 text-[3cqw] text-[#6b5d4f]">
                    <Heart className="h-[3cqw] w-[3cqw]" /> {b.likes}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-[6cqw] font-[Literata,Georgia,serif] text-[4.6cqw] italic leading-relaxed text-[#3a322b]">
          Nobody has written what comes next. It could be you.
        </p>
      )}
      <div className="mt-auto text-center">
        {write}
        {!canContinue && work.open_to === 'followers' && (
          <p className="mt-[4cqw] text-[3cqw] text-[#6b5d4f]">Only {work.username}’s followers can continue this one.</p>
        )}
        <Link to={storyPath(work.id)} className="mt-[4cqw] block text-[3.2cqw] font-semibold text-[#6b5d4f] underline-offset-4 hover:underline">
          See every path ({work.endings} ending{work.endings === 1 ? '' : 's'})
        </Link>
      </div>
    </div>
  );
}

// Back of a finished book.
export function BackCover({ work }) {
  return (
    <div
      className="@container relative flex h-full w-full flex-col justify-between overflow-hidden p-[11%] text-[#f3ead8]"
      style={{ background: tintFor(work.title) }}
    >
      <span className="absolute inset-y-0 right-0 w-[3%] bg-black/25" aria-hidden="true" />
      <p className="whitespace-pre-line font-[Literata,Georgia,serif] text-[4.4cqw] italic leading-relaxed">
        {work.end_page?.back_blurb || work.blurb || work.title}
      </p>
      <div className="flex items-center gap-[3cqw]">
        <Avatar name={work.username} src={work.profile_pic_url} size={32} />
        <span className="text-[3.4cqw] font-semibold">{work.username}</span>
        <span className="ml-auto text-[3cqw] font-semibold tracking-[0.2em] opacity-70">KOMA</span>
      </div>
    </div>
  );
}
