import { useRef } from 'react';
import { AREAS, LAYOUTS } from '../../lib/story.js';

/* One page of a panel comic: a grid of cells (picture, GIF or colour) with
   speech bubbles on top. Sizes are in container units, so the same page
   draws right in a thumbnail, the composer and the book.

   In the composer (`editable`), cells and bubbles can be selected and
   bubbles dragged; positions are percentages of their cell. */

const TAIL_POS = {
  bl: 'left-[18%] top-full -translate-y-1/2',
  br: 'right-[18%] top-full -translate-y-1/2',
  tl: 'left-[18%] top-0 -translate-y-1/2',
  tr: 'right-[18%] top-0 -translate-y-1/2',
};

function Bubble({ b, selected, onPointerDown }) {
  const look = {
    speech: 'rounded-[1.2em] border-[0.25cqw] border-black bg-white text-black',
    thought: 'rounded-[50%] border-[0.25cqw] border-dashed border-black bg-white text-black italic',
    shout: 'rounded-[0.3em] border-[0.4cqw] border-black bg-[#ffe14d] text-black uppercase -rotate-2',
    caption: 'rounded-[0.15em] border-[0.25cqw] border-black bg-[#fff6d6] text-black',
  }[b.style];
  return (
    <div
      onPointerDown={onPointerDown}
      className={`absolute px-[0.9em] py-[0.55em] text-center leading-[1.2] ${look} ${selected ? 'outline outline-2 outline-offset-2 outline-accent' : ''} ${
        onPointerDown ? 'cursor-grab touch-none select-none active:cursor-grabbing' : ''
      }`}
      style={{
        left: `${b.x}%`,
        top: `${b.y}%`,
        width: `${b.w}%`,
        fontSize: '3.1cqw',
        fontFamily: b.style === 'shout' ? "'Bangers', Impact, sans-serif" : "'Space Grotesk', system-ui, sans-serif",
        fontWeight: b.style === 'shout' ? 400 : 600,
        letterSpacing: b.style === 'shout' ? '0.04em' : undefined,
      }}
    >
      {b.text}
      {b.style !== 'caption' && b.tail !== 'none' && (
        <span
          aria-hidden="true"
          className={`absolute h-[0.9em] w-[0.9em] rotate-45 border-black ${b.style === 'shout' ? 'bg-[#ffe14d]' : 'bg-white'} ${TAIL_POS[b.tail]} ${
            b.tail.startsWith('b') ? 'border-b-[0.25cqw] border-r-[0.25cqw]' : 'border-l-[0.25cqw] border-t-[0.25cqw]'
          } ${b.style === 'thought' ? 'rounded-full border-dashed' : ''}`}
        />
      )}
    </div>
  );
}

export default function PanelPage({ page, editable = false, selected = null, onSelect, onMoveBubble, className = '' }) {
  const cellRefs = useRef([]);
  const layout = LAYOUTS[page.layout] || LAYOUTS[1];

  const startDrag = (e, index) => {
    e.stopPropagation();
    onSelect?.({ bubble: index });
    const b = page.bubbles[index];
    const cell = cellRefs.current[b.cell]?.getBoundingClientRect();
    if (!cell) return;
    const start = { x: e.clientX, y: e.clientY, bx: b.x, by: b.y };
    const move = (ev) => {
      const x = start.bx + ((ev.clientX - start.x) / cell.width) * 100;
      const y = start.by + ((ev.clientY - start.y) / cell.height) * 100;
      onMoveBubble?.(index, { x: Math.min(95, Math.max(-5, x)), y: Math.min(95, Math.max(-5, y)) });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <div className={`@container relative aspect-[2/3] w-full bg-white ${className}`}>
      <div className="absolute inset-[3%] grid gap-[2.2%]" style={layout.grid}>
        {page.cells.slice(0, layout.cells).map((cell, i) => (
          <div
            key={i}
            ref={(el) => {
              cellRefs.current[i] = el;
            }}
            onClick={editable ? () => onSelect?.({ cell: i }) : undefined}
            className={`relative overflow-visible border-[0.45cqw] border-black ${editable ? 'cursor-pointer' : ''} ${
              editable && selected?.cell === i ? 'outline outline-2 outline-offset-2 outline-accent' : ''
            }`}
            style={{ gridArea: AREAS[i], background: cell.bg || '#f4efe6' }}
          >
            {cell.media && (
              <img src={cell.media} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
            )}
            {editable && !cell.media && (
              <span className="absolute inset-0 flex items-center justify-center text-[3cqw] font-semibold text-black/35">Tap to fill</span>
            )}
            {page.bubbles.map((b, bi) =>
              b.cell === i ? (
                <Bubble
                  key={bi}
                  b={b}
                  selected={editable && selected?.bubble === bi}
                  onPointerDown={editable ? (e) => startDrag(e, bi) : undefined}
                />
              ) : null
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
