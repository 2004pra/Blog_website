/* Works and chapters: stories anyone can continue (see PIVOT.md).
 *
 *   works     _id, user_id, title, blurb, cover_url, format, mode, open_to,
 *             rtl, font, series, tags, end_page, root_chapter_id,
 *             stats { chapters, endings }, created_at, updated_at
 *   chapters  _id, work_id, user_id, parent_id, path [ancestor ids], depth,
 *             title, content (text) | pages (comic/webtoon/picture) |
 *             panels (panels), children_count, removed, created_at, updated_at
 *
 * `path` holds every ancestor id, so a reader's trail back to the start, a
 * chapter's branches and a work's whole tree are each one query — every
 * extra query costs Worker CPU (see db.js).
 */

import { cleanSeries } from '../lib/spoiler.js';
import { countsFor, likedSet, oid, profilePicMap, pyDate, usernameMap } from '../lib/db.js';
import { optionalAuth, requireAuth } from '../lib/auth.js';
import { bad, forbidden, notFound, readJson } from '../lib/respond.js';
import { notify, trim } from '../lib/notify.js';

const FORMATS = ['text', 'comic', 'webtoon', 'panels', 'picture'];
const MODES = ['solo', 'open'];
const OPEN_TO = ['anyone', 'followers'];

// Files we stored, or Klipy GIFs (linked, never copied).
const OUR_MEDIA = /^(https:\/\/[a-z0-9.-]+\.workers\.dev\/media\/|http:\/\/(localhost|127\.0\.0\.1):\d+\/media\/)[\w./#=,-]+$/;
const KLIPY = /^https:\/\/static\.klipy\.com\/[\w./#=,-]+$/;
const ourUrl = (u) => typeof u === 'string' && u.length < 400 && OUR_MEDIA.test(u);
const anyMedia = (u) => typeof u === 'string' && u.length < 400 && (OUR_MEDIA.test(u) || KLIPY.test(u));

const FONT = /^[A-Za-z0-9 ,'"-]{1,80}$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const clampNum = (n, lo, hi, fallback) => (Number.isFinite(Number(n)) ? Math.min(hi, Math.max(lo, Number(n))) : fallback);

/* ── Content cleaning ───────────────────────────────────────────── */

// Written chapters arrive as a Tiptap document. Keep only the nodes and marks
// our reader knows how to draw; drop anything else rather than reject.
const NODES = new Set(['doc', 'paragraph', 'heading', 'blockquote', 'horizontalRule', 'hardBreak', 'text', 'image']);
const MARKS = new Set(['bold', 'italic', 'underline', 'strike', 'textStyle']);
const ALIGN = new Set(['left', 'center', 'right', 'justify']);
const LIMITS = { nodes: 6000, chars: 200000, images: 80 };

function cleanDoc(raw) {
  const budget = { nodes: 0, chars: 0, images: 0 };

  const walk = (node, depth) => {
    if (!node || typeof node !== 'object' || !NODES.has(node.type) || depth > 6) return null;
    if ((budget.nodes += 1) > LIMITS.nodes) return null;
    const out = { type: node.type };

    if (node.type === 'text') {
      const text = String(node.text || '');
      if (!text || (budget.chars += text.length) > LIMITS.chars) return null;
      out.text = text;
      const marks = (Array.isArray(node.marks) ? node.marks : [])
        .filter((m) => m && MARKS.has(m.type))
        .map((m) => {
          if (m.type !== 'textStyle') return { type: m.type };
          const font = m.attrs?.fontFamily;
          return FONT.test(font || '') ? { type: 'textStyle', attrs: { fontFamily: font } } : null;
        })
        .filter(Boolean);
      if (marks.length) out.marks = marks;
      return out;
    }

    if (node.type === 'image') {
      if (!anyMedia(node.attrs?.src) || (budget.images += 1) > LIMITS.images) return null;
      return { type: 'image', attrs: { src: node.attrs.src, alt: trim(node.attrs?.alt, 200) } };
    }

    const attrs = {};
    if (node.type === 'heading') attrs.level = [2, 3].includes(node.attrs?.level) ? node.attrs.level : 2;
    if ((node.type === 'paragraph' || node.type === 'heading') && ALIGN.has(node.attrs?.textAlign) && node.attrs.textAlign !== 'left') {
      attrs.textAlign = node.attrs.textAlign;
    }
    if (Object.keys(attrs).length) out.attrs = attrs;

    if (Array.isArray(node.content)) {
      const kids = node.content.map((k) => walk(k, depth + 1)).filter(Boolean);
      if (kids.length) out.content = kids;
    }
    return out;
  };

  const doc = walk(raw, 0);
  if (!doc || doc.type !== 'doc' || !doc.content?.length) return null;
  const hasWords = budget.chars > 0 || budget.images > 0;
  return hasWords ? doc : null;
}

// Uploaded pages: comic, webtoon, picture book.
function cleanPages(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((p) => p && ourUrl(p.url))
    .slice(0, 200)
    .map((p) => ({ url: p.url, caption: trim(p.caption, 400), spread: Boolean(p.spread) }));
}

// Panel comics built on the site.
const LAYOUTS = { '1': 1, '2h': 2, '2v': 2, '3': 3, '3l': 3, '4': 4, '6': 6 };
const BUBBLES = ['speech', 'thought', 'shout', 'caption'];
const TAILS = ['none', 'bl', 'br', 'tl', 'tr'];

function cleanPanels(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 60).map((page) => {
    const layout = LAYOUTS[page?.layout] ? page.layout : '1';
    const n = LAYOUTS[layout];
    const cells = Array.from({ length: n }, (_, i) => {
      const c = page?.cells?.[i] || {};
      return { media: anyMedia(c.media) ? c.media : null, bg: COLOR.test(c.bg || '') ? c.bg : '#f4efe6' };
    });
    const bubbles = (Array.isArray(page?.bubbles) ? page.bubbles : [])
      .slice(0, 24)
      .map((b) => ({
        cell: Math.round(clampNum(b?.cell, 0, n - 1, 0)),
        x: clampNum(b?.x, 0, 100, 10),
        y: clampNum(b?.y, 0, 100, 10),
        w: clampNum(b?.w, 8, 100, 40),
        text: trim(b?.text, 400),
        style: BUBBLES.includes(b?.style) ? b.style : 'speech',
        tail: TAILS.includes(b?.tail) ? b.tail : 'bl',
      }))
      .filter((b) => b.text);
    return { layout, cells, bubbles };
  }).filter((p) => p.cells.some((c) => c.media) || p.bubbles.length);
}

// The body of one chapter, by format. Throws if there is nothing to read.
function cleanBody(format, input) {
  if (format === 'text') {
    const content = cleanDoc(input.content);
    if (!content) throw bad('Write something first');
    return { content };
  }
  if (format === 'panels') {
    const panels = cleanPanels(input.panels);
    if (!panels.length) throw bad('Add at least one panel');
    return { panels };
  }
  const pages = cleanPages(input.pages);
  if (!pages.length) throw bad('Add at least one page');
  return { pages };
}

function cleanTags(raw) {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.map((t) => String(t || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24)).filter(Boolean))].slice(0, 5);
}

