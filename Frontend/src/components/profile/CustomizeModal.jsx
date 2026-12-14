import { useState } from 'react';
import { Check, Loader2, Music2, Play } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import { ACCENTS, FRAMES, LAYOUTS, accentHex } from '../../profile/style.js';
import { youtubeId } from '../../music/tracks.js';
import { useMusic } from '../../music/context.js';

const label = 'text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-subtle';

/* Dressing your own profile. Every change shows on the page behind the
   sheet straight away (through `onChange`); nothing is kept until Save. */
export default function CustomizeModal({ open, onClose, draft, onChange, bio, onBio, posts, onSave, saving }) {
  const music = useMusic();
  const [songText, setSongText] = useState(draft.song ? `https://youtu.be/${draft.song}` : '');
  const set = (patch) => onChange({ ...draft, ...patch });

  const typedSong = songText.trim() ? youtubeId(songText.trim()) : null;
  const songOk = !songText.trim() || /^[\w-]{11}$/.test(typedSong || '');

  const onSong = (text) => {
    setSongText(text);
    const id = text.trim() ? youtubeId(text.trim()) : null;
    if (!text.trim()) set({ song: null });
    else if (id && /^[\w-]{11}$/.test(id)) set({ song: id });
  };

  return (
    <Modal open={open} onClose={onClose} title="Customize profile" className="sm:!max-w-lg">
      {/* The sheet is portalled out of the profile, so it carries the
          accent itself. */}
      <div style={{ '--pa': accentHex(draft) }}>
      <div className="space-y-7 px-5 py-5">
        {/* Bio */}
        <section>
          <p className={label}>Tagline</p>
          <textarea
            value={bio}
            onChange={(e) => onBio(e.target.value.slice(0, 200))}
            rows={2}
            placeholder="One line about you. It sits under your name like a volume's subtitle."
            className="mt-2.5 w-full resize-none rounded-md border border-line bg-elevated px-3 py-2.5 font-display text-[1.125rem] leading-snug placeholder:font-sans placeholder:text-[0.8125rem] placeholder:text-subtle focus:border-[var(--pa)] focus:outline-none"
          />
          <p className="mt-1 text-right text-[0.6875rem] text-subtle">{bio.length}/200</p>
        </section>

        {/* Accent */}
        <section>
          <p className={label}>Colour</p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {Object.entries(ACCENTS).map(([id, a]) => (
              <button
                key={id}
                type="button"
                onClick={() => set({ accent: id })}
                aria-label={a.label}
                aria-pressed={draft.accent === id}
                title={a.label}
                className={`flex h-10 w-10 items-center justify-center rounded-full ring-offset-2 ring-offset-[var(--c-surface)] transition-transform hover:scale-110 ${
                  draft.accent === id ? 'ring-2 ring-text' : ''
                }`}
                style={{ background: a.hex }}
              >
                {draft.accent === id && <Check size={16} className="text-[#140b06]" />}
              </button>
            ))}
          </div>
        </section>

        {/* Frame */}
        <section>
          <p className={label}>Panel frame</p>
          <div className="mt-3 grid grid-cols-3 gap-3">
            {Object.entries(FRAMES).map(([id, f]) => (
              <button
                key={id}
                type="button"
                onClick={() => set({ frame: id })}
                aria-pressed={draft.frame === id}
                className={`pf-frame-${id} rounded-md p-2 text-left transition-colors ${
                  draft.frame === id ? 'bg-[var(--pa)]/12' : 'hover:bg-hover'
                }`}
              >
                <span className="pf-panel block h-14 w-full" />
                <span className={`mt-2.5 block text-[0.8125rem] font-semibold ${draft.frame === id ? 'text-[var(--pa)]' : ''}`}>
                  {f.label}
                </span>
                <span className="block text-[0.6875rem] leading-snug text-subtle">{f.hint}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Layout */}
        <section>
          <p className={label}>Stories show as</p>
          <div className="mt-3 grid grid-cols-2 gap-2 rounded-md border border-line p-1">
            {Object.entries(LAYOUTS).map(([id, l]) => (
              <button
                key={id}
                type="button"
                onClick={() => set({ layout: id })}
                aria-pressed={draft.layout === id}
                className={`rounded px-3 py-2 text-left transition-colors ${
                  draft.layout === id ? 'bg-[var(--pa)] text-[#140b06]' : 'text-soft hover:bg-hover'
                }`}
              >
                <span className="block text-[0.8125rem] font-semibold">{l.label}</span>
                <span className={`block text-[0.6875rem] ${draft.layout === id ? 'opacity-75' : 'text-subtle'}`}>{l.hint}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Pinned */}
        <section>
          <p className={label}>Pinned panel</p>
          <select
            value={draft.pinned || ''}
            onChange={(e) => set({ pinned: e.target.value || null })}
            className="mt-2.5 h-11 w-full rounded-md border border-line bg-elevated px-3 text-[0.875rem] focus:border-[var(--pa)] focus:outline-none"
          >
            <option value="">Nothing pinned</option>
            {posts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-[0.75rem] text-subtle">Your best story, first thing anyone sees.</p>
        </section>

        {/* Song */}
        <section>
          <p className={label}>Theme song</p>
          <div className="mt-2.5 flex gap-2">
            <div className="relative flex-1">
              <Music2 size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
              <input
                value={songText}
                onChange={(e) => onSong(e.target.value)}
                placeholder="Paste a YouTube link"
                className={`h-11 w-full rounded-md border bg-elevated pl-9 pr-3 text-[0.875rem] focus:outline-none ${
                  songOk ? 'border-line focus:border-[var(--pa)]' : 'border-love'
                }`}
              />
            </div>
            <button
              type="button"
              data-music
              disabled={!draft.song}
              onClick={() => music?.playSong(draft.song)}
              aria-label="Play theme song"
              className="flex h-11 w-11 items-center justify-center rounded-md border border-line text-soft transition-colors hover:text-[var(--pa)] disabled:opacity-40"
            >
              <Play size={16} />
            </button>
          </div>
          <p className={`mt-1.5 text-[0.75rem] ${songOk ? 'text-subtle' : 'text-love'}`}>
            {songOk ? 'Plays for whoever opens your profile.' : 'That doesn’t look like a YouTube link.'}
          </p>
        </section>
      </div>

      <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-line bg-surface px-5 py-3.5">
        <button type="button" onClick={onClose} className="h-10 rounded-md px-4 text-[0.875rem] font-semibold text-muted hover:text-text">
          Cancel
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={saving || !songOk}
          className="flex h-10 items-center gap-2 rounded-md bg-[var(--pa)] px-5 text-[0.875rem] font-semibold text-[#140b06] transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {saving && <Loader2 size={15} className="animate-spin" />} Save
        </button>
      </div>
      </div>
    </Modal>
  );
}
