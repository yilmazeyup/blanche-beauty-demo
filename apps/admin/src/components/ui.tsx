import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { Icon } from './Icon';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Shows the number as it is when the page opens; when it changes (a booking comes in) it moves calmly to the new value. */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(() => value);
  const from = useRef(value);
  useEffect(() => {
    const begin = from.current;
    if (begin === value) return;
    const start = performance.now();
    const duration = reduced() ? 1 : 1000;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const v = begin + (value - begin) * (1 - Math.pow(1 - t, 3));
      from.current = v;
      setShown(v);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{format(shown)}</>;
}

/** A fine line through the values, with a quiet flat fill under it and a small square at today's end. */
export function Wave({ values, color }: { values: number[]; color: string }) {
  const w = 132;
  const h = 40;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pts = values.map((v, i) => [(i * w) / (values.length - 1), h - 5 - ((v - min) / (max - min || 1)) * (h - 10)]);
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const cx = (x0 + x1) / 2;
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
  }
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg className="wave" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path d={`${d} L${w},${h} L0,${h} Z`} fill={color} opacity={0.1} />
      <path d={d} fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" className="wave-line" />
      <rect x={lx - 3} y={ly - 3} width={6} height={6} rx={1} fill={color} />
    </svg>
  );
}

/** Thin straight bars per hour; the current hour is solid, hours to come are faint. */
export function Pills({ values, current, color }: { values: number[]; current: number; color: string }) {
  const w = 132;
  const h = 40;
  const max = Math.max(...values, 1);
  const step = w / values.length;
  return (
    <svg className="pills" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      {values.map((v, i) => {
        const bh = Math.max(5, (v / max) * (h - 2));
        return <rect key={i} x={i * step + 2} y={h - bh} width={step - 4} height={bh} rx={1} fill={color} opacity={i === current ? 1 : i < current ? 0.55 : 0.18} />;
      })}
    </svg>
  );
}

/** One tall bar per seat: filled while it is taken. */
export function Seats({ total, busy, color }: { total: number; busy: number; color: string }) {
  return (
    <svg className="pills" width={total * 22} height={40} viewBox={`0 0 ${total * 22} 40`} aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <rect key={i} x={i * 22 + 4} y={4} width={12} height={34} rx={1} fill={color} opacity={i < busy ? 1 : 0.2} />
      ))}
    </svg>
  );
}

const ToastContext = createContext<(message: string) => void>(() => {});

/** Short confirmations fade in at the top, in espresso. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const [key, setKey] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback((text: string) => {
    window.clearTimeout(timer.current);
    setMessage(text);
    setKey((k) => k + 1);
    timer.current = window.setTimeout(() => setMessage(null), 3200);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast-host" aria-live="polite">
        {message ? (
          <div key={key} className="toast">
            <Icon name="sparkle" size={17} />
            {message}
          </div>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/** A section heading: big serif title, a line under it and room for actions on the side. */
export function Head({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="head">
      <div>
        <h2>{title}</h2>
        {sub ? <p>{sub}</p> : null}
      </div>
      {children ? <div className="head-side">{children}</div> : null}
    </header>
  );
}
