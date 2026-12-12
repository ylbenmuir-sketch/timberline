"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { OVERHEAD_RATE, pct, usd, type TrendPoint } from "@/lib/data";
import { EASE, cx } from "./ui";

/** Live pixel size of an element, so SVG charts draw at 1:1 and never stretch their strokes. */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      const h = Math.round(entry.contentRect.height);
      setSize((s) => (s.w === w && s.h === h ? s : { w, h }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

const compactUsd = (n: number) => (n >= 1_000_000 ? `$${n / 1_000_000}M` : n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${n}`);

function niceStep(max: number) {
  const raw = max / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const f = raw / mag;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
}

/** Flat series colours on the evergreen hero: a muted evergreen tint for revenue, off-white for real net. */
export const TREND_COLORS = { revenue: "#5E8A72", net: "#F1EDE3" } as const;

/**
 * Paired flat bars for the dark hero: revenue beside real net profit, one pair per period.
 * The y-axis keeps its own left gutter; the last `active` periods are the ones the headline figures sum.
 */
export function TrendBars({ data, unit, active }: { data: TrendPoint[]; unit: "week" | "month"; active: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const n = data.length;
  const max = Math.max(...data.map((d) => d.revenue));
  const step = niceStep(max);
  // The axis ends on a round tick just above the tallest bar.
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, k) => step * k);
  const hp = hover === null ? null : data[hover];
  const everyOther = n > 8;
  const overhead = hp ? hp.revenue * OVERHEAD_RATE : 0;

  return (
    <div className="flex size-full select-none pt-2" role="group" aria-label={`Revenue and real net profit by ${unit}, ${data[0].label} to ${data[n - 1].label}`}>
      <div className="relative mb-6 w-11 shrink-0" aria-hidden>
        {ticks.map((t) => (
          <span key={t} className="num absolute right-2.5 translate-y-1/2 text-[10.5px] leading-none text-sage/75" style={{ bottom: `${(t / top) * 100}%` }}>{compactUsd(t)}</span>
        ))}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="relative min-h-0 flex-1" onPointerLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <span key={t} className={cx("absolute inset-x-0 h-px", t === 0 ? "bg-white/20" : "bg-white/[0.07]")} style={{ bottom: `${(t / top) * 100}%` }} aria-hidden />
          ))}

          <div className="absolute inset-0 flex">
            {data.map((d, i) => {
              const dim = i < n - active && hover !== i;
              return (
                <div
                  key={d.label}
                  tabIndex={0}
                  onPointerEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  aria-label={`${unit === "week" ? "Week of " : ""}${d.label}: revenue ${usd(d.revenue)}, overhead ${usd(d.revenue * OVERHEAD_RATE)}, real net profit ${usd(d.net)}, ${pct(d.net / d.revenue)}`}
                  className={cx("relative flex h-full min-w-0 flex-1 items-end justify-center gap-[2px] outline-none transition-colors duration-100", hover === i && "bg-white/[0.05]")}
                >
                  {(["revenue", "net"] as const).map((k, s) => (
                    <motion.span
                      key={k}
                      className="w-[32%] max-w-[26px] rounded-t-[2px] transition-opacity duration-150"
                      style={{ background: TREND_COLORS[k], opacity: dim ? 0.45 : 1 }}
                      initial={{ height: 0 }}
                      animate={{ height: `${(d[k] / top) * 100}%` }}
                      transition={{ duration: 0.45, ease: EASE, delay: i * 0.02 + s * 0.04 }}
                    />
                  ))}
                </div>
              );
            })}
          </div>

          {hp && hover !== null && (
            <div
              role="tooltip"
              className="num pointer-events-none absolute top-0 z-10 w-[212px] rounded-lg border border-white/15 bg-[#081810] px-3 py-2.5 text-xs"
              style={hover < n / 2 ? { left: `calc(${((hover + 1) / n) * 100}% + 6px)` } : { right: `calc(${((n - hover) / n) * 100}% + 6px)` }}
            >
              <p className="font-medium text-sage">{unit === "week" ? `Week of ${hp.label}` : hover === n - 1 ? `${hp.label} · month to date` : hp.label}</p>
              <dl className="mt-2 space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-mist"><span className="size-2 rounded-[2px]" style={{ background: TREND_COLORS.revenue }} />Revenue</dt>
                  <dd className="font-semibold text-white">{usd(hp.revenue)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="pl-3.5 text-mist">{OVERHEAD_RATE * 100}% overhead</dt>
                  <dd className="font-medium text-mist">−{usd(overhead)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-1.5">
                  <dt className="flex items-center gap-1.5 text-mist"><span className="size-2 rounded-[2px]" style={{ background: TREND_COLORS.net }} />Real net profit</dt>
                  <dd className="font-semibold text-white">{usd(hp.net)} <span className="font-medium text-sage">· {pct(hp.net / hp.revenue)}</span></dd>
                </div>
              </dl>
            </div>
          )}
        </div>

        <div className="flex h-6 shrink-0 items-end" aria-hidden>
          {data.map((d, i) => (
            <span key={d.label} className={cx("num min-w-0 flex-1 whitespace-nowrap text-center text-[10.5px] leading-none", hover === i ? "text-white" : "text-sage/75")}>
              {everyOther && (n - 1 - i) % 2 !== 0 && hover !== i ? "" : d.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Circular progress that draws its stroke in. `children` sits in the centre. */
export function Ring({
  value,
  size,
  stroke,
  color,
  track = "rgb(14 36 24 / 0.08)",
  delay = 0.1,
  children,
  className,
}: {
  value: number;
  size: number;
  stroke: number;
  color: string;
  track?: string;
  delay?: number;
  children?: ReactNode;
  className?: string;
}) {
  const r = (size - stroke) / 2;
  const c = size / 2;
  const frac = Math.max(0, Math.min(1, value));
  return (
    <span className={cx("relative inline-grid shrink-0 place-items-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0" aria-hidden>
        <g transform={`rotate(-90 ${c} ${c})`} fill="none" strokeWidth={stroke}>
          <circle cx={c} cy={c} r={r} stroke={track} />
          {frac > 0 && (
            <motion.circle
              cx={c}
              cy={c}
              r={r}
              stroke={color}
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: frac }}
              transition={{ duration: 0.9, ease: EASE, delay }}
            />
          )}
        </g>
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
}

/** Horizontal fill that grows from the left. */
export function Grow({ frac, className, delay = 0, style }: { frac: number; className?: string; delay?: number; style?: React.CSSProperties }) {
  return (
    <motion.span
      className={cx("block h-full", className)}
      style={style}
      initial={{ width: 0 }}
      animate={{ width: `${Math.max(0, Math.min(1, frac)) * 100}%` }}
      transition={{ duration: 0.6, ease: EASE, delay }}
    />
  );
}

/** Dark hover card anchored above a chart mark. Parent must be `relative`. */
export function Tip({ show, children, className, style }: { show: boolean; children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 4, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.08 } }}
          transition={{ duration: 0.14, ease: EASE }}
          className={cx("num pointer-events-none absolute z-20 whitespace-nowrap rounded-lg bg-rail px-3 py-2 text-xs text-mist ring-1 ring-white/10", className)}
          style={style}
          role="tooltip"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function TipRow({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <div className="flex items-center justify-between gap-5">
      <span>{label}</span>
      <span className={cx("font-semibold", tone ?? "text-white")}>{value}</span>
    </div>
  );
}