function cleanEndPage(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const note = trim(raw.note, 1200);
  const back = trim(raw.back_blurb, 600);
  return note || back ? { note, back_blurb: back } : null;
}

/* ── Shapes sent to the browser ─────────────────────────────────── */

function workOut(w, names, pics) {
  return {
    id: String(w._id),
    title: w.title,
    blurb: w.blurb || '',
    cover_url: w.cover_url || null,
    format: w.format,
    mode: w.mode,
    open_to: w.open_to || 'anyone',
    rtl: Boolean(w.rtl),
    font: w.font || null,
    series: w.series || null,
    tags: w.tags || [],
    end_page: w.mode === 'solo' ? w.end_page || null : null,
    root_chapter_id: w.root_chapter_id ? String(w.root_chapter_id) : null,
    chapters: w.stats?.chapters || 1,
    endings: w.stats?.endings || 1,
    user_id: w.user_id,
    username: names[w.user_id] || 'Unknown',
    profile_pic_url: pics[w.user_id] ?? null,
    created_at: pyDate(w.created_at),
    updated_at: pyDate(w.updated_at || w.created_at),
  };
}

const chapterBrief = (c, names, pics) => ({
  id: String(c._id),
  parent_id: c.parent_id || null,
  depth: c.depth || 0,
  title: c.removed ? 'Removed chapter' : c.title,
  removed: Boolean(c.removed),
  children_count: c.children_count || 0,
  user_id: c.user_id,
  username: names[c.user_id] || 'Unknown',
  profile_pic_url: pics[c.user_id] ?? null,
  created_at: pyDate(c.created_at),
});

