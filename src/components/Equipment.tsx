"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Ellipsis, Plus, TriangleAlert, Wrench } from "lucide-react";
import { DAYS, EQUIPMENT, MAINTENANCE_REASONS, TODAY, equipName, ironCost, lastName, usd, type EquipId } from "@/lib/data";
import { useConflict, useStore } from "@/lib/store";
import { EquipIcon } from "./EquipIcons";
import { Btn, CARD, CREW_BG, CREW_TEXT, CREW_TINT, Card, CardHead, EASE, IconTile, PageHeader, Tabs, TextAction, Th, cx } from "./ui";

const DAY_NAME = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const GRID = "grid grid-cols-[minmax(0,1.7fr)_72px_repeat(5,minmax(0,1fr))_44px] items-center";
type Mode = "week" | "month" | "list";
const SELECT = "h-9 w-full rounded-lg border border-line-strong bg-white px-2.5 text-[13px] outline-none focus:border-emerald/60 focus:ring-2 focus:ring-emerald/15";

/** Header popover: pick a machine, a day and a reason, and it comes off the board. */
function BlockService({ onClose }: { onClose: () => void }) {
  const { blockIron, toast } = useStore();
  const [equip, setEquip] = useState<EquipId>("grinder");
  const [day, setDay] = useState(Math.min(4, TODAY.dayIndex + 2));
  const [reason, setReason] = useState(MAINTENANCE_REASONS[0]);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const away = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && onClose();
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
      aria-label="Block a machine for service"
      initial={{ opacity: 0, y: -4, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.16, ease: EASE }}
      className="absolute top-full z-40 mt-2 w-[280px] space-y-3 rounded-xl bg-white p-4 text-left shadow-pop ring-1 ring-rail/10 max-md:left-0 md:right-0"
    >
      <p className="text-sm font-semibold">Block for service</p>
      <label className="block text-xs font-medium text-muted">Machine
        <select value={equip} onChange={(e) => setEquip(e.target.value as EquipId)} className={cx(SELECT, "mt-1 text-ink")}>
          {EQUIPMENT.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2.5">
        <label className="block text-xs font-medium text-muted">Day
          <select value={day} onChange={(e) => setDay(Number(e.target.value))} className={cx(SELECT, "mt-1 text-ink")}>
            {DAYS.map((d, i) => i >= TODAY.dayIndex && <option key={d.short} value={i}>{d.short} {d.date}</option>)}
          </select>
        </label>
        <label className="block text-xs font-medium text-muted">Reason
          <select value={reason} onChange={(e) => setReason(e.target.value)} className={cx(SELECT, "mt-1 text-ink")}>
            {MAINTENANCE_REASONS.map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <Btn size="sm" variant="ghost" onClick={onClose}>Cancel</Btn>
        <Btn
          size="sm"
          variant="dark"
          onClick={() => {
            blockIron(equip, day, reason);
            toast(`${equipName(equip)} blocked for service ${DAYS[day].short} ${DAYS[day].date} · ${reason}`);
            onClose();
          }}
        >
          Block day
        </Btn>
      </div>
    </motion.div>
  );
}

export function Equipment() {
  const { go, openJob, blocks, clearIron, equipFlags, clearEquipFlag, blockIron, toast } = useStore();
  const { week, conflicts, conflict, fix, resolve } = useConflict();
  const [mode, setMode] = useState<Mode>("week");
  const [blocking, setBlocking] = useState(false);

  const using = (id: EquipId, day: number) => week.filter((j) => j.day === day && j.equipment.includes(id));
  const blockAt = (id: EquipId, day: number) => blocks.find((b) => b.equip === id && b.day === day);
  /** One entry per machine-day, in grid order: what the utilization bar and its legend count. */
  const cells = EQUIPMENT.flatMap((e) => DAYS.map((_, day) => (blockAt(e.id, day) ? "service" : using(e.id, day).length ? "booked" : "open")));
  const booked = cells.filter((c) => c === "booked").length;
  const service = cells.filter((c) => c === "service").length;
  const inField = EQUIPMENT.filter((e) => using(e.id, TODAY.dayIndex).length > 0).length;
  const upcomingService = [...blocks].filter((b) => b.day >= TODAY.dayIndex).sort((a, b) => a.day - b.day);
  /** Iron a crew flagged from the field app and the shop has not cleared yet. */
  const flagged = equipFlags.filter((f) => !f.cleared);
  const flagOn = (id: EquipId) => flagged.find((f) => f.equip === id);
  const flagChip = (id: EquipId) => {
    const f = flagOn(id);
    return f ? <span className="ml-2 inline-flex h-5 items-center gap-1 whitespace-nowrap rounded bg-warn-tint px-1.5 align-middle text-[11px] font-semibold text-amber-ink ring-1 ring-inset ring-gold/50" data-testid="equip-flag-chip"><TriangleAlert className="size-3" />{f.issue}</span> : null;
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Equipment"
        stats={[
          <span key="m">{EQUIPMENT.length} machines</span>,
          <span key="f">{inField} in the field</span>,
          ...(flagged.length ? [<span key="x" className="font-medium text-amber-ink">{flagged.length} flagged by crews</span>] : []),
          <span key="c" className={cx(conflicts.length > 0 && "font-medium text-over")}>{conflicts.length === 0 ? "No scheduling conflicts" : `${conflicts.length} scheduling ${conflicts.length === 1 ? "conflict" : "conflicts"}`}</span>,
        ]}
      >
        <span className="relative">
          <Btn size="md" aria-expanded={blocking} onClick={() => setBlocking((v) => !v)}><Wrench className="size-4" />Block service</Btn>
          {blocking && <BlockService onClose={() => setBlocking(false)} />}
        </span>
        <Btn size="md" variant="dark" onClick={() => toast("New machines are added from Settings · Price book", "info")}><Plus className="size-4" strokeWidth={2.25} />Add equipment</Btn>
      </PageHeader>

      {flagged.length > 0 && (
        <section className={cx(CARD, "border-gold/60")} aria-label="Needs attention" data-testid="equip-flags">
          <div className="flex min-h-[52px] items-center gap-2.5 px-4 md:px-5">
            <TriangleAlert className="size-4 shrink-0 text-amber-ink" />
            <h2 className="text-[15px] font-semibold tracking-tight">Needs attention</h2>
            <span className="num text-[13px] text-muted">{flagged.length} flagged from the field</span>
          </div>
          <ul className="divide-y divide-line border-t border-line">
            {flagged.map((f) => {
              const e = EQUIPMENT.find((x) => x.id === f.equip)!;
              return (
                <li key={f.id} className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 px-4 py-3 md:px-5" data-testid="equip-flag" data-equip={f.equip}>
                  {f.photo ? <span role="img" aria-label="Photo from the crew" className="size-12 shrink-0 rounded-lg bg-pill bg-cover bg-center" style={{ backgroundImage: `url(${f.photo})` }} /> : <EquipIcon id={f.equip} className="h-10 w-[58px] shrink-0" />}
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="truncate text-sm font-semibold">{e.name} · {f.issue}</p>
                    <p className="num mt-1 truncate text-xs text-muted">{e.code} · Crew {f.crew} · flagged {f.at}{f.note ? ` · ${f.note}` : ""}</p>
                  </div>
                  <span className="flex shrink-0 gap-2">
                    <Btn size="sm" onClick={() => { blockIron(f.equip, Math.min(4, TODAY.dayIndex + 1), f.issue); toast(`${e.short} booked into the shop ${DAYS[Math.min(4, TODAY.dayIndex + 1)].short} · ${f.issue}`, "info"); }}>Block service</Btn>
                    <Btn size="sm" variant="dark" onClick={() => { clearEquipFlag(f.id); toast(`${e.short} cleared · Crew ${f.crew} notified`); }}>Mark resolved</Btn>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className={CARD} aria-label="Fleet schedule">
        <div className="flex min-h-[60px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 md:px-5 md:py-0">
          <h2 className="text-[15px] font-semibold tracking-tight">Fleet schedule</h2>
          <span className="ml-3 flex gap-1.5 max-md:hidden">
            <button disabled aria-label="Previous week" className="grid size-8 place-items-center rounded-lg border border-line-strong bg-white text-muted disabled:opacity-60"><ChevronLeft className="size-4" /></button>
            <button disabled aria-label="Next week" className="grid size-8 place-items-center rounded-lg border border-line-strong bg-white text-muted disabled:opacity-60"><ChevronRight className="size-4" /></button>
          </span>
          <p className="num whitespace-nowrap text-sm font-medium max-md:text-muted md:ml-1">Dec 14 – 18, 2026</p>
          <Tabs<Mode>
            className="ml-auto max-md:hidden"
            label="Fleet view"
            value={mode}
            onChange={(v) => (v === "month" ? toast("Month view opens with the next billing cycle · showing this week", "info") : setMode(v))}
            items={[{ key: "week", label: "Week" }, { key: "month", label: "Month" }, { key: "list", label: "List" }]}
          />
        </div>

        {/* Phone: one card per machine, its five days as a strip */}
        <ul className="divide-y divide-line border-t border-line md:hidden" data-testid="equipment-cards">
          {EQUIPMENT.map((e) => {
            const out = week.filter((j) => j.equipment.includes(e.id));
            return (
              <li key={e.id} className="px-4 py-3.5">
                <div className="flex items-center gap-3.5">
                  <EquipIcon id={e.id} className="h-10 w-[60px] shrink-0" />
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="truncate text-sm font-semibold">{e.name}{flagChip(e.id)}</p>
                    <p className="num mt-1 text-xs text-muted">{e.code} · ${e.rate}/hr · {new Set(out.map((j) => j.day)).size} of 5 days out</p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-5 gap-1.5">
                  {DAYS.map((d, day) => {
                    const jobs = using(e.id, day);
                    const block = blockAt(e.id, day);
                    const clash = new Set(jobs.map((j) => j.crew)).size > 1 || (!!block && jobs.length > 0);
                    const cell = "flex h-11 min-w-0 flex-col items-center justify-center rounded-lg text-[11px] font-semibold leading-tight";
                    const label = <span className={cx("num text-[10px] font-medium uppercase tracking-[0.04em]", day === TODAY.dayIndex ? "text-emerald" : "opacity-70")}>{d.short}</span>;
                    return clash ? (
                      <button key={d.short} type="button" onClick={() => go("schedule", { conflict: true })} aria-label={`${e.short} conflict ${d.short}`} className={cx(cell, "bg-danger-tint text-over ring-1 ring-coral-line")}>{label}<TriangleAlert className="size-3.5" /></button>
                    ) : block ? (
                      <button key={d.short} type="button" onClick={() => { clearIron(e.id, day); toast(`${e.short} back in service ${d.short} ${d.date}`, "info"); }} aria-label={`${e.short} in service ${d.short}: ${block.reason}. Return to service.`} className={cx(cell, "bg-pill/80 text-muted")}>{label}<Wrench className="size-3.5" /></button>
                    ) : jobs.length > 0 ? (
                      <button key={d.short} type="button" onClick={() => openJob(jobs[0].id)} aria-label={`${e.short} with Crew ${jobs[0].crew} ${d.short}`} className={cx(cell, CREW_TINT[jobs[0].crew], CREW_TEXT[jobs[0].crew])}>{label}<span>Crew {jobs[0].crew}</span></button>
                    ) : (
                      <span key={d.short} className={cx(cell, "text-faint ring-1 ring-line")}>{label}<span className="font-medium">Open</span></span>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>

        <div className="max-md:hidden">
        {mode === "list" ? (
          <table className="w-full border-t border-line text-[13px]">
            <thead>
              <tr className="bg-canvas/50">
                <Th>Machine</Th>
                <Th>Code</Th>
                <Th right>Rate</Th>
                <Th right>Days out</Th>
                <Th right>In service</Th>
                <Th right>Est. cost this week</Th>
              </tr>
            </thead>
            <tbody>
              {EQUIPMENT.map((e) => {
                const out = week.filter((j) => j.equipment.includes(e.id));
                return (
                  <tr key={e.id} className="border-t border-line">
                    <td className="px-5 py-2.5"><span className="flex items-center gap-3"><EquipIcon id={e.id} className="h-9 w-[54px] shrink-0" /><span className="font-semibold">{e.name}{flagChip(e.id)}</span></span></td>
                    <td className="num px-5 text-muted">{e.code}</td>
                    <td className="num px-5 text-right">${e.rate}/hr</td>
                    <td className="num px-5 text-right">{new Set(out.map((j) => j.day)).size} of 5</td>
                    <td className="num px-5 text-right">{blocks.filter((b) => b.equip === e.id).length || "—"}</td>
                    <td className="num px-5 text-right font-semibold">{usd(out.reduce((s, j) => s + ironCost(e.id, j.hours), 0))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <>
            <div className={cx(GRID, "border-y border-line bg-canvas/50 px-5 py-2.5 text-xs font-medium text-muted")}>
              <span>Equipment</span>
              <span>Rate / hr</span>
              {DAYS.map((d, i) => (
                <span key={d.short} className={cx("num px-1.5", i === TODAY.dayIndex && "font-semibold text-emerald")}>{d.short} {d.date.split(" ")[1]}</span>
              ))}
              <span />
            </div>
            {EQUIPMENT.map((e) => (
              <div key={e.id} className={cx(GRID, "border-b border-line px-5 py-3 last:border-b-0")}>
                <div className="flex min-w-0 items-center gap-4">
                  <EquipIcon id={e.id} className="h-12 w-[72px] shrink-0" />
                  <div className="min-w-0 leading-tight">
                    <p className="truncate text-sm font-semibold">{e.name}</p>
                    <p className="num mt-1 truncate text-xs text-muted">{e.code}{flagChip(e.id)}</p>
                  </div>
                </div>
                <p className="num text-sm font-medium">${e.rate}</p>
                {DAYS.map((d, day) => {
                  const jobs = using(e.id, day);
                  const block = blockAt(e.id, day);
                  const clash = new Set(jobs.map((j) => j.crew)).size > 1 || (!!block && jobs.length > 0);
                  return (
                    <div key={d.short} className="flex min-w-0 gap-1 px-1.5">
                      {clash ? (
                        <button
                          onClick={() => go("schedule", { conflict: true })}
                          title={`${e.name} · ${jobs.map((j) => `Crew ${j.crew} @ ${lastName(j.customer.name)}`).join(" + ")}${block ? ` · in service (${block.reason})` : ""}`}
                          className="num flex h-9 w-full items-center gap-2 rounded-lg bg-danger-tint px-2.5 text-xs font-semibold text-over ring-1 ring-coral-line transition hover:brightness-[0.98]"
                        >
                          <TriangleAlert className="size-3.5 shrink-0" />
                          <span className="truncate">{block ? "Service + job" : `${jobs.length} bookings`}</span>
                        </button>
                      ) : block ? (
                        <button
                          onClick={() => { clearIron(e.id, day); toast(`${e.short} back in service ${d.short} ${d.date}`, "info"); }}
                          title={`${block.reason} · click to return to service`}
                          aria-label={`${e.short} in service ${d.short}: ${block.reason}. Return to service.`}
                          className="flex h-9 w-full items-center gap-2 rounded-lg bg-pill/80 px-2.5 text-xs font-semibold text-muted transition hover:text-ink"
                        >
                          <Wrench className="size-3.5 shrink-0" />
                          <span className="truncate">Service</span>
                        </button>
                      ) : jobs.length > 0 ? (
                        jobs.map((j) => (
                          <button
                            key={j.id}
                            onClick={() => openJob(j.id)}
                            title={`${e.name} · Crew ${j.crew} @ ${j.customer.name} · about ${usd(ironCost(e.id, j.hours))}`}
                            className={cx("flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 text-xs font-semibold transition hover:brightness-[0.97]", CREW_TINT[j.crew], CREW_TEXT[j.crew])}
                          >
                            <span className={cx("size-1.5 shrink-0 rounded-full", CREW_BG[j.crew])} />
                            <span className="truncate">{lastName(j.customer.name)}</span>
                            <span className="ml-auto shrink-0">{j.crew}</span>
                          </button>
                        ))
                      ) : (
                        <span className="grid h-9 w-full place-items-center text-xs text-faint">Available</span>
                      )}
                    </div>
                  );
                })}
                <button aria-label={`${e.name} options`} onClick={() => toast(`${e.name} · ${e.code} · $${e.rate}/hr`, "info")} className="ml-auto grid size-8 place-items-center rounded-lg text-faint transition hover:bg-canvas hover:text-ink"><Ellipsis className="size-4" /></button>
              </div>
            ))}
          </>
        )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Card label="Utilization">
          <CardHead title="Utilization" meta="This week" />
          <div className="px-5 pb-5">
            <p className="flex items-baseline gap-3">
              <span className="num text-[32px] font-semibold leading-9 tracking-[-0.02em]">{Math.round((booked / cells.length) * 100)}%</span>
              <span className="num text-[13px] text-muted">{booked} of {cells.length} machine-days booked</span>
            </p>
            <div className="mt-4 flex gap-1" role="img" aria-label={`${booked} booked, ${service} in service, ${cells.length - booked - service} available`}>
              {[...cells].sort((a, b) => "bso".indexOf(a[0]) - "bso".indexOf(b[0])).map((c, i) => (
                <span key={i} className={cx("h-3 flex-1 rounded-full", c === "booked" ? "bg-emerald" : c === "service" ? "bg-gold" : "bg-pill")} />
              ))}
            </div>
            <p className="num mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted">
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-emerald" />{booked} booked</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-gold" />{service} in service</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-pill ring-1 ring-line-strong" />{cells.length - booked - service} available</span>
            </p>
          </div>
        </Card>

        <Card label="Upcoming">
          <CardHead title="Upcoming" right={<TextAction onClick={() => go("schedule")}>Full schedule</TextAction>} />
          <div className="divide-y divide-line border-t border-line">
            {conflict && (
              <div className="flex items-center gap-3.5 px-5 py-3">
                <IconTile tone="red"><TriangleAlert /></IconTile>
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="truncate text-sm font-semibold">{equipName(conflict.equip)} double-booked</p>
                  <p className="num mt-1 truncate text-xs text-muted">{DAY_NAME[conflict.day]}, {DAYS[conflict.day].date} · {conflict.jobs.map((j) => lastName(j.customer.name)).join(" and ")}</p>
                </div>
                <Btn size="sm" variant="dark" disabled={!fix} onClick={resolve}>Resolve</Btn>
              </div>
            )}
            {upcomingService.map((b) => (
              <div key={`${b.equip}-${b.day}`} className="flex items-center gap-3.5 px-5 py-3">
                <IconTile tone="amber"><Wrench /></IconTile>
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="truncate text-sm font-semibold">{equipName(b.equip)} service</p>
                  <p className="num mt-1 truncate text-xs text-muted">{DAY_NAME[b.day]}, {DAYS[b.day].date} · All day</p>
                </div>
                <Btn size="sm" onClick={() => toast(`${equipName(b.equip)} · ${b.reason} · ${DAYS[b.day].short} ${DAYS[b.day].date}, all day`, "info")}>Details</Btn>
              </div>
            ))}
            {!conflict && upcomingService.length === 0 && <p className="px-5 py-8 text-center text-[13px] text-muted">Nothing needs attention. Every machine is clear this week.</p>}
          </div>
        </Card>
      </div>
    </div>
  );
}
