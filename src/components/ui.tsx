"use client";

import { useEffect, useId, useLayoutEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, animate, motion, useReducedMotion } from "framer-motion";
import { Check, Droplets, Fence, HardHat, Info, MapPin, Waves, X, Zap } from "lucide-react";
import { CREWS, equipName, pct, sitePhoto, usd, type CrewId, type EquipId, type Health, type PhotoKind } from "@/lib/data";
import { useStore } from "@/lib/store";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** True on a phone-width screen (below Tailwind's `md`). For event handlers only: layout itself is CSS. */
export const isPhone = () => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;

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

/** White card: 12px corners, one hairline, a whisper of elevation. */
export const CARD = "rounded-xl border border-line bg-white shadow-card";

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
    <div className={cx("flex min-h-[56px] flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-5 py-3", className)}>
      <div className="flex min-w-0 items-baseline gap-2.5">
        <h2 className="whitespace-nowrap text-[15px] font-semibold tracking-tight text-ink">{title}</h2>
        {meta && <span className="num whitespace-nowrap text-xs text-faint">{meta}</span>}
      </div>
      {right}
    </div>
  );
}

type BtnVariant = "primary" | "dark" | "outline" | "ghost" | "onDark" | "lime";
/**
 * One solid emerald button per screen (`primary`). Everything else is a white outlined button;
 * `dark` is the emphasised outline for the lead action of a row or card. `lime` lives only on dark callouts.
 */
