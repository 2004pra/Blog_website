/* The site's playlist. Paste YouTube or YouTube Music links here, one
   per line, in the order they should play. The id is read out of the
   link, so any of these work:
     https://music.youtube.com/watch?v=ID&si=…
     https://www.youtube.com/watch?v=ID
     https://youtu.be/ID */
const LINKS = [
  'https://music.youtube.com/watch?v=a4KwqItPkL4&si=9gnQE_OCs_tlGDob&drli=1', // STRICT, Meechie Alexander
  'https://youtu.be/z2JvUzJhLus?si=8-txQIHDJAoCT9iR', // No Way Back (Ultra Slowed), Harpazz
];

export function youtubeId(link) {
  try {
    const url = new URL(link);
    if (url.hostname === 'youtu.be') return url.pathname.slice(1);
    return url.searchParams.get('v');
  } catch {
    return null;
  }
}

export const TRACKS = LINKS.map(youtubeId).filter(Boolean);
