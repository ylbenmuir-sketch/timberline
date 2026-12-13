"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Camera, Check, ChevronRight, CircleCheck, Ellipsis, Eye, Fence, HardHat, LifeBuoy, Lock, MapPin, Maximize2, MessageSquareWarning, Navigation, Phone, Plus, Scissors, ShieldCheck, Timer, TrafficCone, TriangleAlert, Waves, Zap, Droplets, MessageCircle } from "lucide-react";
import { shrinkImage } from "@/lib/address";
import { ARRIVED, EMPTY_FIELD, TAILGATE_AT, alertSummary, crewAlerts, crewPins, fmtH, fmtMin, isOverrun, pinLine, sentence, specLine, tailgateChecks } from "@/lib/crew";
import { PROPERTIES, lastName, sitePhoto, type Job, type SitePhoto } from "@/lib/data";
import { DEMO_PHOTO } from "@/lib/messages";
import { useOnsiteMinutes, useStore } from "@/lib/store";
import { CrewAddons } from "./CrewAddon";
import { PhotoCard, PhotoLegend, PhotoZoom } from "./CrewPhoto";
import { C_GHOST, C_INPUT, C_PINE, ICON_BTN, InFrame, JobBar, MENU_ITEM, Menu, Sheet, mapsUrl, nowClock, tel } from "./CrewUI";
import { CrewYardMap, YardZoom } from "./CrewYard";
import { EASE, cx } from "./ui";

// The active job in three parts: Overview (the estimator's circled photo, the site alerts and
// the geofence clock), Work order (the yard diagram and the tree checklist) and Safety (the
// tailgate briefing). Hours only: there are no prices on any of these screens.

export type JobSub = "overview" | "work" | "safety";

/** The estimator's marked-up photo, or the stock shot on file when a job has none. */
export const jobPhoto = (job: Job): SitePhoto => job.sitePhoto ?? { src: sitePhoto(job.customer.name, job.pins[0]?.kind), marks: [] };

const CHECK_ICON: Record<string, { icon: typeof Zap; tone: string }> = {
  power: { icon: Zap, tone: "bg-warn-tint text-orange" },
  gate: { icon: Fence, tone: "bg-warm text-rail" },
  septic: { icon: Droplets, tone: "bg-warm text-rail" },
  pool: { icon: Waves, tone: "bg-warm text-rail" },
  drop: { icon: MapPin, tone: "bg-warm text-rail" },
  ppe: { icon: HardHat, tone: "bg-warm text-rail" },
  zone: { icon: TrafficCone, tone: "bg-warm text-rail" },
  lines: { icon: Eye, tone: "bg-warm text-rail" },
  rescue: { icon: LifeBuoy, tone: "bg-warm text-rail" },
};

const SITE_ISSUES = ["New hazard spotted", "Access blocked", "Homeowner concern", "Utility marking found"] as const;

interface Props {
  job: Job;
  stop?: string;
  sub: JobSub;
  setSub: (s: JobSub) => void;
  onBack: () => void;
  /** Open the closeout flow. */
  onFinish: () => void;
  onOffice: () => void;
  /** Demo: the truck crosses the geofence now. */
  onArrive: () => void;
}

