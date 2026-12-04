import { useState } from 'react';
import { toast } from 'sonner';
import { uploadToCloudinary } from '../api/client.js';

const MAX_MB = 8;

// Upload one image to Cloudinary and hand back the URL. The hook owns the
// upload state; the PickButton that pairs with it owns the hidden file input,
// so no ref is ever read while rendering.
export function useImagePick(onDone) {
  const [busy, setBusy] = useState(false);

  const run = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Pick an image file');
    if (file.size > MAX_MB * 1024 * 1024) return toast.error(`Images must be under ${MAX_MB} MB`);
    try {
      setBusy(true);
      onDone(await uploadToCloudinary(file, 'image'));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return { busy, run };
}
