import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, RotateCcw } from 'lucide-react';

/* ═══════════════════════════════════════════════════════════════
   Crop a photo or GIF into a profile photo (a circle)
   or a cover (4:1). Drag to move it, slider / wheel / pinch-free
   buttons to zoom. Everything outside the frame is dimmed.
   onApply gets the crop as fractions of the image: { x, y, w, h }.
   ═══════════════════════════════════════════════════════════════ */

const MAX_ZOOM = 4;

const SHAPES = {
  avatar: { aspect: 1, width: 300, pad: 44 },
  banner: { aspect: 4, width: 560, pad: 40 },
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export default function ImageCropper({ src, shape = 'avatar', busy = false, applyLabel = 'Apply', onCancel, onApply }) {
  const conf = SHAPES[shape];
  const host = useRef(null);
  const drag = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [natural, setNatural] = useState(null); // { w, h }
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 }); // image centre vs frame centre, px
  const [hostWidth, setHostWidth] = useState(conf.width + conf.pad * 2);

  // Fit the frame to the dialog on narrow screens.
  useEffect(() => {
    const el = host.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => setHostWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pad = Math.min(conf.pad, hostWidth * 0.08);
  const FW = Math.max(120, Math.min(conf.width, hostWidth - pad * 2));
  const FH = FW / conf.aspect;
  const SW = FW + pad * 2;
  const SH = FH + pad * 2 + (shape === 'banner' ? 40 : 0);
  const fx = (SW - FW) / 2;
  const fy = (SH - FH) / 2;

  const base = natural ? Math.max(FW / natural.w, FH / natural.h) : 1;
  const dw = natural ? natural.w * base * zoom : FW;
  const dh = natural ? natural.h * base * zoom : FH;

  const fit = (o, z) => {
    if (!natural) return o;
    const w = natural.w * base * z;
    const h = natural.h * base * z;
    return { x: clamp(o.x, -(w - FW) / 2, (w - FW) / 2), y: clamp(o.y, -(h - FH) / 2, (h - FH) / 2) };
  };

  const setZoomTo = (z) => {
    const next = clamp(z, 1, MAX_ZOOM);
    setZoom(next);
    setOffset((o) => fit(o, next));
  };

  const onPointerDown = (e) => {
    if (busy) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, start: offset };
    setDragging(true);
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    setOffset(fit({ x: d.start.x + e.clientX - d.x, y: d.start.y + e.clientY - d.y }, zoom));
  };
  const onPointerUp = () => {
    drag.current = null;
    setDragging(false);
  };

  // Wheel zoom without scrolling the dialog (needs a non-passive listener;
  // re-attached each render so it always sees the current zoom).
  useEffect(() => {
    const el = host.current?.querySelector('[data-stage]');
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      setZoomTo(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  const left = fx + FW / 2 + offset.x - dw / 2;
  const top = fy + FH / 2 + offset.y - dh / 2;

  const apply = () => {
    if (!natural) return;
    onApply({
      x: clamp((fx - left) / dw, 0, 1),
      y: clamp((fy - top) / dh, 0, 1),
      w: clamp(FW / dw, 0, 1),
      h: clamp(FH / dh, 0, 1),
    });
  };

  // The dimmed surround with a frame-shaped hole: a circle for photos.
  const r = FW / 2;
  const hole =
    shape === 'avatar'
      ? `M${fx} ${fy + r}a${r} ${r} 0 1 0 ${FW} 0a${r} ${r} 0 1 0 ${-FW} 0Z`
      : `M${fx} ${fy}H${fx + FW}V${fy + FH}H${fx}Z`;

  return (
    <div ref={host} className="w-full">
      <div
        data-stage
        className="relative mx-auto touch-none select-none overflow-hidden rounded-md bg-[#0c0a09]"
        style={{ width: SW, height: SH, cursor: busy ? 'default' : dragging ? 'grabbing' : 'grab' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <img
          src={src}
          alt=""
          draggable={false}
          onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          className="pointer-events-none absolute max-w-none"
          style={{ left, top, width: dw, height: dh, opacity: natural ? 1 : 0 }}
        />
        <svg className="pointer-events-none absolute inset-0" width={SW} height={SH} aria-hidden="true">
          <path d={`M0 0H${SW}V${SH}H0Z ${hole}`} fill="rgba(12,10,9,0.72)" fillRule="evenodd" />
          <path d={hole} fill="none" stroke="var(--pa, var(--color-accent))" strokeWidth="2" />
          {/* Thirds, to line up a face or a horizon */}
          {[1, 2].map((i) => (
            <g key={i} stroke="rgba(255,255,255,0.18)" strokeWidth="1">
              <line x1={fx + (FW * i) / 3} y1={fy} x2={fx + (FW * i) / 3} y2={fy + FH} />
              <line x1={fx} y1={fy + (FH * i) / 3} x2={fx + FW} y2={fy + (FH * i) / 3} />
            </g>
          ))}
        </svg>
        {!natural && <span className="absolute inset-0 flex items-center justify-center text-sm text-muted">Loading…</span>}
      </div>

      <div className="mx-auto mt-5 flex max-w-[26.25rem] items-center gap-3 px-2">
        <ImageIcon size={14} className="shrink-0 text-subtle" />
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          disabled={busy}
          onChange={(e) => setZoomTo(Number(e.target.value))}
          aria-label="Zoom"
          className="h-1.5 flex-1 cursor-pointer accent-[var(--pa,var(--color-accent))]"
        />
        <ImageIcon size={22} className="shrink-0 text-subtle" />
      </div>

      <div className="mt-6 flex items-center gap-2 border-t border-line pt-4">
        <button
          type="button"
          onClick={() => {
            setZoom(1);
            setOffset({ x: 0, y: 0 });
          }}
          disabled={busy}
          className="flex items-center gap-1.5 rounded-md px-3 py-2 text-[0.8438rem] font-semibold text-muted transition-colors hover:text-text disabled:opacity-40"
        >
          <RotateCcw size={14} /> Reset
        </button>
        <span className="flex-1" />
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="rounded-md px-4 py-2 text-[0.875rem] font-semibold text-soft transition-colors hover:bg-hover disabled:opacity-40"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={apply}
          disabled={busy || !natural}
          className="rounded-md border-2 border-text/80 bg-[var(--pa,var(--color-accent))] px-5 py-2 text-[0.875rem] font-semibold text-[#0c0a09] shadow-[0.1875rem_3px_0_var(--c-text,#fff)] transition-transform active:translate-x-[0.125rem] active:translate-y-[0.125rem] active:shadow-none disabled:opacity-50"
        >
          {busy ? 'Saving…' : applyLabel}
        </button>
      </div>
    </div>
  );
}
