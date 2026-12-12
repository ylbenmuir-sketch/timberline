"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Check, Lock, Maximize2, Navigation, ShieldCheck } from "lucide-react";
import { shrinkImage } from "@/lib/address";
import { ARRIVED, EMPTY_FIELD, TAILGATE_AT, clockAfter, crewAlerts, crewPins, isOverrun, omwText, tailgateChecks } from "@/lib/crew";
import { CREWS, PROPERTIES, type Job, type YardPin } from "@/lib/data";
import { addonTime } from "@/lib/addons";
import { HUB_HOST, hubPath } from "@/lib/hub";
import { useOnsiteMinutes, useStore } from "@/lib/store";
import { CrewAddons } from "./CrewAddon";
import { CircledPhoto, PhotoLegend, PhotoZoom } from "./CrewPhoto";
import { JobPhoto } from "./JobPhoto";
import { YardPlan } from "./YardPlan";
import { DrawnCheck, EASE, HazardIcon, cx } from "./ui";

// The active visual work order. Site alerts stay pinned, the estimator's circled yard photo
// leads, and the two dirty-hand actions sit under the thumb. Hours only: no prices on this screen.

const nowClock = () => new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/** `HAUL ALL`, `LEAVE WOOD`, or a locked `DO NOT TOUCH`: square, solid and readable at arm's length. */
function WoodTag({ pin }: { pin: YardPin }) {
  const base = "inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-[4px] px-2 text-[11px] font-bold uppercase tracking-[0.06em]";
  if (pin.action === "keep") return <span className={cx(base, "bg-over text-white")}><Lock className="size-3" strokeWidth={2.75} />Do Not Touch</span>;
  if (pin.wood === "haul") return <span className={cx(base, "bg-rail text-white")}>Haul All</span>;
  return <span className={cx(base, "bg-white text-rail ring-[1.5px] ring-inset ring-rail")}>Leave Wood</span>;
}

