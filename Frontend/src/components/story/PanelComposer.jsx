import { useRef, useState } from 'react';
import { ImagePlus, Loader2, MessageCircle, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { uploadMedia } from '../../api/client.js';
import { BUBBLE_STYLES, LAYOUTS, blankPage, newPanels } from '../../lib/story.js';
import { GifGrid } from '../profile/MediaPicker.jsx';
import Modal from '../ui/Modal.jsx';
import PanelPage from './PanelPage.jsx';

/* Panel comics for people who don't draw: pick a layout, fill each cell
   with a picture, a GIF or a colour, then add speech bubbles and drag
   them into place. `panels` is the list of pages (see PIVOT.md). */

const SWATCHES = ['#f4efe6', '#ffffff', '#111111', '#ffe14d', '#ff6b35', '#7cc6fe', '#b8f2b0', '#d4b5ff'];


function LayoutIcon({ id }) {
  return (
    <span className="grid h-9 w-6 gap-[2px] rounded-[2px] bg-line p-[2px]" style={LAYOUTS[id].grid}>
      {Array.from({ length: LAYOUTS[id].cells }, (_, i) => (
        <span key={i} className="rounded-[1px] bg-soft/70" style={{ gridArea: 'abcdef'[i] }} />
      ))}
    </span>
  );
}

export default function PanelComposer({ panels, onChange }) {
  const [at, setAt] = useState(0);
  const [sel, setSel] = useState(null); // { cell } | { bubble }
  const [gifOpen, setGifOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const index = Math.min(at, panels.length - 1);
  const page = panels[index];
  const setPage = (next) => onChange(panels.map((p, i) => (i === index ? next : p)));

  const setLayout = (layout) => {
    const n = LAYOUTS[layout].cells;
    const cells = Array.from({ length: n }, (_, i) => page.cells[i] || { media: null, bg: '#f4efe6' });
    setPage({ ...page, layout, cells, bubbles: page.bubbles.map((b) => ({ ...b, cell: Math.min(b.cell, n - 1) })) });
    setSel(null);
  };
  const setCell = (i, patch) => setPage({ ...page, cells: page.cells.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const setBubble = (i, patch) => setPage({ ...page, bubbles: page.bubbles.map((b, j) => (j === i ? { ...b, ...patch } : b)) });

  const addBubble = () => {
    const cell = sel?.cell ?? 0;
    const bubbles = [...page.bubbles, { cell, x: 8, y: 8, w: 45, text: 'Say something…', style: 'speech', tail: 'bl' }];
    setPage({ ...page, bubbles });
    setSel({ bubble: bubbles.length - 1 });
  };

  const addPage = () => {
    onChange([...panels, blankPage(page.layout)]);
    setAt(panels.length);
    setSel(null);
  };
  const removePage = () => {
    if (panels.length === 1) return onChange(newPanels());
    onChange(panels.filter((_, i) => i !== index));
    setAt(Math.max(0, index - 1));
    setSel(null);
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || sel?.cell === undefined) return;
    setUploading(true);
    try {
      setCell(sel.cell, { media: await uploadMedia(file, 'image') });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const bubble = sel?.bubble !== undefined ? page.bubbles[sel.bubble] : null;
  const cell = sel?.cell !== undefined ? page.cells[sel.cell] : null;

  return (
    <div>
      {/* Pages strip */}
      <div className="mb-4 flex items-center gap-2 overflow-x-auto pb-1">
        {panels.map((p, i) => (
          <button
            key={i}
            type="button"
            onClick={() => {
              setAt(i);
              setSel(null);
            }}
            className={`w-14 shrink-0 overflow-hidden rounded border-2 ${i === index ? 'border-accent' : 'border-line'}`}
            aria-label={`Page ${i + 1}`}
          >
            <PanelPage page={p} />
          </button>
        ))}
        <button
          type="button"
          onClick={addPage}
          className="flex h-[5.25rem] w-14 shrink-0 items-center justify-center rounded border-2 border-dashed border-line-strong text-subtle hover:border-accent hover:text-accent"
          aria-label="Add page"
        >
          <Plus size={18} />
        </button>
      </div>

      <div className="grid gap-6 md:grid-cols-[minmax(0,26rem)_1fr]">
        <div className="mx-auto w-full max-w-[26rem] overflow-hidden rounded-md shadow-lg">
          <PanelPage
            page={page}
            editable
            selected={sel}
            onSelect={setSel}
            onMoveBubble={(i, pos) => setBubble(i, pos)}
          />
        </div>

        <div className="space-y-5">
          <section>
            <h4 className="mb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.2em] text-subtle">Layout</h4>
            <div className="flex flex-wrap gap-1.5">
              {Object.keys(LAYOUTS).map((id) => (
                <button
                  key={id}
                  type="button"
                  title={LAYOUTS[id].label}
                  onClick={() => setLayout(id)}
                  className={`rounded-md border p-1.5 ${page.layout === id ? 'border-accent bg-accent/10' : 'border-line hover:bg-hover'}`}
                >
                  <LayoutIcon id={id} />
                </button>
              ))}
            </div>
          </section>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={addBubble} className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-2 text-[0.8125rem] font-semibold text-on-accent">
              <MessageCircle size={15} /> Add bubble
            </button>
            <button type="button" onClick={removePage} className="flex items-center gap-1.5 rounded-md border border-line px-3 py-2 text-[0.8125rem] text-muted hover:text-love">
              <Trash2 size={14} /> Remove page
            </button>
          </div>

          {!sel && <p className="text-[0.875rem] text-muted">Tap a panel to fill it, or a bubble to edit it. Drag bubbles to move them.</p>}

          {cell && (
            <section className="space-y-3 rounded-lg border border-line p-4">
              <h4 className="text-[0.8125rem] font-semibold">Panel {sel.cell + 1}</h4>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="flex items-center gap-1.5 rounded-md border border-line px-3 py-2 text-[0.8125rem] hover:bg-hover"
                >
                  {uploading ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />} Picture
                </button>
                <button type="button" onClick={() => setGifOpen(true)} className="rounded-md border border-line px-3 py-2 text-[0.8125rem] font-bold hover:bg-hover">
                  GIF
                </button>
                {cell.media && (
                  <button type="button" onClick={() => setCell(sel.cell, { media: null })} className="flex items-center gap-1 rounded-md px-2 py-2 text-[0.8125rem] text-muted hover:text-love">
                    <X size={14} /> Clear
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Colour ${c}`}
                    onClick={() => setCell(sel.cell, { bg: c })}
                    className={`h-7 w-7 rounded-full border-2 ${cell.bg === c ? 'border-accent' : 'border-line'}`}
                    style={{ background: c }}
                  />
                ))}
              </div>
            </section>
          )}

          {bubble && (
            <section className="space-y-3 rounded-lg border border-line p-4">
              <h4 className="text-[0.8125rem] font-semibold">Bubble</h4>
              <textarea
                value={bubble.text}
                onChange={(e) => setBubble(sel.bubble, { text: e.target.value })}
                rows={3}
                maxLength={400}
                className="block w-full resize-none rounded-md border border-line bg-bg px-3 py-2 text-[0.9375rem] focus:border-accent focus:outline-none"
              />
              <div className="flex flex-wrap gap-1.5">
                {BUBBLE_STYLES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setBubble(sel.bubble, { style: s })}
                    className={`rounded-md border px-2.5 py-1.5 text-[0.8125rem] capitalize ${bubble.style === s ? 'border-accent bg-accent/10 text-accent' : 'border-line'}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              {bubble.style !== 'caption' && (
                <div className="flex flex-wrap items-center gap-1.5 text-[0.8125rem]">
                  <span className="text-muted">Tail</span>
                  {[
                    ['bl', '↙'],
                    ['br', '↘'],
                    ['tl', '↖'],
                    ['tr', '↗'],
                    ['none', '—'],
                  ].map(([t, icon]) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setBubble(sel.bubble, { tail: t })}
                      className={`h-8 w-8 rounded-md border ${bubble.tail === t ? 'border-accent bg-accent/10' : 'border-line'}`}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
              )}
              <label className="flex items-center gap-3 text-[0.8125rem] text-muted">
                Width
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={bubble.w}
                  onChange={(e) => setBubble(sel.bubble, { w: Number(e.target.value) })}
                  className="flex-1 accent-[var(--color-accent)]"
                />
              </label>
              <label className="flex items-center gap-3 text-[0.8125rem] text-muted">
                In panel
                <select
                  value={bubble.cell}
                  onChange={(e) => setBubble(sel.bubble, { cell: Number(e.target.value), x: 8, y: 8 })}
                  className="rounded-md border border-line bg-bg px-2 py-1"
                >
                  {page.cells.map((_, i) => (
                    <option key={i} value={i}>
                      {i + 1}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => {
                  setPage({ ...page, bubbles: page.bubbles.filter((_, j) => j !== sel.bubble) });
                  setSel(null);
                }}
                className="flex items-center gap-1.5 text-[0.8125rem] text-muted hover:text-love"
              >
                <Trash2 size={14} /> Delete bubble
              </button>
            </section>
          )}
        </div>
      </div>

      <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
      <Modal open={gifOpen} onClose={() => setGifOpen(false)} title="Fill with a GIF" className="sm:max-w-xl">
        <div className="max-h-[70dvh] overflow-y-auto p-5">
          <GifGrid
            onPick={(g) => {
              setGifOpen(false);
              if (sel?.cell !== undefined) setCell(sel.cell, { media: g.url });
            }}
          />
        </div>
      </Modal>
    </div>
  );
}
