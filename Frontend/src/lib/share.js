import { toast } from 'sonner';

// Uses the phone's native share sheet when available, otherwise copies the link.
export async function shareLink(path, title = 'Koma') {
  const url = `${window.location.origin}${path}`;
  try {
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ title, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    toast.success('Link copied');
  } catch (error) {
    if (error?.name !== 'AbortError') toast.error('Couldn’t copy the link');
  }
}
