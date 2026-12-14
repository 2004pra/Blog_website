/* The site's playlist, in the order it plays. Paste YouTube or YouTube
   Music links; the id is read out of the link, so any of these work:
     https://music.youtube.com/watch?v=ID&si=…
     https://www.youtube.com/watch?v=ID
     https://youtu.be/ID
   Signed-in readers can add their own songs to these from the player
   card (kept in their browser). */
const LINKS = [
  ['https://youtu.be/z2JvUzJhLus?si=8-txQIHDJAoCT9iR', 'No Way Back (Ultra Slowed) · Harpazz'],
  ['https://music.youtube.com/watch?v=a4KwqItPkL4&si=9gnQE_OCs_tlGDob&drli=1', 'STRICT · Meechie Alexander'],
];

const ID = /^[\w-]{11}$/;

export function youtubeId(link) {
  const text = String(link || '').trim();
  if (ID.test(text)) return text;
  try {
    const url = new URL(text);
    const host = url.hostname.replace(/^(www|m|music)\./, '');
    let id = null;
    if (host === 'youtu.be') id = url.pathname.slice(1);
    else if (host === 'youtube.com') {
      id = url.searchParams.get('v') || url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/)?.[1];
    }
    return id && ID.test(id) ? id : null;
  } catch {
    return null;
  }
}

export const TRACKS = LINKS.map(([link, title]) => ({ id: youtubeId(link), title })).filter((t) => t.id);
