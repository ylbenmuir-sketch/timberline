"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { CalendarDays, ChartNoAxesColumn, ClipboardList, Command, House, Plus, Search, Sprout, Trees, Users } from "lucide-react";
import { COMPANY, TODAY, type CrewId } from "@/lib/data";
import { boardJobs, findConflicts } from "@/lib/insights";
import { backlogOf, kUsd } from "@/lib/work";
import { useStore, type View } from "@/lib/store";
import { Clients } from "./Clients";
import { COMMAND_PLACEHOLDER, CommandBar } from "./CommandBar";
import { ClientDrawer, JobDrawer } from "./Drawers";
import { Growth } from "./Growth";
import { Home } from "./Home";
import { JobsBilling } from "./JobsBilling";
import { LeadInbox, LeadInboxButton } from "./LeadInbox";
import { NewEstimate } from "./NewEstimate";
import { Reports } from "./Reports";
import { Schedule } from "./Schedule";
import { Drawer, EASE, SPRING, Toasts, cx } from "./ui";

const NAV: { key: View; label: string; icon: typeof Trees }[] = [
  { key: "home", label: "Home", icon: House },
  { key: "clients", label: "Clients", icon: Users },
  { key: "schedule", label: "Schedule & Iron", icon: CalendarDays },
  { key: "jobs", label: "Jobs & Billing", icon: ClipboardList },
  { key: "reports", label: "Reports", icon: ChartNoAxesColumn },
  { key: "growth", label: "Growth", icon: Sprout },
];

