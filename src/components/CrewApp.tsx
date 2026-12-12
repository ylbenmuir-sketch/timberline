"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ArrowLeft, Camera, Check, Lock, Navigation, ShieldCheck, Trees, WifiOff } from "lucide-react";
import { shrinkImage } from "@/lib/address";
import { ARRIVED, EMPTY_FIELD, TAILGATE_AT, clockAfter, crewAlerts, crewJob, crewPins, isOverrun, omwText, tailgateChecks } from "@/lib/crew";
import { CREWS, PROPERTIES, TODAY, lastName, usd, type CrewId, type Job, type YardPin } from "@/lib/data";
import { HUB_HOST, hubPath } from "@/lib/hub";
import { useOnsiteMinutes, useStore } from "@/lib/store";
import { CrewAddons } from "./CrewAddon";
import { JobPhoto } from "./JobPhoto";
import { YardPlan } from "./YardPlan";
import { DrawnCheck, EASE, HazardIcon, SPRING, cx } from "./ui";

// The crew's phone. Everything is a big target for a gloved thumb, and nothing here waits on a
// signal: with no bars each update is saved on the phone and pushed to the office when it returns.

const CREW_IDS: CrewId[] = ["A", "B"];
const shortTitle = (job: Job) => job.title.replace(/^(Remove|Crown raise|Prune|Reduce|Grind|Deadwood)\s+/i, "");

/** `HAUL ALL`, `LEAVE WOOD`, or a locked `DO NOT TOUCH`: square, solid and readable at arm's length. */
function WoodTag({ pin }: { pin: YardPin }) {
  const base = "inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-[4px] px-2 text-[11px] font-bold uppercase tracking-[0.06em]";
  if (pin.action === "keep") return <span className={cx(base, "bg-over text-white")}><Lock className="size-3" strokeWidth={2.75} />Do Not Touch</span>;
  if (pin.wood === "haul") return <span className={cx(base, "bg-rail text-white")}>Haul All</span>;
  return <span className={cx(base, "bg-white text-rail ring-[1.5px] ring-inset ring-rail")}>Leave Wood</span>;
}

