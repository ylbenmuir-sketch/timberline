"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ArrowLeft, ClipboardList, House, MessageSquare, Trees, WifiOff } from "lucide-react";
import { crewJob, crewRoute } from "@/lib/crew";
import { CREWS, TODAY, type CrewId } from "@/lib/data";
import { useStore } from "@/lib/store";
import { CrewHome } from "./CrewHome";
import { CrewJob } from "./CrewJob";
import { CrewMessages, type Thread } from "./CrewMessages";
import { DrawnCheck, SPRING, cx } from "./ui";

// The crew's phone: Home, Job, Messages. Everything is a big target for a gloved thumb, and
// nothing here waits on a signal: with no bars each update is saved on the phone and pushed to
// the office when it returns. Company financials never load into this view.

type Tab = "home" | "job" | "messages";
const TABS: { key: Tab; label: string; icon: typeof House }[] = [
  { key: "home", label: "Home", icon: House },
  { key: "job", label: "Job", icon: ClipboardList },
  { key: "messages", label: "Messages", icon: MessageSquare },
];

/** Toasts float just above whatever is pinned to the bottom of the current tab, never over the site alerts. */
const TOAST_AT: Record<Tab, string> = {
  home: "bottom-[calc(80px+env(safe-area-inset-bottom))]",
  job: "bottom-[calc(164px+env(safe-area-inset-bottom))]",
  messages: "bottom-[calc(252px+env(safe-area-inset-bottom))]",
};