export function Shell() {
  const { view, navKey, go, jobs, blocks, drawer, closeDrawer, estimateOpen, setEstimateOpen, resetDemo } = useStore();
  const [palette, setPalette] = useState(false);
  const [inbox, setInbox] = useState(false);
  const closeInbox = useCallback(() => setInbox(false), []);
  const closePalette = useCallback(() => setPalette(false), []);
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
  const backlog = backlogOf(jobs);
  // Two full weeks out reads as a full bar.
  const FULL_BOOK = 10;

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-dvh min-w-[1180px] overflow-hidden bg-canvas">
        <aside className="surface-evergreen relative z-30 flex w-56 shrink-0 flex-col text-white">
          <div className="flex h-14 shrink-0 items-center gap-2.5 px-4">
            <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-white/[0.07] text-sage ring-1 ring-white/10"><Trees className="size-4" strokeWidth={2} /></span>
            <div className="min-w-0 leading-tight">
              <p className="text-sm font-semibold tracking-tight">Timberline</p>
              <p className="whitespace-nowrap text-[11px] text-sage/90">{COMPANY.name}</p>
            </div>
          </div>

          <nav className="flex-1 space-y-0.5 px-2.5 pt-3" aria-label="Primary">
            {NAV.map((n) => {
              const on = view === n.key;
              return (
                <button
                  key={n.key}
                  onClick={() => go(n.key)}
                  aria-current={on ? "page" : undefined}
                  className={cx(
                    "group relative flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] font-medium transition-colors duration-150",
                    on ? "text-white" : "text-mist hover:text-white",
                  )}
                >
                  {on ? (
                    <motion.span layoutId="nav-pill" transition={SPRING} className="absolute inset-0 rounded-lg bg-white/[0.09]">
                      <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-orange" />
                    </motion.span>
                  ) : (
                    <span className="absolute inset-0 rounded-lg bg-white/0 transition-colors duration-150 group-hover:bg-white/[0.04]" />
                  )}
                  <n.icon className={cx("relative size-4 shrink-0 transition-colors", on ? "text-white" : "text-sage")} strokeWidth={1.75} />
                  <span className="relative flex-1 whitespace-nowrap">{n.label}</span>
                  {n.key === "schedule" && conflict && <span className="relative size-1.5 shrink-0 rounded-full bg-gold" role="img" aria-label="Unresolved schedule conflict" />}
                </button>
              );
            })}
          </nav>

          <button
            onClick={() => go("schedule")}
            aria-label={`Booked backlog ${kUsd(backlog.value)}. Open Schedule & Iron.`}
            className="mx-2.5 rounded-lg bg-white/[0.04] px-3 py-3 text-left ring-1 ring-white/[0.06] transition-colors duration-150 hover:bg-white/[0.07]"
          >
            <span className="flex items-baseline justify-between">
              <span className="text-[11px] font-medium uppercase tracking-[0.07em] text-sage/80">Backlog</span>
              <span className="num text-[13px] font-semibold text-white">{kUsd(backlog.value)}</span>
            </span>
            {(["A", "B"] as CrewId[]).map((c) => (
              <span key={c} className="mt-2.5 block">
                <span className="num flex items-baseline justify-between whitespace-nowrap text-xs">
                  <span className="text-mist">Crew {c}</span>
                  <span className="text-mist/80"><span className="font-semibold text-white">{backlog.days[c]}d</span> booked</span>
                </span>
                <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-white/[0.08]">
                  <motion.span
                    className={cx("block h-full rounded-full", c === "A" ? "bg-sage" : "bg-[#C9A86A]")}
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(1, backlog.days[c] / FULL_BOOK) * 100}%` }}
                    transition={{ duration: 0.6, ease: EASE, delay: 0.2 }}
                  />
                </span>
              </span>
            ))}
          </button>

          <Link href="/crew" className="group mx-2.5 mt-2 flex h-8 items-center justify-between rounded-lg px-3 text-xs font-medium text-sage/80 transition-colors duration-150 hover:bg-white/[0.05] hover:text-white">
            Crew View
            <span aria-hidden className="transition-transform duration-150 group-hover:translate-x-0.5">→</span>
          </Link>

          <div className="flex items-center justify-between px-5 pb-4 pt-2">
            <p className="num whitespace-nowrap text-xs text-mist/80">{COMPANY.town}</p>
            <button onClick={resetDemo} className="text-xs text-sage/80 underline-offset-4 transition hover:text-white hover:underline">Reset demo</button>
          </div>
        </aside>

        <div className="relative flex min-w-0 flex-1 flex-col">
          <header className="absolute inset-x-0 top-0 z-20 flex h-14 items-center gap-4 border-b border-line bg-canvas px-6">
            <div className="flex w-56 shrink-0 items-baseline gap-2.5">
              <h1 className="whitespace-nowrap text-[15px] font-semibold tracking-tight text-ink">{NAV.find((n) => n.key === view)!.label}</h1>
              <span className="num whitespace-nowrap text-[13px] text-faint">{TODAY.short}, {TODAY.date}</span>
            </div>

            <button
              onClick={() => setPalette(true)}
              className="mx-auto flex h-9 w-full max-w-[520px] items-center gap-2.5 rounded-lg bg-white px-3.5 text-left text-[13px] text-faint ring-1 ring-line transition hover:ring-line-strong"
              aria-label="Open search and Ask Timberline"
            >
              <Search className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{COMMAND_PLACEHOLDER}</span>
              <kbd className="flex shrink-0 items-center gap-0.5 rounded-md bg-warm px-1.5 py-0.5 text-[11px] font-medium text-muted"><Command className="size-3" />K</kbd>
            </button>

            <div className="flex shrink-0 items-center justify-end gap-2.5">
              <LeadInboxButton onOpen={() => setInbox(true)} expanded={inbox} />
              <button
                onClick={() => setEstimateOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-orange pl-3 pr-4 text-[13px] font-semibold text-white transition duration-150 hover:bg-orange-hover active:scale-[0.97]"
              >
                <Plus className="size-4" strokeWidth={2.5} />New Estimate
              </button>
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-rail text-[11px] font-semibold text-white ring-2 ring-white" title={`${COMPANY.owner} · Owner`}>{COMPANY.ownerInitials}</span>
            </div>
          </header>

          <motion.main ref={mainRef} layoutScroll className="thin-scroll min-h-0 flex-1 scroll-pt-20 overflow-y-auto">
            <AnimatePresence mode="wait" initial={false} onExitComplete={resetScroll}>
              <motion.div
                key={navKey}
                className="mx-auto max-w-[1360px] px-6 pb-5 pt-[76px]"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: EASE } }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
              >
                {view === "home" && <Home />}
                {view === "clients" && <Clients />}
                {view === "schedule" && <Schedule />}
                {view === "jobs" && <JobsBilling />}
                {view === "reports" && <Reports />}
                {view === "growth" && <Growth />}
              </motion.div>
            </AnimatePresence>
          </motion.main>
        </div>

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
        <Toasts />
      </div>
    </MotionConfig>
  );
}