const BTN: Record<BtnVariant, string> = {
  primary: "bg-emerald text-white hover:bg-emerald-hover",
  dark: "bg-white text-emerald border border-line-strong hover:border-emerald/40 hover:bg-tint/50",
  outline: "bg-white text-ink border border-line-strong hover:bg-canvas",
  ghost: "text-muted hover:bg-warm hover:text-ink",
  onDark: "bg-white/8 text-white ring-1 ring-white/10 hover:bg-white/14",
  lime: "bg-lime text-rail hover:brightness-95",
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
        "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-semibold transition duration-150 active:scale-[0.97] disabled:opacity-40 disabled:active:scale-100",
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
    <div className={cx("no-scrollbar flex max-w-full gap-0.5 overflow-x-auto rounded-lg p-[3px]", dark ? "bg-white/[0.07] ring-1 ring-white/[0.06]" : "bg-pill/80", className)} role="tablist" aria-label={label}>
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
                className={cx("absolute inset-0 rounded-md", dark ? "bg-white/[0.14]" : "bg-white shadow-[0_0_0_1px_var(--color-line-strong),0_1px_2px_rgb(12_43_30/0.06)]")}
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

type Tone = "neutral" | "good" | "warn" | "bad" | "orange" | "dark" | "info";
const TONE: Record<Tone, string> = {
  neutral: "bg-pill/70 text-muted",
  info: "bg-sky-tint text-sky",
  good: "bg-tint text-leaf",
  warn: "bg-warn-tint text-amber-ink",
  bad: "bg-danger-tint text-over",
  orange: "bg-warn-tint text-[#B4530A]",
  dark: "bg-rail text-white",
};

export function Pill({ tone = "neutral", children, dot, className }: { tone?: Tone; children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cx("inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-xs font-semibold", TONE[tone], className)}>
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

export const CREW_BG: Record<CrewId, string> = { A: "bg-emerald", B: "bg-sky" };
export const CREW_TEXT: Record<CrewId, string> = { A: "text-emerald", B: "text-sky" };
export const CREW_TINT: Record<CrewId, string> = { A: "bg-tint", B: "bg-sky-tint" };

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

const AVATAR = ["bg-tint text-emerald", "bg-sky-tint text-sky", "bg-violet-tint text-[#6941C6]", "bg-danger-tint text-[#B42318]", "bg-warn-tint text-[#B4530A]", "bg-[#E3F1EF] text-[#0E6B64]"];

/** Initials badge in warm stone / evergreen tones, stable per name. */
export function Avatar({ name, size = "md", className }: { name: string; size?: "md" | "lg"; className?: string }) {
  const words = name.replace(/&/g, " ").split(/\s+/).filter(Boolean);
  const initials = ((words[0]?.[0] ?? "") + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
  const tone = AVATAR[[...name].reduce((s, ch) => s + ch.charCodeAt(0), 0) % AVATAR.length];
  return (
    <span aria-hidden className={cx("grid shrink-0 place-items-center rounded-full font-semibold tracking-tight", size === "lg" ? "size-12 text-base" : "size-9 text-xs", tone, className)}>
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
      className="absolute inset-0 cursor-default bg-rail-deep/40"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
    />
  );
}

/**
 * Office toasts sit top-right, under the top bar, so they can never cover a modal or drawer footer.
 * `shift` steps them left of an open drawer; `below` drops them under the estimate builder's own header.
 */
export function Toasts({ shift, below }: { shift?: boolean; below?: boolean }) {
  const { toasts } = useStore();
  return (
    <div className={cx("pointer-events-none fixed top-[60px] z-[70] flex flex-col items-end gap-2 transition-[right,top] duration-200 max-md:inset-x-3", below ? "md:top-[92px]" : "md:top-[76px]", shift ? "md:right-[532px]" : "md:right-6")} aria-live="polite" data-testid="toasts">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97, transition: { duration: 0.16 } }}
            transition={SPRING}
            className="pointer-events-auto flex max-w-md items-center gap-2.5 rounded-lg bg-rail py-2 pl-2.5 pr-4 text-[13px] font-medium text-white shadow-pop ring-1 ring-white/10"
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
    <button {...rest} className={cx("group inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold text-emerald", className)}>
      <span className="underline-offset-4 group-hover:underline">{children}</span>
      <span aria-hidden className="transition-transform duration-150 group-hover:translate-x-0.5">→</span>
    </button>
  );
}

/** Uppercase 11px table header cell. Never wraps. */
export function Th({ children, right, className }: { children?: ReactNode; right?: boolean; className?: string }) {
  return (
    <th scope="col" className={cx("whitespace-nowrap px-5 py-2.5 text-xs font-medium text-muted", right ? "text-right" : "text-left", className)}>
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
        className="absolute inset-y-2 right-2 flex w-[500px] max-w-[calc(100%-16px)] flex-col overflow-hidden rounded-xl bg-white shadow-pop ring-1 ring-rail/[0.06]"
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

// ── Flagship system: headers, underline tabs, KPI strip, callouts, photos ──

/** Page title with its one line of live figures on the left, outlined page actions on the right. */
export function PageHeader({ title, stats, sub, children, badge }: { title: ReactNode; stats?: ReactNode[]; sub?: ReactNode; children?: ReactNode; badge?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 md:min-h-[52px] md:flex-row md:items-start md:justify-between md:gap-6">
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          <h1 className="whitespace-nowrap text-2xl font-semibold leading-8 tracking-[-0.02em] text-ink md:text-[28px]">{title}</h1>
          {badge}
        </div>
        {(stats || sub) && (
          <p className="num mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[13px] text-muted md:mt-1.5 md:whitespace-nowrap md:text-sm">
            {sub}
            {stats?.filter(Boolean).map((s, i) => (
              <span key={i} className="flex items-center gap-2.5">
                {i > 0 && <span className="text-line-strong" aria-hidden>·</span>}
                {s}
              </span>
            ))}
          </p>
        )}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2 md:shrink-0 md:flex-nowrap md:gap-2.5 md:pt-0.5">{children}</div>}
    </div>
  );
}

/** Underline tabs with an optional count chip: `Pipeline 7`. */
export function UTabs<T extends string>({ value, onChange, items, label, className, right }: { value: T; onChange: (v: T) => void; items: { key: T; label: string; count?: number }[]; label: string; className?: string; right?: ReactNode }) {
  const id = useId();
  return (
    <div className={cx("flex items-end justify-between gap-4 border-b border-line", className)}>
      <div className="no-scrollbar -mb-px flex min-w-0 gap-7 overflow-x-auto" role="tablist" aria-label={label}>
        {items.map((t) => {
          const on = value === t.key;
          return (
            <button key={t.key} role="tab" aria-selected={on} onClick={() => onChange(t.key)} className={cx("relative flex h-10 shrink-0 items-center gap-2 whitespace-nowrap text-sm transition-colors duration-150", on ? "font-semibold text-emerald" : "font-medium text-muted hover:text-ink")}>
              {t.label}
              {t.count !== undefined && <span className={cx("num grid h-5 min-w-5 place-items-center rounded-md px-1.5 text-xs font-semibold", on ? "bg-tint text-emerald" : "bg-pill/80 text-muted")}>{t.count}</span>}
              {on && <motion.span layoutId={`utab-${id}`} transition={SPRING} className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-emerald" />}
            </button>
          );
        })}
      </div>
      {right && <div className="flex shrink-0 items-center gap-2.5 pb-2">{right}</div>}
    </div>
  );
}

const SPARK_COLOR = { emerald: "#146C43", sky: "#3D68AD", orange: "#E07A2E" } as const;

/** An understated trend line with a soft wash under it. Decorative: the figure beside it carries the number. */
export function Spark({ data, tone = "emerald", className }: { data: number[]; tone?: keyof typeof SPARK_COLOR; className?: string }) {
  const id = useId();
  const w = 100;
  const h = 36;
  const min = Math.min(...data);
  const span = Math.max(...data) - min || 1;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * (w - 4) + 2, h - 5 - ((v - min) / span) * (h - 12)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const [lx, ly] = pts[pts.length - 1];
  const c = SPARK_COLOR[tone];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cx("h-9 w-[100px] shrink-0", className)} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c} stopOpacity={0.14} />
          <stop offset="1" stopColor={c} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${line}L${lx} ${h}L2 ${h}Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={c} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lx} cy={ly} r={2} fill={c} />
    </svg>
  );
}

