import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookOpen, ChevronRight, GitBranch, Minus, PenLine, Plus, ScrollText } from 'lucide-react';
import { useChapter } from '../api/queries.js';
import { Page } from '../components/ui/bits.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import PostActions from '../components/feed/PostActions.jsx';
import Book from '../components/story/Book.jsx';
import StoryText from '../components/story/StoryText.jsx';
import PanelPage from '../components/story/PanelPage.jsx';
import { BackCover, Cover, EndFace, InsideCover, TitleFace } from '../components/story/Faces.jsx';
import { DEFAULT_FONT, FORMATS, readPath, storyPath } from '../lib/story.js';
import { timeAgo } from '../lib/format.js';

/* Reading one chapter. Books and comics turn like real ones; webtoons
   scroll; written chapters can also be read as one long page. Under the
   book: the path that led here and the branches that grow from it. */

const GAP = 48; // between text columns; never on screen
const PREFS_KEY = 'koma-reader';
const readPrefs = () => {
  try {
    return { size: 18, mode: 'book', ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') };
  } catch {
    return { size: 18, mode: 'book' };
  }
};

// Page size from the space there is. Two pages side by side when they fit.
function useBookSize() {
  const ref = useRef(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: window.innerHeight }));
    ro.observe(el);
    const onResize = () => setBox({ w: el.clientWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, []);
  const ratio = 0.68;
  let pageH = Math.max(360, Math.min(box.h - 170, 900));
  let pageW = Math.round(pageH * ratio);
  const spread = box.w >= 2 * pageW + 24 && box.w >= 720;
  if (!spread && box.w < 720) {
    // Phones: the page takes the width, and the height that is left
    // between the reader bar, the page controls and the tab bar.
    pageW = Math.max(240, box.w - 8);
    pageH = Math.max(360, Math.min(Math.round(pageW / ratio), box.h - 270));
  }
  return [ref, { ready: box.w > 0, pageW, pageH: Math.round(pageH), spread }];
}

/* ── Written chapters as a book ───────────────────────────────────
   The chapter is laid out in CSS columns exactly one page wide, and the
   browser breaks it into pages: page i is column i, shown by sliding the
   columns left. A hidden copy is measured to learn how many there are. */
function TextBook({ data, size, box }) {
  const { work, chapter, branches, can_continue: canContinue } = data;
  const first = chapter.depth === 0;
  const font = work.font || DEFAULT_FONT;
  const padX = Math.round(box.pageW * 0.11);
  const padTop = Math.round(box.pageH * 0.08);
  const padBottom = Math.round(box.pageH * 0.09);
  const innerW = box.pageW - padX * 2;
  const innerH = box.pageH - padTop - padBottom;

  const measureRef = useRef(null);
  const [columns, setColumns] = useState(1);
  const measure = useCallback(() => {
    const el = measureRef.current;
    if (el) setColumns(Math.max(1, Math.round((el.scrollWidth + GAP) / (innerW + GAP))));
  }, [innerW]);
  useLayoutEffect(() => {
    const id = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(id);
  }, [measure, innerH, size, chapter.id]);

  const flow = {
    width: innerW,
    height: innerH,
    columnWidth: innerW,
    columnGap: GAP,
    columnFill: 'auto',
    fontSize: size,
    fontFamily: font,
    '--page-h': `${innerH}px`,
  };

  // Faces: cover and endpaper (first chapter only), the opening page, the
  // text pages, the last page, and a back cover when the book is finished.
  const faces = [];
  if (first) {
    faces.push(() => <Cover work={work} />);
    if (box.spread) faces.push(() => <InsideCover work={work} />);
  }
  faces.push(() => <TitleFace work={work} chapter={chapter} first={first} />);
  const textStart = faces.length;
  for (let i = 0; i < columns; i += 1) {
    faces.push(() => (
      <div className="paper-face relative h-full w-full" style={{ padding: `${padTop}px ${padX}px ${padBottom}px` }}>
        <div style={{ width: innerW, height: innerH, overflow: 'hidden' }}>
          <div className="book-text" style={{ ...flow, transform: `translateX(${-i * (innerW + GAP)}px)` }}>
            <StoryText doc={chapter.content} />
          </div>
        </div>
        <span className="absolute inset-x-0 text-center text-[0.75rem] tabular-nums text-[#8a7a66]" style={{ bottom: padBottom * 0.4 }}>
          {i + 1}
        </span>
      </div>
    ));
  }
  faces.push(() => <EndFace work={work} chapter={chapter} branches={branches} canContinue={canContinue} />);
  const finished = work.mode === 'solo' && !branches.length;
  if (finished) faces.push(() => <BackCover work={work} />);

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none invisible absolute left-[-100000px] top-0">
        <div ref={measureRef} className="book-text" style={flow} onLoadCapture={measure}>
          <StoryText doc={chapter.content} />
        </div>
      </div>
      <Book
        key={`${chapter.id}-${box.spread}-${columns}`}
        count={faces.length}
        renderFace={(i) => faces[i]()}
        pageW={box.pageW}
        pageH={box.pageH}
        spread={box.spread}
        start={first ? 0 : box.spread ? Math.floor(textStart / 2) : 0}
      />
    </>
  );
}