function CrewToasts() {
  const { toasts } = useStore();
  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-[108px] z-30 flex flex-col items-center gap-1.5" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.slice(-1).map((t) => (
          <motion.p key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={SPRING} className="num flex max-w-full items-center gap-2 rounded-lg bg-rail py-2 pl-2.5 pr-3.5 text-[13px] font-medium leading-snug text-white shadow-pop" data-testid="crew-toast">
            {t.tone === "ok" ? <DrawnCheck className="!bg-mint !text-rail" /> : <WifiOff className="size-4 shrink-0 text-gold" />}
            {t.text}
          </motion.p>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function CrewApp() {
  const { crewView, crewOnline, crewQueue, crewAct, setCrewOnline, toast } = useStore();
  const [crew, setCrew] = useState<CrewId>("A");
  const [sheet, setSheet] = useState(false);
  // The phone frame: add-on sheets portal here so they cover the footer actions too.
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  const job = crewJob(crewView.jobs, crew);

  const signal = (on: boolean) => {
    if (on === crewOnline) return;
    const n = setCrewOnline(on);
    if (on) toast(n ? `Synced ${n} field ${n === 1 ? "update" : "updates"} to office` : "Back online · nothing waiting to sync");
    else toast("No signal · updates save on this phone", "info");
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-dvh flex-col bg-canvas">
        <div className="shrink-0 border-b border-line bg-canvas">
          <div className="mx-auto flex h-10 max-w-[1100px] items-center px-4">
            <Link href="/" className="group inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium text-muted transition-colors hover:text-ink">
              <ArrowLeft className="size-3.5 transition-transform duration-150 group-hover:-translate-x-0.5" />Back to Office
            </Link>
          </div>
        </div>

        <main className="flex min-h-0 flex-1 justify-center sm:py-5">
          <div className="relative flex w-full max-w-[420px] flex-col overflow-hidden bg-white sm:rounded-xl sm:border sm:border-line" data-testid="crew-app" ref={setFrame}>
            {/* Brand + signal */}
            <header className="shrink-0 bg-rail px-4 pb-3 pt-3 text-white">
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/10 text-sage"><Trees className="size-4" /></span>
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="truncate text-sm font-semibold">Crew Field App</p>
                  <p className="num text-xs text-sage">{TODAY.label} · today&apos;s work order</p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-white/[0.07] p-1" role="radiogroup" aria-label="Signal">
                {[
                  { on: true, label: "Online" },
                  { on: false, label: "Offline · No Signal" },
                ].map((o) => (
                  <button key={o.label} type="button" role="radio" aria-checked={crewOnline === o.on} onClick={() => signal(o.on)} className={cx("flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-[13px] font-semibold transition-colors", crewOnline === o.on ? (o.on ? "bg-white text-rail" : "bg-gold text-rail") : "text-sage hover:text-white")}>
                    {o.on ? <span className={cx("size-2 rounded-full", crewOnline ? "bg-leaf" : "bg-sage/60")} /> : <WifiOff className="size-3.5" strokeWidth={2.25} />}
                    {o.label}
                  </button>
                ))}
              </div>
              {!crewOnline && (
                <p className="num mt-2.5 flex items-center gap-2 text-xs font-medium text-gold" role="status" data-testid="offline-status">
                  <span className="size-1.5 shrink-0 rounded-full bg-gold" />
                  Saved offline · {crewQueue.length} queued, will sync
                </p>
              )}
            </header>

            <CrewToasts />

            {/* Crew switcher */}
            <div className="grid shrink-0 grid-cols-2 gap-px border-b border-line bg-line" role="tablist" aria-label="Crew">
              {CREW_IDS.map((c) => {
                const j = crewJob(crewView.jobs, c);
                const on = c === crew;
                return (
                  <button key={c} type="button" role="tab" aria-selected={on} onClick={() => { setCrew(c); setSheet(false); }} className={cx("relative min-w-0 px-4 py-2.5 text-left transition-colors", on ? "bg-white" : "bg-canvas text-muted hover:text-ink")}>
                    {on && <span className="absolute inset-x-0 bottom-0 h-[3px] bg-rail" />}
                    <span className="block truncate text-[13px] font-semibold leading-tight">Crew {c} · {CREWS[c].foreman}</span>
                    <span className="mt-0.5 block truncate text-xs leading-tight text-muted">{j ? `${lastName(j.customer.name)} · ${shortTitle(j)}` : "Nothing booked today"}</span>
                  </button>
                );
              })}
            </div>

            {job ? (
              <Order key={job.id} job={job} sheet={sheet} setSheet={setSheet} online={crewOnline} act={crewAct} frame={frame} />
            ) : (
              <p className="px-5 py-12 text-center text-sm text-muted">Nothing on the board for Crew {crew} today.</p>
            )}
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}

function Order({ job, sheet, setSheet, online, act, frame }: { job: Job; sheet: boolean; setSheet: (open: boolean) => void; online: boolean; act: ReturnType<typeof useStore>["crewAct"]; frame: HTMLElement | null }) {
  const { crewView, toast } = useStore();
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

  const finish = (photo: string) => {
    setSheet(false);
    act({ type: "finish", jobId: job.id, hours, photo, at: clockAfter(hours) });
    toast(online ? `${job.id} finished · office can invoice now` : "Saved offline · finish syncs when you have signal", online ? "ok" : "info");
  };
  const onMyWay = () => {
    act({ type: "omw", jobId: job.id, text: omwText(job) });
    toast(online ? `Texted ${job.customer.first} · ${lead} is on the way` : "Saved offline · text sends when you have signal", online ? "ok" : "info");
  };

  return (
    <>
      <div className="thin-scroll relative min-h-0 flex-1 scroll-pt-28 overflow-y-auto pb-8 [isolation:isolate]">
        {/* Site alerts: pinned */}
        <section className="sticky top-0 z-30 -mt-px bg-rail-deep px-4 pb-3 pt-[13px] text-white shadow-[0_2px_6px_rgb(7_29_20/0.25)]" aria-label="Site alerts" data-testid="site-alerts">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.08em] text-gold"><span className="size-2 rounded-[2px] bg-gold" />Site Alerts</p>
          <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2">
            {alerts.map((a) => (
              <li key={a.key} className="flex min-w-0 items-center gap-2 text-[13px] font-semibold leading-tight">
                <HazardIcon label={a.key === "drop" ? "zone" : a.key} className={cx("size-4 shrink-0", a.level === "danger" ? "text-[#FF8A7A]" : a.level === "warn" ? "text-gold" : "text-sage")} />
                <span className="min-w-0">{a.label}</span>
              </li>
            ))}
            {alerts.length === 0 && <li className="col-span-2 text-[13px] font-semibold">Open access · nothing flagged</li>}
          </ul>
        </section>

        {/* Who and where */}
        <section className="px-4 pb-3 pt-3">
          <p className="num text-[11px] font-medium uppercase tracking-[0.07em] text-faint">{job.id} · Crew {job.crew}</p>
          <h1 className="mt-1 text-xl font-semibold leading-snug tracking-tight">{job.customer.name}</h1>
          <p className="num mt-0.5 text-sm text-muted">{job.customer.address} · {job.title}</p>
          <CrewAddons job={job} online={online} act={act} done={done} frame={frame} />
        </section>

        {/* Geofence hours */}
        <section className="mx-4 rounded-xl border border-line px-4 py-3.5" aria-label="Geofence hours" data-testid="geofence">
          <p className="num flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate text-muted">{arrived ? <>Geofence arrived <span className="font-medium text-ink">{ARRIVED}</span></> : "Geofence · not arrived yet"}</span>
            <span className="shrink-0 whitespace-nowrap"><span className={cx("text-lg font-semibold tracking-tight", over ? "text-over" : "text-ink")} data-testid="geofence-hours">{hours.toFixed(1)}h</span><span className="text-muted"> / {job.hours.toFixed(1)}h quoted</span></span>
          </p>
          <div className="relative mt-3 h-2 rounded-full bg-pill" role="img" aria-label={`${Math.round((hours / job.hours) * 100)}% of quoted hours`}>
            <motion.span className={cx("absolute inset-y-0 left-0 rounded-full", over ? "bg-conflict" : "bg-forest")} initial={false} animate={{ width: `${frac * 100}%` }} transition={{ duration: 0.4, ease: EASE }} />
            <span className="absolute -inset-y-1 w-0.5 rounded-full bg-ink" style={{ left: "80%" }} title="Quoted hours" />
          </div>
          {over && (
            <p className="num mt-3 flex items-center gap-2 rounded-lg bg-danger-tint px-3 py-2 text-[13px] font-semibold text-over" role="alert" data-testid="overrun-flag">
              <span className="size-2 shrink-0 rounded-[2px] bg-conflict" />
              Over 120% of quote · {online ? "office flagged" : "flag queued"}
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
            <span className="num text-xs text-muted">{field.tailgateAt ? "4 of 4" : `${field.checks.length} of ${checks.length} · built from this site`}</span>
          </div>
          {field.tailgateAt ? (
            <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: EASE }} className="num mt-2.5 flex items-center gap-2.5 rounded-xl bg-forest px-4 py-3.5 text-[15px] font-semibold text-white" role="status" data-testid="tailgate-stamp">
              <ShieldCheck className="size-5 shrink-0 text-mint" />
              Tailgate Cleared · {field.tailgateAt}
            </motion.p>
          ) : null}
          <ul className={cx("mt-2.5 space-y-2", field.tailgateAt && "hidden")}>
            {checks.map((c) => {
              const on = field.checks.includes(c.key);
              return (
                <li key={c.key}>
                  <button type="button" aria-pressed={on} disabled={done} onClick={() => act({ type: "tailgate", jobId: job.id, key: c.key, items: checks.map((x) => x.label), at: TAILGATE_AT })} className={cx("flex min-h-[60px] w-full items-center gap-3.5 rounded-xl px-4 py-2.5 text-left ring-1 transition-colors active:scale-[0.99]", on ? "bg-forest/[0.07] ring-forest" : "bg-white ring-line-strong hover:bg-canvas")}>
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

        {/* Visual work order */}
        <section className="px-4 pb-6 pt-5" aria-label="Work order" data-testid="work-order">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[15px] font-semibold tracking-tight">Work Order</h2>
            <span className="num text-xs text-muted">{field.pinsDone.length} of {work.length} trees done</span>
          </div>
          <div className="mt-2.5 overflow-hidden rounded-xl border border-line">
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
                  <span className={cx("num grid size-9 shrink-0 place-items-center rounded-full text-[15px] font-bold", keep ? "border-2 border-dashed border-over bg-white text-over" : on ? "bg-leaf text-white" : p.action === "remove" ? "bg-emerald text-white" : "bg-forest text-white")}>{on ? <Check className="size-5" strokeWidth={3} /> : p.n}</span>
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
                    <button type="button" aria-pressed={on} disabled={done} data-pin={p.n} onClick={() => act({ type: "pin", jobId: job.id, n: p.n })} className={cx("flex min-h-[68px] w-full items-center gap-3.5 rounded-xl px-4 py-2.5 text-left ring-1 transition-colors active:scale-[0.99]", on ? "bg-leaf/[0.07] ring-leaf/50" : "bg-white ring-line-strong hover:bg-canvas")}>{body}</button>
                  )}
                </li>
              );
            })}
          </ul>
          {(job.addons ?? []).length > 0 && (
            <ul className="mt-2 space-y-2" data-testid="work-order-addons">
              {(job.addons ?? []).map((x) => (
                <li key={x.id} className="flex min-h-[56px] items-center gap-3.5 rounded-xl px-4 py-2.5 ring-1 ring-line">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-tint text-[15px] font-bold text-forest">+</span>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block text-[15px] font-semibold">{x.text}</span>
                    <span className="num mt-1 block text-[11px] font-bold uppercase tracking-[0.06em] text-muted">Add-on · approved · {usd(x.price)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="num mt-3 text-xs text-muted">{job.tasks.filter((t) => t.action !== "None").map((t) => `${t.label}: ${t.action}`).join(" · ")}</p>

          {field.omw && (
            <div className="mt-4 rounded-xl bg-canvas px-4 py-3 ring-1 ring-line" data-testid="omw-sent">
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
      <footer className="shrink-0 border-t border-line bg-white px-4 py-2.5">
        {done ? (
          <p className="num flex min-h-14 items-center gap-2.5 rounded-xl bg-forest/[0.07] px-4 text-[15px] font-semibold text-forest ring-1 ring-forest/30" role="status" data-testid="finished-stamp">
            <DrawnCheck />
            <span className="min-w-0 leading-tight">Finished {field.finishedAt ?? ""} · {hours.toFixed(1)}h<span className="block text-xs font-medium text-muted">{online ? "Office can invoice · homeowner has the invoice link" : "Saved offline · syncs when you have signal"}</span></span>
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" disabled={!!field.omw} onClick={onMyWay} className="flex h-14 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-rail px-2 text-[15px] font-semibold leading-none text-white transition duration-150 hover:bg-forest active:scale-[0.98] disabled:bg-white disabled:text-forest disabled:ring-1 disabled:ring-forest/40">
              {field.omw ? <><Check className="size-5 shrink-0" strokeWidth={3} />On My Way · Sent</> : <><Navigation className="size-5 shrink-0" />On My Way</>}
            </button>
            <button type="button" onClick={() => setSheet(true)} className="flex h-14 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald px-2 text-[15px] font-semibold leading-none text-white transition duration-150 hover:bg-emerald-hover active:scale-[0.98]">
              <Camera className="size-5 shrink-0" />Finish &amp; Photo
            </button>
          </div>
        )}
      </footer>

      {/* After-photo sheet */}
      <AnimatePresence>
        {sheet && !done && (
          <div className="absolute inset-0 z-40 flex items-end" role="dialog" aria-modal="true" aria-label="After photo">
            <motion.button type="button" aria-label="Cancel" className="absolute inset-0 cursor-default bg-rail-deep/45" onClick={() => setSheet(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
            <motion.div className="relative w-full rounded-t-[14px] bg-white px-4 pb-5 pt-4" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%", transition: { duration: 0.18 } }} transition={{ duration: 0.26, ease: EASE }}>
              <h2 className="text-[17px] font-semibold tracking-tight">After photo</h2>
              <p className="num mt-1 text-[13px] leading-relaxed text-muted">One photo of the cleaned-up yard closes out {job.id}. It goes on the invoice and the review ask.</p>
              <label className="mt-4 flex h-16 cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald text-[15px] font-semibold text-white transition duration-150 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-orange hover:bg-emerald-hover active:scale-[0.98]">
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
              <button type="button" onClick={() => finish("sample")} className="mt-2.5 flex h-14 w-full items-center justify-center rounded-xl bg-white text-[15px] font-semibold text-ink ring-1 ring-line-strong transition duration-150 hover:bg-canvas active:scale-[0.98]">Use Sample Photo &amp; Finish</button>
              <button type="button" onClick={() => setSheet(false)} className="mt-1 flex h-11 w-full items-center justify-center text-sm font-medium text-muted">Cancel</button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
