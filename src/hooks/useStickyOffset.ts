import { useEffect, useRef, useState } from 'react';

/**
 * Measures the live height of a sticky top control bar so table <thead> headers
 * can stick immediately underneath it without overlapping or leaving gaps.
 */
export function useStickyOffset<T extends HTMLElement = HTMLDivElement>(deps: unknown[] = []) {
  const ref = useRef<T | null>(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) {
      setHeight(0);
      return;
    }

    const measure = () => {
      const next = Math.round(el.getBoundingClientRect().height);
      setHeight((prev) => (prev === next ? prev : next));
    };

    measure();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }

    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { stickyRef: ref, stickyHeight: height };
}
