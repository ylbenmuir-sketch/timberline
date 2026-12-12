"use client";

import { useEffect, useId, useLayoutEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, animate, motion, useReducedMotion } from "framer-motion";
import { Check, Droplets, Fence, Info, MapPin, Waves, X, Zap } from "lucide-react";
import { equipName, pct, usd, type CrewId, type EquipId, type Health } from "@/lib/data";
import { useStore } from "@/lib/store";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

// ── Motion language: fast, crisp, tactile ────────────────────

export const EASE = [0.2, 0.8, 0.2, 1] as const;
export const SPRING = { type: "spring", stiffness: 520, damping: 40, mass: 0.8 } as const;
export const SPRING_SOFT = { type: "spring", stiffness: 380, damping: 36, mass: 0.9 } as const;

const STAGGER = { hidden: {}, show: { transition: { staggerChildren: 0.045 } } };
const RISE = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE } } };

/** Parent that reveals its `Rise` children one after another. */
export function Stagger({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} variants={STAGGER} initial="hidden" animate="show">
      {children}
    </motion.div>
  );
}

/** Fade + 8px rise, played in turn by the surrounding `Stagger`. */
export function Rise({ children, className, label, id }: { children: ReactNode; className?: string; label?: string; id?: string }) {
  return (
    <motion.section id={id} aria-label={label} className={className} variants={RISE}>
      {children}
    </motion.section>
  );
}

/** Row variants for `motion.tbody` / `motion.tr` lists. */
export const ROWS = { hidden: {}, show: { transition: { staggerChildren: 0.018 } } };
export const ROW = { hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: EASE } } };

/** Counts from the previous value to the new one. The final value is what renders, so there is no layout shift. */
export function AnimatedNumber({ value, format = usd, className }: { value: number; format?: (n: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(0);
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
    el.textContent = format(from);
    const controls = animate(from, value, { duration: 0.7, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => (el.textContent = format(v)) });
    return () => {
      controls.stop();
      el.textContent = format(value);
    };
  }, [value, format, reduce]);

  return <span ref={ref} className={cx("num", className)}>{format(value)}</span>;
}

// ── Surfaces ─────────────────────────────────────────────────

/** Crisp architectural card: 10px corners, one 1px line, no shadow. */
export const CARD = "rounded-[10px] border border-line bg-white";

export function Card({ children, className, id, label }: { children: ReactNode; className?: string; id?: string; label?: string }) {
  return <section id={id} aria-label={label} className={cx(CARD, className)}>{children}</section>;
}

/** Small uppercase label above a figure or section. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.07em] text-faint", className)}>{children}</p>;
}

/** Title row for a card. */
export function CardHead({ title, meta, right, className }: { title: ReactNode; meta?: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div className={cx("flex min-h-[52px] flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-5 py-2.5", className)}>
      <div className="flex min-w-0 items-baseline gap-2.5">
        <h2 className="whitespace-nowrap text-sm font-semibold tracking-tight text-ink">{title}</h2>
        {meta && <span className="num whitespace-nowrap text-xs text-faint">{meta}</span>}
      </div>
      {right}
    </div>
  );
}

type BtnVariant = "primary" | "dark" | "outline" | "ghost" | "onDark";
const BTN: Record<BtnVariant, string> = {
  primary: "bg-orange text-white hover:bg-orange-hover",
  dark: "bg-rail text-white hover:bg-forest",
  outline: "bg-white text-ink ring-1 ring-line-strong hover:bg-canvas",
  ghost: "text-muted hover:bg-warm hover:text-ink",
  onDark: "bg-white/8 text-white ring-1 ring-white/10 hover:bg-white/14",
};