async function people(db, ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  const [names, pics] = await Promise.all([usernameMap(db, unique), profilePicMap(db, unique)]);
  return { names, pics };
}

// May this reader add a chapter after `parent`?
async function canContinue(db, work, parent, viewerId) {
  if (!viewerId || parent.removed) return false;
  if (work.mode === 'solo') {
    // A book grows in one line, by its author only.
    return viewerId === work.user_id && !(parent.children_count > 0);
  }
  if (viewerId === work.user_id || (work.open_to || 'anyone') === 'anyone') return true;
  const follows = await db.collection('followers').findOne({ follower_id: viewerId, following_id: work.user_id });
  return Boolean(follows);
}

/* ── Routes ─────────────────────────────────────────────────────── */

// GET /works?format=&user=&sort=new|grown
export async function listWorks(request, env, _params, getDb) {
  const url = new URL(request.url);
  const format = url.searchParams.get('format');
  const user = url.searchParams.get('user');
  const sort = url.searchParams.get('sort') === 'grown' ? { 'stats.chapters': -1, updated_at: -1 } : { updated_at: -1 };

  const filter = {};
  if (FORMATS.includes(format)) filter.format = format;
  if (user && /^[a-f0-9]{24}$/.test(user)) filter.user_id = user;

  const db = await getDb();
  const works = await db.collection('works').find(filter).sort(sort).limit(60).toArray();
  const { names, pics } = await people(db, works.map((w) => w.user_id));
  return works.map((w) => workOut(w, names, pics));
}

// POST /works  { title, blurb, cover_url, format, mode, open_to, rtl, font,
//               series, tags, end_page, chapter: { title, content|pages|panels } }
export async function createWork(request, env, _params, getDb) {
  const userId = await requireAuth(request, env);
  const input = await readJson(request);

  const title = trim(input.title, 120);
  if (!title) throw bad('Give it a title');
  const format = FORMATS.includes(input.format) ? input.format : null;
  if (!format) throw bad('Unknown format');
  const mode = MODES.includes(input.mode) ? input.mode : 'solo';
  const chapterIn = input.chapter || {};
  const body = cleanBody(format, chapterIn);

  const now = new Date();
  const db = await getDb();
  const work = {
    user_id: userId,
    title,
    blurb: trim(input.blurb, 600),
    cover_url: ourUrl(input.cover_url) ? input.cover_url : null,
    format,
    mode,
    open_to: OPEN_TO.includes(input.open_to) ? input.open_to : 'anyone',
    rtl: format === 'comic' || format === 'panels' ? Boolean(input.rtl) : false,
    font: format === 'text' && FONT.test(input.font || '') ? input.font : null,
    series: cleanSeries(input.series),
    tags: cleanTags(input.tags),
    end_page: mode === 'solo' ? cleanEndPage(input.end_page) : null,
    stats: { chapters: 1, endings: 1 },
    created_at: now,
    updated_at: now,
  };
  const { insertedId: workId } = await db.collection('works').insertOne(work);

  const { insertedId: chapterId } = await db.collection('chapters').insertOne({
    work_id: String(workId),
    user_id: userId,
    parent_id: null,
    path: [],
    depth: 0,
    title: trim(chapterIn.title, 120) || 'Chapter 1',
    ...body,
    children_count: 0,
    created_at: now,
    updated_at: now,
  });
  await db.collection('works').updateOne({ _id: workId }, { $set: { root_chapter_id: String(chapterId) } });

  return { id: String(workId), chapter_id: String(chapterId) };
}

