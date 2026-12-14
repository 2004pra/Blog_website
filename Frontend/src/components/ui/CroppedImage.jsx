import { cropStyle, parseCrop } from '../../lib/crop.js';

// Fills its (positioned, sized) parent with an image, honouring a crop kept
// in the URL (see lib/crop.js). `aspect` is the shape the crop was made in
// (4 for covers). The cropped box covers the parent like object-cover does,
// sized with container units so it works at any height the parent has.
export default function CroppedImage({ src, aspect = 1, alt = '', className = '' }) {
  const { src: clean, crop } = parseCrop(src);
  if (!crop) {
    return <img src={clean} alt={alt} className={`absolute inset-0 h-full w-full object-cover ${className}`} />;
  }
  return (
    <span className={`absolute inset-0 block overflow-hidden [container-type:size] ${className}`}>
      <span
        className="absolute left-1/2 top-1/2 block -translate-x-1/2 -translate-y-1/2 overflow-hidden"
        style={{
          width: `max(100cqw, ${aspect * 100}cqh)`,
          height: `max(100cqh, ${100 / aspect}cqw)`,
        }}
      >
        <img src={clean} alt={alt} style={cropStyle(crop)} />
      </span>
    </span>
  );
}
