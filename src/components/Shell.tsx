"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { Bell, CalendarDays, ChartNoAxesColumn, ChevronDown, ChevronRight, ChevronsUpDown, CircleHelp, ClipboardList, Command, Ellipsis, FileText, HardHat, House, PanelLeft, Plus, Search, Settings as SettingsIcon, Sprout, Trees, Truck, Users, Footprints } from "lucide-react";
import { COMPANY, DAYS, equipName, lastName, usd } from "@/lib/data";
import { boardJobs, findConflicts, openLeads } from "@/lib/insights";
import { pipelineOf, unpaidWork } from "@/lib/work";
import { useStore, useWork, type View } from "@/lib/store";
import { Clients } from "./Clients";
import { COMMAND_PLACEHOLDER, CommandBar } from "./CommandBar";
import { ClientDrawer, JobDrawer } from "./Drawers";
import { Equipment } from "./Equipment";
import { Estimates } from "./Estimates";
import { Growth } from "./Growth";
import { Home } from "./Home";
import { JobsBilling } from "./JobsBilling";
import { LeadInbox, LeadInboxButton } from "./LeadInbox";
import { NewEstimate } from "./NewEstimate";
import { Reports } from "./Reports";
import { Schedule } from "./Schedule";
import { Settings } from "./Settings";
import { Drawer, EASE, SPRING, Scrim, Toasts, cx } from "./ui";

type NavItem = { key: View; label: string; icon: typeof Trees };
const WORKSPACE: NavItem[] = [
  { key: "home", label: "Home", icon: House },
  { key: "clients", label: "Clients", icon: Users },
  { key: "estimates", label: "Estimates", icon: FileText },
  { key: "schedule", label: "Schedule", icon: CalendarDays },
  { key: "jobs", label: "Jobs & billing", icon: ClipboardList },
  { key: "equipment", label: "Equipment", icon: Truck },
];
const INSIGHTS: NavItem[] = [
  { key: "reports", label: "Reports", icon: ChartNoAxesColumn },
  { key: "growth", label: "Growth", icon: Sprout },
];
const SETTINGS: NavItem = { key: "settings", label: "Settings", icon: SettingsIcon };
const LABEL = Object.fromEntries([...WORKSPACE, ...INSIGHTS, SETTINGS].map((n) => [n.key, n.label])) as Record<View, string>;

/** Owner Mobile: four thumb tabs and a More sheet for everything else. */
const MOBILE_TABS: NavItem[] = [
  { key: "home", label: "Home", icon: House },
  { key: "estimates", label: "Quotes", icon: FileText },
  { key: "schedule", label: "Schedule", icon: CalendarDays },
  { key: "jobs", label: "Jobs", icon: ClipboardList },
];
const MORE: NavItem[] = [
  { key: "clients", label: "Clients", icon: Users },
  { key: "equipment", label: "Equipment", icon: Truck },
  { key: "reports", label: "Reports", icon: ChartNoAxesColumn },
  { key: "growth", label: "Growth", icon: Sprout },
  SETTINGS,
];
const OTHER_VIEWS = [
  { href: "/sales", label: "Sales View", sub: "Estimator's phone: stops, quoting, leads", icon: Footprints },
  { href: "/crew", label: "Crew View", sub: "Foreman's phone: today's work order", icon: HardHat },
];

/** The ArborFleet mark: a pine in two chevron tiers on a footed trunk. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 342 346" className={className} aria-hidden fill="#AEEA7A">
      <path d="M171 2 322 111 336 179 213 117H130L5 181 20 111Z" />
      <path d="M130 136V206L2 274 15 212ZM213 136V206L340 274 327 212Z" />
      <path d="M130 117H213V294H257V344H85V294H130Z" />
    </svg>
  );
}

const pine = (x: number, base: number, h: number) => {
  const tier = (top: number, bottom: number, w: number) => `M${x} ${base - h * (1 - top)}L${x - h * w} ${base - h * (1 - bottom)}H${x + h * w}Z`;
  return `${tier(0, 0.46, 0.13)}${tier(0.24, 0.74, 0.19)}${tier(0.5, 1, 0.25)}`;
};
/** Three ridgelines of pines, each a little clearer than the one behind it. */
const RIDGES = [
  { fill: "#9CC0AA", opacity: 0.05, base: 150, hill: "M0 150Q60 96 120 118T232 92V300H0Z", trees: [8, 30, 52, 70, 96, 118, 140, 166, 188, 212, 228].map((x, i) => pine(x, 150 - Math.sin(x / 36) * 22 - (x > 120 ? (x - 120) * 0.22 : 0), 34 + ((i * 7) % 5) * 5)) },
  { fill: "#9CC0AA", opacity: 0.07, base: 200, hill: "M0 196Q70 170 130 186T232 160V300H0Z", trees: [0, 20, 44, 62, 86, 104, 128, 150, 172, 196, 216, 232].map((x, i) => pine(x, 198 - Math.sin(x / 44) * 10 - (x > 130 ? (x - 130) * 0.26 : 0), 40 + ((i * 5) % 4) * 7)) },
  { fill: "#9CC0AA", opacity: 0.1, base: 250, hill: "M0 248Q80 232 150 244T232 230V300H0Z", trees: [12, 36, 58, 82, 110, 134, 158, 180, 204, 224].map((x, i) => pine(x, 250 - Math.sin(x / 50) * 6, 44 + ((i * 3) % 4) * 8)) },
];

