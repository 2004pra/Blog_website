import { useEffect, useRef, useState } from 'react';

const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

// Load Google's script once, no matter how many buttons ask for it.
let scriptPromise = null;
function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      tag.src = SCRIPT_SRC;
      tag.async = true;
      tag.defer = true;
      tag.onload = resolve;
      tag.onerror = () => {
        scriptPromise = null;
        reject(new Error('Could not reach Google. Check your connection and try again.'));
      };
      document.head.appendChild(tag);
    });
  }
  return scriptPromise;
}

// Renders Google's own button — their branding rules require it, and it keeps
// the sign-in popup trusted-looking. `onCredential` gets the ID token.
export default function GoogleButton({ onCredential, onError }) {
  const holder = useRef(null);
  const callbackRef = useRef(onCredential);
  const [failed, setFailed] = useState('');

  // Keep the latest callback without re-initialising Google on every render.
  callbackRef.current = onCredential;

  useEffect(() => {
    if (!CLIENT_ID) {
      setFailed('Google sign-in is not configured yet (VITE_GOOGLE_CLIENT_ID is missing).');
      return undefined;
    }

    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        if (cancelled || !holder.current) return;
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (response) => callbackRef.current?.(response.credential),
        });
        window.google.accounts.id.renderButton(holder.current, {
          type: 'standard',
          theme: 'filled_black',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          logo_alignment: 'left',
          width: 320,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setFailed(err.message);
        onError?.(err);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (failed) {
    return (
      <p className="rounded-md border border-love/30 bg-love/10 px-4 py-3 text-sm text-love" role="alert">
        {failed}
      </p>
    );
  }

  // min-height reserves the button's space so the layout doesn't jump.
  // Google's button is an iframe with a light page inside. On our dark
  // page the browser paints an opaque white box behind any iframe whose
  // colour scheme differs from its parent's (it shows on hover), so the
  // iframe is told it is light too, and stays see-through.
  return <div ref={holder} className="flex min-h-[2.75rem] justify-center [&_iframe]:[color-scheme:light]" />;
}
