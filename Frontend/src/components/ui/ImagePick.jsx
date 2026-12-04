import { useRef } from 'react';
import { ImagePlus, Loader2 } from 'lucide-react';

// Pairs with the useImagePick hook in lib/useImagePick.js: the hook uploads,
// this owns the hidden input.
export default function PickButton({ picker, label }) {
  const inputRef = useRef(null);

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={picker.busy}
        className="pill disabled:opacity-50"
      >
        {picker.busy ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
        {label}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          picker.run(file);
        }}
      />
    </>
  );
}
