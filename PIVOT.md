# Koma pivot: stories anyone can continue

**Status (2026-12-17):** steps 1–3 built and tested on localhost (not pushed or deployed yet): works/chapters API, Library, story page with branch tree, book reader (cover, page flip, RTL, end/fork page, scroll mode), Tiptap editor with fonts and GIFs, page/strip uploader, panel composer. Landing copy updated; full landing redesign, profile shelf of works and a home-feed shelf are still to do.

**One line:** start a story in any format — comic, webtoon, written chapters,
picture book — and anyone can continue it from any point. Every continuation
is a branch, so one story can grow many endings (Git branches, for stories).

Anime/manga fans stay a community inside it (series tags, spoiler-safe
reading), not the identity of the product.

## Two kinds of works

| | **Solo** (a book) | **Open** (a story anyone can continue) |
|---|---|---|
| Who writes | Only the author | Author starts, anyone continues |
| Public can read | Yes | Yes |
| Cover page | Yes | Yes |
| End page (back cover) | **Yes** — "The End", author's note, back-cover blurb | **No** — each branch ends in a fork page instead |
| Ending | One | Many; each path's last chapter offers "Continue from here" and shows the other branches |

`work.mode = 'solo' | 'open'`. A solo work can be opened up later (its end page
then turns into a fork page); an open work can't be closed once others wrote in it.

## Reading should feel like the real thing

**Novels (text):**
1. **Cover** — full-bleed cover image, title, author. Tap/click: the cover swings
   open (CSS 3D, `rotateY` on the left hinge) and the book opens to page 1.
2. **Pages** — two-page spread on desktop, one page on phones. Page turn by
   click, arrow keys or swipe, with a curl/flip animation.
   Library: `page-flip` (StPageFlip, HTML mode) or our own CSS 3D flip — try the
   library first.
3. **Media inside the text** — a GIF, image or divider between any two
   paragraphs (see "Block content"). A GIF under paragraph one, then paragraph
   two, exactly where the author put it.
4. **End page** (solo) or **fork page** (open) as the last spread.
5. Paper look: warm paper colour, serif body, page numbers, chapter headers.
   A **Scroll** toggle for people who'd rather scroll; `prefers-reduced-motion`
   gets a plain fade instead of the flip.

Pagination: see "Block content" — CSS columns, re-laid out on resize.

**Manga / comics:** one page or a spread at a time, same flip, right-to-left
when `rtl` (Japanese order: flip leftwards, spread reads right page first).
Double-page art can be marked as a spread so it's never split.

**Webtoon / manhwa:** vertical scroll, no gaps, no flip — that's how they are
read in real life.

**Panel comics:** page by page, same flip as manga.

## Block content (text works)

Written chapters are a list of blocks, not one HTML string:

```js
blocks: [
  { type: 'p', text: '…' },                 // paragraph (bold/italic as simple marks)
  { type: 'gif', url: 'https://static.klipy.com/…' },
  { type: 'image', url: '…#crop=…', caption: '' },
  { type: 'quote', text: '…' },
  { type: 'break' },                        // scene break ⁂
  { type: 'heading', text: '…' },
]
```

Editor: **Tiptap** (rich-text library), not one of our own. It gives fonts,
sizes, bold/italic/underline, alignment, headings, quotes and a horizontal rule
out of the box; we add an image node (upload + crop) and a GIF node (Klipy
picker). Saved as Tiptap JSON — the `blocks` above are that JSON's top-level
nodes. A small font list (a few serif, sans and handwritten Google Fonts), so
books stay readable.

Book pagination: the chapter is laid out in CSS columns the size of one page,
and the browser breaks it into pages; page N is column N. Images/GIFs get
`break-inside: avoid`. The flip animates between columns.

## What we build (and what we don't)

We do **not** build a drawing app. Artists already draw in Procreate, Clip
Studio, Krita, Ibis Paint or on paper. Koma is where finished pages are
*assembled, published and continued*.

| Format | How it's made | Editor we build |
|---|---|---|
| Written (novel, short story) | Typed | Block editor: paragraphs with GIFs/images/breaks between them, split into chapters |
| Comic / manga | Pages drawn elsewhere, uploaded | Page uploader: drop many images, reorder, crop, right-to-left toggle |
| Webtoon / manhwa | Long vertical strips drawn elsewhere | Strip uploader: tall images stacked, no gaps |
| Panel comic (no drawing skills) | Built on the site from images, GIFs, screenshots | **Panel composer**: layout templates + images + speech bubbles |
| Picture book | Image + a few lines per page | Page uploader + caption per page |

### Panel composer — why it's doable

It is a layout tool, not a canvas:
- **Templates** — 1, 2, 3, 4, 6-panel grids (CSS grid). Pick one, fill cells.
- **Cell** — an uploaded image, a Klipy GIF, or a solid colour, with our existing
  cropper (`ImageCropper`, `#crop=` fragment).
