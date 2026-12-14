import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

/* "What happened today?" A box to type into right on the landing page.
   Whatever goes in is set as a Koma story as you type: the first line
   becomes the title, the rest the story, with the ember drop cap. It
   turns reading about posting into posting. */

const PLACEHOLDER = 'Missed the last bus home\nSo I walked. Turned out to be the best part of the day.';

export default function TryIt() {
  const [text, setText] = useState('');
  const [title, ...rest] = (text || PLACEHOLDER).split('\n');
  const body = rest.join(' ').trim();
  const typed = text.trim().length > 0;

  return (
    <div className="mt-9">
      <label htmlFor="try-it" className="text-[0.625rem] font-semibold uppercase tracking-[0.24em] text-accent">
        Try it: what happened today?
      </label>
      <textarea
        id="try-it"
        rows={3}
        maxLength={400}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="First line is the title. Keep going below it."
        className="mt-3 block w-full resize-none border-b border-accent/30 bg-transparent py-2 text-[1rem] leading-[1.6] text-soft outline-none transition-colors placeholder:text-subtle focus:border-accent"
      />

      {/* How it would look on Koma */}
      <div
        className={`mt-6 border-l-2 pl-5 transition-colors duration-300 ${typed ? 'border-accent' : 'border-accent/25'}`}
        aria-live="polite"
      >
        <p className="text-[0.625rem] font-semibold uppercase tracking-[0.24em] text-subtle">
          {typed ? 'Your story, on Koma' : 'Example'}
        </p>
        <h3 className="mt-3 line-clamp-2 break-words font-display text-[clamp(1.4rem,2vw,1.85rem)] leading-[1.15] text-[#f3e9df]">
          {title || 'Untitled'}
        </h3>
        {body && (
          <p className="mt-2 line-clamp-3 break-words text-[0.9375rem] leading-[1.65] text-muted">
            <span className="float-left mr-2 mt-1 font-display text-[3rem] leading-[0.8] text-accent">
              {body.charAt(0)}
            </span>
            {body.slice(1)}
          </p>
        )}
      </div>

      {typed && (
        <Link
          to="/signup"
          className="group mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-accent px-6 text-[0.875rem] font-medium text-on-accent transition-colors duration-200 hover:bg-accent-hi"
        >
          Post this
          <ArrowRight size={15} className="transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}
