import { useInView } from 'framer-motion';
import { useRef } from 'react';

export function useScrollAnimation(options: { once?: boolean; margin?: string } = {}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-80px', ...options });
  return { ref, isInView };
}
