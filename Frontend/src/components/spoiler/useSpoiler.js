import { useState } from 'react';
import { useAuth } from '../../auth/context.js';
import { useMyProgress, useSaveProgress } from '../../api/queries.js';

// Posts someone chose to see anyway, for this visit only.
const KEY = 'koma-revealed';
const revealed = new Set(JSON.parse(sessionStorage.getItem(KEY) || '[]'));

export function useProgressFor(series) {
  const { data: progress = [] } = useMyProgress();
  if (!series) return null;
  return progress.find((p) => p.type === series.type && Number(p.mal_id) === Number(series.mal_id)) || null;
}

// Is this post or video hidden behind a spoiler gate for me?
// Open when: it has no tag, it's mine, I'm past that episode/chapter
// (or finished the series), or I chose to see it.
export function useSpoiler(item) {
  const { user } = useAuth();
  const s = item?.spoiler || null;
  const row = useProgressFor(s);
  const save = useSaveProgress();
  const key = item ? `${item.video_url ? 'v' : 'p'}:${item.id}` : '';
  const [shown, setShown] = useState(() => revealed.has(key));

  const mine = Boolean(user?.id && item?.user_id === user.id);
  const seen = Boolean(row && (row.status === 'done' || Number(row.n) >= Number(s?.n)));
  const locked = Boolean(s) && !mine && !seen && !shown;

  return {
    spoiler: s,
    locked,
    progress: row,
    reveal: () => {
      revealed.add(key);
      sessionStorage.setItem(KEY, JSON.stringify([...revealed]));
      setShown(true);
    },
    // "I've seen it": move my progress up to this episode (never down).
    markSeen: user
      ? () =>
          save.mutate({
            type: s.type,
            mal_id: s.mal_id,
            title: s.title,
            image: s.image,
            n: Math.max(Number(row?.n || 0), Number(s.n)),
          })
      : null,
  };
}
