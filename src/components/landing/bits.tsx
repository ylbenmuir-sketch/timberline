"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { animate, motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export const EASE = [0.2, 0.8, 0.2, 1] as const;
export const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
export const CARD = "rounded-2xl border border-line bg-white shadow-card";

/** The ArborFleet mark: a pine in two chevron tiers on a footed trunk. */
export function Logo({ className, fill = "#AEEA7A" }: { className?: string; fill?: string }) {
  return (
    <svg viewBox="0 0 342 346" className={className} aria-hidden fill={fill}>
      <path d="M171 2 322 111 336 179 213 117H130L5 181 20 111Z" />
      <path d="M130 136V206L2 274 15 212ZM213 136V206L340 274 327 212Z" />
      <path d="M130 117H213V294H257V344H85V294H130Z" />
    </svg>
  );
}

export function Wordmark({ dark }: { dark?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className={cx("grid size-8 place-items-center rounded-[9px]", dark ? "bg-white/10" : "bg-rail")}>
        <Logo className="size-[18px]" />
      </span>
      <span className={cx("text-[17px] font-semibold tracking-[-0.02em]", dark ? "text-white" : "text-ink")}>ArborFleet</span>
    </span>
  );
}

/** Fade and rise once, the first time a fifth of the element is on screen. */
export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

export function SectionHead({ eyebrow, title, sub, dark, className }: { eyebrow: string; title: ReactNode; sub?: ReactNode; dark?: boolean; className?: string }) {
  return (
    <Reveal className={cx("mx-auto max-w-3xl text-center", className)}>
      <p className={cx("text-xs font-semibold uppercase tracking-[0.14em]", dark ? "text-lime" : "text-emerald")}>{eyebrow}</p>
      <h2 className={cx("mt-4 text-balance text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[42px]", dark ? "text-white" : "text-ink")}>{title}</h2>
      {sub && <p className={cx("mx-auto mt-5 max-w-2xl text-pretty text-[16px] leading-relaxed sm:text-[17px]", dark ? "text-mist" : "text-muted")}>{sub}</p>}
    </Reveal>
  );
}

const BTN = "group inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-[background-color,transform,box-shadow,border-color] duration-200 active:scale-[0.98]";
export const BTN_TONE = {
  emerald: "bg-emerald text-white shadow-lift hover:-translate-y-0.5 hover:bg-emerald-hover hover:shadow-pop",
  lime: "bg-lime text-rail-deep hover:-translate-y-0.5 hover:bg-[#b5f04a] focus-visible:outline-lime",
  outline: "border border-line-strong bg-white text-ink shadow-card hover:-translate-y-0.5 hover:border-emerald/40 hover:shadow-lift",
} as const;
export const BTN_SIZE = { md: "h-10 px-4 text-sm", lg: "h-[52px] px-5 text-[15px] sm:px-6 sm:text-base" } as const;
export const btn = (tone: keyof typeof BTN_TONE, size: keyof typeof BTN_SIZE = "lg") => cx(BTN, BTN_TONE[tone], BTN_SIZE[size]);

/** Every primary call to action opens the live app at `/`. */
export function DemoLink({ children = "Try the Live Interactive Demo", tone = "emerald", size = "lg", className, testid }: { children?: ReactNode; tone?: keyof typeof BTN_TONE; size?: keyof typeof BTN_SIZE; className?: string; testid?: string }) {
  return (
    <Link href="/" data-testid={testid} className={cx(btn(tone, size), className)}>
      {children}
      <ArrowRight className="size-[18px] transition-transform duration-200 group-hover:translate-x-1" strokeWidth={2.25} aria-hidden />
    </Link>
  );
}

/** Counts from the previous value to the new one. */
export function AnimatedNumber({ value, format = usd, className, duration = 0.5 }: { value: number; format?: (n: number) => string; className?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  const reduce = useReducedMotion();

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = prev.current;
    prev.current = value;
    if (reduce || from === value) {
      el.textContent = format(value);
      return;
    }
    const controls = animate(from, value, { duration, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => (el.textContent = format(v)) });
    return () => {
      controls.stop();
      el.textContent = format(value);
    };
  }, [value, format, reduce, duration]);

  return <span ref={ref} className={className}>{format(value)}</span>;
}

// ── Deep pine texture: topographic contours over a misty treeline ──

const BLOB = "M0,-100C40,-112 86,-72 100,-22C112,24 82,70 40,92C0,112 -50,100 -82,62C-112,24 -106,-36 -70,-72C-46,-98 -24,-96 0,-100Z";
const r1 = (n: number) => Math.round(n * 10) / 10;

const pine = (x: number, base: number, h: number) => {
  const tier = (top: number, bottom: number, w: number) => `M${r1(x)} ${r1(base - h * (1 - top))}L${r1(x - h * w)} ${r1(base - h * (1 - bottom))}H${r1(x + h * w)}Z`;
  return `${tier(0, 0.46, 0.13)}${tier(0.24, 0.74, 0.19)}${tier(0.5, 1, 0.25)}`;
};

function ridge(seed: number, baseY: number, amp: number, gap: number, hMin: number) {
  const y = (x: number) => baseY + Math.sin(x / 190 + seed) * amp + Math.sin(x / 67 + seed * 2) * amp * 0.3;
  let hill = `M-20 220L-20 ${r1(y(-20))}`;
  for (let x = 20; x <= 1460; x += 40) hill += `L${x} ${r1(y(x))}`;
  hill += "L1460 220Z";
  let trees = "";
  for (let x = -10, i = 0; x <= 1450; i++) {
    trees += pine(x, y(x) + 3, hMin + ((i * 7 + seed * 3) % 6) * 5);
    x += gap + ((i * 5 + seed) % 4) * 5;
  }
  return { hill, trees };
}

const RIDGES = [
  { ...ridge(1, 120, 16, 20, 30), opacity: 0.05 },
  { ...ridge(4, 156, 12, 24, 38), opacity: 0.075 },
  { ...ridge(8, 194, 8, 30, 46), opacity: 0.11 },
];

export function PineTexture({ trees = true, className }: { trees?: boolean; className?: string }) {
  return (
    <div aria-hidden className={cx("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <svg viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full text-white/[0.075]" fill="none" stroke="currentColor" strokeWidth={1}>
        {Array.from({ length: 14 }, (_, i) => (
          <path key={`a${i}`} d={BLOB} transform={`translate(${960 + i * 3} ${190 - i}) scale(${0.3 + i * 0.36} ${0.26 + i * 0.3}) rotate(${i * 9})`} vectorEffect="non-scaling-stroke" />
        ))}
        {Array.from({ length: 10 }, (_, i) => (
          <path key={`b${i}`} d={BLOB} transform={`translate(${170 - i * 2} ${470 + i}) scale(${0.24 + i * 0.3} ${0.2 + i * 0.26}) rotate(${-i * 11})`} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      {trees && (
        <>
          <svg viewBox="0 0 1440 220" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 h-[220px] w-full">
            {RIDGES.map((r, i) => (
              <g key={i} fill="#9CC0AA" opacity={r.opacity}>
                <path d={r.hill} />
                <path d={r.trees} />
              </g>
            ))}
          </svg>
          {/* Mist settling at the foot of the ridge. */}
          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-rail via-rail/50 to-transparent" />
        </>
      )}
    </div>
  );
}
