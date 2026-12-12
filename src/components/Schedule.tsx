"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeftRight, ChevronLeft, ChevronRight, CircleCheck, CirclePlus, CloudLightning, ListFilter, Map as MapIcon, Plus, Route, TriangleAlert, Truck, Wrench } from "lucide-react";
import { COMPANY, CREWS, CREW_DAY_VALUE, DAYS, EQUIPMENT, MAINTENANCE_REASONS, TODAY, WEEK_LABEL, dayRoute, driveMin, equipName, hrs, ironCost, jobShort, lastName, slug, usd, windshield, type CrewId, type EquipId, type Job } from "@/lib/data";
import { describeFix } from "@/lib/insights";
import { useConflict, useOnsiteMinutes, useStore, useWork } from "@/lib/store";
import { readyToSchedule, type WorkItem } from "@/lib/work";
import { EquipIcon } from "./EquipIcons";
import { RouteDrawer } from "./Routes";
import { StormBoard } from "./Storm";
import { Btn, CARD, CREW_BG, CREW_TEXT, CREW_TINT, CrewAvatar, EASE, LiveDot, Meter, PageHeader, SPRING_SOFT, Tabs, cx } from "./ui";

const DAY_NAME = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
/** `9:30a` on file, `9:30 AM` on the board. */
const clockText = (t: string) => t.replace(/([ap])$/, (_, m: string) => (m === "a" ? " AM" : " PM"));

/** An empty crew-day. Click it to drop a signed, unscheduled job straight in. */
function OpenSlot({ crew, day, ready, picking, onPick, onFill }: { crew: CrewId; day: number; ready: WorkItem[]; picking: boolean; onPick: (open: boolean) => void; onFill: (w: WorkItem) => void }) {
  const d = DAYS[day];
  if (!picking)
    return (
      <button
        onClick={() => onPick(true)}
        aria-label={`Crew ${crew} is open ${d.short} ${d.date}. Fill this slot.`}
        className="group grid h-full min-h-[112px] w-full place-items-center rounded-lg border border-dashed border-line-strong text-center transition duration-150 hover:border-emerald/50 hover:bg-tint/40"
      >
        <span className="leading-tight">
          <CirclePlus className="mx-auto size-5 text-emerald" strokeWidth={1.75} />
          <span className="mt-1.5 block text-[13px] font-semibold text-emerald">Fill open day</span>
          <span className="num mt-1 block text-xs text-muted">{usd(CREW_DAY_VALUE[crew])} available</span>
        </span>
      </button>
    );
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.16, ease: EASE }}
      className="flex min-h-[112px] flex-col rounded-lg bg-white p-1.5 shadow-lift ring-1 ring-emerald/30"
      role="group"
      aria-label={`Fill Crew ${crew}, ${d.short} ${d.date}`}
    >
      <p className="flex items-center justify-between gap-2 whitespace-nowrap px-1.5 pb-1 pt-0.5 text-xs font-semibold text-emerald">
        Ready to schedule
        <button onClick={() => onPick(false)} aria-label="Cancel" className="-mr-1 rounded px-1 font-medium text-faint transition hover:text-ink">Cancel</button>
      </p>
      {ready.map((w) => (
        <button key={w.id} onClick={() => onFill(w)} title={`Slot ${w.client} into ${d.short} ${d.date}`} className="rounded-lg px-1.5 py-1.5 text-left transition-colors duration-150 hover:bg-canvas">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate text-[13px] font-semibold leading-tight">{lastName(w.client)}</span>
            <span className="num shrink-0 text-xs font-semibold">{usd(w.value)}</span>
          </span>
          <span className="num mt-0.5 block truncate text-[11px] leading-tight text-muted">{w.estHrs !== null ? `${hrs(w.estHrs)} · ` : ""}{w.scope}</span>
        </button>
      ))}
      {ready.length === 0 && <p className="px-1.5 py-2 text-xs leading-snug text-muted">No signed estimates waiting. Follow up on an open one from Estimates.</p>}
    </motion.div>
  );
}

const GRID = "grid grid-cols-[180px_repeat(5,minmax(0,1fr))] divide-x divide-line";

