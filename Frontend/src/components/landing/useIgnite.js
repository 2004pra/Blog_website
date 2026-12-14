import { useEffect, useRef, useState } from 'react';

/* True while the element is lit. It catches when it reaches the band
   the fireball travels through (55% down the screen), and goes dark
   again only once it has left the screen entirely, so it plays again
   on the next visit without flickering on small scrolls. */
export function useIgnite() {
  const ref = useRef(null);
  const [lit, setLit] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const band = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setLit(true);
      },
      { rootMargin: '0px 0px -45% 0px' }
    );
    const screen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) setLit(false);
    });
    band.observe(el);
    screen.observe(el);
    return () => {
      band.disconnect();
      screen.disconnect();
    };
  }, []);
  return [ref, lit];
}
