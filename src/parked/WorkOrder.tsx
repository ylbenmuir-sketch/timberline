"use client";

import { useState } from "react";
import { ArrowRight, Clock, Fence, MapPin, PackageOpen, Smartphone, Waves, Zap } from "lucide-react";
import { CREWS, DAYS, PROPERTIES, TODAY, hrs, usd, type Job, type SiteAlert } from "@/lib/data";
import { useStore } from "@/lib/store";
import { TreePhoto } from "./TreePhoto";
import { Btn, CrewChip, Eyebrow, IronChip, Modal, Pill, cx } from "@/components/ui";
import { YardMap } from "./YardMap";

const ALERT_ICON = { gate: Fence, power: Zap, septic: Waves, drop: PackageOpen };

export const jobWhen = (job: Job) =>
  job.week === "current" ? (job.day === TODAY.dayIndex ? `Today · ${DAYS[job.day].date}` : `${DAYS[job.day].short} ${DAYS[job.day].date}`) : (job.completedOn ?? "Last week");

/** The bold Site Alerts strip that opens every job packet. */
export function AlertsStrip({ alerts, className }: { alerts: SiteAlert[]; className?: string }) {
  return (
    <div className={cx("grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-rail-line", className)}>
      {alerts.map((a) => {
        const Icon = ALERT_ICON[a.key];
        return (
          <div key={a.key} className="flex items-start gap-2.5 bg-rail p-2.5">
            <span
              className={cx(
                "grid size-8 shrink-0 place-items-center rounded-md",
                a.level === "danger" ? "bg-over text-white" : a.level === "warn" ? "bg-gold text-rail-deep" : "bg-white/10 text-white",
              )}
            >
              <Icon className="size-4.5" strokeWidth={2.4} />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-sage">{a.label}</p>
              <p className="text-sm font-semibold leading-tight text-white">{a.value}</p>
              <p className={cx("text-xs font-medium leading-snug", a.level === "danger" ? "text-[#FF9D91]" : a.level === "warn" ? "text-gold" : "text-mist")}>
                {a.detail}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Owner-side visual work order summary (opened from the board, the schedule or the jobs table). */
export function WorkOrderModal({ job, onClose }: { job: Job | null; onClose: () => void }) {
  return (
    <Modal open={!!job} onClose={onClose} label="Work order" wide>
      {job && <WorkOrderBody key={job.id} job={job} onClose={onClose} />}
    </Modal>
  );
}

function WorkOrderBody({ job, onClose }: { job: Job; onClose: () => void }) {
  const { enterCrew } = useStore();
  const [pinId, setPinId] = useState(job.pins[0]?.id ?? null);
  const property = PROPERTIES[job.propertyId];
  const pin = job.pins.find((p) => p.id === pinId) ?? job.pins[0];

  return (
    <div className="p-4 sm:p-5">
      <div className="pr-10">
        <div className="flex flex-wrap items-center gap-2">
          <Eyebrow>Work order {job.id}</Eyebrow>
          <CrewChip crew={job.crew} />
          {job.fromQuote && <Pill tone="good">From approved quote</Pill>}
        </div>
        <h2 className="mt-1 text-lg font-semibold tracking-tight">{job.title}</h2>
        <p className="num mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
          <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" />{job.customer.name} · {job.customer.address}</span>
          <span className="inline-flex items-center gap-1.5"><Clock className="size-3.5" />{jobWhen(job)} · {hrs(job.hours)} quoted</span>
        </p>
      </div>

      <AlertsStrip alerts={property.alerts} className="mt-3 sm:grid-cols-4" />

      <div className="mt-3 grid gap-3 md:grid-cols-[1.3fr_1fr]">
        <div className="self-start rounded-lg border border-line bg-white p-2">
          <YardMap property={property} pins={job.pins} selectedId={pin?.id} onSelect={setPinId} />
        </div>
        <div className="space-y-3">
          {pin && (
            <div className="rounded-lg border border-line bg-white p-2">
              <TreePhoto kind={pin.kind} species={pin.species} />
              <div className="px-1.5 pb-1 pt-2">
                <p className="text-[13px] font-semibold">Pin #{pin.n} · {pin.title}</p>
                <p className="mt-0.5 text-[13px] leading-snug text-muted">{pin.note}</p>
              </div>
            </div>
          )}
          <div className="rounded-lg border border-line bg-white p-3">
            <Eyebrow>Scope</Eyebrow>
            <ul className="mt-2 space-y-2">
              {job.scope.map((s, i) => (
                <li key={i} className="flex gap-2.5 text-[13px]">
                  <span className="num grid size-5 shrink-0 place-items-center rounded-full bg-rail text-[11px] font-semibold text-white">{s.pinN ?? "•"}</span>
                  <span><span className="font-semibold">{s.text}</span><span className="block text-muted">{s.detail}</span></span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-line bg-white p-3">
          <Eyebrow>Crew</Eyebrow>
          <p className="mt-1 text-[13px] font-semibold">{CREWS[job.crew].name} · {CREWS[job.crew].focus}</p>
          <p className="text-[13px] text-muted">Foreman {CREWS[job.crew].foreman}</p>
        </div>
        <div className="rounded-lg border border-line bg-white p-3">
          <Eyebrow>Iron on this job</Eyebrow>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {job.equipment.length ? job.equipment.map((e) => <IronChip key={e} id={e} />) : <span className="text-[13px] text-muted">Hand tools and chip truck only</span>}
          </div>
        </div>
        <div className="rounded-lg border border-line bg-white p-3">
          <Eyebrow>Cleanup</Eyebrow>
          <p className="mt-1 text-[13px] font-medium leading-relaxed">{job.tasks.map((t) => `${t.label}: ${t.action}`).join(" · ")}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="num text-[13px] text-muted">Job total <span className="ml-1 text-base font-semibold text-ink">{usd(job.price)}</span> <span className="ml-1 text-xs">(crew never sees prices)</span></p>
        <Btn variant="dark" size="md" onClick={() => { enterCrew(job.id); onClose(); }}>
          <Smartphone className="size-4" /> Open in Crew View <ArrowRight className="size-4" />
        </Btn>
      </div>
    </div>
  );
}