- **Speech bubbles / captions** — draggable text boxes on top of a cell, a few
  styles (speech, thought, shout, caption box) with a tail. Positions stored as
  percentages, so they hold at every screen size.
- Stored as **JSON**, rendered as HTML. No image export needed to publish;
  "Save as image" for sharing can come later (`html-to-image`).

All of this reuses what exists: `uploadMedia`, B2 storage, `ImageCropper`,
`MediaPicker`'s Klipy grid, `SeriesPicker` + spoiler tags.

Later, maybe: a tiny sketch pad (pen + eraser, `perfect-freehand`) for doodle
panels. Not in the first versions.

## Data model (MongoDB)

```js
// works — one story
{
  _id, user_id,                 // who started it
  title, blurb, cover_url,
  mode: 'solo' | 'open',
  end_page: { note, back_blurb, back_url },   // solo only
  format: 'text' | 'comic' | 'webtoon' | 'panels' | 'picture',
  rtl: false,                   // manga reading order (comic only)
  open: 'anyone' | 'followers' | 'me',   // who may continue it
  tags: [], spoiler: null,      // optional series tag (fan stories)
  root_chapter_id,
  stats: { chapters, branches, likes },  // kept up to date on write
  created_at, updated_at,
}

// chapters — one piece of a story; continuations point to their parent
{
  _id, work_id, user_id,        // user_id = who made THIS chapter
  parent_id: null | id,         // the chapter it continues
  path: [rootId, ..., parentId],// ancestors, for one-query trails and trees
  depth,                        // path.length
  title,
  blocks: [{ type, … }],        // text format (see "Block content")
  pages: [{ url, caption, spread }],    // comic / webtoon / picture
  panels: [{                    // panels format: one entry per page
    layout: '2x2',
    cells: [{ media: url#crop=…, bg: '#…' }],
    bubbles: [{ cell, x, y, w, text, style: 'speech'|'thought'|'shout'|'caption', tail: {x, y} }],
  }],
  likes, children_count, created_at,
}
```

`path` (materialised path) keeps every screen to one DB request — the Worker's
CPU limit makes that matter:
- reader trail (breadcrumb from the start) = `find({_id: {$in: path}})`
- branches under a chapter = `find({parent_id})`
- whole tree of a work = `find({work_id}, {projection: small fields})`

Existing posts and videos stay as they are. Old posts can later become one-chapter
text works.

## API (Worker, `Backend-node/`)

```
POST   /works                       create work + first chapter
GET    /works?format=&sort=         feed (latest / trending / most-branched)
GET    /works/:id                   work + tree (small fields only)
PUT    /works/:id                   edit title, cover, open, …
DELETE /works/:id

GET    /chapters/:id                chapter + trail (ancestors) + children
POST   /chapters/:id/continue       new chapter with parent_id = :id
PUT    /chapters/:id                author only
DELETE /chapters/:id                author only; if it has children it becomes
                                    a "removed" stub so branches still hang off it
POST   /chapters/:id/like
GET    /users/:id/works
```

Rules: continuing is allowed when `open` allows it; a chapter's author owns
their chapter, the work's starter owns the work's title/cover.

## Frontend (`Frontend/src`)

```
/create                     format picker (Written · Comic · Webtoon · Panels · Picture book)
/create/:format             the editor for that format
/w/:workId                  work page: cover, blurb, branch map, start reading
/c/:chapterId               reader (format-specific) + "Continue from here" + branches below
/c/:chapterId/continue      editor, prefilled with the parent shown above it
```

New pieces:
- `components/create/` — `FormatPicker`, `PageUploader` (comic/webtoon/picture),
  `PanelComposer` (+ `Bubble`, `LayoutPicker`), text editor reused from PostEditor
- `components/read/` — `TextReader`, `PageReader` (paged, RTL aware),
  `StripReader` (vertical), `PanelReader`, `Trail`, `BranchList`, `BranchMap`
- `api/endpoints.js` + `api/queries.js` — `useWork`, `useChapter`, `useContinue`, …

Upload note: `uploadMedia` shrinks images to 1600px on the long side. Webtoon
strips are tall, so they need a width-based limit instead (e.g. 900px wide,
height free) — add a `{ maxWidth }` option.

Storage: pages go up as WebP (~150–300 KB each), so B2's 10 GB holds roughly
40k pages. Enough for a long while.

## Order of work

1. **Written stories, solo and open.** Data model, Worker routes, Tiptap editor
   (fonts, GIFs and images between paragraphs), cover upload, book reader (cover opening,
   page flip, end page or fork page), continue/branch. This is the demo.
2. **Page and strip uploads.** Comic (paged, RTL), webtoon (vertical), picture book.
3. **Panel composer.** Templates, cells, bubbles, Klipy GIFs.
4. **New front door.** Neutral landing page ("Start a story. Let anyone continue
   it."), create button opens the format picker, home feed shows works. LinkedIn
   demo after this.
5. Later: branch map view, relay mode (turn-taking), "save panel as image",
   sketch pad, old posts → works.
