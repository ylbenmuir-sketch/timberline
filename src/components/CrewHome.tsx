"use client";

import { ArrowRight, Check, ChevronRight, CircleCheck, Map as MapIcon, Navigation, Timer, TriangleAlert, Truck } from "lucide-react";
import { crewJob, crewLoadOut, crewRoute, fmtH, fmtMin, salesBooked, sentence } from "@/lib/crew";
import { CREWS, DAYS, TODAY, sitePhoto, type CrewId, type Job } from "@/lib/data";
import { useOnsiteMinutes, useStore } from "@/lib/store";
import { C_CARD, C_LIME, TopBar, mapsUrl } from "./CrewUI";
import { cx } from "./ui";

// Today: the job the truck is on, what is next, and whether the iron is good to roll.
// Hours only. No job totals, revenue or payroll ever load into this view.

export const jobPhotoSrc = (job: Job) => job.sitePhoto?.src ?? sitePhoto(job.customer.name, job.pins[0]?.kind);

const HERO: Record<Job["status"], string> = { onsite: "On site", enroute: "On the way", scheduled: "Up next", complete: "Done" };

function Hero({ job, stop, onOpen }: { job: Job; stop: string; onOpen: () => void }) {
  const minutes = useOnsiteMinutes(job.status === "onsite" ? job : undefined);
  const live = job.status === "onsite";
  const spent = job.status === "complete" ? (job.actualHrs ?? job.hours) * 60 : minutes;
  const frac = live || job.status === "complete" ? Math.min(1, spent / (job.hours * 60)) : 0;
  return (
    <section className="relative mt-4 overflow-hidden rounded-3xl bg-rail text-white" aria-label="Active job" data-testid="hero-job" data-job={job.id}>
      <div role="img" aria-label={`Yard photo, ${job.customer.address}`} className="absolute inset-x-0 top-0 h-56 bg-cover bg-center" style={{ backgroundImage: `url(${jobPhotoSrc(job)})` }} />
      <div className="absolute inset-x-0 top-0 h-56" style={{ background: "linear-gradient(to bottom, rgb(12 43 30 / 0) 25%, rgb(12 43 30 / 0.7) 62%, #0C2B1E 96%)" }} />
      <div className="relative px-5 pb-5 pt-[124px]">
        <p className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.14em]" data-testid="hero-status">
          <span className="flex items-center gap-2 text-lime">
            <span className="relative grid size-2 place-items-center">
              {live && <span className="absolute inset-0 animate-beacon rounded-full bg-lime" />}
              <span className="relative size-2 rounded-full bg-lime" />
            </span>
            {HERO[job.status]}
          </span>
          <span className="h-3 w-px bg-white/35" />
          <span className="num text-white/90">{stop}</span>
        </p>
        <div className="mt-2 flex items-end gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[30px] font-bold leading-[1.1] tracking-tight">{job.customer.name}</h2>
            <p className="num mt-1 truncate text-[15px] text-white/85">{job.customer.address}</p>
          </div>
          <a href={mapsUrl(job.customer.address)} target="_blank" rel="noreferrer" aria-label={`Navigate to ${job.customer.address}`} data-testid="hero-navigate" className="mb-0.5 grid size-11 shrink-0 place-items-center rounded-full border border-white/30 bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white/20">
            <Navigation className="size-[18px]" />
          </a>
        </div>
        <p className="mt-3 text-[16px] font-medium leading-snug">{sentence(job.title)}</p>
        <div className="mt-4" data-testid="hours-budget">
          <p className="num flex items-center justify-between gap-3 text-[13px]">
            <span className="flex items-center gap-1.5 font-semibold"><Timer className="size-4" />{live ? `${fmtMin(spent)} on site` : job.status === "complete" ? `${fmtMin(spent)} on site · finished` : job.status === "enroute" ? "Clock starts at the gate" : "Not started"}</span>
            <span className="text-white/75">{fmtH(job.hours)} budget</span>
          </p>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/20"><span className="block h-full rounded-full bg-lime" style={{ width: `${frac * 100}%` }} /></div>
        </div>
        <button type="button" onClick={onOpen} data-testid="open-job" className={cx(C_LIME, "mt-4 w-full")}>Open job<ArrowRight className="size-5" /></button>
      </div>
    </section>
  );
}

function StopCard({ job, meta, done, onOpen }: { job: Job; meta: string; done?: boolean; onOpen: () => void }) {
  return (
    <li>
      <button type="button" onClick={onOpen} aria-label={`Open ${job.customer.name}`} data-testid="upnext-card" data-job={job.id} className={cx(C_CARD, "flex w-full items-center gap-3.5 p-3 text-left transition-colors hover:bg-canvas active:bg-warm")}>
        <span className="relative size-[76px] shrink-0 overflow-hidden rounded-xl bg-pill bg-cover bg-center" style={{ backgroundImage: `url(${jobPhotoSrc(job)})` }}>
          {done && <span className="absolute inset-0 grid place-items-center bg-rail/55 text-lime"><Check className="size-7" strokeWidth={3} /></span>}
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate text-[17px] font-semibold tracking-tight">{job.customer.name}</span>
            <span className="num shrink-0 text-[13px] font-semibold">{meta}</span>
          </span>
          <span className="num mt-1 block truncate text-[14px] text-muted">{job.customer.address}</span>
          <span className="mt-1.5 line-clamp-2 text-[14px] font-medium leading-snug">{sentence(job.title)}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-faint" />
      </button>
    </li>
  );
}