// GET /works/:workId  — the work and its whole tree (small fields only)
export async function getWork(request, env, { workId }, getDb) {
  const viewerId = await optionalAuth(request, env);
  const db = await getDb();
  const work = await db.collection('works').findOne({ _id: oid(workId, 'work id') });
  if (!work) throw notFound('Story not found');

  const chapters = await db
    .collection('chapters')
    .find({ work_id: String(work._id) }, { projection: { content: 0, pages: 0, panels: 0, path: 0 } })
    .sort({ created_at: 1 })
    .limit(800)
    .toArray();
  const ids = chapters.map((c) => String(c._id));
  const [{ names, pics }, likes] = await Promise.all([
    people(db, [work.user_id, ...chapters.map((c) => c.user_id)]),
    countsFor(db, 'likes', 'chapter', ids),
  ]);

  return {
    work: { ...workOut(work, names, pics), is_owner: viewerId === work.user_id },
    tree: chapters.map((c) => ({ ...chapterBrief(c, names, pics), likes: likes[String(c._id)] || 0 })),
  };
}

// PATCH /works/:workId  (the starter only)
export async function updateWork(request, env, { workId }, getDb) {
  const userId = await requireAuth(request, env);
  const input = await readJson(request);
  const db = await getDb();
  const work = await db.collection('works').findOne({ _id: oid(workId, 'work id') });
  if (!work) throw notFound('Story not found');
  if (work.user_id !== userId) throw forbidden();

  const set = { updated_at: new Date() };
  if (input.title !== undefined) {
    const title = trim(input.title, 120);
    if (!title) throw bad('Give it a title');
    set.title = title;
  }
  if (input.blurb !== undefined) set.blurb = trim(input.blurb, 600);
  if (input.cover_url !== undefined) set.cover_url = ourUrl(input.cover_url) ? input.cover_url : null;
  if (input.open_to !== undefined && OPEN_TO.includes(input.open_to)) set.open_to = input.open_to;
  if (input.rtl !== undefined && (work.format === 'comic' || work.format === 'panels')) set.rtl = Boolean(input.rtl);
  if (input.font !== undefined && work.format === 'text') set.font = FONT.test(input.font || '') ? input.font : null;
  if (input.series !== undefined) set.series = cleanSeries(input.series);
  if (input.tags !== undefined) set.tags = cleanTags(input.tags);
  // A book can be opened up for others; once others have written in it, it
  // can't be closed again.
  if (input.mode === 'open') {
    set.mode = 'open';
    set.end_page = null;
  } else if (input.mode === 'solo' && work.mode === 'open') {
    const other = await db.collection('chapters').findOne({ work_id: String(work._id), user_id: { $ne: userId } });
    if (other) throw bad('Others have written in this story, so it stays open');
    set.mode = 'solo';
  }
  if (input.end_page !== undefined && (set.mode || work.mode) === 'solo') set.end_page = cleanEndPage(input.end_page);

  await db.collection('works').updateOne({ _id: work._id }, { $set: set });
  return { message: 'Saved' };
}

// DELETE /works/:workId  (the starter only; takes every chapter with it)
export async function deleteWork(request, env, { workId }, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const work = await db.collection('works').findOne({ _id: oid(workId, 'work id') });
  if (!work) throw notFound('Story not found');
  if (work.user_id !== userId) throw forbidden();

  const id = String(work._id);
  const chapterIds = (await db.collection('chapters').find({ work_id: id }, { projection: { _id: 1 } }).toArray()).map((c) =>
    String(c._id)
  );
  await Promise.all([
    db.collection('works').deleteOne({ _id: work._id }),
    db.collection('chapters').deleteMany({ work_id: id }),
    db.collection('likes').deleteMany({ target_type: 'chapter', target_id: { $in: chapterIds } }),
    db.collection('comments').deleteMany({ target_type: 'chapter', target_id: { $in: chapterIds } }),
  ]);
  return { message: 'Story deleted' };
}

