import { animate, motion, useInView, useMotionValue, useTransform } from 'framer-motion';
import { useEffect, useRef } from 'react';

export default function AnimatedCounter({ value, className = '' }) {
  const ref = useRef(null);
  const count = useMotionValue(0);
  const display = useTransform(count, (current) => Math.round(current).toLocaleString());
  const inView = useInView(ref, { amount: 0.65 });

  useEffect(() => {
    if (!inView || value === null || value === undefined) return undefined;
    const controls = animate(count, value, {
      duration: 0.9,
      ease: [0.2, 0, 0, 1]
    });
    return controls.stop;
  }, [count, inView, value]);

  return (
    <span ref={ref} className={className} aria-label={value == null ? 'Statistics unavailable' : value.toLocaleString()}>
      {value == null ? '—' : <motion.span>{display}</motion.span>}
    </span>
  );
}