export function CrewJob({ job, stop, sub, setSub, onBack, onFinish, onOffice, onArrive }: Props) {
  const { crewView, crewAct: act, crewOnline: online, crewSay, toast } = useStore();
  const [menu, setMenu] = useState(false);
  const [zoom, setZoom] = useState<"photo" | "map" | null>(null);
  const [adding, setAdding] = useState(false);
  const [snapping, setSnapping] = useState(false);
  const [reporting, setReporting] = useState(false);

  const field = crewView.crewField[job.id] ?? EMPTY_FIELD;
  const live = useOnsiteMinutes(job.status === "onsite" ? job : undefined);
  const done = job.status === "complete";
  const arrived = job.status === "onsite" || done;
  const minutes = done ? (job.actualHrs ?? job.hours) * 60 : live;
  const over = isOverrun(minutes / 60, job.hours);
  const alerts = crewAlerts(job);
  const checks = tailgateChecks(job);
  const reviewed = field.tailgateAt ? checks.length : checks.filter((c) => field.checks.includes(c.key)).length;
  const pins = crewPins(job);
  const work = pins.filter((p) => p.action !== "keep");
  const worked = work.filter((p) => field.pinsDone.includes(p.n)).length;
  const allWorked = work.length > 0 && worked === work.length;
  const photo = jobPhoto(job);
  const property = PROPERTIES[job.propertyId];
  const marks = pins.map((p) => ({ ...p, label: sentence(p.label), done: field.pinsDone.includes(p.n) }));
  const spec = specLine(job);
  const street = job.customer.address.replace(/^\d+\s+/, "");
  const saved = (text: string) => toast(online ? text : "Saved offline · syncs when you have signal", online ? "ok" : "info");

  const togglePin = (n: number) => { if (!done) act({ type: "pin", jobId: job.id, n }); };
  const signOff = () => {
    act({ type: "tailgateAll", jobId: job.id, keys: checks.map((c) => c.key), items: checks.map((c) => c.label), at: job.onsiteAt ? nowClock() : TAILGATE_AT });
    saved("Briefing signed off · logged with the office");
  };
  const addPhoto = (src: string) => {
    setSnapping(false);
    act({ type: "photo", jobId: job.id, photo: src });
    saved(`Photo added to ${job.id}`);
  };

  const TABS: { key: JobSub; label: string }[] = [{ key: "overview", label: "Overview" }, { key: "work", label: "Work order" }, { key: "safety", label: "Safety" }];

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white" data-testid="crew-job" data-job={job.id}>
      <div className="relative z-20 shrink-0">
        <JobBar title={job.customer.name} sub={`${job.id}${stop ? ` · ${stop}` : ""}`} onBack={onBack} right={<button type="button" onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu} aria-label="More" data-testid="job-more" className={ICON_BTN}><Ellipsis className="size-5" /></button>} />
        {menu && (
          <Menu onClose={() => setMenu(false)} testid="job-menu">
            <a role="menuitem" href={mapsUrl(job.customer.address)} target="_blank" rel="noreferrer" onClick={() => setMenu(false)} className={MENU_ITEM}><Navigation className="size-4 text-muted" />Navigate to site</a>
            <a role="menuitem" href={tel(job.customer.phone)} onClick={() => setMenu(false)} className={MENU_ITEM}><Phone className="size-4 text-muted" />Call {job.customer.first}</a>
            <button type="button" role="menuitem" onClick={() => { setMenu(false); onOffice(); }} className={MENU_ITEM}><MessageCircle className="size-4 text-muted" />Message dispatch</button>
            {!done && (
              <>
                <p className="mt-1.5 border-t border-line px-4 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-faint">Demo</p>
                {job.status === "enroute" && <button type="button" role="menuitem" data-testid="demo-arrive" onClick={() => { setMenu(false); onArrive(); }} className={MENU_ITEM}>Cross the geofence now</button>}
                {job.status === "onsite" && <button type="button" role="menuitem" data-testid="demo-hour" onClick={() => { setMenu(false); act({ type: "hours", jobId: job.id, add: 1 }); }} className={MENU_ITEM}>+1h on site</button>}
                {job.status === "onsite" && <button type="button" role="menuitem" data-testid="demo-overrun" disabled={over} onClick={() => { setMenu(false); act({ type: "hours", jobId: job.id, add: Math.max(0, job.hours * 1.26 - minutes / 60) }); }} className={MENU_ITEM}>Simulate an overrun</button>}
              </>
            )}
          </Menu>
        )}
        <div className="flex gap-6 border-b border-line px-5" role="tablist" aria-label="Job sections">
          {TABS.map((t) => {
            const on = sub === t.key;
            return (
              <button key={t.key} type="button" role="tab" aria-selected={on} data-job-tab={t.key} onClick={() => setSub(t.key)} className={cx("relative flex h-11 items-center gap-1.5 text-[15px] transition-colors", on ? "font-semibold text-ink" : "font-medium text-muted hover:text-ink")}>
                {t.label}
                {t.key === "safety" && <CircleCheck className={cx("size-4", field.tailgateAt ? "text-forest" : "text-faint")} data-testid="safety-tick" data-signed={!!field.tailgateAt} />}
                {on && <motion.span layoutId="job-tab" className="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-rail" transition={{ duration: 0.2, ease: EASE }} />}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Overview ── */}
      {sub === "overview" && (
        <>
          <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-4" data-testid="job-overview">
            <PhotoCard photo={photo} onOpen={() => setZoom("photo")} />
            <PhotoLegend photo={photo} className="mt-3" />

            <div className="mt-4 flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h1 className="text-[24px] font-bold leading-[1.15] tracking-tight" data-testid="job-title">{sentence(job.title)}</h1>
                <p className="num mt-1.5 flex items-center gap-1.5 text-[15px] text-muted"><MapPin className="size-4 shrink-0" />{job.customer.address}</p>
              </div>
              <a href={tel(job.customer.phone)} aria-label={`Call ${job.customer.name}`} data-testid="job-call" className={cx(ICON_BTN, "mt-1 !size-11 !bg-tint text-rail")}><Phone className="size-5" /></a>
            </div>

            {alerts.length > 0 ? (
              <button type="button" onClick={() => setSub("safety")} data-testid="site-alerts" className="mt-4 flex w-full items-center gap-3.5 rounded-2xl bg-warn-tint px-4 py-3.5 text-left transition-colors hover:bg-[#FDECCF]">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#FBE3BD] text-amber-ink"><TriangleAlert className="size-5" /></span>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="num block text-[16px] font-semibold text-[#7A3A06]">{alerts.length} site {alerts.length === 1 ? "alert" : "alerts"}</span>
                  <span className="mt-1 block truncate text-[14px] text-[#93500F]">{alertSummary(alerts[0])}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-amber-ink" />
              </button>
            ) : (
              <p className="mt-4 flex items-center gap-3 rounded-2xl bg-tint px-4 py-3.5 text-[15px] font-semibold text-rail" data-testid="site-alerts"><CircleCheck className="size-5 text-forest" />Open access · nothing flagged</p>
            )}

            <section className="mt-4 border-t border-line pt-4" aria-label="Time on site" data-testid="geofence">
              <p className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-[15px] font-semibold"><Timer className="size-[18px]" />Time on site</span>
                <span className={cx("flex items-center gap-1.5 text-[13px] font-semibold", done ? "text-muted" : "text-forest")}>{!done && <span className="size-1.5 rounded-full bg-[#22C55E]" />}{done ? "Clock stopped" : "Auto-tracking"}</span>
              </p>
              <p className="num mt-2 flex items-baseline justify-between gap-3">
                <span><span className={cx("text-[26px] font-bold tracking-tight", over && "text-over")} data-testid="geofence-hours">{arrived ? fmtMin(minutes) : "0m"}</span><span className="text-[14px] text-muted"> of {fmtH(job.hours)}</span></span>
                <span className="text-[13px] text-muted">{arrived ? `Arrived ${field.arrivedAt ?? ARRIVED}` : job.status === "enroute" ? "On the way · starts at the gate" : "Not arrived yet"}</span>
              </p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-pill" role="img" aria-label={`${Math.round((minutes / 60 / job.hours) * 100)}% of budgeted hours`}>
                <motion.span className={cx("block h-full rounded-full", over ? "bg-conflict" : "bg-rail")} initial={false} animate={{ width: `${Math.min(1, minutes / 60 / job.hours) * 100}%` }} transition={{ duration: 0.4, ease: EASE }} />
              </div>
              {over && (
                <p className="num mt-3 flex items-center gap-2 rounded-xl bg-danger-tint px-3 py-2 text-[13px] font-semibold text-over" role="alert" data-testid="overrun-flag">
                  <span className="size-2 shrink-0 rounded-[2px] bg-conflict" />Over 120% of budget · {online ? "office flagged" : "flag queued"}
                </p>
              )}
            </section>

            {done && (
              <div className="mt-5" data-testid="finished">
                <p className="text-[13px] font-semibold text-muted">After photo</p>
                <div role="img" aria-label="After photo" className="mt-2 aspect-[3/2] w-full rounded-2xl bg-pill bg-cover bg-center" style={{ backgroundImage: `url(${field.afterPhoto?.startsWith("data:") ? field.afterPhoto : DEMO_PHOTO})` }} />
              </div>
            )}
          </div>
          <footer className="shrink-0 bg-white px-5 pb-3 pt-2" data-testid="job-actions">
            {done ? <FinishedStamp at={field.finishedAt} minutes={minutes} online={online} /> : <button type="button" onClick={() => setSub("work")} data-testid="view-work-order" className={cx(C_PINE, "w-full")}>View work order<ArrowRight className="size-5" /></button>}
          </footer>
        </>
      )}

      {/* ── Work order ── */}
      {sub === "work" && (
        <>
          <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-4" data-testid="job-work">
            {property && (
              <div className="relative overflow-hidden rounded-2xl border border-line">
                <CrewYardMap property={property} pins={marks} street={street} onToggle={done ? undefined : togglePin} label={`Yard map, ${job.customer.address}. Tap a tree to mark it done.`} />
                <button type="button" onClick={() => setZoom("map")} aria-label="Open the yard map full screen" data-testid="yard-map-open" className="absolute bottom-3 right-3 grid size-9 place-items-center rounded-full bg-rail text-white"><Maximize2 className="size-4" /></button>
              </div>
            )}

            <div className="mt-5 flex items-baseline justify-between gap-3">
              <h2 className="text-[20px] font-bold tracking-tight">Tree work</h2>
              <span className="num text-[13px] font-medium text-muted" data-testid="tree-progress">{worked} of {work.length} complete</span>
            </div>
            <ul className="mt-1" data-testid="tree-work">
              {marks.map((p) => {
                if (p.action === "keep")
                  return (
                    <li key={p.n} className="my-2 flex items-center gap-3.5 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3.5" data-testid="do-not-touch" data-pin={p.n}>
                      <span className="num grid size-9 shrink-0 place-items-center rounded-full border-2 border-dashed border-[#DC2626] bg-white text-[15px] font-bold text-[#B91C1C]">{p.n}</span>
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block truncate text-[17px] font-semibold text-[#B91C1C]">{p.label}</span>
                        <span className="mt-1 block text-[12px] font-bold uppercase tracking-[0.1em] text-[#B91C1C]">Do not touch</span>
                      </span>
                      <Lock className="size-5 shrink-0 text-[#DC2626]" aria-label="Protected" />
                    </li>
                  );
                return (
                  <li key={p.n} className="border-b border-line last:border-0">
                    <button type="button" role="checkbox" aria-checked={!!p.done} disabled={done} data-pin={p.n} onClick={() => togglePin(p.n)} className="flex w-full items-center gap-3.5 py-3.5 text-left">
                      <span className="num grid size-9 shrink-0 place-items-center rounded-full bg-lime text-[15px] font-bold text-rail">{p.n}</span>
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className={cx("block truncate text-[17px] font-semibold", p.done && "text-muted line-through decoration-1")}>{p.label}</span>
                        <span className="mt-1 block text-[14px] text-muted">{pinLine(p)}</span>
                      </span>
                      <span className={cx("grid size-7 shrink-0 place-items-center rounded-lg border-2 transition-colors", p.done ? "border-forest bg-forest text-white" : "border-line-strong bg-white")}>{p.done && <Check className="size-4" strokeWidth={3.5} />}</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {spec && <p className="mt-3 flex items-center gap-2 text-[14px] text-muted" data-testid="work-spec"><Scissors className="size-4 shrink-0" />{spec}</p>}

            <CrewAddons job={job} online={online} act={act} open={adding} setOpen={setAdding} />

            {(field.photos ?? []).length > 0 && (
              <div className="mt-5" data-testid="job-photos">
                <p className="num text-[13px] font-semibold text-muted">Job photos · {field.photos!.length}</p>
                <ul className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
                  {field.photos!.map((src, i) => <li key={i} role="img" aria-label={`Job photo ${i + 1}`} className="size-20 shrink-0 rounded-xl bg-pill bg-cover bg-center" style={{ backgroundImage: `url(${src})` }} />)}
                </ul>
              </div>
            )}
          </div>
          <footer className="shrink-0 space-y-2.5 bg-white px-5 pb-3 pt-2" data-testid="job-actions">
            {done ? (
              <FinishedStamp at={field.finishedAt} minutes={minutes} online={online} />
            ) : (
              <>
                {allWorked && <button type="button" onClick={onFinish} data-testid="finish-job" className={cx(C_PINE, "w-full")}>Finish job<ArrowRight className="size-5" /></button>}
                <div className="flex gap-2.5">
                  <button type="button" onClick={() => setSnapping(true)} data-testid="add-job-photo" className={cx(allWorked ? C_GHOST : C_PINE, "min-w-0 flex-[1.15]")}><Camera className="size-5 shrink-0" />Add job photo</button>
                  <button type="button" onClick={() => setAdding(true)} data-testid="add-to-job" className={cx(C_GHOST, "min-w-0 flex-1")}><Plus className="size-5 shrink-0" strokeWidth={2.5} />Add to job</button>
                </div>
              </>
            )}
          </footer>
        </>
      )}

      {/* ── Safety ── */}
      {sub === "safety" && (
        <>
          <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-5" data-testid="job-safety">
            <h1 className="text-[28px] font-bold leading-tight tracking-tight">Tailgate briefing</h1>
            <p className="mt-1.5 text-[14px] text-muted">Review each item with the crew before work starts.</p>

            <div className="mt-5 flex items-baseline justify-between gap-3">
              <h2 className="text-[15px] font-semibold">Site checks</h2>
              <span className="num text-[13px] font-semibold text-forest" data-testid="safety-progress">{reviewed} of {checks.length} reviewed</span>
            </div>
            <div className="mt-2.5 flex gap-1.5" role="img" aria-label={`${reviewed} of ${checks.length} reviewed`}>
              {checks.map((c, i) => <span key={c.key} className={cx("h-1 flex-1 rounded-full transition-colors", i < reviewed ? "bg-forest" : "bg-pill")} />)}
            </div>

            <ul className="mt-2">
              {checks.map((c) => {
                const on = !!field.tailgateAt || field.checks.includes(c.key);
                const I = CHECK_ICON[c.key] ?? CHECK_ICON.zone;
                return (
                  <li key={c.key} className="border-b border-line">
                    <button type="button" role="checkbox" aria-checked={on} disabled={done || !!field.tailgateAt} data-check={c.key} onClick={() => act({ type: "tailgate", jobId: job.id, key: c.key, items: checks.map((x) => x.label), at: TAILGATE_AT })} className="flex w-full items-center gap-4 py-4 text-left">
                      <span className={cx("grid size-11 shrink-0 place-items-center rounded-xl", I.tone)}><I.icon className="size-5" /></span>
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block text-[17px] font-semibold">{c.label}</span>
                        <span className="mt-1 block text-[14px] text-muted">{c.detail}</span>
                      </span>
                      <span className={cx("grid size-7 shrink-0 place-items-center rounded-lg border-2 transition-colors", on ? "border-forest bg-forest text-white" : "border-line-strong bg-white")}>{on && <Check className="size-4" strokeWidth={3.5} />}</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <button type="button" onClick={() => setReporting(true)} data-testid="report-issue" className="mx-auto mt-4 flex h-11 items-center gap-2 px-3 text-[15px] font-semibold text-forest"><MessageSquareWarning className="size-[18px]" />Report a site issue</button>
          </div>
          <footer className="shrink-0 bg-white px-5 pb-3 pt-2" data-testid="job-actions">
            {field.tailgateAt ? (
              <p className="num flex h-14 items-center justify-center gap-2 rounded-2xl bg-tint text-[16px] font-semibold text-forest" role="status" data-testid="tailgate-stamp"><ShieldCheck className="size-5" />Signed off · {field.tailgateAt}</p>
            ) : (
              <button type="button" disabled={reviewed < checks.length || done} onClick={signOff} data-testid="sign-off" className={cx(C_PINE, "w-full")}><ShieldCheck className="size-5" />Sign off briefing</button>
            )}
          </footer>
        </>
      )}

      <InFrame>
        {zoom === "photo" && <PhotoZoom key="zoom" photo={photo} title={`${job.customer.name} · ${job.customer.address}`} onClose={() => setZoom(null)} />}
        {zoom === "map" && property && <YardZoom key="map" property={property} pins={marks} street={street} title={`${job.customer.name} · ${job.customer.address}`} onClose={() => setZoom(null)} />}
        {snapping && (
          <Sheet key="snap" title="Add job photo" sub={`${job.id} · goes on the work order and to the office`} onClose={() => setSnapping(false)} testid="photo-sheet">
            <label className={cx(C_PINE, "mt-4 w-full cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald")}>
              <Camera className="size-5" />Take or choose photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                aria-label="Take or choose a job photo"
                className="sr-only"
                data-testid="job-photo-input"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) shrinkImage(file).then(addPhoto).catch(() => toast("That file could not be read as a photo", "info"));
                }}
              />
            </label>
            <button type="button" onClick={() => addPhoto(DEMO_PHOTO)} data-testid="job-photo-demo" className={cx(C_GHOST, "mt-2.5 w-full")}>Use demo photo</button>
          </Sheet>
        )}
        {reporting && (
          <IssueSheet
            key="issue"
            job={job}
            onClose={() => setReporting(false)}
            onSend={(text) => {
              setReporting(false);
              crewSay(`Site issue at ${lastName(job.customer.name)} (${job.id}): ${text}`);
              saved("Site issue sent to dispatch");
            }}
          />
        )}
      </InFrame>
    </div>
  );
}

function FinishedStamp({ at, minutes, online }: { at?: string; minutes: number; online: boolean }) {
  return (
    <p className="num flex min-h-14 items-center gap-3 rounded-2xl bg-tint px-4 py-2 text-[15px] font-semibold text-forest" role="status" data-testid="finished-stamp">
      <CircleCheck className="size-5 shrink-0" />
      <span className="min-w-0 leading-tight">Finished {at ?? ""} · {fmtMin(minutes)} on site<span className="block text-xs font-medium text-muted">{online ? "Office notified · homeowner has the after photo" : "Saved offline · syncs when you have signal"}</span></span>
    </p>
  );
}

function IssueSheet({ job, onClose, onSend }: { job: Job; onClose: () => void; onSend: (text: string) => void }) {
  const [issue, setIssue] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const text = [issue, note.trim()].filter(Boolean).join(" · ");
  return (
    <Sheet title="Report a site issue" sub={`${job.id} · goes straight to dispatch`} onClose={onClose} testid="issue-sheet">
      <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="What did you find">
        {SITE_ISSUES.map((x) => (
          <button key={x} type="button" role="radio" aria-checked={issue === x} data-site-issue={x} onClick={() => setIssue(issue === x ? null : x)} className={cx("flex h-14 items-center justify-center rounded-2xl px-2 text-center text-[14px] font-semibold leading-tight ring-1 ring-inset transition-colors active:scale-[0.98]", issue === x ? "bg-rail text-white ring-rail" : "bg-white text-ink ring-line-strong hover:bg-canvas")}>{x}</button>
        ))}
      </div>
      <input aria-label="Details" data-testid="issue-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder="Add a detail for dispatch" autoComplete="off" className={cx(C_INPUT, "mt-3")} />
      <button type="button" disabled={text.length < 3} onClick={() => onSend(text)} data-testid="issue-send" className={cx(C_PINE, "mt-4 w-full")}>Send to dispatch</button>
    </Sheet>
  );
}