/** The tiny popover on an Iron Timeline cell: pull the machine into the shop for the day, or put it back. */
function ShopPopover({ equip, day, blocked, alignRight, onClose }: { equip: EquipId; day: number; blocked?: string; alignRight: boolean; onClose: () => void }) {
  const { blockIron, clearIron, toast } = useStore();
  const ref = useRef<HTMLDivElement>(null);
  const name = equipName(equip);
  const when = `${DAYS[day].short} ${DAYS[day].date}`;
  useEffect(() => {
    const away = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && onClose();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [onClose]);
  return (
    <motion.div
      ref={ref}
      role="dialog"
      aria-label={`In shop or maintenance: ${name}, ${when}`}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.14, ease: EASE }}
      className={cx("absolute bottom-[calc(100%+6px)] z-30 w-[212px] rounded-xl bg-white p-1.5 text-left shadow-pop ring-1 ring-line-strong", alignRight ? "right-0" : "left-0")}
    >
      <p className="px-2 pb-0.5 pt-1.5 text-xs font-semibold text-ink">Block for service</p>
      <p className="num px-2 pb-1.5 text-xs text-muted">{name} · {when}</p>
      {blocked ? (
        <>
          <p className="px-2 pb-1.5 text-[13px] font-medium">{blocked}</p>
          <button onClick={() => { clearIron(equip, day); toast(`${name} back in service · ${when}`, "info"); onClose(); }} className="block h-8 w-full rounded-md px-2 text-left text-[13px] font-medium text-ink transition-colors hover:bg-canvas">Return to service</button>
        </>
      ) : (
        MAINTENANCE_REASONS.map((r) => (
          <button key={r} onClick={() => { blockIron(equip, day, r); toast(`${name} blocked for service ${when} · ${r}`); onClose(); }} className="block h-8 w-full rounded-md px-2 text-left text-[13px] font-medium text-ink transition-colors hover:bg-canvas">
            {r}
          </button>
        ))
      )}
    </motion.div>
  );
}

/** What a job card names as its machine: the first one out, or the crane when one is hired in. */
const primaryIron = (j: Job) => (j.sub ? "Crane + bucket" : j.equipment.length ? equipName(j.equipment[0]) : "Hand tools");

function JobCard({ job, bad, hot, onOpen, plain }: { job: Job; bad: boolean; hot: EquipId | undefined; onOpen: (id: string) => void; plain?: boolean }) {
  const onsite = job.status === "onsite";
  const min = useOnsiteMinutes(onsite ? job : undefined);
  return (
    <motion.button
      layoutId={plain ? undefined : `job-${job.id}`}
      transition={SPRING_SOFT}
      whileHover={plain ? undefined : { y: -2 }}
      onClick={() => onOpen(job.id)}
      className={cx(
        "relative block w-full overflow-hidden rounded-lg py-2.5 pl-3.5 pr-2.5 text-left transition-shadow duration-200 hover:shadow-lift",
        CREW_TINT[job.crew],
        bad ? "ring-[1.5px] ring-conflict/70" : "ring-1 ring-rail/[0.07]",
      )}
    >
      <span className={cx("absolute inset-y-2 left-1.5 w-[3px] rounded-full", CREW_BG[job.crew])} />
      <span className="flex items-center gap-1.5">
        <span className="min-w-0 truncate text-[13px] font-semibold leading-tight text-ink">{job.customer.name}</span>
        {job.fromQuote && job.status === "scheduled" && <span className="ml-auto shrink-0 rounded-full bg-white px-1.5 text-[11px] font-semibold text-emerald ring-1 ring-emerald/20">New</span>}
      </span>
      <span className="mt-1 block truncate text-xs leading-tight text-muted">{jobShort(job)}</span>
      <span className="num mt-2 flex items-baseline justify-between gap-2 whitespace-nowrap text-xs">
        <span className="text-muted">7:30 AM · {hrs(job.hours)}</span>
        <span className="text-[13px] font-semibold text-ink">{usd(job.price)}</span>
      </span>
      <span className="mt-2 flex h-[22px] items-center gap-2 whitespace-nowrap text-xs font-medium">
        {onsite ? (
          <>
            <span className="flex shrink-0 items-center gap-1.5 text-emerald"><LiveDot className="!size-1.5" />On site</span>
            <Meter frac={min / 60 / job.hours} tone={min / 60 > job.hours ? "bg-conflict" : CREW_BG[job.crew]} className="min-w-0 flex-1 !bg-white" />
          </>
        ) : job.status === "enroute" ? (
          <span className="text-amber-ink">En route</span>
        ) : job.status === "complete" ? (
          <span className="flex items-center gap-1.5 text-emerald"><CircleCheck className="size-3.5" />Done · {hrs(job.actualHrs ?? job.hours)}</span>
        ) : hot ? (
          <span className="inline-flex h-[22px] items-center gap-1.5 rounded-md bg-danger-tint px-2 text-over ring-1 ring-coral-line"><TriangleAlert className="size-3.5" />{equipName(hot)}</span>
        ) : (
          <span className={cx("flex min-w-0 items-center gap-1.5", CREW_TEXT[job.crew])}><Truck className="size-3.5 shrink-0" /><span className="truncate">{primaryIron(job)}</span></span>
        )}
      </span>
    </motion.button>
  );
}