// GET /chapters/:chapterId  — the chapter, its trail back to the start and
// the branches that grow from it.
export async function getChapter(request, env, { chapterId }, getDb) {
  const viewerId = await optionalAuth(request, env);
  const db = await getDb();
  const chapter = await db.collection('chapters').findOne({ _id: oid(chapterId, 'chapter id') });
  if (!chapter) throw notFound('Chapter not found');

  const id = String(chapter._id);
  const [work, ancestors, children] = await Promise.all([
    db.collection('works').findOne({ _id: oid(chapter.work_id, 'work id') }),
    chapter.path?.length
      ? db
          .collection('chapters')
          .find({ _id: { $in: chapter.path.map((p) => oid(p)) } }, { projection: { title: 1, user_id: 1, depth: 1, removed: 1, parent_id: 1, children_count: 1, created_at: 1 } })
          .toArray()
      : [],
    db
      .collection('chapters')
      .find({ parent_id: id }, { projection: { title: 1, user_id: 1, depth: 1, removed: 1, parent_id: 1, children_count: 1, created_at: 1 } })
      .sort({ created_at: 1 })
      .limit(50)
      .toArray(),
  ]);
  if (!work) throw notFound('Story not found');

  const childIds = children.map((c) => String(c._id));
  const [{ names, pics }, likes, comments, liked, childLikes, may] = await Promise.all([
    people(db, [work.user_id, chapter.user_id, ...ancestors.map((a) => a.user_id), ...children.map((c) => c.user_id)]),
    countsFor(db, 'likes', 'chapter', [id]),
    countsFor(db, 'comments', 'chapter', [id]),
    likedSet(db, viewerId, 'chapter', [id]),
    countsFor(db, 'likes', 'chapter', childIds),
    canContinue(db, work, chapter, viewerId),
  ]);

  const trail = ancestors.sort((a, b) => (a.depth || 0) - (b.depth || 0)).map((a) => chapterBrief(a, names, pics));
  // Most-loved branch first; ties keep the order they were written in.
  const branches = children
    .map((c) => ({ ...chapterBrief(c, names, pics), likes: childLikes[String(c._id)] || 0 }))
    .sort((a, b) => b.likes - a.likes);

  return {
    work: { ...workOut(work, names, pics), is_owner: viewerId === work.user_id },
    chapter: {
      ...chapterBrief(chapter, names, pics),
      work_id: chapter.work_id,
      content: chapter.removed ? null : chapter.content || null,
      pages: chapter.removed ? [] : chapter.pages || [],
      panels: chapter.removed ? [] : chapter.panels || [],
      updated_at: pyDate(chapter.updated_at || chapter.created_at),
      likes: likes[id] || 0,
      comments: comments[id] || 0,
      liked: liked.has(id),
      is_author: viewerId === chapter.user_id,
    },
    trail,
    branches,
    can_continue: may,
  };
}

