// Crops that travel with the image URL.
//
// A still photo is cropped for real before upload. An animated GIF can't be
// (re-encoding every frame in the browser is slow and heavy), so it is
// stored whole and the chosen frame rides along in the URL fragment:
//   https://…/media/i/<user>/<id>.gif#crop=x,y,w,h
// x, y, w, h are fractions of the image (0–1). The browser never sends a
// fragment to the server, so anything that ignores it still shows the GIF,
// just uncropped.

export function parseCrop(src = '') {
  const i = src.indexOf('#crop=');
  if (i < 0) return { src, crop: null };
  const parts = src
    .slice(i + 6)
    .split(',')
    .map(Number);
  const ok = parts.length === 4 && parts.every((n) => Number.isFinite(n) && n >= 0 && n <= 1) && parts[2] > 0 && parts[3] > 0;
  return { src: src.slice(0, i), crop: ok ? { x: parts[0], y: parts[1], w: parts[2], h: parts[3] } : null };
}

export function withCrop(url, crop) {
  if (!crop) return url;
  const f = (n) => Number(n.toFixed(4));
  return `${url}#crop=${f(crop.x)},${f(crop.y)},${f(crop.w)},${f(crop.h)}`;
}

// Styles that place an image so its crop exactly fills a box of the crop's
// own shape (percentages of that box, so it scales with it).
export function cropStyle(crop) {
  return {
    position: 'absolute',
    maxWidth: 'none',
    width: `${100 / crop.w}%`,
    height: `${100 / crop.h}%`,
    left: `${(-crop.x / crop.w) * 100}%`,
    top: `${(-crop.y / crop.h) * 100}%`,
  };
}
