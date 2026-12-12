"use client";

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, BarChart3, CalendarRange, Check, ChevronDown, Clock, Gift, LoaderCircle, Minus, Moon, PenLine, PhoneCall, ShieldCheck, Smartphone, Sparkles, TrendingDown, TriangleAlert, Wrench, X } from "lucide-react";
import { AnimatedNumber, CARD, DemoLink, EASE, PineTexture, Reveal, SectionHead, Wordmark, btn, cx, usd } from "./bits";
import { CrewPhonePreview, OverviewFrame, QuotePreview, SchedulePreview, WaterfallPreview } from "./Previews";

const WRAP = "mx-auto w-full max-w-[1180px] px-5 sm:px-8";

/** In-page links glide to their section; reduced-motion users jump. */
function useJump() {
  const reduce = useReducedMotion();
  return (id: string) => (e: MouseEvent) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };
}

// ── 1 · Sticky nav ───────────────────────────────────────────

const LINKS = [
  ["why", "The Headaches"],
  ["features", "How It Fixes Them"],
  ["compare", "vs. Jobber"],
  ["plan", "How It Works"],
  ["offer", "Pricing"],
] as const;

function Nav() {
  const jump = useJump();
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 12));
  return (
    <header className={cx("sticky top-0 z-40 border-b backdrop-blur-xl backdrop-saturate-150 transition-[background-color,border-color,box-shadow] duration-300", scrolled ? "border-line bg-white shadow-card" : "border-transparent bg-canvas/40")}>
      <nav aria-label="Main" className={cx(WRAP, "flex h-16 items-center justify-between gap-2 sm:gap-4")}>
        <a href="#top" onClick={jump("top")} aria-label="Timberline, back to top"><Wordmark /></a>
        <ul className="hidden items-center gap-1 lg:flex">
          {LINKS.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} onClick={jump(id)} className="rounded-lg px-3 py-2 text-sm font-medium text-muted transition-colors duration-200 hover:bg-pill/60 hover:text-ink">{label}</a>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-1 sm:gap-2">
          <a href="#offer" onClick={jump("offer")} data-testid="nav-pricing" className="rounded-lg px-2.5 py-2 text-sm font-semibold text-ink transition-colors duration-200 hover:bg-pill/60 lg:hidden">Pricing</a>
          <DemoLink size="md" testid="nav-demo" className="max-sm:px-3">Try Live Demo</DemoLink>
        </div>
      </nav>
    </header>
  );
}

// ── 2 · Hero ─────────────────────────────────────────────────

const HERO = { hidden: {}, show: { transition: { staggerChildren: 0.09, delayChildren: 0.05 } } };
const HERO_ITEM = { hidden: { opacity: 0, y: 22 }, show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE } } };

