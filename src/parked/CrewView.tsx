"use client";

import { useState } from "react";
import {
  ArrowLeft, Camera, Check, ChevronLeft, ChevronRight, CircleCheck, CloudCheck, MapPin, MessageSquareText, Navigation, Radio,
  Receipt, ShieldCheck, Star, X,
} from "lucide-react";
import { CREWS, PROPERTIES, TODAY, type CrewId, type Job } from "@/lib/data";
import { fmtDuration, useOnsiteMinutes, useStore } from "@/lib/store";
import { TreePhoto } from "./TreePhoto";
import { Eyebrow, IronChip, cx } from "@/components/ui";
import { AlertsStrip, jobWhen } from "./WorkOrder";
import { YardMap } from "./YardMap";

export function CrewView() {
  const { jobs, crewJobId, openCrewJob, go } = useStore();
  const job = jobs.find((j) => j.id === crewJobId);
  const [picked, setPicked] = useState<CrewId>("A");
  const crew = job?.crew ?? picked;
  const c = CREWS[crew];
  const today = jobs.find((j) => j.crew === crew && (j.status === "onsite" || j.status === "enroute")) ?? jobs.find((j) => j.crew === crew && j.week === "current" && j.day === TODAY.dayIndex);

  return (
    <>
      {/* Return bar */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 bg-rail-deep px-2 text-white sm:px-4">
        <button onClick={() => go("home")} className="inline-flex h-10 items-center gap-2 rounded-md px-2.5 text-sm font-semibold text-white transition hover:bg-white/10">
          <ArrowLeft className="size-4" /> Return to Command Center
        </button>
        <div className="flex items-center gap-2">
          <span className="hidden text-xs font-medium text-sage sm:inline">Field Mode</span>
          <div className="flex rounded-md bg-rail p-0.5 ring-1 ring-rail-line" role="tablist" aria-label="Crew">
            {(["A", "B"] as CrewId[]).map((id) => (
              <button
                key={id}
                role="tab"
                aria-selected={crew === id}
                onClick={() => { openCrewJob(null); setPicked(id); }}
                className={cx("h-8 rounded px-3 text-xs font-bold transition", crew === id ? "bg-orange text-white" : "text-mist hover:text-white")}
              >
                Crew {id}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex h-full max-w-5xl items-start justify-center gap-10 sm:h-auto sm:px-6 sm:py-6">
          {/* Phone */}
          <div className="relative h-full w-full overflow-hidden bg-canvas sm:h-[min(820px,calc(100dvh-6rem))] sm:w-[402px] sm:shrink-0 sm:rounded-[40px] sm:border-[10px] sm:border-rail-deep sm:shadow-[0_40px_80px_-30px_rgba(9,26,16,0.6)]">
            {job ? <JobPacket key={job.id} job={job} onBack={() => openCrewJob(null)} /> : <CrewHome key={crew} crew={crew} />}
          </div>

          {/* Desktop context: what dispatch knows about this truck */}
          <aside className="hidden w-72 shrink-0 space-y-3 pt-2 lg:block">
            <div className="rounded-lg border border-line bg-white p-3.5">
              <Eyebrow>On the truck · {c.name}</Eyebrow>
              <p className="mt-1 text-sm font-semibold">{c.focus}</p>
              <ul className="mt-2 space-y-1 text-[13px]">
                {c.members.map((m, i) => (
                  <li key={m} className="flex items-center justify-between"><span>{m}</span>{i === 0 && <span className="text-xs text-muted">Foreman</span>}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg border border-line bg-white p-3.5">
              <Eyebrow>Today · {TODAY.short} {TODAY.date}</Eyebrow>
              {today ? (
                <>
                  <p className="mt-1 text-sm font-semibold">{today.customer.name}</p>
                  <p className="text-xs text-muted">{today.title}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {today.equipment.length ? today.equipment.map((e) => <IronChip key={e} id={e} />) : <span className="text-xs text-muted">Hand tools + chip truck</span>}
                  </div>
                </>
              ) : (
                <p className="mt-1 text-[13px] text-muted">Nothing booked today.</p>
              )}
            </div>
            <div className="rounded-lg bg-rail p-3.5 text-white">
              <Eyebrow className="!text-sage">Crew sees</Eyebrow>
              <ul className="mt-1.5 space-y-1.5 text-[13px] text-mist">
                <li className="flex gap-2"><Check className="mt-0.5 size-3.5 shrink-0 text-orange" strokeWidth={3} />Site alerts, map and marked photos from the quote</li>
                <li className="flex gap-2"><Check className="mt-0.5 size-3.5 shrink-0 text-orange" strokeWidth={3} />Geofence clock, no timers to punch</li>
                <li className="flex gap-2"><Check className="mt-0.5 size-3.5 shrink-0 text-orange" strokeWidth={3} />No prices, no margins</li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

function OfflinePill() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-leaf/10 px-2.5 py-1 text-[11px] font-bold text-leaf">
      <CloudCheck className="size-3.5" /> Offline-ready
    </span>
  );
}

// ── Home: today's list ─────────────────────────────────────────

function CrewHome({ crew }: { crew: CrewId }) {
  const { jobs, openCrewJob } = useStore();
  const CREW = CREWS[crew];
  const mine = jobs.filter((j) => j.crew === crew);
  const now = mine.filter((j) => j.status === "onsite" || j.status === "enroute");
  const next = mine.filter((j) => j.status === "scheduled").sort((a, b) => Number(b.fromQuote ?? false) - Number(a.fromQuote ?? false) || a.day - b.day);
  const done = mine.filter((j) => j.status === "complete");

  return (
    <div className="flex h-full flex-col">
      <header className="bg-rail px-5 pb-5 pt-5 text-white">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-[0.1em] text-sage">{TODAY.label}</p>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold"><CloudCheck className="size-3.5" /> Offline-ready · synced</span>
        </div>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight">Morning, {CREW.foreman.split(" ")[0]}.</h1>
        <p className="text-sm font-semibold text-mist">{CREW.name} · {CREW.focus} · {CREW.members.length} on the truck</p>
      </header>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-5">
        {now.length > 0 && (
          <section>
            <Eyebrow className="px-1">Right now</Eyebrow>
            <div className="mt-2 space-y-3">{now.map((j) => <HomeCard key={j.id} job={j} onOpen={() => openCrewJob(j.id)} live />)}</div>
          </section>
        )}
        <section>
          <Eyebrow className="px-1">Up next</Eyebrow>
          <div className="mt-2 space-y-3">
            {next.map((j) => <HomeCard key={j.id} job={j} onOpen={() => openCrewJob(j.id)} />)}
            {next.length === 0 && <p className="rounded-2xl border border-dashed border-line-strong p-4 text-sm font-semibold text-muted">Nothing else on the board.</p>}
          </div>
        </section>
        {done.length > 0 && (
          <section>
            <Eyebrow className="px-1">Finished</Eyebrow>
            <div className="mt-2 space-y-3">{done.map((j) => <HomeCard key={j.id} job={j} onOpen={() => openCrewJob(j.id)} />)}</div>
          </section>
        )}
      </div>
    </div>
  );
}

function HomeCard({ job, onOpen, live }: { job: Job; onOpen: () => void; live?: boolean }) {
  const min = useOnsiteMinutes(job);
  const alerts = PROPERTIES[job.propertyId].alerts.filter((a) => a.level === "danger");
  return (
    <button onClick={onOpen} className={cx("flex w-full items-center gap-3 rounded-2xl border bg-white p-4 text-left transition active:scale-[0.99]", live ? "border-forest ring-1 ring-forest" : "border-line")}>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {job.status === "onsite" && <span className="inline-flex items-center gap-1.5 rounded-full bg-rail px-2 py-0.5 text-[11px] font-bold text-white"><span className="size-1.5 animate-pulse rounded-full bg-[#86EFAC]" />On-site {fmtDuration(min)}</span>}
          {job.status === "enroute" && <span className="rounded-full bg-orange/12 px-2 py-0.5 text-[11px] font-bold text-[#9A5505]">En route</span>}
          {job.status === "complete" && <span className="inline-flex items-center gap-1 rounded-full bg-leaf/10 px-2 py-0.5 text-[11px] font-bold text-leaf"><Check className="size-3" strokeWidth={3} />Done</span>}
          {job.status === "scheduled" && <span className="text-[11px] font-bold uppercase tracking-wide text-muted">{jobWhen(job)}</span>}
          {job.fromQuote && job.status === "scheduled" && <span className="rounded-full bg-orange px-2 py-0.5 text-[11px] font-bold text-white">New</span>}
        </div>
        <p className="mt-1.5 truncate text-[17px] font-extrabold leading-tight">{job.customer.name}</p>
        <p className="truncate text-sm font-semibold text-muted">{job.title}</p>
        <p className="mt-2 flex items-center gap-1.5 truncate text-xs font-bold text-over">
          {alerts.map((a) => `${a.label}: ${a.value}`).join(" · ")}
        </p>
      </div>
      <ChevronRight className="size-6 shrink-0 text-muted" />
    </button>
  );
}

// ── Job packet ─────────────────────────────────────────────────

function JobPacket({ job, onBack }: { job: Job; onBack: () => void }) {
  const { toggleTask, onMyWay, finishJob } = useStore();
  const [pinId, setPinId] = useState(job.pins[0]?.id ?? null);
  const [sheet, setSheet] = useState<null | "sms" | "finish">(null);
  const property = PROPERTIES[job.propertyId];
  const pin = job.pins.find((p) => p.id === pinId) ?? job.pins[0];
  const min = useOnsiteMinutes(job);
  const eta = "25 min";

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-2 border-b border-line bg-white px-2 py-2.5">
        <button onClick={onBack} aria-label="Back to job list" className="grid size-12 shrink-0 place-items-center rounded-xl text-ink active:bg-warm">
          <ChevronLeft className="size-7" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-extrabold leading-tight">{job.customer.name}</p>
          <p className="flex items-center gap-1 truncate text-xs font-semibold text-muted"><MapPin className="size-3.5 shrink-0" />{job.customer.address}</p>
        </div>
        <div className="pr-2"><OfflinePill /></div>
      </header>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-6 pt-4">
        {/* Site alerts — always first */}
        <div>
          <p className="mb-1.5 flex items-center gap-1.5 px-1 text-[11px] font-extrabold uppercase tracking-[0.1em] text-over">Site alerts · read before you unload</p>
          <AlertsStrip alerts={property.alerts} />
        </div>

        {/* Passive time tracking */}
        <div
          className={cx(
            "flex items-center gap-2.5 rounded-2xl border px-4 py-2.5 text-[13px] font-bold leading-snug",
            job.status === "onsite" ? "border-forest/25 bg-forest/8 text-forest" : job.status === "complete" ? "border-leaf/25 bg-leaf/8 text-leaf" : "border-line bg-white text-muted",
          )}
        >
          {job.status === "onsite" && (
            <>
              <span className="relative flex size-2.5 shrink-0"><span className="absolute inline-flex size-full animate-ping rounded-full bg-leaf opacity-60" /><span className="relative inline-flex size-2.5 rounded-full bg-leaf" /></span>
              <span>Auto-tracked via Job Geofence · <span className="whitespace-nowrap">On-site {fmtDuration(min)}</span></span>
            </>
          )}
          {job.status === "scheduled" && (<><Radio className="size-4 shrink-0" /><span className="truncate">Clock starts by itself when you pull up</span></>)}
          {job.status === "enroute" && (<><Navigation className="size-4 shrink-0 text-orange" /><span className="truncate text-ink">En route · homeowner texted · ETA {eta}</span></>)}
          {job.status === "complete" && (<><CircleCheck className="size-4 shrink-0" /><span className="truncate">Complete · hours logged automatically</span></>)}
        </div>

        {/* Same map as the quote */}
        <div className="rounded-2xl border border-line bg-white p-2">
          <YardMap property={property} pins={job.pins} selectedId={pin?.id} onSelect={setPinId} />
          <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-0.5">
            {job.pins.map((p) => (
              <button
                key={p.id}
                onClick={() => setPinId(p.id)}
                className={cx("flex h-12 shrink-0 items-center gap-2 rounded-xl border pl-2 pr-3.5 text-sm font-bold", p.id === pin?.id ? "border-rail bg-rail text-white" : "border-line bg-white")}
              >
                <span className={cx("grid size-7 place-items-center rounded-full text-xs font-extrabold", p.id === pin?.id ? "bg-white text-ink" : "bg-rail text-white")}>{p.n}</span>
                {p.title}
              </button>
            ))}
          </div>
        </div>

        {/* Circled photo + scope */}
        {pin && (
          <div className="rounded-2xl border border-line bg-white p-2" key={pin.id}>
            <div className="animate-fade"><TreePhoto kind={pin.kind} species={pin.species} /></div>
            <div className="px-2 pb-2 pt-3">
              <p className="text-base font-extrabold">#{pin.n} · {job.scope.find((s) => s.pinN === pin.n)?.text ?? pin.title}</p>
              <p className="mt-1 text-[15px] font-medium leading-snug text-muted">{pin.note}</p>
            </div>
          </div>
        )}

        {/* Cleanup checkboxes */}
        <div>
          <Eyebrow className="px-1">Cleanup</Eyebrow>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {job.tasks.map((t) => {
              const on = job.tasksDone.includes(t.key);
              const none = t.action === "None";
              return (
                <button
                  key={t.key}
                  onClick={() => !none && job.status !== "complete" && toggleTask(job.id, t.key)}
                  aria-pressed={on}
                  disabled={none}
                  className={cx(
                    "flex min-h-[92px] flex-col items-start justify-between rounded-2xl border-2 p-3 text-left transition active:scale-[0.98]",
                    none ? "border-line bg-canvas opacity-50" : on ? "border-leaf bg-leaf/8" : "border-line bg-white",
                  )}
                >
                  <span className={cx("grid size-8 place-items-center rounded-lg border-2", on ? "border-leaf bg-leaf text-white" : "border-line bg-white text-transparent")}>
                    <Check className="size-5" strokeWidth={3.5} />
                  </span>
                  <span>
                    <span className="block text-[11px] font-bold uppercase tracking-wide text-muted">{t.label}</span>
                    <span className="block text-[15px] font-extrabold leading-tight">{t.action}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* The only two actions */}
      {job.status === "complete" ? (
        <div className="border-t border-line bg-white p-4">
          <div className="flex h-16 items-center justify-center gap-2 rounded-2xl bg-leaf/10 text-base font-extrabold text-leaf"><CircleCheck className="size-6" />Job complete · invoice sent</div>
        </div>
      ) : (
        <div className="space-y-2.5 border-t border-line bg-white p-4">
          {job.status === "scheduled" && (
            <button
              onClick={() => { onMyWay(job.id); setSheet("sms"); }}
              className="flex h-16 w-full items-center justify-center gap-3 rounded-2xl bg-orange text-lg font-extrabold text-white active:brightness-90"
            >
              <Navigation className="size-6" /> On My Way
            </button>
          )}
          <button
            onClick={() => setSheet("finish")}
            className={cx(
              "flex h-16 w-full items-center justify-center gap-3 rounded-2xl text-[17px] font-extrabold active:brightness-90",
              job.status === "scheduled" ? "border-2 border-line bg-white text-ink" : "bg-orange text-white",
            )}
          >
            <Camera className="size-6" /> Snap After Photo & Finish Job
          </button>
        </div>
      )}

      {sheet === "sms" && <SmsSheet job={job} eta={eta} onClose={() => setSheet(null)} />}
      {sheet === "finish" && <FinishSheet job={job} onClose={() => setSheet(null)} onFinish={() => finishJob(job.id)} />}
    </div>
  );
}

function Sheet({ children, onClose, title }: { children: React.ReactNode; onClose: () => void; title: string }) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 animate-fade cursor-default bg-rail-deep/60" />
      <div className="relative max-h-[94%] animate-sheet overflow-y-auto rounded-t-[28px] bg-canvas p-5 pb-6">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-lg font-extrabold tracking-tight">{title}</p>
          <button onClick={onClose} aria-label="Close" className="grid size-11 place-items-center rounded-full bg-white ring-1 ring-line"><X className="size-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function SmsSheet({ job, eta, onClose }: { job: Job; eta: string; onClose: () => void }) {
  const CREW = CREWS[job.crew];
  return (
    <Sheet title="Homeowner texted" onClose={onClose}>
      <div className="rounded-2xl border border-line bg-white p-4">
        <p className="flex items-center gap-2 text-xs font-bold text-muted"><MessageSquareText className="size-4" />Text to {job.customer.first} · {job.customer.phone}</p>
        <div className="mt-3 max-w-[92%] rounded-2xl rounded-bl-md bg-rail px-4 py-3 text-[15px] font-medium leading-snug text-white">
          Hi {job.customer.first}, this is {CREW.foreman.split(" ")[0]} with Ridgeway Tree &amp; Land. {CREW.name} is on the way to {job.customer.address}. We&apos;ll be there in about {eta}. Please move any cars off the driveway apron. Thanks!
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-leaf"><Check className="size-3.5" strokeWidth={3} />Sent automatically · Delivered</p>
      </div>
      <p className="mt-3 px-1 text-sm text-muted">You didn&apos;t type anything. The clock starts by itself when the truck crosses the job geofence.</p>
      <button onClick={onClose} className="mt-4 flex h-16 w-full items-center justify-center rounded-2xl bg-rail-deep text-lg font-extrabold text-white">Got it</button>
    </Sheet>
  );
}

const SAFETY = ["Site raked, blown and clean", "Gate latched, property secure", "All crew and gear accounted for"];

function FinishSheet({ job, onClose, onFinish }: { job: Job; onClose: () => void; onFinish: () => void }) {
  const [step, setStep] = useState<"photo" | "safety" | "done">("photo");
  const [snapped, setSnapped] = useState(false);
  const [checks, setChecks] = useState<boolean[]>([false, false, false]);
  const allSafe = checks.every(Boolean);
  const kind = job.pins[0]?.kind ?? "generic";

  if (step === "done") {
    return (
      <Sheet title="Job finished" onClose={onClose}>
        <div className="grid place-items-center py-2">
          <span className="grid size-20 animate-rise place-items-center rounded-full bg-leaf text-white"><Check className="size-11" strokeWidth={3} /></span>
          <p className="mt-3 text-xl font-extrabold">Nice work. You&apos;re done here.</p>
          <p className="text-sm text-muted">Everything below happened by itself.</p>
        </div>
        <ul className="mt-4 space-y-2">
          {[
            { icon: CircleCheck, t: "Job marked complete", d: "Hours logged from the geofence" },
            { icon: Receipt, t: `Invoice sent to ${job.customer.first}`, d: "With the after photo attached" },
            { icon: Star, t: "Google review text queued", d: "Goes out at 6:00 PM tonight" },
          ].map((r, i) => (
            <li key={r.t} className="flex animate-rise items-center gap-3 rounded-2xl border border-line bg-white p-3.5" style={{ animationDelay: `${0.15 + i * 0.18}s` }}>
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-leaf/10 text-leaf"><r.icon className="size-5" /></span>
              <span className="min-w-0"><span className="block text-[15px] font-extrabold">{r.t}</span><span className="block text-sm text-muted">{r.d}</span></span>
              <Check className="ml-auto size-5 shrink-0 text-leaf" strokeWidth={3} />
            </li>
          ))}
        </ul>
        <button onClick={onClose} className="mt-5 flex h-16 w-full items-center justify-center rounded-2xl bg-rail-deep text-lg font-extrabold text-white">Back to job</button>
      </Sheet>
    );
  }

  if (step === "safety") {
    return (
      <Sheet title="15-second safety check" onClose={onClose}>
        <p className="-mt-2 mb-3 text-sm text-muted">Three taps. No typing.</p>
        <div className="space-y-2.5">
          {SAFETY.map((s, i) => (
            <button
              key={s}
              onClick={() => setChecks((c) => c.map((v, j) => (j === i ? !v : v)))}
              aria-pressed={checks[i]}
              className={cx("flex h-[72px] w-full items-center gap-4 rounded-2xl border-2 px-4 text-left text-[17px] font-extrabold transition active:scale-[0.99]", checks[i] ? "border-leaf bg-leaf/8" : "border-line bg-white")}
            >
              <span className={cx("grid size-10 shrink-0 place-items-center rounded-xl border-2", checks[i] ? "border-leaf bg-leaf text-white" : "border-line text-transparent")}>
                <Check className="size-6" strokeWidth={3.5} />
              </span>
              {s}
            </button>
          ))}
        </div>
        <button
          disabled={!allSafe}
          onClick={() => { onFinish(); setStep("done"); }}
          className="mt-5 flex h-16 w-full items-center justify-center gap-2.5 rounded-2xl bg-orange text-lg font-extrabold text-white transition disabled:bg-pill disabled:text-muted"
        >
          <ShieldCheck className="size-6" /> {allSafe ? "Finish Job" : `${checks.filter(Boolean).length} of 3 checked`}
        </button>
      </Sheet>
    );
  }

  return (
    <Sheet title="Snap the after photo" onClose={onClose}>
      <div className="relative overflow-hidden rounded-2xl bg-rail-deep">
        <TreePhoto kind={kind} after markup={false} className="rounded-none" />
        {!snapped && (
          <div className="pointer-events-none absolute inset-3 rounded-xl border-2 border-white/60">
            <span className="absolute left-1/2 top-1/2 size-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/70" />
          </div>
        )}
        {snapped && <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-leaf px-3 py-1 text-xs font-bold text-white"><Check className="size-3.5" strokeWidth={3} />Saved</span>}
      </div>
      {snapped ? (
        <div className="mt-4 grid grid-cols-[auto_1fr] gap-2.5">
          <button onClick={() => setSnapped(false)} className="h-16 rounded-2xl border-2 border-line bg-white px-5 text-base font-extrabold">Retake</button>
          <button onClick={() => setStep("safety")} className="flex h-16 items-center justify-center gap-2 rounded-2xl bg-orange text-lg font-extrabold text-white">Use Photo <ChevronRight className="size-6" /></button>
        </div>
      ) : (
        <div className="mt-4 grid place-items-center">
          <button onClick={() => setSnapped(true)} aria-label="Take photo" className="grid size-20 place-items-center rounded-full border-4 border-rail bg-white transition active:scale-95">
            <span className="size-14 rounded-full bg-rail" />
          </button>
          <p className="mt-2 text-sm font-semibold text-muted">Stand where the estimator stood. One tap.</p>
        </div>
      )}
    </Sheet>
  );
}
