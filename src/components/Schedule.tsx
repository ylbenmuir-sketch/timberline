"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ClipboardPen, CloudLightning, Plus, Route, Wrench } from "lucide-react";
import { CREWS, CREW_DAY_VALUE, DAYS, EQUIPMENT, MAINTENANCE_REASONS, SALES, TODAY, dayRoute, driveMin, equipName, hrs, ironCost, lastName, slug, usd, windshield, type CrewId, type EquipId } from "@/lib/data";
import { describeFix } from "@/lib/insights";
import { useConflict, useStore, useWork } from "@/lib/store";
import { readyToSchedule, type WorkItem } from "@/lib/work";
import { RouteDrawer } from "./Routes";
import { StormBoard } from "./Storm";
import { Btn, CARD, CREW_BG, Card, CrewChip, DrawnCheck, EASE, Eyebrow, LiveDot, SPRING_SOFT, cx } from "./ui";

/** An empty crew-day. Click it to drop a signed, unscheduled job straight in. */
function OpenSlot({ crew, day, ready, picking, onPick, onFill }: { crew: CrewId; day: number; ready: WorkItem[]; picking: boolean; onPick: (open: boolean) => void; onFill: (w: WorkItem) => void }) {
  const d = DAYS[day];
  if (!picking)
    return (
      <button
        onClick={() => onPick(true)}
        aria-label={`Crew ${crew} is open ${d.short} ${d.date}. Fill this slot.`}
        className="group grid h-full min-h-[96px] w-full place-items-center rounded-lg border border-dashed border-line-strong/80 text-xs text-faint transition duration-150 hover:border-forest/50 hover:bg-white hover:text-forest"
      >
        <span className="text-center leading-tight">
          <span className="block font-medium">Open</span>
          <span className="num mt-1 block text-[11px] text-faint group-hover:hidden">{usd(CREW_DAY_VALUE[crew])} gap</span>
          <span className="mt-1 hidden items-center justify-center gap-0.5 text-[11px] font-medium group-hover:flex"><Plus className="size-3" strokeWidth={2.5} />Fill slot</span>
        </span>
      </button>
    );
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.16, ease: EASE }}
      className="flex min-h-[96px] flex-col rounded-lg bg-white p-1.5 shadow-lift ring-1 ring-forest/30"
      role="group"
      aria-label={`Fill Crew ${crew}, ${d.short} ${d.date}`}
    >
      <p className="flex items-center justify-between gap-2 whitespace-nowrap px-1.5 pb-1 pt-0.5 text-[11px] font-semibold text-forest">
        Ready to schedule
        <button onClick={() => onPick(false)} aria-label="Cancel" className="-mr-1 rounded px-1 font-medium text-faint transition hover:text-ink">Cancel</button>
      </p>
      {ready.map((w) => (
        <button
          key={w.id}
          onClick={() => onFill(w)}
          title={`Slot ${w.client} into ${d.short} ${d.date}`}
          className="rounded-lg px-1.5 py-1.5 text-left transition-colors duration-150 hover:bg-canvas"
        >
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate text-[13px] font-semibold leading-tight">{lastName(w.client)}</span>
            <span className="num shrink-0 text-xs font-medium">{usd(w.value)}</span>
          </span>
          <span className="num mt-0.5 block truncate text-[11px] leading-tight text-muted">{w.estHrs !== null ? `${hrs(w.estHrs)} · ` : ""}{w.scope}</span>
        </button>
      ))}
      {ready.length === 0 && <p className="px-1.5 py-2 text-xs leading-snug text-muted">No signed quotes waiting. Chase an unsigned one from Jobs &amp; Billing.</p>}
    </motion.div>
  );
}