/* ── Picture pages: comics, panel comics, picture books ─────────── */
function PagesBook({ data, box }) {
  const { work, chapter, branches, can_continue: canContinue } = data;
  const first = chapter.depth === 0;
  const faces = [];
  if (first) {
    faces.push(() => <Cover work={work} />);
    if (box.spread) faces.push(() => <InsideCover work={work} />);
  }
  faces.push(() => <TitleFace work={work} chapter={chapter} first={first} />);

  if (work.format === 'panels') {
    chapter.panels.forEach((p) => faces.push(() => <div className="flex h-full w-full items-center bg-white"><PanelPage page={p} /></div>));
  } else if (work.format === 'picture') {
    chapter.pages.forEach((p) =>
      faces.push(() => (
        <div className="@container paper-face flex h-full w-full flex-col">
          <div className="min-h-0 flex-1 bg-[#efe7d8]">
            <img src={p.url} alt="" draggable={false} className="h-full w-full object-contain" />
          </div>
          {p.caption && (
            <p className="whitespace-pre-line px-[8cqw] py-[6cqw] text-center font-[Literata,Georgia,serif] text-[4.4cqw] leading-relaxed text-[#2b2622]">{p.caption}</p>
          )}
        </div>
      ))
    );
  } else {
    chapter.pages.forEach((p) =>
      faces.push(() => (
        <div className="h-full w-full bg-white">
          <img src={p.url} alt="" draggable={false} className="h-full w-full object-contain" />
        </div>
      ))
    );
  }
  faces.push(() => <EndFace work={work} chapter={chapter} branches={branches} canContinue={canContinue} />);
  if (work.mode === 'solo' && !branches.length) faces.push(() => <BackCover work={work} />);

  return (
    <Book
      key={`${chapter.id}-${box.spread}`}
      count={faces.length}
      renderFace={(i) => faces[i]()}
      pageW={box.pageW}
      pageH={box.pageH}
      spread={box.spread}
      rtl={work.rtl}
    />
  );
}

// Webtoons: one long strip, no gaps, as they are read on phones.
function Strip({ data }) {
  const { work, chapter, branches, can_continue: canContinue } = data;
  return (
    <div className="mx-auto w-full max-w-[42rem]">
      <div className="mb-8 text-center">
        <p className="text-[0.75rem] font-semibold uppercase tracking-[0.25em] text-subtle">Chapter {chapter.depth + 1}</p>
        <h1 className="mt-2 text-[1.75rem]">{chapter.title}</h1>
      </div>
      <div className="overflow-hidden rounded-md bg-black">
        {chapter.pages.map((p) => (
          <img key={p.url} src={p.url} alt="" loading="lazy" className="block w-full" />
        ))}
      </div>
      <div className="mx-auto mt-8 aspect-[2/3] w-full max-w-[26rem] overflow-hidden rounded-md shadow-xl">
        <EndFace work={work} chapter={chapter} branches={branches} canContinue={canContinue} />
      </div>
    </div>
  );
}

// Written chapters as one page, for people who'd rather scroll.
function Scroll({ data, size }) {
  const { work, chapter, branches, can_continue: canContinue } = data;
  return (
    <article className="paper-face mx-auto w-full max-w-[44rem] rounded-md px-6 py-12 shadow-xl sm:px-14">
      <TitleFace work={work} chapter={chapter} first={chapter.depth === 0} />
      <div className="book-text mt-8" style={{ fontSize: size, fontFamily: work.font || DEFAULT_FONT }}>
        <StoryText doc={chapter.content} />
      </div>
      <div className="mx-auto mt-12 aspect-[2/3] max-w-[22rem] overflow-hidden rounded-md border border-[#2b2622]/10">
        <EndFace work={work} chapter={chapter} branches={branches} canContinue={canContinue} />
      </div>
    </article>
  );
}