export function CrewJob({ job, stop, sheet, setSheet, online, frame }: { job: Job; stop?: string; sheet: boolean; setSheet: (open: boolean) => void; online: boolean; frame: HTMLElement | null }) {
  const { crewView, crewAct: act, toast } = useStore();
  const [zoom, setZoom] = useState(false);
  const field = crewView.crewField[job.id] ?? EMPTY_FIELD;
  const minutes = useOnsiteMinutes(job.status === "onsite" ? job : undefined);
  const done = job.status === "complete";
  const arrived = job.status === "onsite" || done;
  const hours = done ? (job.actualHrs ?? job.hours) : minutes / 60;
  const over = isOverrun(hours, job.hours);
  const alerts = crewAlerts(job);
  const checks = tailgateChecks(job);
  const pins = crewPins(job);
  const work = pins.filter((p) => p.action !== "keep");
  const lead = CREWS[job.crew].foreman.split(" ")[0];
  const frac = Math.min(1, hours / (job.hours * 1.25));
  const photo = job.sitePhoto;

  const finish = (shot: string) => {
    setSheet(false);
    act({ type: "finish", jobId: job.id, hours, photo: shot, at: clockAfter(hours) });
    toast(online ? `${job.id} finished · after photo sent to ${job.customer.first}` : "Saved offline · finish syncs when you have signal", online ? "ok" : "info");
  };
  const onMyWay = () => {
    act({ type: "omw", jobId: job.id, text: omwText(job), at: nowClock() });
    toast(online ? `Texted ${job.customer.first} · ${lead} is on the way` : "Saved offline · text sends when you have signal", online ? "ok" : "info");
  };

  return (
    <>
      <div className="thin-scroll relative min-h-0 flex-1 scroll-pt-28 overflow-y-auto pb-8 [isolation:isolate]" data-testid="crew-job">
        {/* Site alerts: pinned */}
        <section className="sticky top-0 z-30 bg-rail-deep px-4 pb-3 pt-[13px] text-white shadow-[0_2px_6px_rgb(7_29_20/0.25)]" aria-label="Site alerts" data-testid="site-alerts">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.08em] text-gold"><span className="size-2 rounded-[2px] bg-gold" />Site Alerts</p>
          <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2">
            {alerts.map((a) => (
              <li key={a.key + a.label} className="flex min-w-0 items-center gap-2 text-[13px] font-semibold leading-tight">
                <HazardIcon label={a.key === "drop" ? "zone" : a.key} className={cx("size-4 shrink-0", a.level === "danger" ? "text-[#FF8A7A]" : a.level === "warn" ? "text-gold" : "text-sage")} />
                <span className="min-w-0">{a.label}</span>
              </li>
            ))}
            {alerts.length === 0 && <li className="col-span-2 text-[13px] font-semibold">Open access · nothing flagged</li>}
          </ul>
        </section>

        {/* Who and where */}
        <section className="px-4 pb-1 pt-4">
          <p className="num text-[11px] font-medium uppercase tracking-[0.07em] text-faint">{stop ? `${stop} · ` : ""}{job.id} · Crew {job.crew}</p>
          <h1 className="mt-1 text-xl font-semibold leading-snug tracking-tight">{job.customer.name}</h1>
          <p className="num mt-0.5 text-sm text-muted">{job.customer.address} · {job.title}</p>
        </section>

        {/* The estimator's circled yard photo */}
        {photo && (
          <section className="px-4 pt-3" aria-label="Circled yard photo" data-testid="yard-photo">
            <div className="overflow-hidden rounded-xl border border-line bg-white">
              <button type="button" onClick={() => setZoom(true)} aria-label="Open the yard photo full screen" data-testid="yard-photo-open" className="relative block w-full">
                <CircledPhoto photo={photo} className="w-full" />
                <span className="absolute bottom-2.5 right-2.5 flex h-9 items-center gap-1.5 rounded-lg bg-rail-deep/80 px-3 text-[12px] font-semibold text-white"><Maximize2 className="size-3.5" />Tap to zoom</span>
              </button>
              <div className="px-4 py-3.5">
                <p className="text-[11px] font-medium uppercase tracking-[0.07em] text-faint">Circled by the estimator</p>
                <PhotoLegend photo={photo} className="mt-2.5" />
              </div>
            </div>
          </section>
        )}

        <section className="px-4 pt-1">
          <CrewAddons job={job} online={online} act={act} done={done} frame={frame} />
        </section>

        {/* Geofence hours */}
        <section className="mx-4 mt-4 rounded-xl border border-line bg-white px-4 py-3.5" aria-label="Geofence hours" data-testid="geofence">
          <p className="num flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate text-muted">{arrived ? <>Geofence arrived <span className="font-medium text-ink">{ARRIVED}</span></> : "Geofence · not arrived yet"}</span>
            <span className="shrink-0 whitespace-nowrap"><span className={cx("text-lg font-semibold tracking-tight", over ? "text-over" : "text-ink")} data-testid="geofence-hours">{hours.toFixed(1)}h</span><span className="text-muted"> / {job.hours.toFixed(1)}h budget</span></span>
          </p>
          <div className="relative mt-3 h-2 rounded-full bg-pill" role="img" aria-label={`${Math.round((hours / job.hours) * 100)}% of budgeted hours`}>
            <motion.span className={cx("absolute inset-y-0 left-0 rounded-full", over ? "bg-conflict" : "bg-forest")} initial={false} animate={{ width: `${frac * 100}%` }} transition={{ duration: 0.4, ease: EASE }} />
            <span className="absolute -inset-y-1 w-0.5 rounded-full bg-ink" style={{ left: "80%" }} title="Budgeted hours" />
          </div>
          {over && (
            <p className="num mt-3 flex items-center gap-2 rounded-lg bg-danger-tint px-3 py-2 text-[13px] font-semibold text-over" role="alert" data-testid="overrun-flag">
              <span className="size-2 shrink-0 rounded-[2px] bg-conflict" />
              Over 120% of budget · {online ? "office flagged" : "flag queued"}
            </p>
          )}
          <p className="mt-2.5 text-xs text-faint">No timers. The clock runs while the truck is inside the job&apos;s geofence.</p>
          {!done && arrived && (
            <p className="mt-2.5 flex items-center gap-2 border-t border-line pt-2.5 text-xs text-faint">
              <span className="mr-auto uppercase tracking-[0.07em]">Demo</span>
              <button type="button" onClick={() => act({ type: "hours", jobId: job.id, add: 1 })} className="h-8 rounded-md px-2.5 font-medium text-muted ring-1 ring-line transition-colors hover:bg-canvas hover:text-ink">+1h elapsed</button>
              <button type="button" disabled={over} onClick={() => act({ type: "hours", jobId: job.id, add: Math.max(0, job.hours * 1.26 - hours) })} className="h-8 rounded-md px-2.5 font-medium text-muted ring-1 ring-line transition-colors hover:bg-canvas hover:text-ink disabled:opacity-40">Simulate overrun</button>
            </p>
          )}
        </section>

        {/* Tailgate safety check */}
        <section className="px-4 pt-5" aria-label="Tailgate safety check" data-testid="tailgate">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[15px] font-semibold tracking-tight">Tailgate Safety Check</h2>
            <span className="num text-xs text-muted">{field.tailgateAt ? `${checks.length} of ${checks.length}` : `${field.checks.length} of ${checks.length} · built from this site`}</span>
          </div>
          {field.tailgateAt ? (
            <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: EASE }} className="num mt-2.5 flex items-center gap-2.5 rounded-xl bg-tint px-4 py-3.5 text-[15px] font-semibold text-forest ring-1 ring-inset ring-forest/25" role="status" data-testid="tailgate-stamp">
              <ShieldCheck className="size-5 shrink-0" />
              Tailgate Cleared · {field.tailgateAt}
            </motion.p>
          ) : null}
          <ul className={cx("mt-2.5 space-y-2", field.tailgateAt && "hidden")}>
            {checks.map((c) => {
              const on = field.checks.includes(c.key);
              return (
                <li key={c.key}>
                  <button type="button" aria-pressed={on} disabled={done} onClick={() => act({ type: "tailgate", jobId: job.id, key: c.key, items: checks.map((x) => x.label), at: TAILGATE_AT })} className={cx("flex min-h-[60px] w-full items-center gap-3.5 rounded-xl px-4 py-2.5 text-left ring-1 transition-colors active:scale-[0.99]", on ? "bg-tint ring-forest" : "bg-white ring-line-strong hover:bg-canvas")}>
                    <span className={cx("grid size-7 shrink-0 place-items-center rounded-md ring-[1.5px]", on ? "bg-forest text-white ring-forest" : "ring-line-strong")}>{on && <Check className="size-4" strokeWidth={3.25} />}</span>
                    <span className="min-w-0 leading-tight">
                      <span className="block text-[15px] font-semibold">{c.label}</span>
                      <span className="mt-0.5 block text-[13px] text-muted">{c.detail}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {field.tailgateAt && <p className="num mt-2 text-xs leading-relaxed text-muted">{(field.tailgateItems ?? []).join(" · ")} · attached to {job.id} in the office.</p>}
        </section>

        {/* Scope checklist */}
        <section className="px-4 pb-6 pt-5" aria-label="Work order" data-testid="work-order">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[15px] font-semibold tracking-tight">Work Order</h2>
            <span className="num text-xs text-muted">{field.pinsDone.length} of {work.length} trees done</span>
          </div>
          <div className="mt-2.5 overflow-hidden rounded-xl border border-line bg-white">
            <YardPlan
              property={PROPERTIES[job.propertyId]}
              pins={pins.map((p) => ({ ...p, key: p.n, done: field.pinsDone.includes(p.n) }))}
              compact
              onSelect={done ? undefined : (k) => { const p = pins.find((x) => x.n === k); if (p && p.action !== "keep") act({ type: "pin", jobId: job.id, n: p.n }); }}
              label={`Yard map, ${job.customer.address}. Tap a tree to mark it done.`}
            />
          </div>
          <ul className="mt-2.5 space-y-2">
            {pins.map((p) => {
              const keep = p.action === "keep";
              const on = field.pinsDone.includes(p.n);
              const body = (
                <>
                  <span className={cx("num grid size-9 shrink-0 place-items-center rounded-full text-[15px] font-bold", keep ? "border-2 border-dashed border-over bg-white text-over" : on ? "bg-tint text-forest" : "bg-rail text-white")}>{on ? <Check className="size-5" strokeWidth={3} /> : p.n}</span>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className={cx("block truncate text-[15px] font-semibold", on && "text-muted line-through decoration-1")}>{p.label}</span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {!keep && <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-muted">{p.action === "remove" ? "Remove" : "Prune"}</span>}
                      <WoodTag pin={p} />
                    </span>
                  </span>
                  {keep ? <Lock className="size-5 shrink-0 text-over" aria-hidden /> : <span className={cx("num shrink-0 whitespace-nowrap text-[13px] font-bold", on ? "text-leaf" : "text-faint")}>{on ? "Done ✓" : "Tap"}</span>}
                </>
              );
              return (
                <li key={p.n}>
                  {keep ? (
                    <div className="flex min-h-[68px] items-center gap-3.5 rounded-xl bg-danger-tint px-4 py-2.5 ring-1 ring-over/30" data-pin={p.n}>{body}</div>
                  ) : (
                    <button type="button" aria-pressed={on} disabled={done} data-pin={p.n} onClick={() => act({ type: "pin", jobId: job.id, n: p.n })} className={cx("flex min-h-[68px] w-full items-center gap-3.5 rounded-xl px-4 py-2.5 text-left ring-1 transition-colors active:scale-[0.99]", on ? "bg-tint/60 ring-forest/40" : "bg-white ring-line-strong hover:bg-canvas")}>{body}</button>
                  )}
                </li>
              );
            })}
          </ul>
          {(job.addons ?? []).length > 0 && (
            <ul className="mt-2 space-y-2" data-testid="work-order-addons">
              {(job.addons ?? []).map((x) => (
                <li key={x.id} className="flex min-h-[56px] items-center gap-3.5 rounded-xl bg-white px-4 py-2.5 ring-1 ring-line">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-tint text-[15px] font-bold text-forest">+</span>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block text-[15px] font-semibold">{x.text}</span>
                    <span className="num mt-1 block text-[11px] font-bold uppercase tracking-[0.06em] text-muted">Add-on · approved · {addonTime(x.hours)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="num mt-3 text-xs text-muted">{job.tasks.filter((t) => t.action !== "None").map((t) => `${t.label}: ${t.action}`).join(" · ")}</p>

          {field.omw && (
            <div className="mt-4 rounded-xl bg-white px-4 py-3 ring-1 ring-line" data-testid="omw-sent">
              <p className="text-[11px] font-medium uppercase tracking-[0.07em] text-faint">On My Way · {online ? `texted to ${job.customer.first}` : "queued, sends with signal"}</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink">{field.omw.split("https://")[0]}</p>
              <Link href={hubPath(job.id)} className="num mt-1 inline-block text-[13px] font-medium text-forest underline underline-offset-4">{HUB_HOST}{hubPath(job.id)}</Link>
            </div>
          )}
          {done && (
            <div className="mt-4" data-testid="finished">
              {field.afterPhoto?.startsWith("data:") ? (
                <div role="img" aria-label="After photo" className="aspect-[3/2] w-full rounded-xl border border-line bg-cover bg-center" style={{ backgroundImage: `url(${field.afterPhoto})` }} />
              ) : (
                <JobPhoto kind={job.pins[0]?.kind ?? "generic"} shot="after" caption="Raked and blown clean" />
              )}
            </div>
          )}
        </section>
      </div>

      {/* The two field actions */}
      <footer className="shrink-0 border-t border-line bg-white px-4 py-2.5" data-testid="job-actions">
        {done ? (
          <p className="num flex min-h-14 items-center gap-2.5 rounded-xl bg-tint px-4 text-[15px] font-semibold text-forest ring-1 ring-inset ring-forest/25" role="status" data-testid="finished-stamp">
            <DrawnCheck />
            <span className="min-w-0 leading-tight">Finished {field.finishedAt ?? ""} · {hours.toFixed(1)}h<span className="block text-xs font-medium text-muted">{online ? "Office notified · homeowner has the after photo" : "Saved offline · syncs when you have signal"}</span></span>
          </p>
        ) : (
          <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-2.5">
            <button type="button" disabled={!!field.omw} onClick={onMyWay} data-testid="omw-button" className="flex h-16 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-white px-2 text-[15px] font-semibold leading-none text-rail ring-[1.5px] ring-inset ring-rail transition duration-150 hover:bg-canvas active:scale-[0.98] disabled:text-forest disabled:ring-forest/40">
              {field.omw ? <><Check className="size-5 shrink-0" strokeWidth={3} />Sent</> : <><Navigation className="size-5 shrink-0" />On My Way</>}
            </button>
            <button type="button" onClick={() => setSheet(true)} data-testid="finish-button" className="flex h-16 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald px-2 text-[15px] font-semibold leading-none text-white transition duration-150 hover:bg-emerald-hover active:scale-[0.98]">
              <Camera className="size-5 shrink-0" />After Photo &amp; Finish
            </button>
          </div>
        )}
      </footer>

      {frame && createPortal(
        <AnimatePresence>
          {zoom && photo && <PhotoZoom key="zoom" photo={photo} title={`${job.customer.name} · ${job.customer.address}`} onClose={() => setZoom(false)} />}
          {sheet && !done && (
            <div key="after" className="absolute inset-0 z-40 flex items-end" role="dialog" aria-modal="true" aria-label="After photo">
              <motion.button type="button" aria-label="Cancel" className="absolute inset-0 cursor-default bg-rail-deep/45" onClick={() => setSheet(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
              <motion.div className="relative w-full rounded-t-[14px] bg-white px-4 pb-[calc(20px+env(safe-area-inset-bottom))] pt-4" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%", transition: { duration: 0.18 } }} transition={{ duration: 0.26, ease: EASE }} data-testid="after-sheet">
                <h2 className="text-[17px] font-semibold tracking-tight">After photo</h2>
                <p className="num mt-1 text-[13px] leading-relaxed text-muted">One photo of the cleaned-up yard closes out {job.id}. It goes to {job.customer.first} and onto the review ask.</p>
                <label className="mt-4 flex h-16 cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald text-[15px] font-semibold text-white transition duration-150 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald hover:bg-emerald-hover active:scale-[0.98]">
                  <Camera className="size-5" />Take or Choose Photo
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    aria-label="Take or choose the after photo"
                    className="sr-only"
                    data-testid="after-photo-input"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) shrinkImage(file).then(finish).catch(() => toast("That file could not be read as a photo", "info"));
                    }}
                  />
                </label>
                <button type="button" onClick={() => finish("sample")} data-testid="after-sample" className="mt-2.5 flex h-14 w-full items-center justify-center rounded-xl bg-white text-[15px] font-semibold text-ink ring-1 ring-line-strong transition duration-150 hover:bg-canvas active:scale-[0.98]">Use Sample Photo &amp; Finish</button>
                <button type="button" onClick={() => setSheet(false)} className="mt-1 flex h-11 w-full items-center justify-center text-sm font-medium text-muted">Cancel</button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        frame,
      )}
    </>
  );
}