export function Btn({
  variant = "outline",
  size = "sm",
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "xs" | "sm" | "md" | "lg" }) {
  return (
    <button
      {...rest}
      className={cx(
        "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition duration-150 active:scale-[0.97] disabled:opacity-40 disabled:active:scale-100",
        size === "xs" && "h-7 px-2.5 text-xs",
        size === "sm" && "h-8 px-3 text-[13px]",
        size === "md" && "h-9 px-3.5 text-[13px]",
        size === "lg" && "h-11 px-4 text-sm",
        BTN[variant],
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Segmented control whose active pill glides between options. */
export function Tabs<T extends string>({
  value,
  onChange,
  items,
  label,
  className,
  dark,
}: {
  value: T;
  onChange: (v: T) => void;
  items: { key: T; label: string; count?: number }[];
  label: string;
  className?: string;
  dark?: boolean;
}) {
  const id = useId();
  return (
    <div className={cx("no-scrollbar flex max-w-full gap-0.5 overflow-x-auto rounded-lg p-[3px]", dark ? "bg-white/[0.07] ring-1 ring-white/[0.06]" : "bg-pill/70", className)} role="tablist" aria-label={label}>
      {items.map((t) => {
        const on = value === t.key;
        return (
          <button
            key={t.key}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.key)}
            className={cx(
              "relative h-7 shrink-0 whitespace-nowrap rounded-md px-3 text-[13px] font-medium transition-colors duration-150",
              dark ? (on ? "text-white" : "text-sage hover:text-white") : on ? "text-ink" : "text-muted hover:text-ink",
            )}
          >
            {on && (
              <motion.span
                layoutId={`tab-${id}`}
                transition={SPRING}
                className={cx("absolute inset-0 rounded-md", dark ? "bg-white/[0.14]" : "bg-white shadow-[0_0_0_1px_var(--color-line-strong)]")}
              />
            )}
            <span className="relative">
              {t.label}
              {t.count !== undefined && <span className={cx("num ml-1.5", on ? "text-muted" : "text-faint")}>{t.count}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

const HEALTH: Record<Health, { label: string; cls: string; dot: string }> = {
  green: { label: "Healthy", cls: "bg-leaf/10 text-leaf", dot: "bg-leaf" },
  yellow: { label: "Thin", cls: "bg-warn-tint text-amber-ink", dot: "bg-gold" },
  red: { label: "Over budget", cls: "bg-danger-tint text-over", dot: "bg-conflict" },
};

export function HealthBadge({ health, label, className }: { health: Health; label?: string; className?: string }) {
  const h = HEALTH[health];
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", h.cls, className)}>
      <span className={cx("size-1.5 rounded-full", h.dot)} />
      {label ?? h.label}
    </span>
  );
}

// Net margin after overhead: 20%+ is a healthy tree job, under 10% is working for free.
export const marginHealth = (m: number): Health => (m >= 0.2 ? "green" : m >= 0.1 ? "yellow" : "red");
export const marginText = (m: number) => (m >= 0.2 ? "text-leaf" : m >= 0.1 ? "text-amber-ink" : "text-over");
const MARGIN_FILL: Record<Health, string> = { green: "bg-leaf", yellow: "bg-gold", red: "bg-conflict" };

/** Margin figure with a mini bar so strong and thin jobs separate at a glance. Scale tops out at 45%. */
export function MarginBar({ margin, className }: { margin: number; className?: string }) {
  const h = marginHealth(margin);
  return (
    <span className={cx("inline-flex items-center justify-end gap-2.5", className)}>
      <span className="h-1.5 w-12 shrink-0 overflow-hidden rounded-full bg-pill/70" aria-hidden>
        <motion.span
          className={cx("block h-full rounded-full", MARGIN_FILL[h])}
          initial={{ width: 0 }}
          animate={{ width: `${Math.max(6, Math.min(100, (margin / 0.45) * 100))}%` }}
          transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}
        />
      </span>
      <span className={cx("num w-[46px] text-right font-medium", marginText(margin))}>{pct(margin)}</span>
    </span>
  );
}

type Tone = "neutral" | "good" | "warn" | "bad" | "orange" | "dark";
const TONE: Record<Tone, string> = {
  neutral: "bg-pill/60 text-muted",
  good: "bg-leaf/10 text-leaf",
  warn: "bg-warn-tint text-amber-ink",
  bad: "bg-danger-tint text-over",
  orange: "bg-orange/12 text-[#A14E10]",
  dark: "bg-rail text-white",
};

export function Pill({ tone = "neutral", children, dot, className }: { tone?: Tone; children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", TONE[tone], className)}>
      {dot && <LiveDot className="!size-1.5" />}
      {children}
    </span>
  );
}

/** Compact data chip: `$6,800`, `21% margin`. */
export function Chip({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "bad" | "warn" | "good"; className?: string }) {
  return (
    <span
      className={cx(
        "num inline-flex h-[22px] items-center whitespace-nowrap rounded-md px-1.5 text-xs font-medium",
        tone === "neutral" && "bg-white text-ink ring-1 ring-rail/10",
        tone === "bad" && "bg-danger-tint text-over",
        tone === "warn" && "bg-warn-tint text-amber-ink",
        tone === "good" && "bg-leaf/10 text-leaf",
        className,
      )}
    >
      {children}
    </span>
  );
}

export const CREW_BG: Record<CrewId, string> = { A: "bg-forest", B: "bg-bark" };

export function CrewChip({ crew, className }: { crew: CrewId; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium text-ink", className)}>
      <span className={cx("size-2 shrink-0 rounded-full", CREW_BG[crew])} />
      Crew {crew}
    </span>
  );
}

export function IronChip({ id, hot, className }: { id: EquipId; hot?: boolean; className?: string }) {
  return (
    <span className={cx("inline-flex h-5 items-center whitespace-nowrap rounded-md px-1.5 text-[11px] font-medium", hot ? "bg-danger-tint text-over" : "bg-warm text-muted", className)}>
      {equipName(id)}
    </span>
  );
}

/** Pulsing "live" dot: a solid core with a geofence ring that expands and fades. */
export function LiveDot({ className }: { className?: string }) {
  return (
    <span className={cx("relative inline-flex size-2 shrink-0", className)}>
      <span className="absolute inset-0 animate-beacon rounded-full bg-current" />
      <span className="relative size-full rounded-full bg-current" />
    </span>
  );
}

const AVATAR = ["bg-pill text-forest", "bg-forest/10 text-forest", "bg-rail text-sage", "bg-bark/15 text-bark", "bg-sage/25 text-leaf"];

/** Initials badge in warm stone / evergreen tones, stable per name. */
export function Avatar({ name, size = "md", className }: { name: string; size?: "md" | "lg"; className?: string }) {
  const words = name.replace(/&/g, " ").split(/\s+/).filter(Boolean);
  const initials = ((words[0]?.[0] ?? "") + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
  const tone = AVATAR[[...name].reduce((s, ch) => s + ch.charCodeAt(0), 0) % AVATAR.length];
  return (
    <span aria-hidden className={cx("grid shrink-0 place-items-center rounded-full font-semibold tracking-tight", size === "lg" ? "size-12 text-base" : "size-8 text-[11px]", tone, className)}>
      {initials}
    </span>
  );
}

/** Animated checkmark that draws itself in. */
export function DrawnCheck({ className }: { className?: string }) {
  return (
    <motion.span
      className={cx("grid size-5 shrink-0 place-items-center rounded-full bg-leaf text-white", className)}
      initial={{ scale: 0.4, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={SPRING}
    >
      <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <motion.path d="M3.5 8.4l3 3 6-6.6" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.28, delay: 0.12, ease: "easeOut" }} />
      </svg>
    </motion.span>
  );
}

/** Used by the parked field surfaces. */
export function Modal({
  open,
  onClose,
  children,
  label,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  label: string;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={label}>
      <button aria-label="Close" className="absolute inset-0 animate-fade cursor-default bg-rail-deep/55" onClick={onClose} />
      <div
        className={cx(
          "thin-scroll relative max-h-[92dvh] w-full animate-rise overflow-y-auto rounded-t-[10px] bg-canvas shadow-pop sm:rounded-[10px]",
          wide ? "sm:max-w-4xl" : "sm:max-w-lg",
        )}
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 grid size-8 place-items-center rounded-lg bg-white text-muted ring-1 ring-line transition hover:text-ink"
        >
          <X className="size-4" />
        </button>
        {children}
      </div>
    </div>
  );
}

/** Dimmed, lightly blurred backdrop shared by the drawers, the modal and the command bar. */
export function Scrim({ onClose, label }: { onClose: () => void; label: string }) {
  return (
    <motion.button
      aria-label={label}
      className="absolute inset-0 cursor-default bg-rail-deep/35"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
    />
  );
}

export function Toasts() {
  const { toasts, drawer } = useStore();
  // Bottom-right, clear of the Home cards; steps left of the drawer so it never covers its footer buttons.
  return (
    <div className={cx("pointer-events-none fixed bottom-6 z-[70] flex flex-col items-end gap-2 transition-[right] duration-200", drawer ? "right-[532px]" : "right-6")} aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 16, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96, transition: { duration: 0.16 } }}
            transition={SPRING}
            className="surface-evergreen pointer-events-auto flex max-w-md items-center gap-2.5 rounded-lg py-2 pl-2.5 pr-4 text-[13px] font-medium text-white shadow-pop ring-1 ring-white/10"
          >
            {t.tone === "ok" ? (
              <DrawnCheck className="!bg-mint !text-rail" />
            ) : (
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-white/15"><Info className="size-3" /></span>
            )}
            <span className="num">{t.text}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

// ── Desktop office primitives ────────────────────────────────

/** Crisp inline text action: `View Unpaid →`. */
export function TextAction({ children, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} className={cx("group inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[13px] font-medium text-ink", className)}>
      <span className="underline-offset-4 group-hover:underline">{children}</span>
      <span aria-hidden className="transition-transform duration-150 group-hover:translate-x-0.5">→</span>
    </button>
  );
}

/** Uppercase 11px table header cell. Never wraps. */
export function Th({ children, right, className }: { children?: ReactNode; right?: boolean; className?: string }) {
  return (
    <th scope="col" className={cx("whitespace-nowrap px-5 pb-2.5 pt-3.5 text-[11px] font-medium uppercase tracking-[0.07em] text-faint", right ? "text-right" : "text-left", className)}>
      {children}
    </th>
  );
}

/** Headline metric tile with a count-up figure. */
export function StatCard({ label, value, format, sub, tone, onClick }: { label: string; value: number; format?: (n: number) => string; sub: ReactNode; tone?: string; onClick?: () => void }) {
  const body = (
    <>
      <Eyebrow>{label}</Eyebrow>
      <p className={cx("mt-2 whitespace-nowrap text-[28px] font-semibold leading-none tracking-tight", tone ?? "text-ink")}>
        <AnimatedNumber value={value} format={format} />
      </p>
      <p className="num mt-2.5 whitespace-nowrap text-xs text-muted">{sub}</p>
    </>
  );
  const cls = cx(CARD, "block min-w-0 px-5 py-4 text-left");
  return onClick ? (
    <button onClick={onClick} className={cx(cls, "transition-colors duration-150 hover:border-line-strong")}>{body}</button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Floating right-hand slide-over. Esc or a click on the scrim closes it. */
export function Drawer({ onClose, label, children }: { onClose: () => void; label: string; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label={label}>
      <Scrim onClose={onClose} label="Close panel" />
      <motion.aside
        className="absolute inset-y-2 right-2 flex w-[500px] max-w-[calc(100%-16px)] flex-col overflow-hidden rounded-[10px] bg-white shadow-pop ring-1 ring-rail/[0.06]"
        initial={{ x: 48, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 48, opacity: 0, transition: { duration: 0.18, ease: "easeIn" } }}
        transition={SPRING_SOFT}
      >
        {children}
      </motion.aside>
    </div>
  );
}

export function DrawerHead({ eyebrow, title, sub, lead, onClose }: { eyebrow: ReactNode; title: ReactNode; sub?: ReactNode; lead?: ReactNode; onClose: () => void }) {
  return (
    <header className="flex shrink-0 items-start gap-3.5 px-6 pb-4 pt-5">
      {lead}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-xs text-faint">{eyebrow}</div>
        <h2 className="mt-1 text-lg font-semibold leading-snug tracking-tight text-ink">{title}</h2>
        {sub && <p className="mt-0.5 text-[13px] text-muted">{sub}</p>}
      </div>
      <button onClick={onClose} aria-label="Close" className="-mr-2 -mt-1 grid size-8 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-warm hover:text-ink">
        <X className="size-4" />
      </button>
    </header>
  );
}

export function DrawerSection({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="px-6 py-4">
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <Eyebrow>{title}</Eyebrow>
        {right}
      </div>
      {children}
    </section>
  );
}

const HAZARD_CLS = {
  danger: "bg-danger-tint text-over ring-over/10",
  warn: "bg-warn-tint text-amber-ink ring-amber-ink/10",
  info: "bg-warm text-muted ring-rail/[0.06]",
} as const;

/** Icon for a hazard by its label or key: gate, septic, drop zone, otherwise power. */
export function HazardIcon({ label, className }: { label: string; className?: string }) {
  const props = { className, strokeWidth: 2 };
  if (/gate/i.test(label)) return <Fence {...props} />;
  if (/septic/i.test(label)) return <Droplets {...props} />;
  if (/pool/i.test(label)) return <Waves {...props} />;
  if (/zone/i.test(label)) return <MapPin {...props} />;
  return <Zap {...props} />;
}

export function HazardPill({ label, level }: { label: string; level: "danger" | "warn" | "info" }) {
  return (
    <span className={cx("inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-md pl-1.5 pr-2 text-xs font-medium ring-1 ring-inset", HAZARD_CLS[level])}>
      <HazardIcon label={label} className="size-3 shrink-0" />
      {label}
    </span>
  );
}

/** Small "done" tick used in list rows. */
export function Tick({ className }: { className?: string }) {
  return (
    <span className={cx("grid size-4 shrink-0 place-items-center rounded-full bg-leaf text-white", className)}>
      <Check className="size-2.5" strokeWidth={3.5} />
    </span>
  );
}
