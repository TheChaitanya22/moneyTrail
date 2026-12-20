import React, { useEffect, useRef, useState } from 'react';
import { formatINR } from '../../utils/formatters';

interface AnimatedNumberProps {
  value: number;
  prefix?: string;
  durationMs?: number;
  className?: string;
}

/**
 * Smoothly interpolates INR values with ease-out cubic physics.
 * Tracks the live displayed value so rapid filter/month switches continue
 * smoothly instead of jumping back to an older target.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  prefix = '',
  durationMs = 480,
  className = '',
}) => {
  const [display, setDisplay] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    const start = currentRef.current;
    const end = Number.isFinite(value) ? value : 0;
    if (start === end) {
      setDisplay(end);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = start + (end - start) * eased;
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentRef.current = end;
        setDisplay(end);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  return (
    <span className={`font-mono-num ${className}`}>
      {prefix}
      {formatINR(display)}
    </span>
  );
};
