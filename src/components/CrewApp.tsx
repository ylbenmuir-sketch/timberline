"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ClipboardList, House, MessageCircle, Truck, WifiOff } from "lucide-react";
import { crewJob, crewRoute, omwText } from "@/lib/crew";
import { CREWS, type CrewId, type Job } from "@/lib/data";
import { useStore } from "@/lib/store";
import { CrewEquipment } from "./CrewEquipment";
import { CrewFinish } from "./CrewFinish";
import { CrewHome } from "./CrewHome";
import { CrewJob, type JobSub } from "./CrewJob";
import { CrewMessages, type Thread } from "./CrewMessages";
import { CrewPreview } from "./CrewPreview";
import { CrewRoute } from "./CrewRoute";
import { CrewFrame, nowClock } from "./CrewUI";
import { DrawnCheck, SPRING, cx } from "./ui";

// The crew's phone: Today, Job, Equipment, Messages. Everything is a big target for a gloved
// thumb, and nothing here waits on a signal: with no bars each update is saved on the phone and
// pushed to the office when it returns. Company financials never load into this view.

type Tab = "today" | "job" | "equipment" | "messages";
const TABS: { key: Tab; label: string; icon: typeof House }[] = [
  { key: "today", label: "Today", icon: House },
  { key: "job", label: "Job", icon: ClipboardList },
  { key: "equipment", label: "Equipment", icon: Truck },
  { key: "messages", label: "Messages", icon: MessageCircle },
];

/** How long the demo truck takes to reach the next geofence after `On my way`. */
const DRIVE_MS = 6500;

