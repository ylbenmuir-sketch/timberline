"use client";

import { useState } from "react";
import { ArrowRight, Check, MapPin, MessageCircle, Navigation, Phone, Timer, User } from "lucide-react";
import { EMPTY_FIELD, fmtH, sentence } from "@/lib/crew";
import { DAYS, TODAY, type Job } from "@/lib/data";
import { useStore } from "@/lib/store";
import { jobPhoto } from "./CrewJob";
import { PhotoCard, PhotoLegend, PhotoZoom } from "./CrewPhoto";
import { C_GHOST, C_PINE, ICON_BTN, InFrame, JobBar, mapsUrl, tel } from "./CrewUI";
import { cx } from "./ui";

// A stop that has not started: the estimator's photo, who lives there, and the two buttons a
// foreman needs in the truck. `On my way` texts the homeowner and makes this the active job.

interface Props {
  job: Job;
  stop?: string;
  /** The job the crew is still on, if there is one: this stop waits until it is finished. */
  busy?: Job;
  onBack: () => void;
  onMessage: () => void;
  onMyWay: () => void;
}

export function CrewPreview({ job, stop, busy, onBack, onMessage, onMyWay }: Props) {
  const { crewView } = useStore();
  const [zoom, setZoom] = useState(false);
  const photo = jobPhoto(job);
  const field = crewView.crewField[job.id] ?? EMPTY_FIELD;
  const today = job.day === TODAY.dayIndex;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white" data-testid="crew-preview" data-job={job.id}>
      <JobBar title={job.customer.name} sub={`${job.id}${stop ? ` · ${stop}` : ` · Crew ${job.crew}`}`} onBack={onBack} />
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-3">
        <PhotoCard photo={photo} onOpen={() => setZoom(true)} />
        <PhotoLegend photo={photo} className="mt-3" />

        <p className="mt-4 flex items-center justify-between gap-3">
          <span className="flex h-7 items-center rounded-lg bg-tint px-2.5 text-[12px] font-semibold text-forest" data-testid="preview-badge">{today ? "Up next" : `${DAYS[job.day].short}, ${DAYS[job.day].date}`}</span>
          <span className="num flex items-center gap-1.5 text-[14px] text-muted"><Timer className="size-4" />{fmtH(job.hours)} budget</span>
        </p>
        <h1 className="mt-3 text-[26px] font-bold leading-[1.15] tracking-tight" data-testid="preview-title">{sentence(job.title)}</h1>
        <p className="num mt-2 flex items-center gap-1.5 text-[15px] text-muted"><MapPin className="size-4 shrink-0" />{job.customer.address}</p>

        <div className="mt-5 flex items-center gap-3.5 border-t border-line pt-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-warm text-rail"><User className="size-5" /></span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[17px] font-semibold">{job.customer.name}</span>
            <span className="mt-1 block text-[13px] text-muted">Homeowner</span>
          </span>
          <button type="button" onClick={onMessage} aria-label={`Message ${job.customer.name}`} data-testid="preview-message" className={cx(ICON_BTN, "!size-11")}><MessageCircle className="size-5" /></button>
          <a href={tel(job.customer.phone)} aria-label={`Call ${job.customer.name}`} data-testid="preview-call" className={cx(ICON_BTN, "!size-11")}><Phone className="size-5" /></a>
        </div>
      </div>

      <footer className="shrink-0 bg-white px-5 pb-3 pt-2">
        {!today ? (
          <p className="mb-2 text-center text-[13px] text-muted">On the board for {DAYS[job.day].short}, {DAYS[job.day].date} · Crew {job.crew}</p>
        ) : busy ? (
          <p className="mb-2 text-center text-[13px] text-muted" data-testid="preview-wait">Finish {busy.customer.name} first, then roll.</p>
        ) : null}
        <div className="flex gap-2.5">
          <a href={mapsUrl(job.customer.address)} target="_blank" rel="noreferrer" data-testid="preview-navigate" className={cx(C_GHOST, "min-w-0 flex-1")}><Navigation className="size-5 shrink-0" />Navigate</a>
          {today && (
            <button type="button" disabled={!!busy || !!field.omw} onClick={onMyWay} data-testid="omw-button" className={cx(C_PINE, "min-w-0 flex-[1.2]")}>
              {field.omw ? <><Check className="size-5" strokeWidth={3} />Sent</> : <>On my way<ArrowRight className="size-5" /></>}
            </button>
          )}
        </div>
      </footer>

      <InFrame>{zoom && <PhotoZoom key="zoom" photo={photo} title={`${job.customer.name} · ${job.customer.address}`} onClose={() => setZoom(false)} />}</InFrame>
    </div>
  );
}