export interface Kpi {
  label: string;
  value: ReactNode;
  sub: ReactNode;
  spark?: { data: number[]; tone?: keyof typeof SPARK_COLOR };
  icon?: ReactNode;
  onClick?: () => void;
}

/** One white card, four figures, hairline dividers between them. */
export function KpiStrip({ items, label }: { items: Kpi[]; label: string }) {
  return (
    <section aria-label={label} className={cx(CARD, "grid grid-cols-2 overflow-hidden md:grid-cols-4 md:divide-x md:divide-line")}>
      {items.map((k, i) => {
        const body = (
          <>
            {k.icon && <span className="shrink-0 max-md:hidden">{k.icon}</span>}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] text-muted">{k.label}</span>
              <span className="mt-1 flex items-end justify-between gap-3 md:mt-1.5">
                <span className="num whitespace-nowrap text-[22px] font-semibold leading-7 tracking-[-0.02em] text-ink md:text-[28px] md:leading-8">{k.value}</span>
                {k.spark && <Spark data={k.spark.data} tone={k.spark.tone} className="max-md:hidden" />}
              </span>
              <span className="num mt-1 flex min-h-5 flex-wrap items-center gap-x-1.5 text-xs text-muted md:mt-1.5 md:flex-nowrap md:whitespace-nowrap">{k.sub}</span>
            </span>
          </>
        );
        // Phones stack the four figures two by two; the hairlines follow the grid.
        const cls = cx("flex min-w-0 items-start gap-3.5 px-4 py-3.5 text-left md:px-5 md:py-4", i % 2 === 1 && "max-md:border-l max-md:border-line", i >= 2 && "max-md:border-t max-md:border-line");
        return k.onClick ? (
          <button key={k.label} onClick={k.onClick} className={cx(cls, "transition-colors duration-150 hover:bg-canvas/70")}>{body}</button>
        ) : (
          <div key={k.label} className={cls}>{body}</div>
        );
      })}
    </section>
  );
}

