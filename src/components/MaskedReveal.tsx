import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePrefersReducedMotion } from '../utils/usePrefersReducedMotion';
import { MOTION_TIERS, splitTextIntoLines } from '../utils/motionSystem';

interface MaskedRevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
  /** Split a plain-text heading into masked lines staggered by 40ms. */
  splitLines?: boolean;
  /** Explicit pre-split lines when custom line breaks are desired. */
  lines?: string[];
  /** Animate variable-font weight from 500 to 750 on heading entry (Unbounded / Sora). */
  weightShift?: boolean;
  /** Line stagger in milliseconds (default 40ms). */
  staggerMs?: number;
  /** Duration in milliseconds (default 780ms, narrative tier). */
  durationMs?: number;
  /** Maximum words per automatic split line. */
  maxWordsPerLine?: number;
}

export function MaskedReveal({
  children,
  delay = 0,
  className = '',
  splitLines = false,
  lines,
  weightShift = false,
  staggerMs = MOTION_TIERS.narrative.lineStaggerMs,
  durationMs = MOTION_TIERS.narrative.durationMs,
  maxWordsPerLine = 3,
}: MaskedRevealProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const checkBounds = () => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight + 60 && rect.bottom > -60) {
        setVisible(true);
        return true;
      }
      return false;
    };
    if (checkBounds()) {
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) || checkBounds()) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.01, rootMargin: '60px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const computedLines = useMemo(() => {
    if (lines && lines.length > 0) return lines;
    if (splitLines && typeof children === 'string') {
      return splitTextIntoLines(children, maxWordsPerLine);
    }
    return null;
  }, [children, lines, maxWordsPerLine, splitLines]);

  const delayMs = Math.max(0, Math.round(delay * 1000));

  if (prefersReducedMotion) {
    return (
      <div
        ref={ref}
        data-motion-tier="narrative"
        data-motion-reduced="true"
        style={{
          opacity: visible ? 1 : 0.85,
          transition: 'opacity 320ms ease-out',
        }}
        className={className}
      >
        {children}
      </div>
    );
  }

  if (computedLines && computedLines.length > 0) {
    return (
      <div
        ref={ref}
        data-motion-tier="narrative"
        data-motion-reveal={visible ? 'shown' : 'hidden'}
        className={`motion-split-heading ${className}`}
      >
        {computedLines.map((line, idx) => (
          <span key={`${line}-${idx}`} className="motion-line-outer">
            <span
              className={`motion-line-mask ${weightShift ? 'motion-weight-reveal' : ''}`}
              data-visible={visible ? 'true' : 'false'}
              style={{
                transitionDuration: `${durationMs}ms`,
                transitionDelay: `${delayMs + idx * staggerMs}ms`,
              }}
            >
              {line}
            </span>
          </span>
        ))}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      data-motion-tier="narrative"
      data-motion-reveal={visible ? 'shown' : 'hidden'}
      className={`overflow-x-visible ${className}`}
    >
      <div
        className={`motion-narrative-block ${weightShift ? 'motion-weight-reveal' : ''}`}
        data-visible={visible ? 'true' : 'false'}
        style={{
          transitionDuration: `${durationMs}ms`,
          transitionDelay: `${delayMs}ms`,
        }}
      >
        {children}
      </div>
    </div>
  );
}