const GRID = "grid grid-cols-[196px_repeat(5,minmax(0,1fr))]";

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
      className={cx("absolute bottom-[calc(100%+6px)] z-30 w-[212px] rounded-[10px] bg-white p-1.5 text-left shadow-pop ring-1 ring-line-strong", alignRight ? "right-0" : "left-0")}
    >
      <p className="px-2 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.07em] text-faint">In Shop / Maintenance</p>
      <p className="num px-2 pb-1.5 text-xs text-muted">{name} · {when}</p>
      {blocked ? (
        <>
          <p className="px-2 pb-1.5 text-[13px] font-medium">{blocked}</p>
          <button onClick={() => { clearIron(equip, day); toast(`${name} back in service · ${when}`, "info"); onClose(); }} className="block h-8 w-full rounded-md px-2 text-left text-[13px] font-medium text-ink transition-colors hover:bg-canvas">Return to service</button>
        </>
      ) : (
        MAINTENANCE_REASONS.map((r) => (
          <button key={r} onClick={() => { blockIron(equip, day, r); toast(`${name} in shop ${when} · ${r}`); onClose(); }} className="block h-8 w-full rounded-md px-2 text-left text-[13px] font-medium text-ink transition-colors hover:bg-canvas">
            {r}
          </button>
        ))
      )}
    </motion.div>
  );
}

