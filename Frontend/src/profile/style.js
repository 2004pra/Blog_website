/* How a profile is dressed. The same lists are checked by the Worker
   (Backend-node/src/routes/profile.js, cleanStyle), so a value that is
   not here never reaches a page. */

export const ACCENTS = {
  ember: { label: 'Ember', hex: '#ff6b35' },
  ink: { label: 'Ink blue', hex: '#8fb0e6' },
  sakura: { label: 'Sakura', hex: '#ff8fb1' },
  jade: { label: 'Jade', hex: '#4fc79a' },
  gold: { label: 'Gold leaf', hex: '#e8b04b' },
  violet: { label: 'Violet', hex: '#a18cf0' },
};

export const FRAMES = {
  clean: { label: 'Clean', hint: 'A hairline, nothing more' },
  ink: { label: 'Inked', hint: 'Heavy line with a hard shadow' },
  double: { label: 'Double', hint: 'Two thin lines, like a printed page' },
};

export const LAYOUTS = {
  panels: { label: 'Manga page', hint: 'Panels of different sizes' },
  list: { label: 'List', hint: 'One under the other' },
};

export const DEFAULT_STYLE = { accent: 'ember', frame: 'clean', layout: 'panels', pinned: null, song: null };

export function readStyle(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  return {
    accent: ACCENTS[s.accent] ? s.accent : DEFAULT_STYLE.accent,
    frame: FRAMES[s.frame] ? s.frame : DEFAULT_STYLE.frame,
    layout: LAYOUTS[s.layout] ? s.layout : DEFAULT_STYLE.layout,
    pinned: typeof s.pinned === 'string' ? s.pinned : null,
    song: typeof s.song === 'string' && /^[\w-]{11}$/.test(s.song) ? s.song : null,
  };
}

export const accentHex = (style) => ACCENTS[style.accent]?.hex || ACCENTS.ember.hex;
