/* ═══════════════════════════════════════════════════════════════
   Real titles from the live feed on a tilted ember band, the way a
   manga throws a sound effect across a panel. One CSS animation, no
   canvas and no scroll listener; hovering stops it.
   ═══════════════════════════════════════════════════════════════ */

export default function Ticker({ items = [] }) {
  if (items.length === 0) return null;

  // Too few items and the strip has visible gaps; repeat until it is wide
  // enough to cover the screen before the duplicate copy begins.
  const padded = [...items];
  while (padded.length < 10) padded.push(...items);

  return (
    <div className="overflow-hidden py-14" aria-hidden="true">
      <div className="relative -mx-[5%] -rotate-2 bg-accent py-3.5 shadow-[0_0_60px_-0.625rem_rgba(255,107,53,0.6)]">
        {/* Says what the titles are: real posts, right now */}
        <span className="absolute inset-y-0 left-[5%] z-10 flex items-center gap-2 bg-[#16110e] px-5 text-[0.6875rem] font-semibold uppercase tracking-[0.24em] text-accent">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
          Live on Koma →
        </span>
        <div className="marquee-track">
          {/* Rendered twice: the second copy is what makes the loop seamless. */}
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 items-center">
              {padded.map((item, i) => (
                <span key={`${copy}-${i}`} className="flex items-center">
                  <span className="whitespace-nowrap px-6 font-display text-[clamp(1.25rem,2vw,1.75rem)] italic leading-none text-[#16110e]">
                    {item}
                  </span>
                  <span className="text-[0.875rem] text-[#16110e]/60">✦</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