type TileTone = "red" | "amber" | "blue" | "violet" | "green" | "neutral";
const TILE: Record<TileTone, string> = {
  red: "bg-danger-tint text-over",
  amber: "bg-warn-tint text-[#B4530A]",
  blue: "bg-sky-tint text-sky",
  violet: "bg-violet-tint text-[#6941C6]",
  green: "bg-tint text-emerald",
  neutral: "bg-warm text-muted",
};

/** Soft tinted square that carries one icon. */
export function IconTile({ tone = "neutral", children, className }: { tone?: TileTone; children: ReactNode; className?: string }) {
  return <span className={cx("grid size-9 shrink-0 place-items-center rounded-lg [&>svg]:size-[18px]", TILE[tone], className)}>{children}</span>;
}

/** The app's one switch. */
export function Toggle({ on, onChange, label, testid }: { on: boolean; onChange: (on: boolean) => void; label: string; testid?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} data-testid={testid} onClick={() => onChange(!on)} className={cx("relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200", on ? "bg-emerald" : "bg-line-strong")}>
      <span className={cx("absolute left-0.5 top-0.5 size-4 rounded-full bg-white shadow-[0_1px_2px_rgb(12_43_30/0.3)] transition-transform duration-200", on && "translate-x-4")} />
    </button>
  );
}

const BLOB = "M0,-100C40,-112 86,-72 100,-22C112,24 82,70 40,92C0,112 -50,100 -82,62C-112,24 -106,-36 -70,-72C-46,-98 -24,-96 0,-100Z";

/** Faint topographic contour lines for the dark emerald callouts. */
export function Topo({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 420 240" preserveAspectRatio="xMaxYMid slice" className={cx("pointer-events-none absolute inset-y-0 right-0 h-full w-[460px] max-w-[70%] text-white/[0.1]", className)} fill="none" stroke="currentColor" strokeWidth={1}>
      {Array.from({ length: 13 }, (_, i) => (
        <path key={i} d={BLOB} transform={`translate(${290 + i * 2} ${122 - i}) scale(${0.16 + i * 0.19} ${0.14 + i * 0.16}) rotate(${i * 9})`} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

/** Dark emerald insight card. The only place a lime button is allowed. */
export function Callout({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <section aria-label={label} className={cx("relative overflow-hidden rounded-xl bg-rail text-white", className)}>
      <Topo />
      <div className="relative">{children}</div>
    </section>
  );
}

/** A site photo cropped to its frame. */
export function Photo({ client, kind, src, alt, className }: { client?: string; kind?: PhotoKind; src?: string; alt?: string; className?: string }) {
  const url = src ?? sitePhoto(client ?? "", kind);
  return <span role="img" aria-label={alt ?? (client ? `Site photo, ${client}` : "Site photo")} className={cx("block shrink-0 overflow-hidden rounded-lg bg-pill bg-cover bg-center", className)} style={{ backgroundImage: `url(${url})` }} />;
}

/** Foreman badge in the crew's colour. */
export function CrewAvatar({ crew, className }: { crew: CrewId; className?: string }) {
  return (
    <span title={CREWS[crew].foreman} aria-hidden className={cx("grid size-9 shrink-0 place-items-center rounded-full text-white", CREW_BG[crew], className)}>
      <HardHat className="size-[18px]" strokeWidth={1.9} />
    </span>
  );
}

/** Thin progress bar: hours used against hours quoted. */
export function Meter({ frac, tone = "bg-emerald", className }: { frac: number; tone?: string; className?: string }) {
  return (
    <span className={cx("block h-1 overflow-hidden rounded-full bg-pill", className)} aria-hidden>
      <motion.span className={cx("block h-full rounded-full", tone)} initial={{ width: 0 }} animate={{ width: `${Math.max(0, Math.min(1, frac)) * 100}%` }} transition={{ duration: 0.6, ease: EASE, delay: 0.1 }} />
    </span>
  );
}