function CrewToasts() {
  const { toasts } = useStore();
  return (
    <div className="pointer-events-none absolute inset-x-4 top-[calc(8px+env(safe-area-inset-top))] z-[60] flex flex-col items-center gap-1.5" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.slice(-1).map((t) => (
          <motion.p key={t.id} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={SPRING} className="num flex max-w-full items-center gap-2 rounded-full bg-rail py-2 pl-2.5 pr-4 text-[13px] font-medium leading-snug text-white shadow-pop" data-testid="crew-toast">
            {t.tone === "ok" ? <DrawnCheck className="!bg-lime !text-rail" /> : <WifiOff className="size-4 shrink-0 text-gold" />}
            <span className="min-w-0">{t.text}</span>
          </motion.p>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function CrewApp() {
  const { crewView, crewOnline, crewQueue, crewUnread, crewAct, toast } = useStore();
  const [crew, setCrew] = useState<CrewId>("A");
  const [tab, setTab] = useState<Tab>("today");
  const [routing, setRouting] = useState(false);
  const [thread, setThread] = useState<Thread>("office");
  const [jobId, setJobId] = useState<string | null>(null);
  const [sub, setSub] = useState<JobSub>("overview");
  const [finishing, setFinishing] = useState(false);
  // The phone frame: sheets and fullscreen viewers portal here so they cover the tab bar too.
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);

  const route = crewRoute(crewView.jobs, crew);
  const active = crewJob(crewView.jobs, crew);
  const job = crewView.jobs.find((j) => j.id === jobId) ?? active;
  const stopN = job ? route.findIndex((j) => j.id === job.id) : -1;
  const stop = stopN >= 0 ? `Stop ${stopN + 1} of ${route.length}` : undefined;
  const onSite = route.find((j) => j.status === "onsite" || j.status === "enroute");
  const nextUp = route.find((j) => j.status === "scheduled");
  const reading = tab === "messages" && thread === "office";

  // The drive to the next stop outlives the screen that started it.
  const jobs = useRef(crewView.jobs);
  const drives = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => { jobs.current = crewView.jobs; }, [crewView.jobs]);
  useEffect(() => () => drives.current.forEach(clearTimeout), []);

  const openJob = (id: string, at: JobSub = "overview") => {
    setJobId(id);
    setSub(at);
    setFinishing(false);
    setTab("job");
  };
  const switchCrew = (c: CrewId) => {
    setCrew(c);
    setJobId(null);
    setFinishing(false);
    setRouting(false);
  };
  const arrive = (j: Job) => {
    if (jobs.current.find((x) => x.id === j.id)?.status !== "enroute") return;
    crewAct({ type: "arrive", jobId: j.id, at: nowClock(), ts: Date.now() });
    toast(`Geofence crossed at ${j.customer.address} · clock started`);
  };
  const onMyWay = (j: Job) => {
    crewAct({ type: "omw", jobId: j.id, text: omwText(j), at: nowClock() });
    toast(crewOnline ? `Texted ${j.customer.first} · ${CREWS[j.crew].foreman.split(" ")[0]} is on the way` : "Saved offline · text sends when you have signal", crewOnline ? "ok" : "info");
    drives.current.push(setTimeout(() => arrive(j), DRIVE_MS));
  };
  const select = (t: Tab) => {
    if (t === "today" && tab === "today") setRouting(false);
    if (t === "job" && tab !== "job") setFinishing(false);
    setTab(t);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-dvh flex-col bg-canvas">
        <main className="flex min-h-0 flex-1 items-center justify-center sm:py-6">
          <CrewFrame.Provider value={frame}>
            <div className="relative flex h-full w-full max-w-[420px] flex-col overflow-hidden bg-canvas sm:max-h-[900px] sm:rounded-[32px] sm:border sm:border-line-strong sm:shadow-pop" data-testid="crew-app" ref={setFrame}>
              <CrewToasts />

              <div className="flex min-h-0 flex-1 flex-col">
                {tab === "today" && (routing ? <CrewRoute crew={crew} onBack={() => setRouting(false)} openJob={openJob} /> : <CrewHome crew={crew} setCrew={switchCrew} openJob={openJob} openRoute={() => setRouting(true)} openEquipment={() => setTab("equipment")} />)}
                {tab === "job" &&
                  (!job ? (
                    <p className="px-5 pb-12 pt-[calc(64px+env(safe-area-inset-top))] text-center text-sm text-muted" data-testid="no-job">Nothing on the board for Crew {crew} today.</p>
                  ) : finishing ? (
                    <CrewFinish key={job.id} job={job} stop={stop} next={nextUp} onBack={() => setFinishing(false)} onSafety={() => { setFinishing(false); setSub("safety"); }} onWork={() => { setFinishing(false); setSub("work"); }} onNext={() => nextUp && openJob(nextUp.id)} onToday={() => { setFinishing(false); setJobId(null); setTab("today"); }} />
                  ) : job.status === "scheduled" ? (
                    <CrewPreview key={job.id} job={job} stop={stop} busy={onSite && onSite.id !== job.id ? onSite : undefined} onBack={() => setTab("today")} onMessage={() => { setThread("home"); setTab("messages"); }} onMyWay={() => onMyWay(job)} />
                  ) : (
                    <CrewJob key={job.id} job={job} stop={stop} sub={sub} setSub={setSub} onBack={() => setTab("today")} onFinish={() => setFinishing(true)} onOffice={() => { setThread("office"); setTab("messages"); }} onArrive={() => arrive(job)} />
                  ))}
                {tab === "equipment" && <CrewEquipment crew={crew} setCrew={switchCrew} />}
                {tab === "messages" && <CrewMessages thread={thread} setThread={setThread} job={job} unread={crewUnread} onBack={() => setTab("today")} openJob={openJob} onFinish={() => { if (job) { setFinishing(true); setTab("job"); } }} />}
              </div>

              {!crewOnline && (
                <p className="num flex shrink-0 items-center justify-center gap-2 bg-warn-tint px-4 py-1.5 text-xs font-semibold text-amber-ink" role="status" data-testid="offline-status">
                  <WifiOff className="size-3.5" />Saved offline · {crewQueue.length} queued, will sync
                </p>
              )}

              <nav className="grid shrink-0 grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]" aria-label="Crew" data-testid="crew-nav">
                {TABS.map((t) => {
                  const on = t.key === tab;
                  const badge = t.key === "messages" && crewUnread > 0 && !reading;
                  return (
                    <button key={t.key} type="button" aria-current={on ? "page" : undefined} data-crew-tab={t.key} onClick={() => select(t.key)} className={cx("flex h-[66px] flex-col items-center justify-center gap-1 text-[11px] transition-colors", on ? "font-bold text-rail" : "font-medium text-muted hover:text-ink")}>
                      <span className={cx("relative grid h-8 w-14 place-items-center rounded-full transition-colors", on && "bg-lime")} data-testid={on ? "nav-pill" : undefined}>
                        <t.icon className="size-[22px]" strokeWidth={on ? 2.25 : 1.9} />
                        {badge && <span className="num absolute -top-1 right-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rail px-1 text-[10px] font-bold text-lime ring-2 ring-white" data-testid="unread-badge" aria-label={`${crewUnread} unread`}>{crewUnread}</span>}
                      </span>
                      {t.label}
                    </button>
                  );
                })}
              </nav>
            </div>
          </CrewFrame.Provider>
        </main>
      </div>
    </MotionConfig>
  );
}
