import { useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  duration?: number;
  className?: string;
  suffix?: string;
  prefix?: string;
}

const AnimatedNumber = ({ value, duration = 1500, className = '', suffix = '', prefix = '' }: AnimatedNumberProps) => {
  const [display, setDisplay] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Count up once. Later results replace the number at once, so an old result never stays on screen.
    if (seen.current || typeof IntersectionObserver === 'undefined') {
      seen.current = true;
      setDisplay(value);
      return;
    }

    let frame = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || seen.current) return;
        seen.current = true;
        observer.disconnect();
        let start = 0;
        const animate = (now: number) => {
          start = start || now;
          const progress = Math.min((now - start) / duration, 1);
          setDisplay(progress < 1 ? Math.round((1 - Math.pow(1 - progress, 3)) * value) : value);
          if (progress < 1) frame = requestAnimationFrame(animate);
        };
        frame = requestAnimationFrame(animate);
      },
      { threshold: 0.3 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, duration]);

  return (
    <span ref={ref} className={className}>
      {prefix}{display.toLocaleString()}{suffix}
    </span>
  );
};

export default AnimatedNumber;
