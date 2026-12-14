import { cn } from '../../lib/format.js';

// A community tag. Tags are owner-authored free text, so the colour is derived
// from the label rather than stored — the same tag always looks the same, and
// two tags in one community rarely collide.
const SHADES = [
  'border-ember/35 bg-ember/12 text-peach',
  'border-amber/35 bg-amber/12 text-amber',
  'border-love/30 bg-love/12 text-love',
  'border-online/30 bg-online/12 text-online',
  'border-brand/35 bg-brand/12 text-[#9cc5ff]',
];

function shadeFor(label = '') {
  let sum = 0;
  for (let i = 0; i < label.length; i += 1) sum += label.charCodeAt(i);
  return SHADES[sum % SHADES.length];
}

export default function TagChip({ label, className = '', muted = false }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-[0.1875rem] text-[0.7188rem] font-semibold',
        muted ? 'border-line-strong bg-elevated text-muted' : shadeFor(label),
        className
      )}
    >
      {label}
    </span>
  );
}