function Floating({ children, className, delay, drift }: { children: ReactNode; className: string; delay: number; drift: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={cx("absolute z-10", className)} initial={{ opacity: 0, scale: 0.85, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay }}>
      <motion.div
        animate={reduce ? undefined : { y: [0, -drift, 0] }}
        transition={{ duration: 5 + drift / 3, repeat: Infinity, ease: "easeInOut", delay }}
        className="flex items-center gap-2.5 whitespace-nowrap rounded-xl border border-line bg-white/95 px-3 py-2 text-xs font-semibold text-ink shadow-pop backdrop-blur sm:px-3.5 sm:py-2.5 sm:text-[13px]"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

function Hero() {
  const jump = useJump();
  const frame = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: frame, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [50, -50]);
  const rotateX = useTransform(scrollYProgress, [0, 0.45], [9, 0]);
  const scale = useTransform(scrollYProgress, [0, 0.45], [0.965, 1]);
  const near = useTransform(scrollYProgress, [0, 1], [70, -90]);
  const far = useTransform(scrollYProgress, [0, 1], [30, -40]);

  return (
    <section id="top" className="relative overflow-x-clip pb-16 pt-10 sm:pb-24 sm:pt-14">
      {/* Daylight wash behind the headline. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[640px] bg-[radial-gradient(60%_60%_at_50%_0%,rgb(20_108_67/0.10),transparent_70%)]" />
      <motion.div variants={HERO} initial="hidden" animate="show" className={cx(WRAP, "relative text-center")}>
        <motion.p variants={HERO_ITEM} className="mx-auto inline-flex h-8 items-center gap-2 rounded-full border border-emerald/20 bg-tint px-3.5 text-[11px] font-semibold tracking-[0.12em] text-emerald sm:text-xs">
          <span className="size-1.5 rounded-full bg-emerald" />BUILT FOR $1M+ TREE SERVICE COMPANIES
        </motion.p>
        <motion.h1 variants={HERO_ITEM} className="mx-auto mt-6 max-w-[1000px] text-balance text-[36px] font-semibold leading-[1.06] tracking-[-0.035em] text-ink sm:text-[52px] lg:text-[62px]">
          You built a great tree company. <span className="text-emerald">Stop running it on software made for house cleaners.</span>
        </motion.h1>
        <motion.p variants={HERO_ITEM} className="mx-auto mt-6 max-w-[760px] text-pretty text-[16px] leading-relaxed text-muted sm:text-[19px]">
          Crews that know the exact tree without calling you 15 times a day. A bucket truck and chipper that never get promised to two jobs. And every Friday, what you actually kept from a $15k week after labor, iron, dump fees and overhead.
        </motion.p>
        <motion.div variants={HERO_ITEM} className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <DemoLink testid="hero-demo" />
          <a href="#compare" onClick={jump("compare")} className={btn("outline")}>See Why Owners Leave Jobber</a>
        </motion.div>
        <motion.ul variants={HERO_ITEM} className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] font-medium text-muted sm:text-sm">
          {["No timers for the crew to punch", "Crews and heavy iron on one board", "Hands-on Founding setup help"].map((t) => (
            <li key={t} className="flex items-center gap-1.5"><Check className="size-4 text-emerald" strokeWidth={2.75} aria-hidden />{t}</li>
          ))}
        </motion.ul>
      </motion.div>

      <div ref={frame} className={cx(WRAP, "relative mt-[72px] sm:mt-14")} style={{ perspective: 1800 }}>
        <motion.div initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 0.45 }} className="relative">
          <motion.div style={{ y, rotateX, scale, transformOrigin: "50% 0%" }}>
            <OverviewFrame />
          </motion.div>

          {/* On phones the badge rides with the preview, parked in the gap above it, so it can never cover the window title. */}
          <motion.div style={{ y }} className="absolute inset-0 sm:hidden">
            <Floating className="-top-[54px] right-2" delay={1} drift={7}>
              <span className="grid size-7 place-items-center rounded-lg bg-tint text-emerald"><BarChart3 className="size-4" strokeWidth={2.25} /></span>
              <span>Friday real net $3,840 <span className="text-emerald">· 20.8%</span></span>
            </Floating>
          </motion.div>
          <motion.div style={{ y: near }} className="absolute inset-0 hidden sm:block">
            <Floating className="-top-5 right-2 lg:-right-7 lg:top-16" delay={1} drift={7}>
              <span className="grid size-7 place-items-center rounded-lg bg-tint text-emerald"><BarChart3 className="size-4" strokeWidth={2.25} /></span>
              <span>Friday real net $3,840 <span className="text-emerald">· 20.8%</span></span>
            </Floating>
          </motion.div>
          <motion.div style={{ y: far }} className="absolute inset-0">
            <Floating className="-left-1 top-[44%] hidden sm:block lg:-left-9" delay={1.15} drift={9}>
              <span className="grid size-7 place-items-center rounded-lg bg-danger-tint text-conflict"><TriangleAlert className="size-4" strokeWidth={2.25} /></span>
              Spider lift double-booking caught
            </Floating>
          </motion.div>
          <motion.div style={{ y: near }} className="absolute inset-0">
            <Floating className="-bottom-6 left-2 sm:left-auto sm:right-10 lg:-bottom-6 lg:right-20" delay={1.3} drift={6}>
              <span className="relative flex size-2.5 text-emerald"><span className="absolute inset-0 animate-beacon rounded-full bg-current" /><span className="relative size-full rounded-full bg-current" /></span>
              Crew A on site · knows the tree, zero calls
            </Floating>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

// ── 3 · The problem ──────────────────────────────────────────

const PAINS = [
  { icon: PhoneCall, title: "15 phone calls a day from the yard", body: "“Which tree? Where do we drop it? Will the chipper fit through the gate?” The work order says “remove limb,” so your phone starts ringing at 7:15.", fix: "The exact tree, drop zone, gate width and haul-or-leave, circled on a yard photo on the foreman’s phone." },
  { icon: Moon, title: "Texting clients at 6:45 AM, quoting at 9 PM", body: "You walk the yard at 4, write the estimate after dinner and text “on our way” from the truck. By then the homeowner has picked whoever answered first.", fix: "Photo quotes they approve while you’re still in the driveway, and a one-tap On My Way text." },
  { icon: TrendingDown, title: "$15k came in. Where did it go?", body: "Revenue looked fine. Then labor overruns, iron, dump fees and overhead ate it, and with nobody punching a timer you can’t say which job did the damage.", fix: "Real net profit every Friday, with geofence hours flagging the overrun jobs on their own." },
  { icon: CalendarRange, title: "Two crews, one spider lift, Monday morning", body: "The crews are on a calendar. The bucket truck, chipper and stump grinder are on a whiteboard. You find the double-booking when two foremen call at once.", fix: "Crews and heavy iron booked on one board, with conflicts flagged before Monday." },
  { icon: Wrench, title: "A dull chipper wrecks Tuesday", body: "Knives overdue, a hydraulic line weeping, a truck past inspection. You hear about it when three guys are standing around a dead machine on a job.", fix: "Status, hours and overdue service for every machine, in front of you before the breakdown." },
  { icon: Clock, title: "No time left to actually run the company", body: "Generic software was made for maids, plumbers and lawn guys. So you spend your nights bending it around tree work instead of bidding, hiring and growing.", fix: "Built only for tree work, so the hours you get back go to the business and to home." },
];

function Problem() {
  return (
    <section id="why" className="scroll-mt-16 py-20 sm:py-28">
      <div className={WRAP}>
        <SectionHead
          eyebrow="The problem"
          title={<>“You just did $18,450 this week. Why does it feel like you’re working for free?”</>}
          sub="You’re good at tree work. What wears you down is everything around it: the calls, the texts, the double-booked lift, the Friday you can’t explain. These are the six that come up every week."
        />
        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {PAINS.map((p, i) => (
            <Reveal key={p.title} delay={(i % 3) * 0.08}>
              <motion.article whileHover={{ y: -4 }} transition={{ duration: 0.25, ease: EASE }} className={cx(CARD, "flex h-full flex-col p-6 transition-shadow duration-300 hover:shadow-lift sm:p-7")}>
                <span className="grid size-11 place-items-center rounded-xl bg-warn-tint text-amber-ink"><p.icon className="size-5" strokeWidth={2} /></span>
                <p className="mt-5 text-xs font-semibold text-faint">0{i + 1}</p>
                <h3 className="mt-1 text-xl font-semibold tracking-[-0.02em] text-ink">{p.title}</h3>
                <p className="mt-3 flex-1 text-[15px] leading-relaxed text-muted">{p.body}</p>
                <p className="mt-5 flex gap-2.5 border-t border-line pt-4 text-sm font-medium leading-relaxed text-ink"><Check className="mt-0.5 size-4 shrink-0 text-emerald" strokeWidth={2.75} aria-hidden />{p.fix}</p>
              </motion.article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── 4 · Margin-leak calculator ───────────────────────────────

const HRS_LOST = 1.5; // unbilled or overrun crew-hours per crew, per week
const CREW_HOUR = 110; // loaded cost of a crew-hour
const HALF_DAYS = 4; // half-days a year each crew loses to an iron conflict or surprise breakdown
const WEEKS = 48;

function Slider({ label, value, display, min, max, step, onChange, testid }: { label: string; value: number; display: string; min: number; max: number; step: number; onChange: (n: number) => void; testid: string }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium text-muted">{label}</span>
        <span className="text-2xl font-semibold tracking-[-0.02em] text-ink">{display}</span>
      </span>
      <input type="range" className="tl-range mt-3" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} data-testid={testid} aria-valuetext={display} style={{ "--p": `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties} />
      <span className="mt-1 flex justify-between text-xs text-faint" aria-hidden><span>{min >= 1000 ? usd(min) : min}</span><span>{max >= 1000 ? usd(max) : `${max}`}</span></span>
    </label>
  );
}

function Calculator() {
  const [crews, setCrews] = useState(2);
  const [rev, setRev] = useState(18000);
  const overruns = HRS_LOST * crews * CREW_HOUR * WEEKS;
  // A half-day is worth half of one crew’s share of a five-day week.
  const iron = HALF_DAYS * crews * 0.5 * (rev / (crews * 5));
  const total = overruns + iron;
  return (
    <section id="calculator" className="scroll-mt-16 pb-20 sm:pb-28">
      <div className={WRAP}>
        <SectionHead eyebrow="Put a number on it" title="What do overrun hours and iron trouble cost you a year?" sub="Two sliders and deliberately low assumptions. If the number still stings, the real one is probably worse." />
        <Reveal className="mt-12">
          <div className={cx(CARD, "grid overflow-hidden shadow-lift lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]")}>
            <div className="space-y-9 p-6 sm:p-10">
              <Slider label="Number of crews" value={crews} display={`${crews}`} min={1} max={8} step={1} onChange={setCrews} testid="calc-crews" />
              <Slider label="Average weekly revenue" value={rev} display={usd(rev)} min={8000} max={80000} step={1000} onChange={setRev} testid="calc-rev" />
              <p className="text-xs leading-relaxed text-faint">
                <span className="font-semibold text-muted">Conservative estimate.</span> Assumes {HRS_LOST} unbilled or overrun hours per crew each week at ${CREW_HOUR} per loaded crew-hour, plus {HALF_DAYS} half-days a year per crew lost to an iron conflict or surprise breakdown, across {WEEKS} working weeks. Your real numbers will differ, and the Friday Scorecard shows them.
              </p>
            </div>
            <div className="relative overflow-hidden bg-rail p-6 text-white sm:p-10">
              <PineTexture trees={false} />
              <div className="relative">
                <p className="text-sm font-medium text-sage">Conservative estimate of what leaks out each year</p>
                <p className="mt-2 text-[48px] font-semibold leading-none tracking-[-0.03em] text-lime sm:text-[64px]" data-testid="calc-total"><AnimatedNumber value={total} /></p>
                <p className="mt-2 text-sm text-mist">about <AnimatedNumber value={total / WEEKS} className="font-semibold text-white" /> every working week</p>
                <dl className="mt-8 space-y-4">
                  {[
                    ["Overrun hours", `${HRS_LOST} hrs a week per crew, never billed`, overruns],
                    ["Iron conflicts and breakdowns", `${HALF_DAYS} half-days a year per crew, parked`, iron],
                  ].map(([l, s, v]) => (
                    <div key={l as string}>
                      <div className="flex items-baseline justify-between gap-4">
                        <dt className="text-[15px] font-semibold">{l}</dt>
                        <dd className="text-[15px] font-semibold"><AnimatedNumber value={v as number} /></dd>
                      </div>
                      <p className="mt-0.5 text-[13px] text-sage">{s}</p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <motion.div className="h-full rounded-full bg-lime/80" initial={false} animate={{ width: `${((v as number) / total) * 100}%` }} transition={{ type: "spring", stiffness: 200, damping: 30 }} />
                      </div>
                    </div>
                  ))}
                </dl>
                <DemoLink tone="lime" className="mt-9 w-full sm:w-auto" testid="calc-demo">See the live Friday Scorecard</DemoLink>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

// ── 5 · The guide ────────────────────────────────────────────

function Guide() {
  return (
    <section className="relative overflow-hidden bg-rail py-24 text-white sm:py-32">
      <PineTexture />
      <div className={cx(WRAP, "relative")}>
        <Reveal className="mx-auto max-w-4xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-lime">Why Timberline exists</p>
          <blockquote className="mt-6 text-balance text-[30px] font-semibold leading-[1.15] tracking-[-0.03em] sm:text-[46px]">
            “I’ve run the saw. I’ve priced the removals. I know why crews refuse to punch timers.”
          </blockquote>
          <p className="mx-auto mt-7 max-w-2xl text-pretty text-[16px] leading-relaxed text-mist sm:text-lg">
            Timberline was built by a former tree company owner for multi-crew arborists. It handles the handful of things a tree company fights with every week, and leaves out the clutter built for every other trade.
          </p>
        </Reveal>
        <div className="mx-auto mt-12 grid max-w-4xl gap-px overflow-hidden rounded-2xl bg-white/10 sm:grid-cols-3">
          {[
            ["Fewer calls from the yard", "The tree, drop zone and gate width are on the photo, so nobody has to ask."],
            ["Fewer nights on quotes", "Quote standing next to the tree and send it before you pull out."],
            ["No more mystery Fridays", "Real net after labor, iron, dump fees and overhead."],
          ].map(([t, d], i) => (
            <Reveal key={t} delay={i * 0.08} className="bg-rail p-6">
              <p className="text-[15px] font-semibold text-white">{t}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-sage">{d}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── 6 · Feature showcase ─────────────────────────────────────

const FEATURES = [
  { key: "quote", icon: PenLine, tab: "Photo quotes", title: "Stop writing quotes at 9 PM", body: "Walk the yard, circle the tree on a photo, offer Good, Better and Best, and text it before you leave the driveway. Homeowners approve while you’re the only bid in front of them. Only you see the margin.", Preview: QuotePreview },
  { key: "schedule", icon: CalendarRange, tab: "Crew + iron", title: "Stop finding the double-booked lift on Monday", body: "Crews sit on one board with the bucket truck, chipper, spider lift, mini skid and stump grinder. A machine promised twice gets flagged, and overdue knives, hydraulics and truck service show up before they break on a job.", Preview: SchedulePreview },
  { key: "crew", icon: Smartphone, tab: "Crew view", title: "Stop taking 15 calls a day from the yard", body: "The foreman’s phone shows the circled tree, drop zone, gate width and haul-or-leave. On My Way texts the client. Hours come from the geofence, so nobody punches a timer.", Preview: CrewPhonePreview },
  { key: "money", icon: BarChart3, tab: "Friday profit", title: "Stop guessing where the $15k went", body: "Every Friday: revenue minus labor, iron, dump fees and overhead, down to what you actually kept and which jobs ran over.", Preview: WaterfallPreview },
] as const;

function Features() {
  const [active, setActive] = useState(0);
  const f = FEATURES[active];
  return (
    <section id="features" className="scroll-mt-16 py-20 sm:py-28">
      <div className={WRAP}>
        <SectionHead eyebrow="Four headaches, handled" title="The four things that eat your week, and what replaces them." sub="Pick the one that cost you the most last week. These are working previews, so click around." />

        <Reveal className="mt-12 grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-6">
          <div role="tablist" aria-label="Features" className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:flex lg:flex-col lg:gap-2.5">
            {FEATURES.map((x, i) => {
              const on = i === active;
              return (
                <button key={x.key} type="button" role="tab" id={`tab-${x.key}`} aria-selected={on} aria-controls="feature-panel" onClick={() => setActive(i)} data-testid={`feature-tab-${x.key}`} className={cx("relative min-w-0 rounded-xl border px-3 py-2.5 text-left transition-colors duration-200 lg:rounded-2xl lg:border-transparent lg:p-5", on ? "border-transparent" : "border-line bg-white/50 hover:bg-white/80 lg:bg-transparent")}>
                  {on && <motion.span layoutId="feature-active" className="absolute inset-0 rounded-xl border border-line bg-white shadow-lift lg:rounded-2xl" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
                  <span className="relative flex items-center gap-2.5 lg:items-start lg:gap-3.5">
                    <span className={cx("grid size-8 shrink-0 place-items-center rounded-lg transition-colors duration-200 lg:size-10 lg:rounded-xl", on ? "bg-emerald text-white" : "bg-pill text-muted")}><x.icon className="size-4 lg:size-5" strokeWidth={2} /></span>
                    <span className="min-w-0">
                      <span className={cx("block truncate text-sm font-semibold lg:hidden", on ? "text-ink" : "text-muted")}>{x.tab}</span>
                      <span className={cx("hidden text-[15px] font-semibold leading-snug lg:block", on ? "text-ink" : "text-muted")}>{x.title}</span>
                      <span className={cx("mt-1.5 hidden overflow-hidden text-[13px] leading-relaxed text-muted transition-[max-height,opacity] duration-300 lg:block", on ? "max-h-40 opacity-100" : "max-h-0 opacity-0")}>{x.body}</span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div id="feature-panel" role="tabpanel" aria-labelledby={`tab-${f.key}`} className={cx(CARD, "flex min-w-0 flex-col justify-center bg-canvas p-4 shadow-lift sm:p-6 lg:min-h-[540px]")}>
            <div className="mb-4 lg:hidden">
              <h3 className="text-lg font-semibold tracking-[-0.02em] text-ink">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{f.body}</p>
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={f.key} initial={{ opacity: 0, y: 14, scale: 0.985, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, y: -10, scale: 0.985, filter: "blur(6px)" }} transition={{ duration: 0.32, ease: EASE }}>
                <f.Preview />
              </motion.div>
            </AnimatePresence>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

// ── 7 · Comparison ───────────────────────────────────────────

const ROWS = [
  ["Running crews without 15 phone calls a day", "The exact tree, drop zone, gate width and haul-or-leave are circled on a yard photo on the foreman’s phone.", "A plain-text line item says “remove limb.” Your phone rings at 7:15 asking which one."],
  ["Keeping clients in the loop", "Photo quotes approved from the driveway and a one-tap On My Way text. Add Growth for missed-call text-back and review requests.", "Estimates you type up at 9 PM and arrival texts you send yourself at 6:45 AM."],
  ["Knowing where the money actually went", "Friday net profit after labor, iron, dump fees and overhead. Geofence hours flag overrun jobs with nobody punching a timer.", "Revenue and job totals. Overhead and iron stay in a spreadsheet, and hours depend on timers the crew forgets."],
  ["Scheduling crews and heavy iron together", "Bucket truck, chipper, spider lift, mini skid and stump grinder booked beside the crews, with double-bookings flagged before Monday.", "Crews get scheduled. The iron lives on a whiteboard until two foremen show up for the same lift."],
  ["Keeping equipment running, not broken on a job", "Status, hours and overdue service on every machine, from chipper knives to hydraulics to trucks, before it wrecks Tuesday.", "Built around people and visits. Service intervals live on a clipboard or in somebody’s head."],
  ["Getting time back to run the business", "Built only for tree work, so there is nothing to bend. Quote in the yard, dispatch once, read Friday in a minute.", "Built to fit maids, plumbers and lawn guys too, so your evenings go to making it fit tree work."],
];

function Compare() {
  return (
    <section id="compare" className="scroll-mt-16 bg-warm py-20 sm:py-28">
      <div className={WRAP}>
        <SectionHead eyebrow="Timberline vs. Jobber / SingleOps" title="Same week, two very different Fridays." sub="Generic field-service software has to work for plumbers, maids and lawn crews. Here is what that costs a tree company, one headache at a time." />
        <Reveal className="mt-12">
          <div className={cx(CARD, "overflow-hidden shadow-lift")}>
            <div className="hidden grid-cols-[minmax(0,0.8fr)_minmax(0,1.1fr)_minmax(0,1.1fr)] border-b border-line md:grid">
              <p className="px-6 py-5 text-xs font-semibold uppercase tracking-[0.1em] text-faint">What breaks your week</p>
              <p className="border-x border-emerald/20 bg-tint px-6 py-5 text-[15px] font-semibold text-emerald">Your week with Timberline</p>
              <p className="px-6 py-5 text-[15px] font-semibold text-muted">Your week on Jobber / SingleOps</p>
            </div>
            {ROWS.map(([what, us, them], i) => (
              <motion.div key={what} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.4, ease: EASE, delay: i * 0.05 }} className={cx("grid md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.1fr)_minmax(0,1.1fr)]", i > 0 && "border-t border-line")}>
                <p className="px-5 pb-1 pt-5 text-[15px] font-semibold text-ink md:px-6 md:py-5">{what}</p>
                <p className="flex gap-3 px-5 py-2.5 text-sm leading-relaxed text-ink md:border-x md:border-emerald/20 md:bg-tint/60 md:px-6 md:py-5">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-emerald text-white"><Check className="size-3" strokeWidth={3} /></span>
                  <span><span className="font-semibold text-emerald md:hidden">Your week with Timberline: </span>{us}</span>
                </p>
                <p className="flex gap-3 px-5 pb-5 pt-1 text-sm leading-relaxed text-muted md:px-6 md:py-5">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-pill text-faint"><Minus className="size-3" strokeWidth={3} /></span>
                  <span><span className="font-semibold md:hidden">Your week on Jobber / SingleOps: </span>{them}</span>
                </p>
              </motion.div>
            ))}
          </div>
          <p className="mt-4 text-center text-xs text-faint">Comparison reflects our read of standard plans and public product information. Jobber and SingleOps are trademarks of their respective owners.</p>
        </Reveal>
      </div>
    </section>
  );
}

// ── 8 · The plan ─────────────────────────────────────────────

const PLAN = [
  ["We set it up with you, hands-on", "Founding members get real setup help. We load your clients, pricebook and iron list with you, and you check it before a crew ever sees it."],
  ["Test it on 1 crew for 14 days", "One foreman opens one simple view: today’s job, the circled tree, the site alerts and two buttons. The rest of the company keeps running the way it does now."],
  ["On Friday, read your real net in 60 seconds", "One screen: what came in, what labor, iron, dump fees and overhead took, and what you actually kept."],
];

function Plan() {
  return (
    <section id="plan" className="scroll-mt-16 py-20 sm:py-28">
      <div className={WRAP}>
        <SectionHead eyebrow="How it works" title="Three steps. No lost week." />
        <ol className="relative mt-14 grid gap-4 md:grid-cols-3 md:gap-6">
          <motion.span aria-hidden className="absolute left-[16%] right-[16%] top-7 hidden h-px origin-left bg-line-strong md:block" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 1, ease: EASE, delay: 0.2 }} />
          {PLAN.map(([t, d], i) => (
            <Reveal key={t} delay={i * 0.12}>
              <li className="relative flex gap-4 md:block md:text-center">
                <span className="relative grid size-14 shrink-0 place-items-center rounded-2xl bg-emerald text-xl font-semibold text-white shadow-lift md:mx-auto">{i + 1}</span>
                <span className="block">
                  <span className="block text-lg font-semibold leading-snug tracking-[-0.02em] text-ink md:mt-6 md:text-xl">{t}</span>
                  <span className="mt-2 block text-[15px] leading-relaxed text-muted">{d}</span>
                </span>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ── 9 · Founding offer ───────────────────────────────────────

type PlanKey = "starter" | "fleet";
type Pick = { plan: PlanKey; growth: boolean };

const CORE = ["Walk-and-Talk Visual Quoting", "Photo Work Orders", "Crew Mobile View + Passive Geofence Hours", "Crew + Heavy Equipment Scheduling & Maintenance Tracking", "Friday Net Profit Scorecard"];

const PLANS: { key: PlanKey; name: string; price: number; regular: number; fits: string; limits: string; lead: string | null; features: string[] }[] = [
  { key: "starter", name: "Starter", price: 79, regular: 99, fits: "For one or two crews that are done with the 7:15 AM “which tree?” call.", limits: "Up to 2 crews · unlimited users", lead: null, features: CORE },
  { key: "fleet", name: "Fleet", price: 139, regular: 179, fits: "For multi-crew companies with a yard full of iron to keep booked and running.", limits: "Unlimited crews · unlimited users · unlimited heavy iron", lead: "Everything in Starter, plus:", features: ["Multi-crew dispatch on one board", "Yard-wide equipment conflict alerts", "Yard-wide maintenance tracking for every machine"] },
];

const GROWTH = [
  "1-line embeddable Website Photo-to-Ballpark Estimator (plus a hosted quote link) with website-to-revenue attribution",
  "After-Hours AI Answering (voice + SMS lead capture)",
  "10-Second Missed-Call Text-Back with photo intake",
  "After-Photo Google Review Engine",
  "Automated Quote Chaser & Past-Client / Storm Reactivation Blasts",
];

const TERMS = ["Test it on 1 crew for 14 days", "Unlimited users. No per-seat fees. No 12-month contract."];

function Offer({ onClaim }: { onClaim: (pick: Pick) => void }) {
  return (
    <section id="offer" className="scroll-mt-16 pb-20 sm:pb-28">
      <div className={WRAP}>
        <SectionHead
          eyebrow="Founding 20 pricing"
          title="Get your week back for less than one blown crew-hour."
          sub="The first 20 tree companies lock in the Founding rate for life. No per-seat math, no annual contract, and you prove it on one crew before the whole company moves."
        />

        <div className="mt-12 grid gap-5 md:grid-cols-2">
          {PLANS.map((p, i) => {
            const hot = p.key === "fleet";
            return (
              <Reveal key={p.key} delay={i * 0.08} className="h-full">
                <article data-testid={`plan-${p.key}`} className={cx("relative flex h-full flex-col overflow-hidden rounded-[24px] p-6 sm:p-8", hot ? "bg-rail text-white shadow-pop ring-2 ring-lime" : "border border-line bg-white shadow-card")}>
                  {hot && <PineTexture trees={false} />}
                  <div className="relative flex flex-1 flex-col">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-xl font-semibold tracking-[-0.02em]">{p.name}</h3>
                      {hot && <span className="inline-flex h-7 items-center rounded-full bg-lime px-3 text-[11px] font-bold uppercase tracking-[0.1em] text-rail-deep">Most Popular</span>}
                    </div>
                    <p className={cx("mt-2 text-sm leading-relaxed", hot ? "text-mist" : "text-muted")}>{p.fits}</p>
                    <p className="mt-6 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                      <span className="text-[52px] font-semibold leading-none tracking-[-0.03em]">${p.price}</span>
                      <span className={cx("text-base", hot ? "text-mist" : "text-muted")}>/mo</span>
                      <span className={cx("inline-flex h-6 items-center rounded-md px-2 text-[11px] font-semibold uppercase tracking-wide", hot ? "bg-white/10 text-lime" : "bg-tint text-emerald")}>Founding Rate</span>
                    </p>
                    <p className={cx("mt-2.5 text-sm", hot ? "text-sage" : "text-muted")}>Regular <s>${p.regular}/mo</s>. Locked for life for the Founding 20.</p>
                    <p className={cx("mt-4 text-sm font-semibold", hot ? "text-white" : "text-ink")}>{p.limits}</p>

                    <ul className={cx("mt-5 space-y-2 rounded-xl p-4 text-sm font-semibold", hot ? "bg-white/[0.07] text-white" : "bg-tint/70 text-ink")}>
                      {TERMS.map((t) => (
                        <li key={t} className="flex gap-2.5"><ShieldCheck className={cx("mt-0.5 size-4 shrink-0", hot ? "text-lime" : "text-emerald")} strokeWidth={2.25} aria-hidden />{t}</li>
                      ))}
                    </ul>

                    {p.lead && <p className="mt-6 text-sm font-semibold text-lime">{p.lead}</p>}
                    <ul className={cx("flex-1 space-y-2.5 text-[15px]", p.lead ? "mt-3" : "mt-6")}>
                      {p.features.map((f) => (
                        <li key={f} className="flex gap-3">
                          <span className={cx("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full", hot ? "bg-lime text-rail-deep" : "bg-emerald text-white")}><Check className="size-3" strokeWidth={3} aria-hidden /></span>
                          <span className={hot ? "text-white" : "text-ink"}>{f}</span>
                        </li>
                      ))}
                    </ul>

                    <button type="button" onClick={() => onClaim({ plan: p.key, growth: false })} data-testid={`claim-open-${p.key}`} className={cx(btn(hot ? "lime" : "emerald"), "mt-8 w-full")}>
                      Claim {p.name} Founding Spot
                      <ArrowRight className="size-[18px] transition-transform duration-200 group-hover:translate-x-1" strokeWidth={2.25} aria-hidden />
                    </button>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>

        <Reveal className="mt-5">
          <article data-testid="plan-growth" className={cx(CARD, "grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.5fr)] lg:gap-10")}>
            <div className="flex flex-col">
              <p className="inline-flex h-7 items-center gap-1.5 self-start rounded-full bg-tint px-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-emerald"><Sparkles className="size-3.5" aria-hidden />Optional add-on</p>
              <h3 className="mt-4 text-xl font-semibold tracking-[-0.02em] text-ink">Timberline Growth Add-On</h3>
              <p className="mt-3 flex items-baseline gap-2">
                <span className="text-[40px] font-semibold leading-none tracking-[-0.03em] text-ink">+$99</span>
                <span className="text-base text-muted">/mo</span>
              </p>
              <p className="mt-3 text-sm leading-relaxed text-muted">Stop losing the jobs that call while you’re up a tree. 100% automated software on top of either plan. No agency retainers.</p>
              <button type="button" onClick={() => onClaim({ plan: "fleet", growth: true })} data-testid="claim-open-growth" className={cx(btn("outline", "md"), "mt-5 h-11 self-start")}>
                Add Growth to my spot
                <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" strokeWidth={2.25} aria-hidden />
              </button>
            </div>
            <ul className="grid content-center gap-x-8 gap-y-3 text-[15px] text-ink sm:grid-cols-2">
              {GROWTH.map((g) => (
                <li key={g} className="flex gap-3">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-tint text-emerald"><Check className="size-3" strokeWidth={3} aria-hidden /></span>
                  <span>{g}</span>
                </li>
              ))}
            </ul>
          </article>
          <p className="mt-3 text-center text-[13px] italic text-faint">Need a full tree-company website rebuild or local SEO? Ask about our separate Arbor Leads Partner Package.</p>
        </Reveal>

        <Reveal className="mt-8 grid gap-5 md:grid-cols-2">
          <div className={cx(CARD, "flex gap-4 p-6")}>
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-tint text-emerald"><Gift className="size-5" strokeWidth={2} aria-hidden /></span>
            <div>
              <p className="text-[16px] font-semibold text-ink">Hands-on Founding setup help</p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">We load your clients, pricebook and iron list with you and walk your foremen through the crew view. You are not left alone with an import screen.</p>
            </div>
          </div>
          <div className="flex gap-4 rounded-2xl border border-emerald/25 bg-tint/70 p-6">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald text-white"><ShieldCheck className="size-5" strokeWidth={2} aria-hidden /></span>
            <div>
              <p className="text-[16px] font-semibold text-ink">14-Day 1-Crew Guarantee</p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">Run it on one crew for two weeks. If your foreman and office don’t love it, cancel in one click. Zero annual contracts, zero lock-in.</p>
            </div>
          </div>
        </Reveal>
        <div className="mt-8 text-center"><DemoLink tone="outline" testid="offer-demo">Not ready? Try the live demo first</DemoLink></div>
      </div>
    </section>
  );
}

const FIELD = "mt-1.5 h-11 w-full rounded-lg border border-line-strong bg-white px-3 text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-faint focus:border-emerald focus:ring-4 focus:ring-emerald/15";
const GENERIC_ERROR = "That didn’t go through. Check your connection and try again.";

function ClaimModal({ initial, onClose }: { initial: Pick; onClose: () => void }) {
  const [plan, setPlan] = useState<PlanKey>(initial.plan);
  const [growth, setGrowth] = useState(initial.growth);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending) return;
    const data = new FormData(e.currentTarget);
    const field = (k: string) => String(data.get(k) ?? "").trim();
    const name = field("name");
    setSending(true);
    setError(null);
    let message = GENERIC_ERROR;
    try {
      const res = await fetch("/api/founding-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, company: field("company"), crews: field("crews"), phone: field("phone"), email: field("email"), plan, growth }),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (res.ok && json?.ok) {
        setSent(name.split(/\s+/)[0] || "there");
        return;
      }
      if (res.status === 400 && json?.error) message = json.error;
    } catch {
      // Network failure: the generic message already says what to do.
    }
    setError(message);
    setSending(false);
  };

  const chosen = PLANS.find((p) => p.key === plan) ?? PLANS[0];
  const total = chosen.price + (growth ? 99 : 0);

  return (
    <motion.div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose} className="fixed inset-0 cursor-default bg-rail-deep/60 backdrop-blur-sm" />
      <motion.div role="dialog" aria-modal="true" aria-labelledby="claim-title" data-testid="claim-modal" className="relative max-h-[100dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 shadow-pop sm:max-h-[calc(100dvh-3rem)] sm:max-w-[480px] sm:rounded-3xl sm:p-8" initial={{ y: 40, scale: 0.97 }} animate={{ y: 0, scale: 1 }} exit={{ y: 24, scale: 0.98 }} transition={{ type: "spring", stiffness: 380, damping: 34 }}>
        <button type="button" onClick={onClose} aria-label="Close" data-testid="claim-close" className="absolute right-4 top-4 grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-pill hover:text-ink"><X className="size-5" /></button>
        <AnimatePresence mode="wait" initial={false}>
          {sent ? (
            <motion.div key="done" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE }} className="py-6 text-center" data-testid="claim-success">
              <span className="mx-auto grid size-16 place-items-center rounded-full bg-tint">
                <svg viewBox="0 0 24 24" className="size-8 text-emerald" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, ease: EASE, delay: 0.15 }} />
                </svg>
              </span>
              <h3 id="claim-title" className="mt-5 text-2xl font-semibold tracking-[-0.02em] text-ink">You’re on the list, {sent}.</h3>
              <p className="mx-auto mt-2 max-w-xs text-[15px] leading-relaxed text-muted">We have your request for <span className="font-semibold text-ink">{chosen.name} ${chosen.price}/mo{growth ? " + Growth $99/mo" : ""}</span> and will reach out to set up your 1-crew, 14-day test. Until then, take the live demo for a spin.</p>
              <DemoLink className="mt-6 w-full" testid="claim-demo" />
            </motion.div>
          ) : (
            <motion.form key="form" onSubmit={submit} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.18 }} data-testid="claim-form" aria-busy={sending}>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-emerald">Founding 20</p>
              <h3 id="claim-title" className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-ink">Claim Founding Spot</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">No card needed. Run it on one crew for two weeks. If your foreman and office don’t love it, cancel in one click.</p>

              <fieldset className="mt-5">
                <legend className="text-[13px] font-medium text-ink">Your plan</legend>
                <div className="mt-1.5 grid grid-cols-2 gap-2.5">
                  {PLANS.map((p) => {
                    const on = plan === p.key;
                    return (
                      <label key={p.key} data-testid={`claim-plan-${p.key}`} className={cx("relative cursor-pointer rounded-xl border px-3.5 py-3 transition-colors duration-150 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-emerald/15", on ? "border-emerald bg-tint" : "border-line-strong bg-white hover:border-emerald/40")}>
                        <input type="radio" name="plan" value={p.key} checked={on} onChange={() => setPlan(p.key)} className="sr-only" />
                        <span className={cx("block text-[13px] font-semibold", on ? "text-emerald" : "text-muted")}>{p.name}</span>
                        <span className="mt-0.5 block text-[17px] font-semibold tracking-[-0.01em] text-ink">${p.price}/mo</span>
                        <span className="mt-0.5 block text-[11px] leading-snug text-muted">{p.key === "starter" ? "Up to 2 crews" : "Unlimited crews + iron"}</span>
                      </label>
                    );
                  })}
                </div>
                <label data-testid="claim-growth" className={cx("mt-2.5 flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 transition-colors duration-150", growth ? "border-emerald bg-tint" : "border-line-strong bg-white hover:border-emerald/40")}>
                  <input type="checkbox" name="growth" checked={growth} onChange={(e) => setGrowth(e.target.checked)} className="size-[18px] shrink-0 accent-[#146c43]" />
                  <span className="min-w-0 leading-tight">
                    <span className="block text-sm font-semibold text-ink">+ Timberline Growth $99/mo</span>
                    <span className="mt-0.5 block text-[11px] text-muted">Optional. Missed-call text-back, after-hours answering, reviews.</span>
                  </span>
                </label>
              </fieldset>

              <div className="mt-4 space-y-3.5">
                <label className="block text-[13px] font-medium text-ink">Your name<input ref={first} name="name" required minLength={2} maxLength={80} autoComplete="name" placeholder="Wade Ridgeway" className={FIELD} /></label>
                <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-3">
                  <label className="block text-[13px] font-medium text-ink">Company<input name="company" required minLength={2} maxLength={120} autoComplete="organization" placeholder="Ridgeway Tree & Land" className={FIELD} /></label>
                  <label className="block text-[13px] font-medium text-ink">Crews
                    <select name="crews" defaultValue="2" className={FIELD}>{["1", "2", "3", "4", "5+"].map((c) => <option key={c}>{c}</option>)}</select>
                  </label>
                </div>
                <label className="block text-[13px] font-medium text-ink">Phone<input name="phone" type="tel" required maxLength={30} autoComplete="tel" inputMode="tel" placeholder="(555) 010-0142" className={FIELD} /></label>
                <label className="block text-[13px] font-medium text-ink">Email<input name="email" type="email" required maxLength={160} autoComplete="email" placeholder="you@yourtreeco.com" className={FIELD} /></label>
              </div>

              {error && <p role="alert" data-testid="claim-error" className="mt-4 flex gap-2 rounded-lg border border-coral-line bg-danger-tint px-3 py-2.5 text-[13px] font-medium leading-snug text-over"><TriangleAlert className="mt-px size-4 shrink-0" strokeWidth={2.25} aria-hidden />{error}</p>}

              <button type="submit" disabled={sending} data-testid="claim-submit" className={cx(btn("emerald"), "mt-5 w-full disabled:pointer-events-none disabled:opacity-70")}>
                {sending ? <><LoaderCircle className="size-[18px] animate-spin" aria-hidden />Sending…</> : <>Claim My Founding Spot · ${total}/mo</>}
              </button>
              <p className="mt-2.5 text-center text-[11px] text-faint">Founding rate locked for life. No 12-month contract.</p>
            </motion.form>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}

// ── 10 · FAQ ─────────────────────────────────────────────────

const FAQ = [
  ["Will my field guys actually use it?", "They only have to do two things: tap On My Way, and take an after photo. Hours come from the geofence, so there is no timer to forget. It’s one screen with big buttons that work with gloves on, and we walk your foremen through it during setup."],
  ["How hard is switching from Jobber?", "You don’t rip anything out on day one. Founding members get hands-on setup help: send us your client and pricebook export and we load it with you. Then test it on 1 crew for 14 days while the rest of the company runs as usual."],
  ["What does it cost, and what’s the catch?", "Starter is $79/mo for up to 2 crews and Fleet is $139/mo for unlimited crews and iron. Those are Founding rates, locked for life for the first 20 companies. Unlimited users, no per-seat fees and no 12-month contract. Growth is an optional +$99/mo add-on."],
  ["What if my crews have no cell signal?", "The crew view is built for bad cell service. The day’s work orders, photos and site alerts stay on the phone, so a foreman in a dead zone can still see exactly what to cut. Updates go through when the truck is back in range."],
  ["Do I still need QuickBooks?", "Yes, and you should keep it. Timberline runs the field and shows job profit, and QuickBooks stays your books. Invoices and payments go across through a QuickBooks-ready export and sync, so your bookkeeper keeps working the way they do now."],
  ["Can I test it right now?", "Yes. The live demo is the real product loaded with a sample tree company. There’s no signup and no sales call. Open it and click around."],
];

function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="scroll-mt-16 bg-warm pb-14 pt-20 sm:pb-16 sm:pt-28">
      <div className={cx(WRAP, "max-w-[820px]")}>
        <SectionHead eyebrow="Straight answers" title="The questions every owner asks." />
        <Reveal className="mt-10 space-y-3">
          {FAQ.map(([q, a], i) => {
            const on = open === i;
            return (
              <div key={q} className={cx(CARD, "overflow-hidden transition-shadow duration-300", on && "shadow-lift")}>
                <h3>
                  <button type="button" onClick={() => setOpen(on ? null : i)} aria-expanded={on} aria-controls={`faq-${i}`} data-testid={`faq-${i}`} className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left sm:px-6">
                    <span className="text-[16px] font-semibold text-ink sm:text-[17px]">{q}</span>
                    <motion.span animate={{ rotate: on ? 180 : 0 }} transition={{ duration: 0.25, ease: EASE }} className={cx("grid size-8 shrink-0 place-items-center rounded-full transition-colors duration-200", on ? "bg-emerald text-white" : "bg-pill text-muted")}><ChevronDown className="size-4" strokeWidth={2.5} /></motion.span>
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {on && (
                    <motion.div id={`faq-${i}`} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }} className="overflow-hidden">
                      <p className="px-5 pb-6 text-[15px] leading-relaxed text-muted sm:px-6" data-testid={`faq-answer-${i}`}>{a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </Reveal>
      </div>
    </section>
  );
}

// ── 11 · Final band + footer ─────────────────────────────────

function Final() {
  const jump = useJump();
  return (
    <footer className="relative overflow-hidden bg-rail text-white">
      <PineTexture />
      <div className={cx(WRAP, "relative pb-10 pt-20 sm:pt-24")}>
        <Reveal className="mx-auto max-w-4xl text-center">
          <h2 className="text-balance text-[34px] font-semibold leading-[1.08] tracking-[-0.035em] sm:text-[56px]">Stop guessing where the money went. <span className="text-lime">Run your tree company like a $3M operation.</span></h2>
          <p className="mx-auto mt-6 max-w-xl text-[16px] leading-relaxed text-mist sm:text-lg">Keep fielding the calls and next Friday looks like this one. Or open the demo and see a week where the crews, the iron and the money are all in front of you.</p>
          <DemoLink tone="lime" className="mt-9" testid="final-demo" />
        </Reveal>

        <div className="mt-24 flex flex-col items-center justify-between gap-6 border-t border-white/10 pt-8 sm:mt-32 md:flex-row">
          <Wordmark dark />
          <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-sage">
            {LINKS.map(([id, label]) => (
              <li key={id}><a href={`#${id}`} onClick={jump(id)} className="transition-colors hover:text-white">{label}</a></li>
            ))}
            <li><a href="#faq" onClick={jump("faq")} className="transition-colors hover:text-white">FAQ</a></li>
          </ul>
          <p className="text-[13px] text-sage/80">© 2026 Timberline. Built for tree people.</p>
        </div>
      </div>
    </footer>
  );
}

export function Landing() {
  const [claim, setClaim] = useState<Pick | null>(null);
  const root = useRef<HTMLDivElement>(null);
  // Next keeps this page in the document, hidden, after a visitor moves on to the app. The page-level scroll
  // rules key off `data-live`, so they let go the moment the page is hidden and return when it is shown again.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    el.dataset.live = "";
    return () => {
      delete el.dataset.live;
    };
  }, []);
  return (
    <MotionConfig reducedMotion="user">
      <div id="tl-landing" ref={root} data-live="" className="relative overflow-x-clip bg-canvas text-ink">
        <Nav />
        <main>
          <Hero />
          <Problem />
          <Calculator />
          <Guide />
          <Features />
          <Compare />
          <Plan />
          <Offer onClaim={setClaim} />
          <Faq />
        </main>
        <Final />
        <AnimatePresence>{claim && <ClaimModal initial={claim} onClose={() => setClaim(null)} />}</AnimatePresence>
      </div>
    </MotionConfig>
  );
}