// POST /chapters/:chapterId/continue  { title, content|pages|panels }
export async function continueChapter(request, env, { chapterId }, getDb) {
  const userId = await requireAuth(request, env);
  const input = await readJson(request);
  const db = await getDb();
  const parent = await db.collection('chapters').findOne({ _id: oid(chapterId, 'chapter id') });
  if (!parent) throw notFound('Chapter not found');
  const work = await db.collection('works').findOne({ _id: oid(parent.work_id, 'work id') });
  if (!work) throw notFound('Story not found');
  if (!(await canContinue(db, work, parent, userId))) {
    throw forbidden(work.mode === 'solo' ? 'Only the author writes this book' : 'This story is open to the author’s followers only');
  }

  const body = cleanBody(work.format, input);
  const now = new Date();
  const parentId = String(parent._id);
  const depth = (parent.depth || 0) + 1;
  const { insertedId } = await db.collection('chapters').insertOne({
    work_id: parent.work_id,
    user_id: userId,
    parent_id: parentId,
    path: [...(parent.path || []), parentId],
    depth,
    title: trim(input.title, 120) || `Chapter ${depth + 1}`,
    ...body,
    children_count: 0,
    created_at: now,
    updated_at: now,
  });

  // A parent that already had a next chapter has just grown a new ending.
  const newEnding = (parent.children_count || 0) > 0;
  await Promise.all([
    db.collection('chapters').updateOne({ _id: parent._id }, { $inc: { children_count: 1 } }),
    db.collection('works').updateOne(
      { _id: work._id },
      { $inc: { 'stats.chapters': 1, 'stats.endings': newEnding ? 1 : 0 }, $set: { updated_at: now } }
    ),
    notify(db, {
      user_id: parent.user_id,
      actor_id: userId,
      type: 'continue',
      target_type: 'chapter',
      target_id: String(insertedId),
      preview: trim(input.title, 140) || work.title,
      context: work.title,
      link: `/read/${insertedId}`,
    }),
  ]);

  return { id: String(insertedId) };
}

// PUT /chapters/:chapterId  { title, content|pages|panels }  (its author)
export async function updateChapter(request, env, { chapterId }, getDb) {
  const userId = await requireAuth(request, env);
  const input = await readJson(request);
  const db = await getDb();
  const chapter = await db.collection('chapters').findOne({ _id: oid(chapterId, 'chapter id') });
  if (!chapter || chapter.removed) throw notFound('Chapter not found');
  if (chapter.user_id !== userId) throw forbidden();
  const work = await db.collection('works').findOne({ _id: oid(chapter.work_id, 'work id') });
  if (!work) throw notFound('Story not found');

  const set = { ...cleanBody(work.format, input), updated_at: new Date() };
  if (input.title !== undefined) set.title = trim(input.title, 120) || chapter.title;
  await db.collection('chapters').updateOne({ _id: chapter._id }, { $set: set });
  return { message: 'Saved' };
}

// DELETE /chapters/:chapterId  (its author, or the work's starter)
// A chapter others built on stays as a "removed" stub so their branches still
// have somewhere to hang. The first chapter goes only with the whole work.
export async function deleteChapter(request, env, { chapterId }, getDb) {
  const userId = await requireAuth(request, env);
  const db = await getDb();
  const chapter = await db.collection('chapters').findOne({ _id: oid(chapterId, 'chapter id') });
  if (!chapter) throw notFound('Chapter not found');
  const work = await db.collection('works').findOne({ _id: oid(chapter.work_id, 'work id') });
  if (chapter.user_id !== userId && work?.user_id !== userId) throw forbidden();
  if (!chapter.parent_id) throw bad('This is the first chapter. Delete the whole story instead.');

  const id = String(chapter._id);
  if ((chapter.children_count || 0) > 0) {
    await db
      .collection('chapters')
      .updateOne({ _id: chapter._id }, { $set: { removed: true, updated_at: new Date() }, $unset: { content: '', pages: '', panels: '' } });
    return { message: 'Chapter removed', stub: true };
  }

  const parent = await db.collection('chapters').findOne({ _id: oid(chapter.parent_id) });
  // Removing the only child leaves the parent as the ending: same count.
  const lostEnding = (parent?.children_count || 0) > 1;
  await Promise.all([
    db.collection('chapters').deleteOne({ _id: chapter._id }),
    parent && db.collection('chapters').updateOne({ _id: parent._id }, { $inc: { children_count: -1 } }),
    work &&
      db
        .collection('works')
        .updateOne({ _id: work._id }, { $inc: { 'stats.chapters': -1, 'stats.endings': lostEnding ? -1 : 0 } }),
    db.collection('likes').deleteMany({ target_type: 'chapter', target_id: id }),
    db.collection('comments').deleteMany({ target_type: 'chapter', target_id: id }),
  ]);
  return { message: 'Chapter deleted' };
}
