import { useInView } from 'framer-motion';
import { useRef } from 'react';

type UseInViewOptions = NonNullable<Parameters<typeof useInView>[1]>;

/** Triggers a one-time reveal animation when a section scrolls into view. */
export function useScrollAnimation(options: UseInViewOptions = {}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-80px', ...options });
  return { ref, isInView };
}