export function Schedule() {
  const { intent, openJob, openClient, scheduleQuoteAt, toast, blocks, visits, stormMode, setStormMode } = useStore();
  const [shop, setShop] = useState<string | null>(null);
  const [routes, setRoutes] = useState(false);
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

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        {stormMode ? (
          <p className="num flex items-baseline gap-4 whitespace-nowrap text-[13px] text-muted">
            <span className="text-[15px] font-semibold tracking-tight text-ink">Emergency Dispatch Board</span>
            <span>{TODAY.short} {TODAY.date} · weekly board paused</span>
          </p>
        ) : (
          <p className="num flex items-baseline gap-4 whitespace-nowrap text-[13px] text-muted">
            <span className="text-[15px] font-semibold tracking-tight text-ink">Dec 14 – 18</span>
            <span><span className="font-semibold text-ink">{week.length}</span> jobs</span>
            <span><span className="font-semibold text-ink">{hrs(bookedHrs)}</span> booked</span>
            <span><span className="font-semibold text-ink">{usd(booked)}</span></span>
            <span><span className="font-semibold text-ink">{visits.length}</span> estimate visits</span>
          </p>
        )}
        <div className="flex items-center gap-4 text-xs text-muted">
          {!stormMode && (
            <>
              <span className="flex items-center gap-1.5"><span className="h-3 w-1 rounded-full bg-forest" />Crew A</span>
              <span className="flex items-center gap-1.5"><span className="h-3 w-1 rounded-full bg-bark" />Crew B</span>
              <span className="flex items-center gap-1.5"><span className="h-3 w-1 rounded-full bg-sage" />Estimates</span>
              <span className="flex items-center gap-1.5"><span className="h-3 w-1 rounded-full bg-conflict" />Conflict</span>
            </>
          )}
          <button
            type="button"
            aria-pressed={stormMode}
            onClick={() => setStormMode(!stormMode)}
            className={cx(
              "inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3.5 text-[13px] font-medium transition duration-150 active:scale-[0.97]",
              stormMode ? "bg-rail font-semibold text-white ring-2 ring-gold" : "bg-white text-ink ring-1 ring-line-strong hover:bg-canvas",
            )}
          >
            {stormMode ? <span className="size-2 rounded-[2px] bg-gold" /> : <CloudLightning className="size-4 text-muted" />}
            {stormMode ? "Storm Mode · On" : "Storm Mode"}
          </button>
        </div>
      </div>

      {stormMode ? (
        <StormBoard />
      ) : (
        <>
      {/* Conflict banner */}
      <div ref={bannerRef} className={cx(CARD, "overflow-hidden", spotlight && "animate-spot")}>
        <AnimatePresence mode="wait" initial={false}>
          {conflict ? (
            <motion.div key="conflict" role="alert" className="flex items-center gap-3.5 py-2 pl-4 pr-3" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18, ease: EASE }}>
              <span className="grid size-5 shrink-0 place-items-center"><span className="size-2 rounded-full bg-conflict" /></span>
              <p className="num min-w-0 flex-1 text-[13px]">
                <span className="font-semibold text-over">{equipName(conflict.equip)} {conflict.maintenance ? `in shop (${conflict.maintenance})` : "double-booked"} · {DAYS[conflict.day].short}</span>
                <span className="ml-3 text-muted">{conflict.jobs.map((j) => `${lastName(j.customer.name)} (${j.crew})`).join(" + ")}</span>
                {fix && <span className="ml-3 text-faint">Fix: {describeFix(week, fix).split(",")[0]}</span>}
              </p>
              <Btn size="md" variant="dark" onClick={resolve} disabled={!fix}>Auto-swap</Btn>
            </motion.div>
          ) : (
            <motion.div key="clear" className="flex items-center gap-3.5 py-2 pl-4 pr-3" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18, ease: EASE }}>
              <DrawnCheck />
              <p className="num min-w-0 flex-1 text-[13px]">
                <span className="font-semibold text-leaf">No iron conflicts</span>
                {resolvedFix && <span className="ml-3 text-muted">{resolvedFix.text}</span>}
              </p>
              {resolvedFix ? <Btn size="md" onClick={undo}>Undo</Btn> : <span className="h-9" />}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Card className="overflow-hidden" label="Weekly crew board">
        {/* Day header */}
        <div className={GRID}>
          <div className="px-5 pb-2 pt-3.5"><Eyebrow>Crew</Eyebrow></div>
          {DAYS.map((d, i) => (
            <div key={d.short} className={cx("flex items-center gap-2 px-3 pb-2 pt-3.5", i === TODAY.dayIndex && "bg-canvas/60")}>
              <p className="num whitespace-nowrap text-[13px] font-semibold">{d.short} <span className="font-normal text-faint">{d.date.split(" ")[1]}</span></p>
              {i === TODAY.dayIndex && <span className="whitespace-nowrap rounded-full bg-rail px-2 py-px text-[11px] font-medium text-white">Today</span>}
              {conflicts.some((c) => c.day === i) && <span className="ml-auto size-1.5 shrink-0 rounded-full bg-conflict" role="img" aria-label="Conflict this day" />}
            </div>
          ))}
        </div>

        {/* Crew rows */}
        {(["A", "B"] as CrewId[]).map((crew) => {
          const hours = week.filter((j) => j.crew === crew).reduce((s, j) => s + j.hours, 0);
          return (
            <div key={crew} className={cx(GRID, "border-t border-line/70")}>
              <div className="px-5 py-3">
                <CrewChip crew={crew} className="!font-semibold" />
                <p className="mt-1 text-xs text-muted">{CREWS[crew].foreman}</p>
                <p className="num mt-0.5 text-xs text-faint">{hrs(hours)} booked</p>
              </div>
              {DAYS.map((d, day) => {
                const cell = week.filter((j) => j.crew === crew && j.day === day);
                return (
                  <div key={d.short} className={cx("min-h-[108px] space-y-1.5 p-1.5", day === TODAY.dayIndex && "bg-canvas/60")}>
                    {cell.map((j) => {
                      const bad = conflictJobIds.has(j.id);
                      return (
                        <motion.button
                          key={j.id}
                          layoutId={`job-${j.id}`}
                          transition={SPRING_SOFT}
                          whileHover={{ y: -2 }}
                          onClick={() => openJob(j.id)}
                          className={cx(
                            "relative block w-full overflow-hidden rounded-lg py-2 pl-4 pr-3 text-left ring-1 transition-shadow duration-200 hover:shadow-lift",
                            bad ? "bg-danger-tint ring-conflict/25" : "bg-white ring-rail/[0.06]",
                          )}
                        >
                          <span className={cx("absolute inset-y-0 left-0 w-1", bad ? "bg-conflict" : CREW_BG[crew])} />
                          <span className="flex items-center gap-1.5">
                            <span className="whitespace-nowrap text-[13px] font-semibold">{lastName(j.customer.name)}</span>
                            {j.status === "onsite" && <span className="ml-auto flex items-center gap-1.5 whitespace-nowrap text-[11px] font-medium text-leaf"><LiveDot className="!size-1.5 text-[#22A55B]" />On-site</span>}
                            {j.status === "enroute" && <span className="ml-auto whitespace-nowrap text-[11px] font-medium text-amber-ink">En route</span>}
                            {j.status === "complete" && <span className="ml-auto whitespace-nowrap text-[11px] font-medium text-leaf">Done</span>}
                            {j.fromQuote && j.status === "scheduled" && <span className="ml-auto whitespace-nowrap rounded-full bg-orange/12 px-1.5 text-[11px] font-medium text-[#A14E10]">New</span>}
                          </span>
                          <span className="mt-1 line-clamp-2 block text-xs leading-snug text-muted">{j.title}</span>
                          <span className="num mt-1.5 block whitespace-nowrap text-xs font-medium">{hrs(j.hours)} · {usd(j.price)}</span>
                          {j.equipment.length > 0 && (
                            <span className="mt-1.5 flex flex-wrap gap-1">
                              {j.equipment.map((e) => {
                                const hot = conflicts.some((c) => c.equip === e && c.day === day);
                                return (
                                  <span key={e} className={cx("inline-flex h-[18px] items-center whitespace-nowrap rounded px-1 text-[10.5px] font-medium", hot ? "bg-conflict text-white" : bad ? "bg-white/70 text-muted" : "bg-warm text-muted")}>
                                    {equipName(e)}
                                  </span>
                                );
                              })}
                            </span>
                          )}
                        </motion.button>
                      );
                    })}
                    {cell.length === 0 &&
                      (day > TODAY.dayIndex ? (
                        <OpenSlot crew={crew} day={day} ready={ready} picking={picking === `${crew}-${day}`} onPick={(open) => setPicking(open ? `${crew}-${day}` : null)} onFill={(w) => fill(w, crew, day)} />
                      ) : (
                        <div className="grid h-full min-h-[96px] place-items-center rounded-lg border border-dashed border-line-strong/80 text-xs text-faint">Open</div>
                      ))}
                  </div>
                );
              })}
            </div>
          );
        })}

        {/* Sales: yard walkthroughs, so the front desk sees production and estimates on one board */}
        <div className={cx(GRID, "border-t border-line/70")}>
          <div className="px-5 py-2">
            <p className="flex items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold"><ClipboardPen className="size-3.5 text-sage" strokeWidth={2} />Estimates</p>
            <p className="mt-1 text-xs text-muted">{SALES.name} · {SALES.role}</p>
            <p className="num mt-0.5 whitespace-nowrap text-xs text-faint">{visits.length} walkthroughs · {windshield(visits)} min drive</p>
            <button type="button" onClick={() => setRoutes(true)} className="-ml-0.5 mt-1.5 inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md bg-white px-2 text-xs font-medium text-ink ring-1 ring-line-strong transition-colors hover:bg-canvas">
              <Route className="size-3 text-muted" />Cluster View
            </button>
          </div>
          {DAYS.map((d, day) => {
            const stops = dayRoute(visits, day);
            return (
              <div key={d.short} className={cx("space-y-1 p-1.5", day === TODAY.dayIndex && "bg-canvas/60")}>
                {stops.map((v, i) => (
                  <div key={v.id} className="space-y-1">
                    {i > 0 && (
                      <p className="num flex items-center justify-center gap-1.5 whitespace-nowrap text-[10.5px] leading-none text-faint" data-testid="drive-time">
                        <span className="h-px w-4 bg-line-strong" />{driveMin(stops[i - 1].id, v.id)}m drive<span className="h-px w-4 bg-line-strong" />
                      </p>
                    )}
                    <button
                      onClick={() => openClient(slug(v.client))}
                      title={`${v.client} · ${v.what} · ${v.address} · ${d.short} ${v.time}`}
                      className="relative flex w-full items-baseline gap-1.5 overflow-hidden rounded-lg bg-white py-1.5 pl-3 pr-2 text-left ring-1 ring-rail/[0.06] transition duration-150 hover:shadow-card hover:ring-rail/15"
                    >
                      <span className="absolute inset-y-0 left-0 w-[3px] bg-sage" />
                      <span className="num shrink-0 text-[11px] text-muted">{v.time}</span>
                      <span className="truncate text-xs font-semibold">{lastName(v.client)}</span>
                    </button>
                  </div>
                ))}
                {stops.length === 0 && <p className="grid h-8 place-items-center text-[11px] text-faint">No visits yet</p>}
              </div>
            );
          })}
        </div>

        {/* Equipment timeline */}
        <div className="border-t border-line/70 bg-canvas/40 pb-2.5">
          <div className="flex items-baseline gap-2.5 px-5 pb-1 pt-2.5">
            <h2 className="text-sm font-semibold tracking-tight">Iron Timeline</h2>
            <span className="num text-xs text-faint" data-testid="machine-days">
              {EQUIPMENT.reduce((n, e) => n + ironDays(e.id), 0)} of {EQUIPMENT.length * 5} machine-days out{blocks.length > 0 && ` · ${blocks.length} in shop`}
            </span>
            <span className="ml-auto pr-3 text-xs text-faint">Click an open day to block a machine for maintenance</span>
          </div>
          {EQUIPMENT.map((e) => (
            <div key={e.id} className={cx(GRID, "items-center")}>
              <div className="flex items-baseline justify-between gap-2 py-0.5 pl-5 pr-3">
                <p className="num min-w-0 whitespace-nowrap text-[13px] font-medium">{e.short}<span className="text-[11px] font-normal text-faint"> · ${e.rate}/hr</span></p>
                <p className="num text-[11px] text-faint">{ironDays(e.id)}/5</p>
              </div>
              <div className="col-span-5 mr-3 grid grid-cols-5 gap-1 rounded-md bg-pill/45 p-[2px]">
                {DAYS.map((d, day) => {
                  const using = week.filter((j) => j.day === day && j.equipment.includes(e.id));
                  const block = blocks.find((b) => b.equip === e.id && b.day === day);
                  const clash = new Set(using.map((j) => j.crew)).size > 1 || (!!block && using.length > 0);
                  const key = `${e.id}-${day}`;
                  return (
                    <div key={d.short} className="relative flex h-6 min-w-0 gap-[2px]">
                      {block && (
                        <button
                          onClick={() => setShop(shop === key ? null : key)}
                          title={`${e.name} in shop · ${block.reason} · ${d.short}`}
                          aria-label={`${e.short} in shop ${d.short}: ${block.reason}`}
                          className="stripe-shop flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-[4px] px-2 text-[11px] font-medium text-muted ring-1 ring-inset ring-line-strong transition hover:text-ink"
                        >
                          <Wrench className="size-3 shrink-0" />
                          <span className="truncate">{using.length ? "Shop" : `Maintenance · ${block.reason}`}</span>
                        </button>
                      )}
                      {using.map((j) => (
                        <motion.button
                          key={j.id}
                          layoutId={`iron-${e.id}-${j.id}`}
                          transition={SPRING_SOFT}
                          onClick={() => openJob(j.id)}
                          title={`${e.name} · Crew ${j.crew} @ ${lastName(j.customer.name)} · ${d.short} · about ${usd(ironCost(e.id, j.hours))} at $${e.rate}/hr`}
                          className={cx(
                            "flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-[4px] px-2 text-[11px] font-medium text-white transition hover:brightness-110",
                            clash ? "stripe-conflict" : CREW_BG[j.crew],
                          )}
                        >
                          <span className="truncate">{lastName(j.customer.name)}</span>
                          {!clash && <span className="ml-auto shrink-0 text-white/60">{j.crew}</span>}
                        </motion.button>
                      ))}
                      {!block && using.length === 0 && day >= TODAY.dayIndex && (
                        <button
                          onClick={() => setShop(shop === key ? null : key)}
                          aria-label={`${e.short} is open ${d.short}. Block for maintenance.`}
                          aria-expanded={shop === key}
                          className={cx("group flex h-full w-full items-center justify-center rounded-[4px] text-[10.5px] font-medium text-muted transition-colors hover:bg-white", shop === key && "bg-white ring-1 ring-inset ring-line-strong")}
                        >
                          <span className={cx("items-center gap-1", shop === key ? "flex" : "hidden group-hover:flex")}><Wrench className="size-3" />In shop</span>
                        </button>
                      )}
                      {shop === key && <ShopPopover equip={e.id} day={day} blocked={block?.reason} alignRight={day >= 3} onClose={closeShop} />}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </Card>
        </>
      )}
      <AnimatePresence>{routes && <RouteDrawer key="routes" onClose={closeRoutes} />}</AnimatePresence>
    </div>
  );
}