function Treeline() {
  return (
    <svg aria-hidden viewBox="0 0 232 300" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-x-0 bottom-0 h-[340px] w-full">
      {RIDGES.map((r, i) => (
        <g key={i} fill={r.fill} opacity={r.opacity}>
          <path d={r.hill} />
          <path d={r.trees.join("")} />
        </g>
      ))}
    </svg>
  );
}

/** What the bell holds: the same open items Home lists, one click from where each is fixed. */
function Notifications({ onLeads, onClose }: { onLeads: () => void; onClose: () => void }) {
  const { jobs, blocks, go, quotedLeadIds, leads, changeOrders } = useStore();
  const { work } = useWork();
  const addons = changeOrders.filter((c) => c.status === "office");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The phone and desktop headers each hold one of these; only the one on screen listens.
    const away = (e: MouseEvent) => ref.current?.getClientRects().length && !ref.current.contains(e.target as Node) && onClose();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [onClose]);
  const conflict = findConflicts(boardJobs(jobs), blocks)[0];
  const open = openLeads(quotedLeadIds, leads);
  const overdue = unpaidWork(work).filter((w) => w.overdue);
  const items = [
    addons.length > 0 && { key: "a", dot: "bg-lime", title: `${addons.length} crew ${addons.length === 1 ? "add-on needs" : "add-ons need"} your OK`, sub: `${addons[0].client} · ${usd(addons.reduce((s, c) => s + c.suggested, 0))} suggested`, run: () => go("home") },
    conflict && { key: "c", dot: "bg-conflict", title: `${equipName(conflict.equip)} double-booked ${DAYS[conflict.day].short}`, sub: conflict.jobs.map((j) => lastName(j.customer.name)).join(" and "), run: () => go("schedule", { conflict: true }) },
    open.length > 0 && { key: "l", dot: "bg-orange", title: `${open.length} ${open.length === 1 ? "lead needs" : "leads need"} an estimate`, sub: `${usd(open.reduce((s, l) => s + l.estValue, 0))} in potential work`, run: onLeads },
    overdue.length > 0 && { key: "o", dot: "bg-gold", title: `${overdue.length} overdue ${overdue.length === 1 ? "invoice" : "invoices"}`, sub: `${usd(overdue.reduce((s, w) => s + w.value, 0))} outstanding`, run: () => go("jobs", { jobsFilter: "unpaid" }) },
  ].filter((x): x is Exclude<typeof x, false | undefined> => !!x);
  return (
    <motion.div ref={ref} role="dialog" aria-label="Notifications" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.14, ease: EASE }} className="z-40 rounded-xl bg-white p-1.5 text-ink shadow-pop ring-1 ring-line-strong max-md:fixed max-md:inset-x-3 max-md:top-[60px] md:absolute md:right-0 md:top-[calc(100%+8px)] md:w-[320px]">
      <p className="px-2.5 pb-1 pt-2 text-xs font-medium text-muted">Notifications</p>
      {items.map((it) => (
        <button key={it.key} onClick={() => { onClose(); it.run(); }} className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-canvas">
          <span className={cx("mt-1.5 size-2 shrink-0 rounded-full", it.dot)} />
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-semibold text-ink">{it.title}</span>
            <span className="num block truncate text-xs text-muted">{it.sub}</span>
          </span>
        </button>
      ))}
      {items.length === 0 && <p className="px-2.5 py-3 text-[13px] text-muted">All clear. Nothing needs you right now.</p>}
    </motion.div>
  );
}

