"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Camera, Check, ChevronRight, HardHat, Lock, MapPin, Navigation, Pin, RotateCcw, Send, TriangleAlert, WifiOff, Wrench } from "lucide-react";
import { AnimatedNumber, EASE, Logo, cx, usd } from "./bits";

const SPRING = { type: "spring", stiffness: 380, damping: 34, mass: 0.9 } as const;

function LiveDot({ className }: { className?: string }) {
  return (
    <span className={cx("relative inline-flex size-2 shrink-0", className)}>
      <span className="absolute inset-0 animate-beacon rounded-full bg-current" />
      <span className="relative size-full rounded-full bg-current" />
    </span>
  );
}

function Photo({ src, className, label }: { src: string; className?: string; label: string }) {
  return <span role="img" aria-label={label} className={cx("block shrink-0 overflow-hidden bg-pill bg-cover bg-center", className)} style={{ backgroundImage: `url(${src})` }} />;
}

// ── Hero: the Overview, rebuilt small ────────────────────────

const NAV = ["Overview", "Clients", "Estimates", "Schedule", "Jobs & billing", "Equipment", "Reports", "Growth"];

const KPIS = [
  { label: "Last week’s revenue", value: "$18,450", sub: "+12% vs. 4-week avg.", spark: [12, 14, 13, 15, 14, 16, 15, 17, 16, 18, 17, 18.4], color: "#146C43" },
  { label: "Last week’s net profit", value: "$3,840", sub: "20.8% net margin", spark: [2.1, 2.6, 2.2, 3, 2.7, 3.2, 2.9, 3.4, 3.1, 3.6, 3.5, 3.84], color: "#146C43" },
  { label: "Booked work", value: "$48,200", sub: "15 crew-days ahead", spark: [31, 33, 32, 36, 35, 39, 41, 40, 44, 43, 46, 48.2], color: "#3D68AD" },
  { label: "Outstanding", value: "$6,050", sub: "2 overdue invoices", spark: [9.6, 9.9, 8.8, 9.2, 8.1, 8.5, 7.4, 7.8, 6.9, 7.2, 6.4, 6.05], color: "#E07A2E" },
];

function Spark({ data, color }: { data: number[]; color: string }) {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const d = data.map((v, i) => `${i ? "L" : "M"}${((i / (data.length - 1)) * 64).toFixed(1)} ${(18 - ((v - min) / (max - min || 1)) * 16).toFixed(1)}`).join("");
  return (
    <svg viewBox="0 0 64 20" className="h-5 w-16 shrink-0" fill="none" aria-hidden>
      <motion.path d={d} stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: EASE, delay: 0.7 }} />
    </svg>
  );
}

const OPS = [
  { crew: "A", foreman: "Marcus Bell", client: "Gary Hollis", job: "Remove 2 storm-damaged pines", photo: "/photos/pines.jpg", price: "$3,800", tone: "bg-emerald", text: "text-emerald", state: "2.4 / 7 hrs", frac: 0.34 },
  { crew: "B", foreman: "Danny Reyes", client: "Joan Abernathy", job: "Crown raise 6 street maples", photo: "/photos/maple.jpg", price: "$1,400", tone: "bg-sky", text: "text-sky", state: "1.8 / 5 hrs", frac: 0.36 },
];

