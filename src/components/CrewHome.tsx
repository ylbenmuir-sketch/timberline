"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Camera, Check, ChevronRight, Flag, Navigation, ShieldCheck, X } from "lucide-react";
import { shrinkImage } from "@/lib/address";
import { ARRIVED, EMPTY_FIELD, TAILGATE_AT, crewJob, crewLoadOut, crewRoute, salesBooked, tailgateChecks } from "@/lib/crew";
import { COMPANY, CREWS, DAYS, EQUIPMENT, TODAY, type CrewId, type EquipId, type Job } from "@/lib/data";
import { DEMO_PHOTO, FLAG_ISSUES } from "@/lib/messages";
import { useOnsiteMinutes, useStore } from "@/lib/store";
import { EquipIcon } from "./EquipIcons";
import { CARD, EYEBROW, INPUT, PRIMARY, QUIET } from "./SalesQuote";
import { EASE, cx } from "./ui";

// Today's crew dashboard: where the truck is, the morning sign-off, the route in order and the
// iron on the trailer. Hours only. No job totals, revenue or payroll ever load into this view.

const mapsUrl = (address: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${address}, ${COMPANY.town}`)}`;
const hrs = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

type StopState = "progress" | "enroute" | "next" | "later" | "done" | "booked";
const STOP: Record<StopState, { label: string; cls: string }> = {
  progress: { label: "In Progress", cls: "bg-tint text-forest ring-forest/25" },
  enroute: { label: "On the Way", cls: "bg-tint text-forest ring-forest/25" },
  next: { label: "Up Next", cls: "bg-rail text-lime ring-rail" },
  later: { label: "Later Today", cls: "bg-pill text-muted ring-line-strong" },
  done: { label: "Done", cls: "bg-pill text-muted ring-line-strong" },
  booked: { label: "Booked", cls: "bg-pill text-ink ring-line-strong" },
};

function stopState(job: Job, firstScheduled: string | undefined): StopState {
  if (job.status === "complete") return "done";
  if (job.status === "onsite") return "progress";
  if (job.status === "enroute") return "enroute";
  return job.id === firstScheduled ? "next" : "later";
}

/** `2.6 / 7 hrs` while the clock is running, the bare budget before that. Never a price. */
function HoursBudget({ job }: { job: Job }) {
  const minutes = useOnsiteMinutes(job.status === "onsite" ? job : undefined);
  const spent = job.status === "complete" ? (job.actualHrs ?? job.hours) : job.status === "onsite" ? minutes / 60 : 0;
  const started = job.status === "onsite" || job.status === "complete";
  const frac = Math.min(1, spent / job.hours);
  return (
    <div data-testid="hours-budget">
      <p className="num flex items-baseline justify-between gap-3 text-[13px]">
        <span className="text-muted">Hours budget</span>
        <span className="whitespace-nowrap font-semibold">{started ? `${spent.toFixed(1)} / ${hrs(job.hours)} hrs` : `${hrs(job.hours)} hrs`}</span>
      </p>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-pill"><span className={cx("block h-full rounded-full", spent > job.hours ? "bg-conflict" : "bg-forest")} style={{ width: `${frac * 100}%` }} /></div>
    </div>
  );
}

function RouteCard({ job, eyebrow, state, onOpen }: { job: Job; eyebrow: string; state: StopState; onOpen: () => void }) {
  const photo = job.sitePhoto;
  return (
    <li className={cx(CARD, "overflow-hidden", state === "progress" && "border-forest/40")} data-testid="route-card" data-job={job.id}>
      <button type="button" onClick={onOpen} aria-label={`Open ${job.customer.name} in the Job tab`} data-testid="route-open" className="block w-full px-4 pb-3 pt-3.5 text-left transition-colors hover:bg-canvas/60 active:bg-canvas">
        <span className="flex items-center gap-2">
          <span className={cx("num inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-[12px] font-bold ring-1 ring-inset", STOP[state].cls)} data-testid="route-status">
            {state === "progress" && <span className="size-1.5 rounded-full bg-forest" />}
            {eyebrow} · {STOP[state].label}
          </span>
          <span className="num ml-auto text-[11px] font-medium text-faint">{job.id}</span>
          <ChevronRight className="size-4 shrink-0 text-faint" />
        </span>
        <span className="mt-3 flex items-start gap-3">
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[17px] font-semibold tracking-tight">{job.customer.name}</span>
            <span className="num mt-1 block truncate text-[13px] text-muted">{job.customer.address}</span>
            <span className="mt-1.5 block text-[14px] font-medium leading-snug">{job.title}</span>
          </span>
          {photo && (
            <span className="relative size-[68px] shrink-0 overflow-hidden rounded-lg bg-pill bg-cover bg-center" style={{ backgroundImage: `url(${photo.src})` }} data-testid="route-photo">
              <span className="num absolute bottom-1 left-1 rounded bg-lime px-1.5 py-0.5 text-[10px] font-bold text-rail">{photo.marks.length} circled</span>
            </span>
          )}
        </span>
        <span className="mt-3 block"><HoursBudget job={job} /></span>
      </button>
      <div className="grid grid-cols-2 gap-2 px-4 pb-4">
        <a href={mapsUrl(job.customer.address)} target="_blank" rel="noreferrer" className={cx(QUIET, "!h-12 !text-[14px]")} data-testid="route-navigate"><Navigation className="size-4" />Navigate</a>
        <button type="button" onClick={onOpen} className={cx(QUIET, "!h-12 !text-[14px]")}>Open Job</button>
      </div>
    </li>
  );
}

export function CrewHome({ crew, setCrew, openJob, online, frame }: { crew: CrewId; setCrew: (c: CrewId) => void; openJob: (id: string) => void; online: boolean; frame: HTMLElement | null }) {
  const { crewView, crewAct, toast } = useStore();
  const [flagging, setFlagging] = useState<EquipId | null>(null);
  const route = crewRoute(crewView.jobs, crew);
  const active = crewJob(crewView.jobs, crew);
  const booked = salesBooked(crewView.jobs, crew);
  const iron = crewLoadOut(crewView.jobs, crew);
  const firstScheduled = route.find((j) => j.status === "scheduled")?.id;
  const field = active ? (crewView.crewField[active.id] ?? EMPTY_FIELD) : EMPTY_FIELD;
  const checks = active ? tailgateChecks(active) : [];
  const lead = CREWS[crew].foreman.split(" ")[0];
  const other: CrewId = crew === "A" ? "B" : "A";
  const allDone = route.length > 0 && route.every((j) => j.status === "complete");
  const fence = allDone ? "Off Site · Day complete" : active?.status === "onsite" ? "On Site · Auto-tracking" : active?.status === "enroute" ? "En Route · Auto-tracking" : "Not on site yet · Auto-tracking";
  const openFlags = (id: EquipId) => crewView.equipFlags.filter((f) => f.equip === id && !f.cleared);

  const signOff = () => {
    if (!active) return;
    crewAct({ type: "tailgateAll", jobId: active.id, keys: checks.map((c) => c.key), items: checks.map((c) => c.label), at: TAILGATE_AT });
    toast(online ? "Tailgate signed off · logged with the office" : "Saved offline · sign-off syncs when you have signal", online ? "ok" : "info");
  };

  return (
    <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-4" data-testid="crew-home">
      <p className={EYEBROW}>{TODAY.long}</p>
      <h1 className="mt-1 text-xl font-semibold tracking-tight">Morning, {lead}</h1>

      {/* Status strip */}
      <section className="mt-3 space-y-2.5" aria-label="Crew status">
        <p className={cx(CARD, "num flex min-h-12 items-center gap-2.5 px-4 py-2.5 text-[14px] font-semibold")} role="status" data-testid="geofence-badge">
          <span className="relative grid size-2.5 shrink-0 place-items-center">
            {active?.status === "onsite" && <span className="absolute inset-0 animate-beacon rounded-full bg-forest" />}
            <span className={cx("relative size-2.5 rounded-full", active?.status === "onsite" || active?.status === "enroute" ? "bg-forest" : "bg-faint")} />
          </span>
          <span className="min-w-0 flex-1 truncate">{fence}</span>
          {active?.status === "onsite" && <span className="shrink-0 text-xs font-medium text-muted">Arrived {ARRIVED}</span>}
        </p>

        {active && (
          <div className={cx(CARD, "px-4 py-3.5")} data-testid="home-tailgate">
            <div className="flex items-center gap-3">
              <span className={cx("grid size-10 shrink-0 place-items-center rounded-lg", field.tailgateAt ? "bg-tint text-forest" : "bg-canvas text-muted ring-1 ring-inset ring-line")}><ShieldCheck className="size-5" /></span>
              <div className="min-w-0 flex-1 leading-tight">
                <h2 className="text-[15px] font-semibold tracking-tight">Tailgate Safety Check</h2>
                <p className="mt-0.5 truncate text-xs text-muted">{active.customer.name} · {checks.length} checks built from this site</p>
              </div>
              {field.tailgateAt && (
                <span className="num inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-tint px-3 text-[12px] font-bold text-forest ring-1 ring-inset ring-forest/25" data-testid="home-tailgate-done"><Check className="size-3.5" strokeWidth={3.25} />Cleared {field.tailgateAt}</span>
              )}
            </div>
            {!field.tailgateAt && (
              <>
                <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[13px]">
                  {checks.map((c) => (
                    <li key={c.key} className="flex min-w-0 items-center gap-2"><span className={cx("size-1.5 shrink-0 rounded-full", field.checks.includes(c.key) ? "bg-forest" : "bg-line-strong")} /><span className="min-w-0 truncate font-medium">{c.label}</span></li>
                  ))}
                </ul>
                <button type="button" onClick={signOff} className={cx(PRIMARY, "mt-3.5 !h-16 !text-[16px]")} data-testid="home-tailgate-sign"><ShieldCheck className="size-5" />Crew Briefed · Sign Off</button>
              </>
            )}
          </div>
        )}
      </section>

      {/* Today's route */}
      <section className="mt-6" aria-label="Today's route" data-testid="home-route">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[15px] font-semibold tracking-tight">Today&apos;s Route</h2>
          <span className="num text-xs text-muted">Crew {crew} · {route.length} {route.length === 1 ? "stop" : "stops"} · {hrs(route.reduce((s, j) => s + j.hours, 0))} hrs</span>
        </div>
        <ol className="mt-2.5 space-y-3">
          {route.map((j, i) => <RouteCard key={j.id} job={j} eyebrow={`Stop ${i + 1}`} state={stopState(j, firstScheduled)} onOpen={() => openJob(j.id)} />)}
          {route.length === 0 && <li className={cx(CARD, "px-4 py-8 text-center text-sm text-muted")}>Nothing on the board for Crew {crew} today.</li>}
        </ol>
      </section>

      {/* Signed on /sales */}
      {booked.length > 0 && (
        <section className="mt-6" aria-label="Booked from Sales" data-testid="home-sales">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[15px] font-semibold tracking-tight">New from Sales</h2>
            <span className="text-xs text-muted">Signed in the driveway</span>
          </div>
          <ol className="mt-2.5 space-y-3">
            {booked.map((j) => <RouteCard key={j.id} job={j} eyebrow={`${j.day === TODAY.dayIndex ? "Today" : `${DAYS[j.day].short} ${DAYS[j.day].date}`} · Crew ${j.crew}`} state={j.status === "onsite" ? "progress" : j.status === "enroute" ? "enroute" : "booked"} onOpen={() => openJob(j.id)} />)}
          </ol>
        </section>
      )}

      {/* Load-out */}
      <section className="mt-6" aria-label="Morning load-out and heavy iron" data-testid="home-loadout">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[15px] font-semibold tracking-tight">Morning Load-Out &amp; Heavy Iron</h2>
          <span className="num shrink-0 text-xs text-muted">{iron.length} assigned</span>
        </div>
        <ul className={cx(CARD, "mt-2.5 divide-y divide-line")}>
          {iron.map((e) => {
            const flags = openFlags(e.id);
            return (
              <li key={e.id} className="flex items-center gap-3 px-4 py-3" data-testid="loadout-item" data-equip={e.id}>
                <EquipIcon id={e.id} className="h-10 w-[58px] shrink-0" />
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="truncate text-[15px] font-semibold">{e.short} <span className="num font-medium text-muted">{e.code}</span></p>
                  {flags.length > 0 ? (
                    <p className="num mt-1 flex items-center gap-1.5 truncate text-xs font-semibold text-amber-ink" data-testid="loadout-flagged"><span className="size-1.5 shrink-0 rounded-full bg-gold" />Flagged · {flags[0].issue}</p>
                  ) : (
                    <p className="mt-1 truncate text-xs text-muted">{e.name} · ready</p>
                  )}
                </div>
                <button type="button" onClick={() => setFlagging(e.id)} data-testid="flag-issue" className={cx(QUIET, "!h-12 shrink-0", flags.length > 0 && "!text-amber-ink !ring-gold/60")}><Flag className="size-4" />Flag Issue</button>
              </li>
            );
          })}
          {iron.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted">Hand tools only today. No heavy iron assigned.</li>}
        </ul>
      </section>

      <p className="mt-7 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-faint">
        <button type="button" onClick={() => setCrew(other)} data-testid="crew-switch" className="underline-offset-4 hover:text-muted hover:underline">Viewing Crew {crew} · switch to Crew {other}</button>
        <Link href="/" data-testid="crew-office-link" className="inline-flex items-center gap-1 underline-offset-4 hover:text-muted hover:underline"><ArrowLeft className="size-3" />Switch to Office view</Link>
      </p>

      {frame && createPortal(<AnimatePresence>{flagging && <FlagSheet key="flag" equip={flagging} crew={crew} online={online} onClose={() => setFlagging(null)} />}</AnimatePresence>, frame)}
    </div>
  );
}

/** Quick-pick what is wrong with a machine. One tap and Send covers the common ones. */
function FlagSheet({ equip, crew, online, onClose }: { equip: EquipId; crew: CrewId; online: boolean; onClose: () => void }) {
  const { flagEquip, toast } = useStore();
  const e = EQUIPMENT.find((x) => x.id === equip)!;
  const [issue, setIssue] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState("");
  const [tried, setTried] = useState(false);
  const ready = !!issue || note.trim().length >= 3;

  const send = () => {
    setTried(true);
    if (!ready) return;
    flagEquip({ equip, crew, issue: issue ?? note.trim(), note: issue && note.trim() ? note.trim() : undefined, photo: photo || undefined });
    toast(online ? `${e.short} flagged · office and shop alerted` : "Saved offline · flag sends when you have signal", online ? "ok" : "info");
    onClose();
  };

  return (
    <div className="absolute inset-0 z-40 flex items-end" role="dialog" aria-modal="true" aria-label={`Flag an issue with the ${e.short}`}>
      <motion.button type="button" aria-label="Cancel" className="absolute inset-0 cursor-default bg-rail-deep/45" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
      <motion.div className="thin-scroll relative max-h-[94%] w-full overflow-y-auto rounded-t-[14px] bg-white px-4 pb-[calc(20px+env(safe-area-inset-bottom))] pt-4" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%", transition: { duration: 0.18 } }} transition={{ duration: 0.26, ease: EASE }} data-testid="flag-sheet">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold tracking-tight">Flag Issue</h2>
            <p className="num mt-0.5 text-[13px] text-muted">{e.short} · {e.code}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-1.5 -mt-1 grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-canvas hover:text-ink"><X className="size-5" /></button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="What is wrong">
          {FLAG_ISSUES.map((x) => (
            <button key={x} type="button" role="radio" aria-checked={issue === x} data-flag-issue={x} onClick={() => setIssue(issue === x ? null : x)} className={cx("flex h-14 items-center justify-center rounded-xl px-2 text-[15px] font-semibold ring-1 ring-inset transition-colors active:scale-[0.98]", issue === x ? "bg-rail text-white ring-rail" : "bg-white text-ink ring-line-strong hover:bg-canvas")}>{x}</button>
          ))}
        </div>

        <label htmlFor="flag-note" className="mt-4 block text-[13px] font-semibold">Something else, or a note for the shop</label>
        <input id="flag-note" data-testid="flag-note" value={note} onChange={(ev) => setNote(ev.target.value)} maxLength={90} placeholder="Feed wheel slipping on big wood" autoComplete="off" className={cx(INPUT, "mt-2")} />

        <p className="mt-4 text-[13px] font-semibold">Photo <span className="font-normal text-muted">· optional</span></p>
        <div className="mt-2 flex items-center gap-2">
          <label className={cx(QUIET, "!h-12 flex-1 cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald")}>
            <Camera className="size-4" />Take Photo
            <input
              type="file"
              accept="image/*"
              capture="environment"
              aria-label="Take a photo of the problem"
              className="sr-only"
              data-testid="flag-photo-input"
              onChange={(ev) => {
                const file = ev.target.files?.[0];
                ev.target.value = "";
                if (file) shrinkImage(file).then(setPhoto).catch(() => toast("That file could not be read as a photo", "info"));
              }}
            />
          </label>
          <button type="button" onClick={() => setPhoto(photo === DEMO_PHOTO ? "" : DEMO_PHOTO)} data-testid="flag-demo-photo" className={cx(QUIET, "!h-12 flex-1")}>{photo === DEMO_PHOTO ? "Remove Photo" : "Use Demo Photo"}</button>
          {photo && <span role="img" aria-label="Attached photo" className="size-12 shrink-0 rounded-lg bg-pill bg-cover bg-center ring-2 ring-forest" style={{ backgroundImage: `url(${photo})` }} data-testid="flag-photo-preview" />}
        </div>

        <p className="mt-3 min-h-4 text-xs font-medium text-over" role="alert">{tried && !ready ? "Pick what is wrong, or type a short note" : ""}</p>
        <button type="button" onClick={send} className={cx(PRIMARY, "mt-1 !h-16 !text-[16px]")} data-testid="flag-send"><Flag className="size-5" />Send Flag to Office</button>
      </motion.div>
    </div>
  );
}