function CrewToasts({ tab }: { tab: Tab }) {
  const { toasts } = useStore();
  return (
    <div className={cx("pointer-events-none absolute inset-x-3 z-[45] flex flex-col items-center gap-1.5", TOAST_AT[tab])} aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.slice(-1).map((t) => (
          <motion.p key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={SPRING} className="num flex max-w-full items-center gap-2 rounded-lg bg-rail py-2 pl-2.5 pr-3.5 text-[13px] font-medium leading-snug text-white shadow-pop" data-testid="crew-toast">
            {t.tone === "ok" ? <DrawnCheck className="!bg-mint !text-rail" /> : <WifiOff className="size-4 shrink-0 text-gold" />}
            <span className="min-w-0">{t.text}</span>
          </motion.p>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function CrewApp() {
  const { crewView, crewOnline, crewQueue, crewUnread, setCrewOnline, toast } = useStore();
  const [crew, setCrew] = useState<CrewId>("A");
  const [tab, setTab] = useState<Tab>("home");
  const [thread, setThread] = useState<Thread>("office");
  const [jobId, setJobId] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  // The phone frame: sheets and the photo viewer portal here so they cover the tab bar too.
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);

  const route = crewRoute(crewView.jobs, crew);
  const job = crewView.jobs.find((j) => j.id === jobId) ?? crewJob(crewView.jobs, crew);
  const stopN = job ? route.findIndex((j) => j.id === job.id) : -1;
  const reading = tab === "messages" && thread === "office";

  const openJob = (id: string) => {
    setJobId(id);
    setSheet(false);
    setTab("job");
  };
  const switchCrew = (c: CrewId) => {
    setCrew(c);
    setJobId(null);
    setSheet(false);
  };
  const signal = () => {
    const on = !crewOnline;
    const n = setCrewOnline(on);
    if (on) toast(n ? `Synced ${n} field ${n === 1 ? "update" : "updates"} to office` : "Back online · nothing waiting to sync");
    else toast("No signal · updates save on this phone", "info");
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-dvh flex-col bg-canvas">
        <div className="shrink-0 border-b border-line bg-canvas max-sm:hidden">
          <div className="mx-auto flex h-10 max-w-[1100px] items-center px-4">
            <Link href="/" className="group inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium text-muted transition-colors hover:text-ink">
              <ArrowLeft className="size-3.5 transition-transform duration-150 group-hover:-translate-x-0.5" />Back to Office
            </Link>
          </div>
        </div>

        <main className="flex min-h-0 flex-1 justify-center sm:py-5">
          <div className="relative flex w-full max-w-[420px] flex-col overflow-hidden bg-canvas sm:rounded-xl sm:border sm:border-line" data-testid="crew-app" ref={setFrame}>
            <header className="shrink-0 bg-rail px-4 pb-3 pt-[calc(12px+env(safe-area-inset-top))] text-white" data-testid="crew-header">
              <div className="flex items-center gap-3">
                {/* The logo is the way back to the office during a demo; nothing else in the header leaves this view. */}
                <Link href="/" aria-label="ArborFleet Crew · switch to the office view" data-testid="crew-logo" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/10 text-sage"><Trees className="size-4" /></span>
                  <span className="min-w-0 leading-tight">
                    <span className="block truncate text-sm font-semibold">ArborFleet Crew</span>
                    <span className="num block truncate text-xs text-sage">Crew {crew} · {CREWS[crew].foreman.split(" ")[0]} · {TODAY.label}</span>
                  </span>
                </Link>
                <button type="button" role="switch" aria-checked={crewOnline} aria-label={crewOnline ? "Online. Tap to simulate no signal." : "Offline. Tap to reconnect."} onClick={signal} data-testid="signal-toggle" className={cx("num flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[12px] font-semibold transition-colors", crewOnline ? "bg-white/10 text-sage hover:text-white" : "bg-gold text-rail")}>
                  {crewOnline ? <span className="size-2 rounded-full bg-lime" /> : <WifiOff className="size-3.5" strokeWidth={2.5} />}
                  {crewOnline ? "Online" : "Offline"}
                </button>
              </div>
              {!crewOnline && (
                <p className="num mt-2.5 flex items-center gap-2 text-xs font-medium text-gold" role="status" data-testid="offline-status">
                  <span className="size-1.5 shrink-0 rounded-full bg-gold" />
                  Saved offline · {crewQueue.length} queued, will sync
                </p>
              )}
            </header>

            <CrewToasts tab={tab} />

            <div className="flex min-h-0 flex-1 flex-col">
              {tab === "home" && <CrewHome crew={crew} setCrew={switchCrew} openJob={openJob} online={crewOnline} frame={frame} />}
              {tab === "job" &&
                (job ? (
                  <CrewJob key={job.id} job={job} stop={stopN >= 0 ? `Stop ${stopN + 1} of ${route.length}` : undefined} sheet={sheet} setSheet={setSheet} online={crewOnline} frame={frame} />
                ) : (
                  <p className="px-5 py-12 text-center text-sm text-muted">Nothing on the board for Crew {crew} today.</p>
                ))}
              {tab === "messages" && <CrewMessages thread={thread} setThread={setThread} job={job} online={crewOnline} unread={crewUnread} onFinish={() => { setTab("job"); setSheet(true); }} />}
            </div>

            <nav className="grid shrink-0 grid-cols-3 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]" aria-label="Crew" data-testid="crew-nav">
              {TABS.map((t) => {
                const on = t.key === tab;
                const badge = t.key === "messages" && crewUnread > 0 && !reading;
                return (
                  <button key={t.key} type="button" aria-current={on ? "page" : undefined} data-crew-tab={t.key} onClick={() => { setSheet(false); setTab(t.key); }} className={cx("relative flex h-[68px] flex-col items-center justify-center gap-1 text-[12px] font-semibold transition-colors", on ? "text-forest" : "text-muted hover:text-ink")}>
                    {on && <span className="absolute inset-x-6 top-0 h-[3px] rounded-b bg-forest" />}
                    <span className="relative">
                      <t.icon className="size-6" strokeWidth={on ? 2.4 : 2} />
                      {badge && <span className="num absolute -right-3 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rail px-1 text-[10px] font-bold text-lime ring-2 ring-white" data-testid="unread-badge" aria-label={`${crewUnread} unread`}>{crewUnread}</span>}
                    </span>
                    {t.label}
                  </button>
                );
              })}
            </nav>
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}