export function Shell() {
  const { view, navKey, go, jobs, blocks, drawer, closeDrawer, estimateOpen, setEstimateOpen, changeOrders, quotedLeadIds, leads } = useStore();
  const { work } = useWork();
  const [more, setMore] = useState(false);
  const [palette, setPalette] = useState(false);
  const [inbox, setInbox] = useState(false);
  const [bell, setBell] = useState(false);
  const [slim, setSlim] = useState(false);
  const closeInbox = useCallback(() => setInbox(false), []);
  const closePalette = useCallback(() => setPalette(false), []);
  const closeBell = useCallback(() => setBell(false), []);
  const closeEstimate = useCallback(() => setEstimateOpen(false), [setEstimateOpen]);
  const mainRef = useRef<HTMLElement>(null);
  // Each section opens at the top; a view that deep-links to a row scrolls itself once it mounts.
  const resetScroll = useCallback(() => mainRef.current?.scrollTo(0, 0), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const conflict = findConflicts(boardJobs(jobs), blocks).length > 0;
  const pipeline = pipelineOf(work).length;
  const pendingAddons = changeOrders.filter((c) => c.status === "office").length;
  /** What the phone's bell counts: one per kind of thing waiting, add-on approvals first. */
  const alerts = pendingAddons + (conflict ? 1 : 0) + (openLeads(quotedLeadIds, leads).length ? 1 : 0) + (unpaidWork(work).some((w) => w.overdue) ? 1 : 0);
  const inMore = MORE.some((n) => n.key === view);

  const navButton = (n: NavItem) => {
    const on = view === n.key;
    return (
      <button
        key={n.key}
        onClick={() => go(n.key)}
        aria-current={on ? "page" : undefined}
        title={slim ? n.label : undefined}
        data-nav={n.key}
        className={cx("group relative flex h-9 w-full items-center gap-3 rounded-lg text-left text-sm font-medium transition-colors duration-150", slim ? "justify-center px-0" : "px-3", on ? "text-white" : "text-mist hover:text-white")}
      >
        {on ? (
          <motion.span layoutId="nav-pill" transition={SPRING} className="absolute inset-0 rounded-lg bg-white/[0.1]">
            <span className="absolute inset-y-2 -left-px w-[3px] rounded-full bg-mint" />
          </motion.span>
        ) : (
          <span className="absolute inset-0 rounded-lg bg-white/0 transition-colors duration-150 group-hover:bg-white/[0.05]" />
        )}
        <n.icon className={cx("relative size-[18px] shrink-0 transition-colors", on ? "text-mint" : "text-sage")} strokeWidth={1.75} />
        {!slim && <span className="relative flex-1 whitespace-nowrap">{n.label}</span>}
        {!slim && n.key === "estimates" && pipeline > 0 && <span className="num relative grid h-5 min-w-6 place-items-center rounded-md bg-white/[0.12] px-1.5 text-xs font-semibold text-white" data-testid="estimates-badge">{pipeline}</span>}
        {n.key === "schedule" && conflict && <span className={cx("size-1.5 shrink-0 rounded-full bg-gold", slim ? "absolute right-2 top-2" : "relative mr-1.5")} role="img" aria-label="Equipment conflict on the schedule" />}
      </button>
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-dvh overflow-hidden bg-canvas md:min-w-[1180px]">
        <aside className={cx("relative z-30 hidden shrink-0 flex-col overflow-hidden bg-rail text-white transition-[width] duration-200 md:flex", slim ? "w-[68px]" : "w-[232px]")}>
          <Treeline />
          <div className={cx("relative flex h-[72px] shrink-0 items-center gap-2.5", slim ? "justify-center" : "px-5")}>
            <Logo className="size-[30px] shrink-0" />
            {!slim && <p className="text-[23px] font-bold tracking-[-0.025em]">ArborFleet</p>}
          </div>

          {!slim && (
            <div className="relative mx-3.5 flex items-center gap-2.5 rounded-xl bg-white/[0.06] px-2.5 py-2.5 ring-1 ring-white/[0.08]">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/[0.08] text-mint"><Trees className="size-4" strokeWidth={1.9} /></span>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-xs font-semibold">{COMPANY.name}</p>
                <p className="mt-0.5 truncate text-xs text-sage">{COMPANY.town}</p>
              </div>
              <ChevronsUpDown className="size-3.5 shrink-0 text-sage" />
            </div>
          )}

          <nav className={cx("relative mt-5 flex-1 space-y-1", slim ? "px-2.5" : "px-3.5")} aria-label="Primary">
            {!slim && <p className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-sage/80">Workspace</p>}
            {WORKSPACE.map(navButton)}
            {!slim ? <p className="px-3 pb-1.5 pt-6 text-[11px] font-medium uppercase tracking-[0.1em] text-sage/80">Insights</p> : <span className="my-3 block h-px bg-white/10" />}
            {INSIGHTS.map(navButton)}
          </nav>

          <div className={cx("relative space-y-1 pb-3", slim ? "px-2.5" : "px-3.5")}>
            {!slim && (
              <div className="grid grid-cols-2 gap-1">
                {OTHER_VIEWS.map((v) => (
                  <Link key={v.href} href={v.href} className="group flex h-8 items-center justify-between whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-sage transition-colors duration-150 hover:bg-white/[0.05] hover:text-white">
                    {v.label}
                    <span aria-hidden className="transition-transform duration-150 group-hover:translate-x-0.5">→</span>
                  </Link>
                ))}
              </div>
            )}
            {navButton(SETTINGS)}
            <button onClick={() => go("settings")} title={`${COMPANY.owner} · Owner`} className={cx("mt-2 flex w-full items-center gap-3 border-t border-white/10 pt-3 text-left", slim ? "justify-center" : "px-2")}>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mint/90 text-xs font-semibold text-rail">{COMPANY.ownerInitials}</span>
              {!slim && (
                <>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-[13px] font-semibold">{COMPANY.owner}</span>
                    <span className="mt-0.5 block text-xs text-sage">Owner</span>
                  </span>
                  <ChevronsUpDown className="size-3.5 shrink-0 text-sage" />
                </>
              )}
            </button>
          </div>
        </aside>

        <div className="relative flex min-w-0 flex-1 flex-col">
          {/* Owner Mobile: brand, what is waiting, and the one thing an owner starts from a phone */}
          <header className="relative z-30 flex h-[52px] shrink-0 items-center gap-2.5 border-b border-line bg-white px-3.5 shadow-[0_1px_3px_rgb(12_43_30/0.05)] md:hidden" data-testid="mobile-topbar">
            <button type="button" onClick={() => go("home")} aria-label="ArborFleet, go to Home" className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-rail"><Logo className="size-[18px]" /></span>
              <span className="truncate text-[19px] font-bold tracking-[-0.025em] text-ink">ArborFleet</span>
            </button>
            <div className="ml-auto flex shrink-0 items-center gap-1.5">
              <button type="button" onClick={() => setBell((v) => !v)} aria-label={`Alerts: ${alerts} waiting`} aria-expanded={bell} data-testid="mobile-alerts" className="relative grid size-10 place-items-center rounded-lg text-muted transition-colors hover:bg-warm hover:text-ink">
                <Bell className="size-5" strokeWidth={1.75} />
                {alerts > 0 && <span className={cx("num absolute right-1 top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[11px] font-bold leading-none ring-2 ring-white", pendingAddons ? "bg-rail text-lime" : "bg-orange text-white")} data-testid="mobile-alerts-badge">{alerts}</span>}
              </button>
              <button type="button" onClick={() => setEstimateOpen(true)} data-testid="mobile-new-quote" className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-lg bg-emerald pl-2.5 pr-3 text-[13px] font-semibold text-white transition duration-150 hover:bg-emerald-hover active:scale-[0.98]">
                <Plus className="size-4" strokeWidth={2.5} />Quote
              </button>
            </div>
            {bell && <Notifications onLeads={() => setInbox(true)} onClose={closeBell} />}
          </header>

          <header className="relative z-30 hidden h-[60px] shrink-0 items-center gap-4 border-b border-line bg-white px-6 shadow-[0_1px_3px_rgb(12_43_30/0.05)] md:flex">
            <div className="flex w-[240px] shrink-0 items-center gap-3">
              <button onClick={() => setSlim((v) => !v)} aria-label={slim ? "Expand sidebar" : "Collapse sidebar"} aria-pressed={slim} className="-ml-1.5 grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-warm hover:text-ink">
                <PanelLeft className="size-[18px]" strokeWidth={1.75} />
              </button>
              <span className="h-5 w-px bg-line-strong" aria-hidden />
              <p className="whitespace-nowrap text-sm font-semibold text-ink" data-testid="crumb">{LABEL[view]}</p>
            </div>

            <button
              onClick={() => setPalette(true)}
              className="mx-auto flex h-9 w-full max-w-[440px] items-center gap-2.5 rounded-lg border border-line-strong bg-canvas px-3 text-left text-[13px] text-muted transition hover:border-faint/60"
              aria-label="Open search and Ask ArborFleet"
            >
              <Search className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{COMMAND_PLACEHOLDER}</span>
              <kbd className="flex shrink-0 items-center gap-0.5 rounded-md border border-line-strong bg-white px-1.5 py-0.5 text-[11px] font-medium text-muted"><Command className="size-3" />K</kbd>
            </button>

            <div className="flex shrink-0 items-center justify-end gap-2">
              <LeadInboxButton onOpen={() => setInbox(true)} expanded={inbox} />
              <button onClick={() => setPalette(true)} aria-label="Help: ask ArborFleet" className="grid size-9 place-items-center rounded-lg text-muted transition-colors hover:bg-warm hover:text-ink"><CircleHelp className="size-[18px]" strokeWidth={1.75} /></button>
              <div className="relative">
                <button onClick={() => setBell((v) => !v)} aria-label="Notifications" aria-expanded={bell} className="relative grid size-9 place-items-center rounded-lg text-muted transition-colors hover:bg-warm hover:text-ink">
                  <Bell className="size-[18px]" strokeWidth={1.75} />
                  {(conflict || pendingAddons > 0) && <span className="absolute right-2 top-2 size-2 rounded-full bg-orange ring-2 ring-white" />}
                </button>
                {bell && <span className="max-md:hidden"><Notifications onLeads={() => setInbox(true)} onClose={closeBell} /></span>}
              </div>
              <span className="mx-1 h-5 w-px bg-line-strong" aria-hidden />
              <button
                onClick={() => setEstimateOpen(true)}
                data-testid="new-estimate"
                className="inline-flex h-9 items-center whitespace-nowrap rounded-lg bg-emerald text-[13px] font-semibold text-white transition duration-150 hover:bg-emerald-hover active:scale-[0.98]"
              >
                <span className="flex items-center gap-1.5 pl-3 pr-3.5"><Plus className="size-4" strokeWidth={2.25} />New estimate</span>
                <span className="grid h-5 w-8 place-items-center border-l border-white/25"><ChevronDown className="size-4" /></span>
              </button>
            </div>
          </header>

          <motion.main ref={mainRef} layoutScroll className="thin-scroll relative z-0 min-h-0 flex-1 scroll-pt-7 overflow-y-auto bg-canvas">
            <AnimatePresence mode="wait" initial={false} onExitComplete={resetScroll}>
              <motion.div
                key={navKey}
                className="mx-auto max-w-[1400px] px-4 pb-[calc(88px+env(safe-area-inset-bottom))] pt-4 md:px-8 md:pb-8 md:pt-7"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: EASE } }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
              >
                {view === "home" && <Home />}
                {view === "clients" && <Clients />}
                {view === "estimates" && <Estimates />}
                {view === "schedule" && <Schedule />}
                {view === "jobs" && <JobsBilling />}
                {view === "equipment" && <Equipment />}
                {view === "reports" && <Reports />}
                {view === "growth" && <Growth />}
                {view === "settings" && <Settings />}
              </motion.div>
            </AnimatePresence>
          </motion.main>

          <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_3px_rgb(12_43_30/0.05)] md:hidden" aria-label="Primary" data-testid="mobile-nav">
            {MOBILE_TABS.map((n) => {
              const on = view === n.key && !more;
              return (
                <button key={n.key} type="button" onClick={() => { setMore(false); go(n.key); }} aria-current={on ? "page" : undefined} data-mobile-nav={n.key} className={cx("relative flex h-[60px] min-w-0 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors", on ? "text-emerald" : "text-muted")}>
                  {on && <motion.span layoutId="mobile-nav-pill" transition={SPRING} className="absolute inset-x-5 top-0 h-[3px] rounded-b-full bg-emerald" />}
                  <span className="relative">
                    <n.icon className="size-[22px]" strokeWidth={on ? 2 : 1.75} />
                    {n.key === "estimates" && pipeline > 0 && <span className="num absolute -right-2.5 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-pill px-1 text-[10px] font-bold leading-none text-ink ring-2 ring-white">{pipeline}</span>}
                    {n.key === "schedule" && conflict && <span className="absolute -right-1 -top-0.5 size-2 rounded-full bg-gold ring-2 ring-white" role="img" aria-label="Equipment conflict on the schedule" />}
                    {n.key === "home" && pendingAddons > 0 && <span className="absolute -right-1 -top-0.5 size-2 rounded-full bg-orange ring-2 ring-white" role="img" aria-label="Add-on waiting for approval" />}
                  </span>
                  {n.label}
                </button>
              );
            })}
            <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} aria-current={inMore && !more ? "page" : undefined} data-mobile-nav="more" className={cx("relative flex h-[60px] min-w-0 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors", more || inMore ? "text-emerald" : "text-muted")}>
              {(more || inMore) && <motion.span layoutId="mobile-nav-pill" transition={SPRING} className="absolute inset-x-5 top-0 h-[3px] rounded-b-full bg-emerald" />}
              <Ellipsis className="size-[22px]" strokeWidth={more || inMore ? 2 : 1.75} />
              More
            </button>
          </nav>
        </div>

        {/* More: the rest of the office, and the two field views */}
        <AnimatePresence>
          {more && (
            <div key="more" className="fixed inset-0 z-40 flex items-end md:hidden" role="dialog" aria-modal="true" aria-label="More">
              <Scrim onClose={() => setMore(false)} label="Close menu" />
              <motion.div className="relative w-full rounded-t-2xl bg-white pb-[calc(12px+env(safe-area-inset-bottom))] shadow-pop" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%", transition: { duration: 0.18 } }} transition={{ duration: 0.26, ease: EASE }} data-testid="more-sheet">
                <span className="mx-auto mt-2.5 block h-1 w-9 rounded-full bg-line-strong" aria-hidden />
                <ul className="mt-2 grid grid-cols-1 px-2.5">
                  {MORE.map((n) => (
                    <li key={n.key}>
                      <button type="button" onClick={() => { setMore(false); go(n.key); }} aria-current={view === n.key ? "page" : undefined} data-more={n.key} className={cx("flex h-[52px] w-full items-center gap-3.5 rounded-xl px-3 text-left text-[15px] font-semibold transition-colors", view === n.key ? "bg-tint text-emerald" : "text-ink active:bg-canvas")}>
                        <n.icon className={cx("size-5 shrink-0", view === n.key ? "text-emerald" : "text-muted")} strokeWidth={1.75} />
                        <span className="flex-1">{n.label}</span>
                        <ChevronRight className="size-4 text-faint" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="mx-4 mt-2 grid grid-cols-2 gap-2.5 border-t border-line pt-3.5">
                  {OTHER_VIEWS.map((v) => (
                    <Link key={v.href} href={v.href} className="flex min-w-0 flex-col rounded-xl border border-line bg-canvas px-3.5 py-3 transition-colors active:bg-warm" data-testid={`more-link-${v.href.slice(1)}`}>
                      <v.icon className="size-5 text-emerald" strokeWidth={1.75} />
                      <span className="mt-2 whitespace-nowrap text-sm font-semibold text-ink">{v.label} <span aria-hidden>→</span></span>
                      <span className="mt-0.5 text-xs leading-snug text-muted">{v.sub}</span>
                    </Link>
                  ))}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {drawer && (
            <Drawer key="drawer" onClose={closeDrawer} label={drawer.type === "job" ? `Job ${drawer.id}` : "Client"}>
              {drawer.type === "job" ? <JobDrawer key={drawer.id} id={drawer.id} onClose={closeDrawer} /> : <ClientDrawer key={drawer.id} id={drawer.id} onClose={closeDrawer} />}
            </Drawer>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {inbox && (
            <Drawer key="inbox" onClose={closeInbox} label="Incoming leads">
              <LeadInbox onClose={closeInbox} />
            </Drawer>
          )}
        </AnimatePresence>
        <AnimatePresence>{estimateOpen && <NewEstimate key="estimate" onClose={closeEstimate} />}</AnimatePresence>
        <CommandBar open={palette} onClose={closePalette} />
        <Toasts shift={!!drawer || inbox} below={estimateOpen} />
      </div>
    </MotionConfig>
  );
}