export function CrewHome({ crew, setCrew, openJob, openRoute, openEquipment }: { crew: CrewId; setCrew: (c: CrewId) => void; openJob: (id: string) => void; openRoute: () => void; openEquipment: () => void }) {
  const { crewView } = useStore();
  const route = crewRoute(crewView.jobs, crew);
  const hero = crewJob(crewView.jobs, crew);
  const allDone = route.length > 0 && route.every((j) => j.status === "complete");
  const next = route.filter((j) => j.status !== "complete" && j.id !== hero?.id);
  const done = route.filter((j) => j.status === "complete" && (allDone || j.id !== hero?.id));
  const booked = salesBooked(crewView.jobs, crew);
  const iron = crewLoadOut(crewView.jobs, crew);
  const flagged = iron.filter((e) => crewView.equipFlags.some((f) => f.equip === e.id && !f.cleared)).length;
  const lead = CREWS[crew].foreman.split(" ")[0];

  return (
    <>
      <TopBar crew={crew} setCrew={setCrew} />
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-7 pt-4" data-testid="crew-home">
        <p className="num text-[14px] text-muted">{TODAY.full}</p>
        <h1 className="mt-0.5 text-[28px] font-bold leading-tight tracking-tight">Morning, {lead}</h1>

        {allDone ? (
          <section className="mt-4 rounded-3xl bg-rail px-5 py-6 text-white" data-testid="day-complete">
            <CircleCheck className="size-8 text-lime" />
            <h2 className="mt-3 text-[24px] font-bold tracking-tight">Route complete</h2>
            <p className="num mt-1 text-[15px] text-white/80">All {route.length} {route.length === 1 ? "stop is" : "stops are"} finished and the office has every after photo.</p>
          </section>
        ) : hero ? (
          <Hero job={hero} stop={`Stop ${route.findIndex((j) => j.id === hero.id) + 1} of ${route.length}`} onOpen={() => openJob(hero.id)} />
        ) : (
          <p className={cx(C_CARD, "mt-4 px-4 py-10 text-center text-[15px] text-muted")}>Nothing on the board for Crew {crew} today.</p>
        )}

        <section className="mt-7" aria-label="Up next" data-testid="home-upnext">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[20px] font-bold tracking-tight">Up next</h2>
            <button type="button" onClick={openRoute} data-testid="view-route" className="flex items-center gap-1.5 text-[14px] font-semibold text-forest">View route<MapIcon className="size-4" /></button>
          </div>
          <ul className="mt-3 space-y-2.5">
            {next.map((j) => <StopCard key={j.id} job={j} meta={fmtH(j.hours)} onOpen={() => openJob(j.id)} />)}
            {next.length === 0 && <li className={cx(C_CARD, "px-4 py-5 text-center text-[14px] text-muted")}>{allDone ? "Nothing left on today's route." : "This is the last stop on today's route."}</li>}
          </ul>
        </section>

        {booked.length > 0 && (
          <section className="mt-7" aria-label="New from sales" data-testid="home-sales">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-[20px] font-bold tracking-tight">New from sales</h2>
              <span className="text-[13px] text-muted">Signed in the driveway</span>
            </div>
            <ul className="mt-3 space-y-2.5">
              {booked.map((j) => <StopCard key={j.id} job={j} meta={j.day === TODAY.dayIndex ? `Crew ${j.crew}` : `${DAYS[j.day].short} · Crew ${j.crew}`} onOpen={() => openJob(j.id)} />)}
            </ul>
          </section>
        )}

        {done.length > 0 && (
          <section className="mt-7" aria-label="Done today" data-testid="home-done">
            <h2 className="text-[20px] font-bold tracking-tight">Done today</h2>
            <ul className="mt-3 space-y-2.5">
              {done.map((j) => <StopCard key={j.id} job={j} done meta={fmtH(j.actualHrs ?? j.hours)} onOpen={() => openJob(j.id)} />)}
            </ul>
          </section>
        )}

        <button type="button" onClick={openEquipment} data-testid="home-equipment" className="mt-6 flex w-full items-center gap-3.5 border-t border-line pt-4 text-left">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-warm text-rail"><Truck className="size-5" /></span>
          <span className="min-w-0 flex-1 text-[16px] font-semibold">Crew equipment</span>
          {flagged > 0 ? (
            <span className="num flex items-center gap-1.5 text-[14px] font-semibold text-amber-ink" data-testid="home-equipment-status"><TriangleAlert className="size-4" />{flagged} flagged</span>
          ) : (
            <span className="num flex items-center gap-1.5 text-[14px] font-semibold text-forest" data-testid="home-equipment-status"><CircleCheck className="size-4" />{iron.length} ready</span>
          )}
          <ChevronRight className="size-5 shrink-0 text-faint" />
        </button>
      </div>
    </>
  );
}
