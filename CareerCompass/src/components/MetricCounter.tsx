import React, { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface MetricCounterProps {
  end: number;
  suffix?: string;
  prefix?: string;
  duration?: number;
  decimals?: number;
  className?: string;
}

export const MetricCounter: React.FC<MetricCounterProps> = ({
  end,
  suffix = '',
  prefix = '',
  duration = 1.6,
  decimals = 0,
  className = '',
}) => {
  const countRef = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const el = countRef.current;
      if (!el) return;

      const formatVal = (v: number) =>
        `${prefix}${decimals > 0 ? v.toFixed(decimals) : Math.round(v)}${suffix}`;

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.innerText = formatVal(end);
        return;
      }

      const counter = { val: 0 };
      gsap.to(counter, {
        val: end,
        duration,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 92%',
          once: true,
        },
        onUpdate: () => {
          if (el) {
            el.innerText = formatVal(counter.val);
          }
        },
      });
    },
    { scope: countRef, dependencies: [end, suffix, prefix, duration, decimals] }
  );

  return (
    <span ref={countRef} className={className}>
      {prefix}
      {end}
      {suffix}
    </span>
  );
};