// Where this chapter sits: the path from the start, and what grows from it.
function Paths({ data }) {
  const { work, chapter, trail, branches, can_continue: canContinue } = data;
  return (
    <section className="mx-auto mt-12 grid max-w-[60rem] gap-8 md:grid-cols-2">
      <div>
        <h2 className="mb-3 text-[0.75rem] font-semibold uppercase tracking-[0.2em] text-subtle">The path here</h2>
        <ol className="space-y-1">
          {[...trail, chapter].map((c, i) => (
            <li key={c.id}>
              <Link
                to={readPath(c.id)}
                className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[0.9375rem] hover:bg-hover ${c.id === chapter.id ? 'bg-accent/10 text-accent' : ''}`}
              >
                <span className="w-6 text-right text-[0.75rem] tabular-nums text-subtle">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{c.title}</span>
                <span className="shrink-0 text-[0.8125rem] text-subtle">{c.username}</span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
      <div>
        <h2 className="mb-3 flex items-center gap-2 text-[0.75rem] font-semibold uppercase tracking-[0.2em] text-subtle">
          <GitBranch size={14} /> {work.mode === 'open' ? `What happens next · ${branches.length}` : 'Next'}
        </h2>
        {branches.length ? (
          <ul className="space-y-1">
            {branches.map((b) => (
              <li key={b.id}>
                <Link to={readPath(b.id)} className="flex items-center gap-3 rounded-md px-2.5 py-2 hover:bg-hover">
                  <Avatar name={b.username} src={b.profile_pic_url} size={30} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{b.title}</span>
                    <span className="block text-[0.8125rem] text-subtle">
                      {b.username} · {timeAgo(b.created_at)}
                      {b.children_count > 0 ? ` · goes on` : ''}
                    </span>
                  </span>
                  <ChevronRight size={16} className="text-subtle" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-2.5 text-[0.9375rem] text-muted">{work.mode === 'open' ? 'No one has continued from here yet.' : 'This is the latest chapter.'}</p>
        )}
        {canContinue && (
          <Link
            to={`${readPath(chapter.id)}/continue`}
            className="mt-4 inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2.5 text-[0.875rem] font-semibold text-on-accent hover:bg-accent-hi"
          >
            <PenLine size={16} /> {work.mode === 'solo' ? 'Write the next chapter' : 'Continue from here'}
          </Link>
        )}
      </div>
    </section>
  );
}

export default function Read() {
  const { chapterId } = useParams();
  const { data, isLoading, error } = useChapter(chapterId);
  const [bookRef, box] = useBookSize();
  const [prefs, setPrefs] = useState(readPrefs);
  useEffect(() => {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  }, [prefs]);

  if (error) {
    return (
      <Page>
        <p className="py-24 text-center text-muted">{error.message}</p>
      </Page>
    );
  }

  const work = data?.work;
  const chapter = data?.chapter;
  const isText = work?.format === 'text';
  const scroll = isText && prefs.mode === 'scroll';

  return (
    <div className="px-3 pb-16 pt-4 sm:px-6">
      {/* Reader bar */}
      <div className="mx-auto mb-5 flex max-w-[72rem] flex-wrap items-center gap-3">
        {work ? (
          <Link to={storyPath(work.id)} className="flex min-w-0 items-center gap-3">
            <span className="h-11 w-8 shrink-0 overflow-hidden rounded-sm shadow">
              <Cover work={work} />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-display text-[1rem] font-semibold">{work.title}</span>
              <span className="block truncate text-[0.8125rem] text-subtle">
                {FORMATS[work.format].label} · {chapter.title} · {chapter.username}
              </span>
            </span>
          </Link>
        ) : (
          <span className="skeleton h-11 w-56 rounded" />
        )}
        {chapter?.is_author && !chapter.removed && (
          <Link
            to={`${readPath(chapter.id)}/edit`}
            className={`flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-[0.8125rem] text-soft hover:bg-hover ${isText ? '' : 'ml-auto'}`}
          >
            <PenLine size={14} /> Edit
          </Link>
        )}
        {isText && (
          <div className="ml-auto flex items-center gap-1 rounded-full border border-line p-1">
            <button
              type="button"
              onClick={() => setPrefs((p) => ({ ...p, size: Math.max(14, p.size - 1) }))}
              aria-label="Smaller text"
              className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-hover"
            >
              <Minus size={14} />
            </button>
            <span className="w-8 text-center text-[0.8125rem] tabular-nums text-muted">{prefs.size}</span>
            <button
              type="button"
              onClick={() => setPrefs((p) => ({ ...p, size: Math.min(26, p.size + 1) }))}
              aria-label="Bigger text"
              className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-hover"
            >
              <Plus size={14} />
            </button>
            <span className="mx-1 h-5 w-px bg-line" />
            <button
              type="button"
              onClick={() => setPrefs((p) => ({ ...p, mode: p.mode === 'book' ? 'scroll' : 'book' }))}
              className="flex h-8 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] hover:bg-hover"
              title={scroll ? 'Read as a book' : 'Read as one long page'}
            >
              {scroll ? <BookOpen size={15} /> : <ScrollText size={15} />}
              {scroll ? 'Book' : 'Scroll'}
            </button>
          </div>
        )}
      </div>

      <div ref={bookRef} className="relative mx-auto w-full max-w-[72rem]">
        {!data || !box.ready ? (
          isLoading && <div className="skeleton mx-auto rounded-md" style={{ width: Math.min(box.pageW * (box.spread ? 2 : 1), 900), height: box.pageH }} />
        ) : chapter.removed ? (
          <p className="py-24 text-center text-muted">This chapter was removed by its writer. The paths that grew from it are below.</p>
        ) : work.format === 'webtoon' ? (
          <Strip data={data} />
        ) : scroll ? (
          <Scroll data={data} size={prefs.size} />
        ) : isText ? (
          <TextBook data={data} size={prefs.size} box={box} />
        ) : (
          <PagesBook data={data} box={box} />
        )}
      </div>

      {data && (
        <>
          <div className="mx-auto mt-10 max-w-[60rem]">
            <PostActions post={chapter} type="chapter" />
          </div>
          <Paths data={data} />
        </>
      )}
    </div>
  );
}