export function OverviewFrame() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line-strong bg-white text-left shadow-pop">
      <div className="flex h-9 items-center gap-1.5 border-b border-line bg-warm px-3.5" aria-hidden>
        {[0, 1, 2].map((i) => <span key={i} className="size-2.5 rounded-full bg-line-strong" />)}
        <span className="mx-auto flex h-5 items-center rounded-md bg-white px-3 text-[11px] font-medium text-muted ring-1 ring-line">Timberline · Ridgeway Tree &amp; Land</span>
        <span className="w-10" />
      </div>
      <div className="flex">
        <aside className="relative hidden w-[190px] shrink-0 bg-rail p-3 md:block" aria-hidden>
          <div className="flex items-center gap-2.5 px-2 py-2">
            <Logo className="size-6" />
            <span className="text-[15px] font-semibold tracking-tight text-white">Timberline</span>
          </div>
          <ul className="mt-4 space-y-0.5">
            {NAV.map((n, i) => (
              <li key={n} className={cx("flex h-9 items-center rounded-lg px-3 text-[13px] font-medium", i === 0 ? "bg-white/10 text-white" : "text-sage")}>{n}</li>
            ))}
          </ul>
        </aside>

        <div className="min-w-0 flex-1 bg-canvas p-3.5 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <p className="text-lg font-semibold tracking-[-0.02em] text-ink sm:text-[24px]">Good morning, Wade</p>
            <p className="hidden h-8 items-center rounded-lg border border-line-strong bg-white px-3 text-xs font-semibold text-ink shadow-card sm:flex">Mon, Dec 14</p>
          </div>

          <div className="mt-4 grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-white shadow-card lg:grid-cols-4">
            {KPIS.map((k, i) => (
              <div key={k.label} className={cx("min-w-0 p-3 sm:p-4", i % 2 === 1 && "border-l border-line", i >= 2 && "border-t border-line lg:border-t-0", i === 2 && "lg:border-l")}>
                <p className="truncate text-[11px] font-medium text-muted sm:text-xs">{k.label}</p>
                <div className="mt-1.5 flex items-end justify-between gap-2">
                  <p className="text-lg font-semibold tracking-[-0.02em] text-ink sm:text-[22px] sm:leading-7">{k.value}</p>
                  <span className="hidden sm:block"><Spark data={k.spark} color={k.color} /></span>
                </div>
                <p className="mt-1 truncate text-[11px] text-muted sm:text-xs">{k.sub}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
            <div className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
              <div className="flex h-12 items-center justify-between gap-3 px-4">
                <p className="text-sm font-semibold text-ink sm:text-[15px]">Field operations</p>
                <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-tint px-2.5 text-[11px] font-semibold text-emerald sm:text-xs"><LiveDot className="!size-1.5" />2 crews on site</span>
              </div>
              <ul>
                {OPS.map((o) => (
                  <li key={o.crew} className="flex items-center gap-3 border-t border-line px-4 py-3">
                    <span className={cx("grid size-8 shrink-0 place-items-center rounded-full text-white", o.tone)}><HardHat className="size-4" strokeWidth={1.9} /></span>
                    <span className="hidden w-24 shrink-0 leading-tight sm:block">
                      <span className={cx("block text-[13px] font-semibold", o.text)}>Crew {o.crew}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted">{o.foreman}</span>
                    </span>
                    <Photo src={o.photo} label={`Site photo, ${o.client}`} className="hidden size-10 rounded-lg sm:block" />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate text-[13px] font-semibold text-ink">{o.client}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted">{o.job}</span>
                    </span>
                    <span className="w-[76px] shrink-0 leading-tight">
                      <span className="block whitespace-nowrap text-xs font-medium text-ink">{o.state}</span>
                      <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-pill">
                        <motion.span className={cx("block h-full rounded-full", o.tone)} initial={{ width: 0 }} animate={{ width: `${o.frac * 100}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.9 }} />
                      </span>
                    </span>
                    <span className="hidden text-sm font-semibold text-ink sm:block">{o.price}</span>
                    <ChevronRight className="hidden size-4 text-faint sm:block" aria-hidden />
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative hidden overflow-hidden rounded-xl bg-rail p-4 text-white lg:block">
              <p className="text-xs font-medium text-sage">Friday scorecard</p>
              <p className="mt-2 text-[26px] font-semibold leading-8 tracking-[-0.02em]">$3,840</p>
              <p className="mt-0.5 text-xs text-mist">real net after overhead · 20.8%</p>
              <div className="mt-4 flex h-1.5 overflow-hidden rounded-full bg-white/10">
                <motion.span className="block h-full rounded-full bg-lime" initial={{ width: 0 }} animate={{ width: "62%" }} transition={{ duration: 1, ease: EASE, delay: 1 }} />
              </div>
              <p className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-lime">Open scorecard<ArrowUpRight className="size-3.5" strokeWidth={2.25} /></p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── 1 · Walk-and-talk visual quoting ─────────────────────────

const TIERS = [
  { key: "good", name: "Good", price: 1850, margin: 31, lines: ["Remove hazard limb over the porch roof"] },
  { key: "better", name: "Better", price: 2650, margin: 36, lines: ["Remove hazard limb over the porch roof", "Crown clean and deadwood, whole oak"] },
  { key: "best", name: "Best", price: 3400, margin: 41, lines: ["Remove hazard limb over the porch roof", "Crown clean and deadwood, whole oak", "Grind the old stump, haul everything"] },
] as const;

const CIRCLES = [
  { cx: 73, cy: 22, rx: 15, ry: 10, rot: -32 },
  { cx: 34, cy: 13, rx: 21, ry: 9, rot: 6 },
  { cx: 84, cy: 60, rx: 8, ry: 6, rot: 0 },
];

export function QuotePreview() {
  const [tier, setTier] = useState(1);
  const t = TIERS[tier];
  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-pill md:aspect-auto md:min-h-[440px]">
        <Photo src="/photos/oak.jpg" label="Yard photo with the limbs to remove circled" className="absolute inset-0 size-full" />
        <svg viewBox="0 0 100 75" preserveAspectRatio="none" className="absolute inset-0 size-full" fill="none" aria-hidden>
          <AnimatePresence>
            {CIRCLES.slice(0, t.lines.length).map((c, i) => (
              <motion.ellipse
                key={i}
                cx={c.cx}
                cy={c.cy}
                rx={c.rx}
                ry={c.ry}
                transform={`rotate(${c.rot} ${c.cx} ${c.cy})`}
                stroke="#F5B301"
                strokeWidth={3}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6, ease: EASE }}
              />
            ))}
          </AnimatePresence>
        </svg>
        <AnimatePresence>
          {CIRCLES.slice(0, t.lines.length).map((c, i) => (
            <motion.span
              key={i}
              className="absolute grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-gold-bright text-xs font-bold text-ink shadow-lift"
              style={{ left: `${c.cx + c.rx * 0.8}%`, top: `${((c.cy - c.ry) / 75) * 100}%` }}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              transition={{ ...SPRING, delay: 0.25 }}
            >
              {i + 1}
            </motion.span>
          ))}
        </AnimatePresence>
        <span className="absolute bottom-3 left-3 inline-flex h-7 items-center gap-1.5 rounded-full bg-rail/85 px-3 text-xs font-medium text-white backdrop-blur"><MapPin className="size-3.5" />Okafor residence · quoted in the yard</span>
      </div>

      <div className="flex min-w-0 flex-col">
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Quote option">
          {TIERS.map((x, i) => (
            <button key={x.key} type="button" onClick={() => setTier(i)} aria-pressed={tier === i} data-testid={`tier-${x.key}`} className={cx("relative rounded-xl border px-2 py-2.5 text-center transition-colors duration-200", tier === i ? "border-emerald bg-tint" : "border-line bg-white hover:border-line-strong")}>
              <span className={cx("block text-xs font-semibold", tier === i ? "text-emerald" : "text-muted")}>{x.name}</span>
              <span className="mt-0.5 block text-[15px] font-semibold text-ink">{usd(x.price)}</span>
            </button>
          ))}
        </div>

        <ul className="mt-4 flex-1 space-y-2">
          <AnimatePresence initial={false}>
            {t.lines.map((l, i) => (
              <motion.li key={l} layout initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} transition={{ duration: 0.25, ease: EASE }} className="flex items-start gap-2.5 rounded-lg border border-line bg-white px-3 py-2.5 text-[13px] leading-snug text-ink">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-gold-bright text-[11px] font-bold">{i + 1}</span>
                {l}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>

        <div className="mt-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-muted">Quote total</p>
            <AnimatedNumber value={t.price} className="text-[26px] font-semibold leading-8 tracking-[-0.02em] text-ink" />
          </div>
          <span className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald px-3.5 text-[13px] font-semibold text-white"><Send className="size-4" />Text to homeowner</span>
        </div>

        <div className="mt-3 rounded-xl bg-rail px-3.5 py-3 text-white">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-sage"><Lock className="size-3.5" />Owner only · margin</span>
            <AnimatedNumber value={t.margin} format={(n) => `${Math.round(n)}%`} className="text-sm font-semibold text-lime" />
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
            <motion.div className="h-full rounded-full bg-lime" animate={{ width: `${t.margin * 2}%` }} initial={false} transition={SPRING} />
          </div>
        </div>
      </div>
    </div>
  );
}

// ── 2 · Crew + heavy iron schedule ───────────────────────────

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
type Block = { id: string; day: number; span?: number; label: string; short?: string; tone: "a" | "b"; half?: "top" | "bottom"; hot?: boolean };
const TONE = { a: "bg-tint text-emerald ring-emerald/25", b: "bg-sky-tint text-sky ring-sky/25" };

function lanes(fixed: boolean): { name: string; sub: string; blocks: Block[] }[] {
  const b = fixed ? 3 : 2;
  return [
    { name: "Crew A", sub: "Marcus", blocks: [{ id: "a1", day: 0, span: 2, label: "Okafor · oak removal", short: "Okafor", tone: "a" }, { id: "a2", day: 2, label: "Hartwell HOA", short: "HOA", tone: "a" }, { id: "a3", day: 3, span: 2, label: "Pruitt · crown reduction", short: "Pruitt", tone: "a" }] },
    { name: "Crew B", sub: "Danny", blocks: [{ id: "b1", day: 0, label: "Ames · storm", short: "Ames", tone: "b" }, { id: "b2", day: b, label: "Delgado · dead pine", short: "Pine", tone: "b" }, { id: "b3", day: 4, label: "Stump route", short: "Grind", tone: "b" }] },
    { name: "Bucket truck", sub: "60 ft", blocks: [{ id: "k1", day: 0, span: 2, label: "Crew A", tone: "a" }, { id: "k2", day: 3, span: 2, label: "Crew A", tone: "a" }] },
    { name: "Spider lift", sub: "72 ft", blocks: [{ id: "s1", day: 2, label: "Crew A", tone: "a", half: fixed ? undefined : "top", hot: !fixed }, { id: "s2", day: b, label: "Crew B", tone: "b", half: fixed ? undefined : "bottom", hot: !fixed }] },
    { name: "Chipper", sub: "18 in", blocks: [{ id: "c1", day: 0, span: 2, label: "Crew A", tone: "a" }, { id: "c2", day: b, label: "Crew B", tone: "b" }] },
    { name: "Mini skid", sub: "Grapple", blocks: [{ id: "m1", day: 0, label: "Crew B", tone: "b" }, { id: "m2", day: 3, span: 2, label: "Crew A", tone: "a" }] },
    { name: "Stump grinder", sub: "Tracked", blocks: [{ id: "g1", day: 4, label: "Crew B", tone: "b" }] },
  ];
}

const IRON = [
  { name: "Bucket truck", note: "Ready · service in 38 hrs", state: "ok" },
  { name: "Chipper", note: "Knives due · 6 hrs over", state: "due" },
  { name: "Stump grinder", note: "Hydraulic service overdue", state: "over" },
] as const;
const IRON_TONE = { ok: "bg-tint text-emerald", due: "bg-warn-tint text-amber-ink", over: "bg-danger-tint text-conflict" };

export function SchedulePreview() {
  const [fixed, setFixed] = useState(false);
  return (
    <div>
      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="grid grid-cols-[76px_minmax(0,1fr)] border-b border-line bg-canvas text-[11px] font-semibold uppercase tracking-wide text-muted sm:grid-cols-[124px_minmax(0,1fr)]">
          <span className="px-2.5 py-2 sm:px-3">Week</span>
          <span className="grid grid-cols-5">{DAYS.map((d) => <span key={d} className="border-l border-line py-2 text-center">{d}</span>)}</span>
        </div>
        {lanes(fixed).map((lane, li) => (
          <div key={lane.name} className={cx("grid grid-cols-[76px_minmax(0,1fr)] sm:grid-cols-[124px_minmax(0,1fr)]", li > 0 && "border-t border-line", li === 2 && "border-t-line-strong")}>
            <span className="min-w-0 px-2.5 py-2.5 leading-tight sm:px-3">
              <span className="block truncate text-xs font-semibold text-ink sm:text-[13px]">{lane.name}</span>
              <span className="block truncate text-[11px] text-muted">{lane.sub}</span>
            </span>
            <span className="relative h-11">
              {[1, 2, 3, 4].map((i) => <span key={i} className="absolute inset-y-0 w-px bg-line" style={{ left: `${i * 20}%` }} />)}
              <span className="absolute inset-y-0 left-0 w-px bg-line" />
              {lane.blocks.map((b) => (
                <motion.span
                  key={b.id}
                  initial={false}
                  animate={{ left: `${b.day * 20}%`, top: b.half === "bottom" ? "50%" : "0%", height: b.half ? "50%" : "100%" }}
                  transition={SPRING}
                  className="absolute p-[3px]"
                  style={{ width: `${(b.span ?? 1) * 20}%` }}
                >
                  <span className={cx("flex size-full items-center justify-center overflow-hidden rounded-md px-1 sm:justify-start text-[10px] font-semibold ring-1 ring-inset transition-colors duration-300 sm:px-2 sm:text-[11px]", b.hot ? "stripe-conflict text-white ring-conflict" : TONE[b.tone])}>
                    <span className="truncate sm:hidden">{b.short ?? b.label.replace("Crew ", "")}</span>
                    <span className="hidden truncate sm:inline">{b.label}</span>
                  </span>
                </motion.span>
              ))}
            </span>
          </div>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {fixed ? (
          <motion.div key="ok" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22, ease: EASE }} className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-emerald/25 bg-tint px-4 py-3.5" data-testid="conflict-resolved">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald text-white"><Check className="size-4" strokeWidth={2.5} /></span>
            <p className="min-w-0 flex-1 text-[13px] leading-snug text-ink"><span className="font-semibold">Conflict cleared.</span> Crew B and the Delgado job moved to Thursday. The spider lift and chipper moved with them.</p>
            <button type="button" onClick={() => setFixed(false)} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold text-emerald transition-colors hover:bg-white"><RotateCcw className="size-3.5" />Replay</button>
          </motion.div>
        ) : (
          <motion.div key="hot" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22, ease: EASE }} className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-coral-line bg-danger-tint px-4 py-3.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-conflict text-white"><TriangleAlert className="size-4" strokeWidth={2.25} /></span>
            <p className="min-w-[180px] flex-1 text-[13px] leading-snug text-ink"><span className="font-semibold">Spider lift is double-booked Wednesday.</span> Crew A at Hartwell HOA and Crew B at Delgado both need it.</p>
            <button type="button" onClick={() => setFixed(true)} data-testid="resolve-conflict" className="inline-flex h-9 items-center rounded-lg bg-emerald px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-emerald-hover">Move Crew B to Thursday</button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-4 rounded-xl border border-line bg-white p-3 sm:p-3.5" data-testid="iron-status">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-0.5">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink"><Wrench className="size-3.5 text-muted" strokeWidth={2.25} />Iron status</p>
          <p className="text-[11px] text-muted">2 machines need service before Friday</p>
        </div>
        <ul className="mt-2.5 grid gap-2 sm:grid-cols-3">
          {IRON.map((m) => (
            <li key={m.name} className="flex items-center gap-2.5 rounded-lg border border-line px-2.5 py-2">
              <span className={cx("grid size-7 shrink-0 place-items-center rounded-md", IRON_TONE[m.state])}>{m.state === "ok" ? <Check className="size-3.5" strokeWidth={2.75} /> : <TriangleAlert className="size-3.5" strokeWidth={2.25} />}</span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-xs font-semibold text-ink">{m.name}</span>
                <span className="mt-0.5 block truncate text-[11px] text-muted">{m.note}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ── 3 · Zero-timer crew app ──────────────────────────────────

type Stage = "ready" | "onsite" | "done";

export function CrewPhonePreview() {
  const [stage, setStage] = useState<Stage>("ready");
  return (
    <div className="grid items-center gap-6 md:grid-cols-[auto_minmax(0,1fr)] md:gap-10">
      <div className="mx-auto w-[272px] rounded-[40px] bg-ink p-2 shadow-pop">
        <div className="overflow-hidden rounded-[32px] bg-canvas">
          <div className="flex h-9 items-center justify-between bg-rail px-5 text-[11px] font-medium text-white">
            <span>7:42</span>
            <span className="flex items-center gap-1.5 text-lime"><WifiOff className="size-3.5" />No signal · saved on phone</span>
          </div>
          <div className="space-y-3 p-3.5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Today · Crew A</p>
              <p className="mt-0.5 text-[17px] font-semibold leading-tight tracking-tight text-ink">Okafor residence</p>
              <p className="text-xs text-muted">Hazard limb over porch · 6 hrs quoted</p>
            </div>

            <div className="rounded-xl border border-gold/50 bg-warn-tint p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-amber-ink"><Pin className="size-3.5" />Pinned site alerts</p>
              <ul className="mt-1.5 space-y-1 text-[13px] font-medium leading-snug text-ink">
                <li>Power line over the drop zone</li>
                <li>Dog in back yard. Keep the gate shut</li>
              </ul>
            </div>

            <div className="relative h-24 overflow-hidden rounded-xl">
              <Photo src="/photos/oak.jpg" label="Work order photo with the limb circled" className="absolute inset-0 size-full" />
              <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="absolute inset-0 size-full" fill="none" aria-hidden>
                <ellipse cx="72" cy="13" rx="17" ry="9" stroke="#F5B301" strokeWidth={3} vectorEffect="non-scaling-stroke" />
              </svg>
              <span className="absolute bottom-1.5 left-1.5 rounded-md bg-rail/85 px-1.5 py-0.5 text-[10px] font-semibold text-white">1 · This limb, not the one beside it</span>
            </div>

            <ul className="grid grid-cols-3 gap-1.5 text-center">
              {[["Drop zone", "Front lawn"], ["Gate", "48 in"], ["Brush", "Haul all"]].map(([k, v]) => (
                <li key={k} className="rounded-lg border border-line bg-white px-1 py-1.5 leading-tight"><span className="block text-[10px] text-muted">{k}</span><span className="block text-[12px] font-semibold text-ink">{v}</span></li>
              ))}
            </ul>

            <div className="flex items-center justify-between rounded-xl border border-line bg-white px-3 py-2.5">
              <span className="leading-tight">
                <span className="block text-[11px] text-muted">Hours on site</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-ink">
                  {stage === "onsite" && <LiveDot className="!size-1.5 text-emerald" />}
                  {stage === "ready" ? "Starts at the gate" : stage === "onsite" ? "Counting on its own" : "5.5 hrs logged"}
                </span>
              </span>
              <span className="rounded-md bg-tint px-2 py-1 text-[10px] font-semibold text-emerald">GEOFENCE</span>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={stage} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18, ease: EASE }}>
                {stage === "ready" && (
                  <button type="button" onClick={() => setStage("onsite")} data-testid="crew-omw" className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-emerald text-base font-semibold text-white transition-transform active:scale-[0.97]"><Navigation className="size-5" />On My Way</button>
                )}
                {stage === "onsite" && (
                  <button type="button" onClick={() => setStage("done")} data-testid="crew-finish" className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-rail text-base font-semibold text-white transition-transform active:scale-[0.97]"><Camera className="size-5" />After Photo &amp; Finish</button>
                )}
                {stage === "done" && (
                  <button type="button" onClick={() => setStage("ready")} data-testid="crew-done" className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-emerald/30 bg-tint text-[15px] font-semibold text-emerald"><Check className="size-5" strokeWidth={2.5} />Job closed · tap to replay</button>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      <ul className="space-y-4">
        {[
          ["No more “which tree?” calls", "The exact tree, drop zone, gate width and haul-or-leave are on the foreman’s phone before the truck rolls."],
          ["Two taps, and the client knows", "On My Way texts the homeowner for you. After Photo & Finish closes the job."],
          ["Hours without a stopwatch", "The clock starts when the truck crosses the geofence and stops when it leaves. Overrun jobs show up on their own."],
          ["Built for bad cell service", "The day’s work orders, photos and site alerts stay on the phone, so a dead zone doesn’t stop the job."],
        ].map(([t, d]) => (
          <li key={t} className="flex gap-3">
            <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-tint text-emerald"><Check className="size-3.5" strokeWidth={2.75} /></span>
            <span><span className="block text-[15px] font-semibold text-ink">{t}</span><span className="mt-0.5 block text-sm leading-relaxed text-muted">{d}</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── 4 · Friday waterfall ─────────────────────────────────────

const REV = 18450;
const AXIS = 20000;
const TAN = "#E8A971";
const STEPS = [
  { label: "Revenue", short: "Rev", amount: REV, start: 0, fill: "#0C2B1E", kind: "total" },
  { label: "Labor", short: "Labor", amount: -7160, start: 11290, fill: TAN, kind: "cost" },
  { label: "Equipment", short: "Iron", amount: -2540, start: 8750, fill: TAN, kind: "cost" },
  { label: "Disposal", short: "Dump", amount: -1220, start: 7530, fill: TAN, kind: "cost" },
  { label: "Gross profit", short: "Gross", amount: 7530, start: 0, fill: "#6FA088", kind: "total" },
  { label: "Overhead", short: "O/H", amount: -3690, start: 3840, fill: TAN, kind: "cost" },
  { label: "Net profit", short: "Net", amount: 3840, start: 0, fill: "#146C43", kind: "net" },
] as const;
const money = (n: number) => `${n < 0 ? "−" : ""}${usd(Math.abs(n))}`;
const compact = (n: number) => `${n < 0 ? "−" : ""}$${(Math.abs(n) / 1000).toFixed(1)}k`;

export function WaterfallPreview() {
  return (
    <div>
      <div className="rounded-xl border border-line bg-white px-3 pb-4 pt-5 sm:px-5" role="img" aria-label="Waterfall: $18,450 revenue, minus labor, equipment and disposal to $7,530 gross profit, minus overhead to $3,840 net profit">
        <div className="mb-8 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-1">
          <p className="text-[15px] font-semibold text-ink">Where the money went</p>
          <p className="text-xs text-muted">Week of Dec 7 · 9 jobs · 2 crews</p>
        </div>
        <div className="flex">
          <div className="relative h-[220px] w-8 shrink-0 sm:w-10" aria-hidden>
            {[0, 5000, 10000, 15000, 20000].map((t) => <span key={t} className="absolute left-0 translate-y-1/2 text-[11px] leading-none text-muted" style={{ bottom: `${(t / AXIS) * 100}%` }}>{t ? `$${t / 1000}k` : "$0"}</span>)}
          </div>
          <div className="relative h-[220px] min-w-0 flex-1">
            {[0, 5000, 10000, 15000, 20000].map((t) => <span key={t} className={cx("absolute inset-x-0 border-t", t ? "border-dashed border-line" : "border-line-strong")} style={{ bottom: `${(t / AXIS) * 100}%` }} />)}
            <div className="absolute inset-0 flex">
              {STEPS.map((s, i) => {
                const h = Math.abs(s.amount) / AXIS;
                const b = s.start / AXIS;
                const cost = s.kind === "cost";
                return (
                  <div key={s.label} className="relative h-full min-w-0 flex-1">
                    {i < STEPS.length - 1 && <span className="absolute left-[88%] w-[24%] border-t border-dashed border-faint/70" style={{ bottom: `${(cost ? b : b + h) * 100}%` }} />}
                    <div className="absolute inset-x-[12%]" style={{ bottom: `${b * 100}%`, height: `${h * 100}%` }}>
                      <motion.div className="size-full rounded-[3px]" style={{ background: s.fill, originY: cost ? 0 : 1 }} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.5, ease: EASE, delay: 0.1 + i * 0.09 }} />
                      <motion.p className={cx("absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-semibold sm:-top-6 sm:text-[13px]", s.kind === "net" ? "text-emerald" : "text-ink")} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 + i * 0.09 }}>
                        <span className="sm:hidden">{compact(s.amount)}</span>
                        <span className="hidden sm:inline">{money(s.amount)}</span>
                      </motion.p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <div className="mt-2.5 flex pl-8 sm:pl-10" aria-hidden>
          {STEPS.map((s) => (
            <p key={s.label} className={cx("min-w-0 flex-1 whitespace-nowrap text-center text-[10px] sm:text-xs", s.kind === "net" ? "font-semibold text-ink" : "text-muted")}>
              <span className="sm:hidden">{s.short}</span>
              <span className="hidden sm:inline">{s.label}</span>
            </p>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {[
          ["Real net profit", "$3,840", "20.8% margin"],
          ["Net / crew-hour", "$40", "96 crew-hours"],
          ["Over estimate", "+7 h", "$805 labor"],
        ].map(([l, v, s], i) => (
          <motion.div key={l} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE, delay: 0.7 + i * 0.07 }} className="min-w-0 rounded-xl border border-line bg-white p-3 sm:p-3.5">
            <p className="truncate text-[11px] text-muted sm:text-xs">{l}</p>
            <p className={cx("mt-1 text-lg font-semibold tracking-[-0.02em] sm:text-xl", i === 0 ? "text-emerald" : "text-ink")}>{v}</p>
            <p className="mt-0.5 truncate text-[11px] text-muted">{s}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