type CrewFilter = "all" | CrewId;
const NEXT_FILTER: Record<CrewFilter, CrewFilter> = { all: "A", A: "B", B: "all" };

export function Schedule() {
  const { intent, openJob, openClient, openEstimate, scheduleQuoteAt, toast, blocks, visits, stormMode, setStormMode } = useStore();
  const [shop, setShop] = useState<string | null>(null);
  const [routes, setRoutes] = useState(false);
  const [crews, setCrews] = useState<CrewFilter>("all");
  /** The day the phone board is showing. */
  const [mDay, setMDay] = useState(TODAY.dayIndex);
  const { work } = useWork();
  const { week, conflicts, conflict, fix, resolvedFix, resolve, undo } = useConflict();
  const [picking, setPicking] = useState<string | null>(intent?.fillSlot ? `${intent.fillSlot.crew}-${intent.fillSlot.day}` : null);
  const ready = readyToSchedule(work);

  const fill = (w: WorkItem, crew: CrewId, day: number) => {
    const job = scheduleQuoteAt(w.id, crew, day);
    setPicking(null);
    if (job) toast(`${job.id} slotted · Crew ${crew}, ${DAYS[day].short} ${DAYS[day].date} · ${w.client.split(" ")[0]} texted`);
  };
  const bannerRef = useRef<HTMLDivElement>(null);
  const spotlight = !!intent?.conflict;

  useEffect(() => {
    if (spotlight) bannerRef.current?.scrollIntoView({ block: "nearest" });
  }, [spotlight]);

  const closeShop = useCallback(() => setShop(null), []);
  const closeRoutes = useCallback(() => setRoutes(false), []);
  /** Days a machine is off the yard: on a job, or in the shop. */
  const ironDays = (id: EquipId) => new Set([...week.filter((j) => j.equipment.includes(id)).map((j) => j.day), ...blocks.filter((b) => b.equip === id).map((b) => b.day)]).size;

  const conflictJobIds = new Set(conflicts.flatMap((c) => c.jobs.map((j) => j.id)));
  const booked = week.reduce((s, j) => s + j.price, 0);
  const bookedHrs = week.reduce((s, j) => s + j.hours, 0);
  const today = (i: number) => i === TODAY.dayIndex && "bg-canvas/70";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Schedule"
        stats={
          stormMode
            ? [<span key="s">Emergency dispatch board</span>, <span key="d">{TODAY.short} {TODAY.date}</span>, <span key="p">Weekly board paused</span>]
            : [
                <span key="j">{week.length} jobs</span>,
                <span key="h">{Number.isInteger(bookedHrs) ? bookedHrs : bookedHrs.toFixed(1)} hours booked</span>,
                <span key="v">{usd(booked)} scheduled</span>,
                <span key="e">{visits.length} estimate visits</span>,
              ]
        }
      >
        {!stormMode && (
          <Tabs<"day" | "week" | "month">
            className="max-md:hidden"
            label="Calendar range"
            value="week"
            onChange={(v) => v !== "week" && toast("Week view is the live board in this demo", "info")}
            items={[{ key: "day", label: "Day" }, { key: "week", label: "Week" }, { key: "month", label: "Month" }]}
          />
        )}
        <button
          type="button"
          aria-pressed={stormMode}
          onClick={() => setStormMode(!stormMode)}
          className={cx(
            "inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border px-3.5 text-[13px] font-semibold transition duration-150 active:scale-[0.97]",
            stormMode ? "border-gold bg-warn-tint text-[#B4530A]" : "border-line-strong bg-white text-ink hover:bg-canvas",
          )}
        >
          <CloudLightning className="size-4" strokeWidth={1.9} />
          {stormMode ? "Storm mode · on" : "Storm mode"}
        </button>
        <Btn size="md" variant="dark" onClick={() => openEstimate()}><Plus className="size-4" strokeWidth={2.25} />Add job</Btn>
      </PageHeader>

      {stormMode ? (
        <StormBoard />
      ) : (
        <>
          {/* Conflict banner */}
          <div ref={bannerRef} className={cx("overflow-hidden rounded-xl border transition-colors duration-200", conflict ? "border-coral-line bg-danger-tint" : "border-emerald/15 bg-tint/60", spotlight && "animate-spot")}>
            <AnimatePresence mode="wait" initial={false}>
              {conflict ? (
                <motion.div key="conflict" role="alert" className="flex min-h-[52px] flex-wrap items-center gap-x-4 gap-y-2 py-3 pl-4 pr-3 md:flex-nowrap md:py-2 md:pl-5" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18, ease: EASE }}>
                  <p className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-sm font-semibold text-over">
                    <TriangleAlert className="size-[18px]" strokeWidth={1.9} />
                    {equipName(conflict.equip)} conflict
                  </p>
                  <span className="h-5 w-px shrink-0 bg-coral-line max-md:hidden" aria-hidden />
                  <p className="num min-w-0 flex-1 text-sm text-ink/80 max-md:basis-full md:truncate">
                    {conflict.maintenance
                      ? `${equipName(conflict.equip)} is in for service ${DAY_NAME[conflict.day]} (${conflict.maintenance.toLowerCase()}) and ${conflict.jobs.map((j) => lastName(j.customer.name)).join(" and ")} ${conflict.jobs.length === 1 ? "needs" : "need"} it.`
                      : `Both crews need the ${equipName(conflict.equip).toLowerCase()} ${DAY_NAME[conflict.day]}.`}
                    {fix ? ` Suggested swap for Crew ${fix.crew}: ${describeFix(week, fix)}.` : " No clean swap this week: move one job by hand."}
                  </p>
                  <Btn size="md" onClick={resolve} disabled={!fix}><ArrowLeftRight className="size-4" />Review move</Btn>
                </motion.div>
              ) : (
                <motion.div key="clear" className="flex min-h-[52px] items-center gap-3 py-2 pl-4 pr-3 md:pl-5" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18, ease: EASE }}>
                  <CircleCheck className="size-[18px] shrink-0 text-emerald" strokeWidth={1.9} />
                  <p className="num min-w-0 flex-1 text-sm md:truncate">
                    <span className="font-semibold text-emerald">No equipment conflicts</span>
                    {resolvedFix && <span className="text-muted max-md:block md:ml-3">{resolvedFix.text}</span>}
                  </p>
                  {resolvedFix && <Btn size="md" onClick={undo}>Undo</Btn>}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Phone: one day at a time, crews first, then walkthroughs and iron */}
          <section className={cx(CARD, "md:hidden")} aria-label="Crew board by day" data-testid="mobile-board">
            <div className="grid grid-cols-5 border-b border-line" role="tablist" aria-label="Day">
              {DAYS.map((d, i) => {
                const on = i === mDay;
                return (
                  <button key={d.short} type="button" role="tab" aria-selected={on} onClick={() => { setMDay(i); setShop(null); setPicking(null); }} className={cx("relative flex flex-col items-center gap-0.5 py-2.5 transition-colors", on ? "text-emerald" : "text-muted")}>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em]">{i === TODAY.dayIndex ? "Today" : d.short}</span>
                    <span className={cx("num text-[17px] font-semibold leading-none", on ? "text-emerald" : "text-ink")}>{d.date.split(" ")[1]}</span>
                    {conflicts.some((c) => c.day === i) && <span className="absolute right-2.5 top-2 size-1.5 rounded-full bg-conflict" role="img" aria-label="Conflict this day" />}
                    {on && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-emerald" />}
                  </button>
                );
              })}
            </div>
            <p className="num flex items-center justify-between gap-3 border-b border-line bg-canvas/50 px-4 py-2 text-xs text-muted">
              <span>{DAY_NAME[mDay]}, {DAYS[mDay].date} · {week.filter((j) => j.day === mDay).length} jobs</span>
              <span className="font-semibold text-ink">{usd(week.filter((j) => j.day === mDay).reduce((s, j) => s + j.price, 0))}</span>
            </p>

            {(["A", "B"] as CrewId[]).map((crew) => {
              const cell = week.filter((j) => j.crew === crew && j.day === mDay);
              const hours = week.filter((j) => j.crew === crew).reduce((s, j) => s + j.hours, 0);
              return (
                <div key={crew} className="border-b border-line px-4 py-3.5">
                  <div className="flex items-center gap-2.5">
                    <CrewAvatar crew={crew} className="!size-7 [&>svg]:!size-3.5" />
                    <p className="min-w-0 flex-1 truncate text-sm font-semibold">Crew {crew}<span className="font-normal text-muted"> · {CREWS[crew].foreman}</span></p>
                    <span className="num shrink-0 text-xs text-muted">{Number.isInteger(hours) ? hours : hours.toFixed(1)} of 40 hrs</span>
                  </div>
                  <div className="mt-2.5 space-y-2">
                    {cell.map((j) => (
                      <JobCard key={j.id} plain job={j} bad={conflictJobIds.has(j.id)} hot={j.equipment.find((e) => conflicts.some((c) => c.equip === e && c.day === mDay))} onOpen={openJob} />
                    ))}
                    {cell.length === 0 &&
                      (mDay > TODAY.dayIndex ? (
                        <OpenSlot crew={crew} day={mDay} ready={ready} picking={picking === `${crew}-${mDay}`} onPick={(open) => setPicking(open ? `${crew}-${mDay}` : null)} onFill={(w) => fill(w, crew, mDay)} />
                      ) : (
                        <div className="grid min-h-[64px] place-items-center rounded-lg border border-dashed border-line-strong text-xs text-faint">Open</div>
                      ))}
                  </div>
                </div>
              );
            })}

            <div className="border-b border-line px-4 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold">Estimate visits<span className="font-normal text-muted"> · {COMPANY.owner.split(" ")[0]}</span></p>
                <button type="button" onClick={() => setRoutes(true)} className="num inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-emerald"><Route className="size-3.5" />{windshield(visits)} min drive</button>
              </div>
              <div className="mt-2.5 space-y-2">
                {dayRoute(visits, mDay).map((v) => (
                  <button key={v.id} type="button" onClick={() => openClient(slug(v.client))} className="flex min-h-11 w-full items-center gap-3 rounded-lg bg-warn-tint/70 px-3 py-2 text-left ring-1 ring-gold/25">
                    <span className="num w-[62px] shrink-0 text-xs font-semibold text-[#B4530A]">{clockText(v.time)}</span>
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate text-[13px] font-semibold">{v.client}</span>
                      <span className="num block truncate text-xs text-muted">{v.what} · {v.address}</span>
                    </span>
                  </button>
                ))}
                {dayRoute(visits, mDay).length === 0 && <p className="text-xs text-faint">No walkthroughs {mDay === TODAY.dayIndex ? "today" : `on ${DAY_NAME[mDay]}`}.</p>}
              </div>
            </div>

            <div className="px-4 py-3.5">
              <p className="text-sm font-semibold">Equipment<span className="font-normal text-muted"> · tap an open machine to block it</span></p>
              <ul className="mt-2 divide-y divide-line">
                {EQUIPMENT.map((e) => {
                  const using = week.filter((j) => j.day === mDay && j.equipment.includes(e.id));
                  const block = blocks.find((b) => b.equip === e.id && b.day === mDay);
                  const clash = new Set(using.map((j) => j.crew)).size > 1 || (!!block && using.length > 0);
                  const key = `m-${e.id}-${mDay}`;
                  const chip = "num inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold";
                  return (
                    <li key={e.id} className="relative flex min-h-12 items-center gap-3 py-1.5">
                      <EquipIcon id={e.id} mini className="h-5 w-7 shrink-0" />
                      <p className="min-w-0 flex-1 truncate text-[13px] font-semibold">{e.short}</p>
                      {clash ? (
                        <button type="button" onClick={() => (block ? setShop(shop === key ? null : key) : bannerRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }))} className={cx(chip, "bg-danger-tint text-over ring-1 ring-coral-line")}>
                          <TriangleAlert className="size-3.5" />{block ? `Service + ${using.length} ${using.length === 1 ? "job" : "jobs"}` : `${using.length} crews need it`}
                        </button>
                      ) : block ? (
                        <button type="button" onClick={() => setShop(shop === key ? null : key)} aria-label={`${e.short} in shop ${DAYS[mDay].short}: ${block.reason}`} className={cx(chip, "bg-pill/80 text-muted")}><Wrench className="size-3.5" />Service</button>
                      ) : using.length > 0 ? (
                        using.map((j) => (
                          <button key={j.id} type="button" onClick={() => openJob(j.id)} className={cx(chip, CREW_TINT[j.crew], CREW_TEXT[j.crew])}>
                            <span className={cx("size-1.5 rounded-full", CREW_BG[j.crew])} />Crew {j.crew} · {lastName(j.customer.name)}
                          </button>
                        ))
                      ) : mDay >= TODAY.dayIndex ? (
                        <button type="button" onClick={() => setShop(shop === key ? null : key)} aria-expanded={shop === key} aria-label={`${e.short} is open ${DAYS[mDay].short}. Block for maintenance.`} className={cx(chip, "font-medium text-faint ring-1 ring-line", shop === key && "bg-warm text-ink")}>Available</button>
                      ) : (
                        <span className="text-xs text-faint">Available</span>
                      )}
                      {shop === key && <ShopPopover equip={e.id} day={mDay} blocked={block?.reason} alignRight onClose={closeShop} />}
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>

          <section className={cx(CARD, "max-md:hidden")} aria-label="Weekly crew board">
            <div className="flex h-[60px] items-center gap-3 px-5">
              <span className="flex gap-1.5">
                <button disabled aria-label="Previous week" className="grid size-8 place-items-center rounded-lg border border-line-strong bg-white text-muted disabled:opacity-60"><ChevronLeft className="size-4" /></button>
                <button disabled aria-label="Next week" className="grid size-8 place-items-center rounded-lg border border-line-strong bg-white text-muted disabled:opacity-60"><ChevronRight className="size-4" /></button>
              </span>
              <h2 className="num ml-2 whitespace-nowrap text-lg font-semibold tracking-tight">{WEEK_LABEL}</h2>
              <Btn size="sm" className="ml-2" onClick={() => toast(`Showing this week · ${TODAY.long}`, "info")}>Today</Btn>
              <span className="ml-auto flex items-center gap-5">
                <Btn size="sm" aria-label={`Crew filter: ${crews === "all" ? "all crews" : `Crew ${crews}`}`} onClick={() => setCrews(NEXT_FILTER[crews])}><ListFilter className="size-4 text-muted" />{crews === "all" ? "All crews" : `Crew ${crews}`}</Btn>
                <button type="button" onClick={() => setRoutes(true)} className="inline-flex items-center gap-2 whitespace-nowrap text-[13px] font-semibold text-emerald hover:underline">Show map<MapIcon className="size-4" strokeWidth={1.9} /></button>
              </span>
            </div>

            {/* Day header */}
            <div className={cx(GRID, "border-y border-line bg-canvas/50")}>
              <div className="flex items-center px-5 py-3 text-[11px] font-medium uppercase tracking-[0.1em] text-muted">Resources</div>
              {DAYS.map((d, i) => (
                <div key={d.short} className={cx("flex items-center gap-2 px-3.5 py-3", i === TODAY.dayIndex && "bg-tint/50")}>
                  <p className={cx("num whitespace-nowrap text-sm font-semibold", i === TODAY.dayIndex && "text-emerald")}>{d.short} {d.date.split(" ")[1]}</p>
                  {i === TODAY.dayIndex && <span className="whitespace-nowrap rounded-full bg-tint px-2 py-0.5 text-[11px] font-semibold text-emerald">Today</span>}
                  <span className="num ml-auto whitespace-nowrap text-xs text-muted">{usd(week.filter((j) => j.day === i).reduce((s, j) => s + j.price, 0))}</span>
                  {conflicts.some((c) => c.day === i) && <TriangleAlert className="size-3.5 shrink-0 text-conflict" role="img" aria-label="Conflict this day" />}
                </div>
              ))}
            </div>

            {/* Crew rows */}
            {(["A", "B"] as CrewId[]).filter((c) => crews === "all" || crews === c).map((crew) => {
              const hours = week.filter((j) => j.crew === crew).reduce((s, j) => s + j.hours, 0);
              return (
                <div key={crew} className={cx(GRID, "border-b border-line")}>
                  <div className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <CrewAvatar crew={crew} />
                      <div className="min-w-0 leading-tight">
                        <p className="text-sm font-semibold">Crew {crew}</p>
                        <p className="mt-0.5 truncate text-xs text-muted">{CREWS[crew].foreman}</p>
                      </div>
                    </div>
                    <Meter frac={hours / 40} tone={CREW_BG[crew]} className="mt-4" />
                    <p className="num mt-2 text-xs text-muted">{Number.isInteger(hours) ? hours : hours.toFixed(1)} of 40 hrs</p>
                  </div>
                  {DAYS.map((d, day) => {
                    const cell = week.filter((j) => j.crew === crew && j.day === day);
                    return (
                      <div key={d.short} className={cx("min-h-[128px] space-y-1.5 p-2", today(day))}>
                        {cell.map((j) => (
                          <JobCard key={j.id} job={j} bad={conflictJobIds.has(j.id)} hot={j.equipment.find((e) => conflicts.some((c) => c.equip === e && c.day === day))} onOpen={openJob} />
                        ))}
                        {cell.length === 0 &&
                          (day > TODAY.dayIndex ? (
                            <OpenSlot crew={crew} day={day} ready={ready} picking={picking === `${crew}-${day}`} onPick={(open) => setPicking(open ? `${crew}-${day}` : null)} onFill={(w) => fill(w, crew, day)} />
                          ) : (
                            <div className="grid h-full min-h-[112px] place-items-center rounded-lg border border-dashed border-line-strong text-xs text-faint">Open</div>
                          ))}
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* Estimate visits: the front desk sees production and walkthroughs on one board */}
            <div className={cx(GRID, "border-b border-line")}>
              <div className="px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-warn-tint text-xs font-semibold text-[#B4530A]">{COMPANY.ownerInitials}</span>
                  <div className="min-w-0 leading-tight">
                    <p className="text-sm font-semibold">Estimates</p>
                    <p className="mt-0.5 truncate text-xs text-muted">{COMPANY.owner}</p>
                  </div>
                </div>
                <p className="num mt-3 whitespace-nowrap text-xs text-muted">{visits.length} visits this week</p>
                <button type="button" onClick={() => setRoutes(true)} className="num mt-1 inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-muted transition-colors hover:text-emerald">
                  <Route className="size-3" />{windshield(visits)} min drive · cluster view
                </button>
              </div>
              {DAYS.map((d, day) => {
                const stops = dayRoute(visits, day);
                return (
                  <div key={d.short} className={cx("space-y-1.5 p-2", today(day))}>
                    {stops.map((v, i) => (
                      <div key={v.id} className="space-y-1.5">
                        {i > 0 && (
                          <p className="num flex items-center justify-center gap-1.5 whitespace-nowrap text-[10.5px] leading-none text-faint" data-testid="drive-time">
                            <span className="h-px w-4 bg-line-strong" />{driveMin(stops[i - 1].id, v.id)}m drive<span className="h-px w-4 bg-line-strong" />
                          </p>
                        )}
                        <button
                          onClick={() => openClient(slug(v.client))}
                          title={`${v.client} · ${v.what} · ${v.address} · ${d.short} ${clockText(v.time)}`}
                          className="flex h-8 w-full items-center gap-3 rounded-lg bg-warn-tint/70 px-2.5 text-left ring-1 ring-gold/25 transition duration-150 hover:bg-warn-tint"
                        >
                          <span className="num shrink-0 text-xs font-medium text-[#B4530A]">{clockText(v.time)}</span>
                          <span className="truncate text-[13px] font-semibold">{lastName(v.client)}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>

            {/* Equipment, on the same day columns */}
            {EQUIPMENT.map((e) => (
              <div key={e.id} className={cx(GRID, "border-b border-line last:border-b-0")}>
                <div className="flex h-12 items-center gap-3 px-5" title={`${e.name} · ${e.code} · $${e.rate}/hr · ${ironDays(e.id)}/5 days out`}>
                  <EquipIcon id={e.id} mini className="h-5 w-7 shrink-0" />
                  <p className="truncate text-[13px] font-semibold">{e.short}</p>
                </div>
                {DAYS.map((d, day) => {
                  const using = week.filter((j) => j.day === day && j.equipment.includes(e.id));
                  const block = blocks.find((b) => b.equip === e.id && b.day === day);
                  const clash = new Set(using.map((j) => j.crew)).size > 1 || (!!block && using.length > 0);
                  const key = `${e.id}-${day}`;
                  return (
                    <div key={d.short} className={cx("relative flex h-12 min-w-0 items-center gap-1 px-2", today(day))}>
                      {clash ? (
                        <button
                          onClick={() => (block ? setShop(shop === key ? null : key) : bannerRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }))}
                          title={`${e.name} · ${using.map((j) => `Crew ${j.crew} @ ${lastName(j.customer.name)}`).join(" + ")}${block ? ` · in service (${block.reason})` : ""}`}
                          className="num flex h-8 w-full items-center gap-2 rounded-lg bg-danger-tint px-2.5 text-xs font-semibold text-over ring-1 ring-coral-line transition hover:brightness-[0.98]"
                        >
                          <TriangleAlert className="size-3.5 shrink-0" />
                          <span className="truncate">{block ? `Service + ${using.length} ${using.length === 1 ? "job" : "jobs"}` : `${using.length} assignments`}</span>
                          <ChevronRight className="ml-auto size-3.5 shrink-0" />
                        </button>
                      ) : block ? (
                        <button
                          onClick={() => setShop(shop === key ? null : key)}
                          title={`${e.name} in for service · ${block.reason} · ${d.short}`}
                          aria-label={`${e.short} in shop ${d.short}: ${block.reason}`}
                          className="flex h-8 w-full items-center gap-2 rounded-lg bg-pill/80 px-2.5 text-xs font-semibold text-muted transition hover:text-ink"
                        >
                          <Wrench className="size-3.5 shrink-0" />
                          <span className="truncate">Service</span>
                        </button>
                      ) : using.length > 0 ? (
                        using.map((j) => (
                          <motion.button
                            key={j.id}
                            layoutId={`iron-${e.id}-${j.id}`}
                            transition={SPRING_SOFT}
                            onClick={() => openJob(j.id)}
                            title={`${e.name} · Crew ${j.crew} @ ${lastName(j.customer.name)} · ${d.short} · about ${usd(ironCost(e.id, j.hours))} at $${e.rate}/hr`}
                            className={cx("flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 text-xs font-semibold transition hover:brightness-[0.97]", CREW_TINT[j.crew], CREW_TEXT[j.crew])}
                          >
                            <span className={cx("size-1.5 shrink-0 rounded-full", CREW_BG[j.crew])} />
                            <span className="truncate">{lastName(j.customer.name)}</span>
                            <span className="ml-auto shrink-0">{j.crew}</span>
                          </motion.button>
                        ))
                      ) : day >= TODAY.dayIndex ? (
                        <button
                          onClick={() => setShop(shop === key ? null : key)}
                          aria-label={`${e.short} is open ${d.short}. Block for maintenance.`}
                          aria-expanded={shop === key}
                          className={cx("group flex h-8 w-full items-center justify-center rounded-lg text-xs text-faint transition-colors hover:bg-warm hover:text-ink", shop === key && "bg-warm text-ink")}
                        >
                          <span className={cx(shop === key ? "hidden" : "group-hover:hidden")}>Available</span>
                          <span className={cx("items-center gap-1.5 font-medium", shop === key ? "flex" : "hidden group-hover:flex")}><Wrench className="size-3" />Block service</span>
                        </button>
                      ) : (
                        <span className="w-full text-center text-xs text-faint">Available</span>
                      )}
                      {shop === key && <ShopPopover equip={e.id} day={day} blocked={block?.reason} alignRight={day >= 3} onClose={closeShop} />}
                    </div>
                  );
                })}
              </div>
            ))}
          </section>

          <p className="num hidden items-center justify-between gap-4 px-1 text-xs text-muted md:flex">
            <span data-testid="machine-days">
              {EQUIPMENT.reduce((n, e) => n + ironDays(e.id), 0)} of {EQUIPMENT.length * 5} machine-days out{blocks.length > 0 && ` · ${blocks.length} in shop`}
            </span>
            <span className="flex items-center gap-4">
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-emerald" />Crew A</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-sky" />Crew B</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-gold" />Estimate visit</span>
              <span>Click an available machine-day to block it for service</span>
            </span>
          </p>
        </>
      )}
      <AnimatePresence>{routes && <RouteDrawer key="routes" onClose={closeRoutes} />}</AnimatePresence>
    </div>
  );
}
