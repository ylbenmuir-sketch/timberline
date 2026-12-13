"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Camera, Check, CircleCheck, FileText, Image as ImageIcon, Layers, Plus, RotateCcw, ShieldCheck, Star, Timer, Trees, TriangleAlert, X } from "lucide-react";
import { shrinkImage } from "@/lib/address";
import { EMPTY_FIELD, clockAfter, crewPins, fmtMin, tailgateChecks } from "@/lib/crew";
import type { Job } from "@/lib/data";
import { DEMO_PHOTO } from "@/lib/messages";
import { useOnsiteMinutes, useStore } from "@/lib/store";
import { jobPhoto } from "./CrewJob";
import { PhotoCard, PhotoZoom } from "./CrewPhoto";
import { C_GHOST, C_INPUT, C_LIME, C_PINE, InFrame, JobBar, nowClock } from "./CrewUI";
import { EASE, cx } from "./ui";

// Closing out a job: the before photo, a three-line review, and the after photo that finishes
// it. The shutter is the last tap: the office gets the hours, the homeowner gets the photo and
// the review ask goes on its timer.

interface Props {
  job: Job;
  stop?: string;
  next?: Job;
  onBack: () => void;
  onSafety: () => void;
  onWork: () => void;
  onNext: () => void;
  onToday: () => void;
}

export function CrewFinish({ job, stop, next, onBack, onSafety, onWork, onNext, onToday }: Props) {
  const { crewView, crewAct: act, crewOnline: online, toast } = useStore();
  const [zoom, setZoom] = useState(false);
  const [camera, setCamera] = useState(false);
  const [noting, setNoting] = useState(false);
  const field = crewView.crewField[job.id] ?? EMPTY_FIELD;
  const [draft, setDraft] = useState(field.note ?? "");
  const live = useOnsiteMinutes(job.status === "onsite" ? job : undefined);
  const done = job.status === "complete";
  const minutes = done ? (job.actualHrs ?? job.hours) * 60 : live;
  const work = crewPins(job).filter((p) => p.action !== "keep");
  const worked = work.filter((p) => field.pinsDone.includes(p.n)).length;
  const ready = worked === work.length;
  const photo = jobPhoto(job);
  const checks = tailgateChecks(job);

  const finish = (shot: string) => {
    setCamera(false);
    act({ type: "finish", jobId: job.id, hours: minutes / 60, photo: shot, at: job.onsiteAt ? nowClock() : clockAfter(minutes / 60) });
    toast(online ? `${job.id} finished · after photo sent to ${job.customer.first}` : "Saved offline · finish syncs when you have signal", online ? "ok" : "info");
  };
  const saveNote = () => {
    act({ type: "note", jobId: job.id, text: draft });
    setNoting(false);
  };

  if (done)
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-white" data-testid="crew-finished">
        <JobBar title={job.customer.name} sub={`${job.id}${stop ? ` · ${stop}` : ""}`} onBack={onBack} />
        <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-6">
          <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.3, ease: EASE }} className="grid size-16 place-items-center rounded-full bg-lime text-rail"><Check className="size-8" strokeWidth={3} /></motion.span>
          <h1 className="mt-4 text-[28px] font-bold leading-tight tracking-tight">Job complete</h1>
          <p className="num mt-1.5 text-[15px] text-muted">Finished {field.finishedAt} · {fmtMin(minutes)} on site</p>

          <div role="img" aria-label="After photo" className="mt-5 aspect-[3/2] w-full rounded-2xl bg-pill bg-cover bg-center" style={{ backgroundImage: `url(${field.afterPhoto?.startsWith("data:") ? field.afterPhoto : DEMO_PHOTO})` }} data-testid="after-photo" />

          <ul className="mt-4 divide-y divide-line" data-testid="closeout-list">
            {[
              { icon: ImageIcon, title: `After photo sent to ${job.customer.first}`, sub: "From the company number, with a thank-you" },
              { icon: FileText, title: "Invoice ready at the office", sub: "Hours and add-ons are on the work order" },
              { icon: Star, title: "Review request queued", sub: "Goes out this evening with both photos" },
            ].map((r) => (
              <li key={r.title} className="flex items-center gap-3.5 py-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-tint text-forest"><r.icon className="size-5" /></span>
                <span className="min-w-0 flex-1 leading-tight"><span className="block text-[16px] font-semibold">{r.title}</span><span className="mt-1 block text-[13px] text-muted">{online ? r.sub : "Queued · sends when you have signal"}</span></span>
                <CircleCheck className="size-5 shrink-0 text-forest" />
              </li>
            ))}
          </ul>
        </div>
        <footer className="shrink-0 space-y-2.5 bg-white px-5 pb-3 pt-2">
          {next && <button type="button" onClick={onNext} data-testid="next-stop" className={cx(C_PINE, "w-full")}>Next stop: {next.customer.name}<ArrowRight className="size-5" /></button>}
          <button type="button" onClick={onToday} data-testid="back-today" className={cx(next ? C_GHOST : C_PINE, "w-full")}>Back to Today</button>
        </footer>
      </div>
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white" data-testid="crew-finish">
      <JobBar title={job.customer.name} sub={`${job.id}${stop ? ` · ${stop}` : ""}`} onBack={onBack} />
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-4">
        <h1 className="text-[28px] font-bold leading-tight tracking-tight">Finish job</h1>
        <PhotoCard photo={{ src: photo.src, marks: [] }} tag="Before" onOpen={() => setZoom(true)} className="mt-4 [&>span:first-child]:aspect-[16/9]" />

        <div className="mt-5 flex items-center justify-between gap-3">
          <h2 className="text-[20px] font-bold tracking-tight">Final review</h2>
          <span className="num flex h-7 items-center gap-1.5 rounded-full bg-tint px-2.5 text-[12px] font-semibold text-forest" data-testid="finish-hours"><Timer className="size-3.5" />{fmtMin(minutes)} on site</span>
        </div>
        <ul className="mt-1 divide-y divide-line" data-testid="final-review">
          <li>
            <button type="button" onClick={onSafety} className="flex w-full items-center gap-3 py-3.5 text-left" data-testid="review-tailgate">
              {field.tailgateAt ? <CircleCheck className="size-5 shrink-0 text-forest" /> : <TriangleAlert className="size-5 shrink-0 text-amber-ink" />}
              <span className="min-w-0 flex-1 text-[16px] font-semibold">Tailgate briefing</span>
              <span className={cx("num text-[14px]", field.tailgateAt ? "text-muted" : "font-semibold text-amber-ink")}>{field.tailgateAt ? "Signed off" : `${checks.filter((c) => field.checks.includes(c.key)).length} of ${checks.length} · sign off`}</span>
            </button>
          </li>
          <li>
            <button type="button" onClick={onWork} className="flex w-full items-center gap-3 py-3.5 text-left" data-testid="review-trees">
              {ready ? <CircleCheck className="size-5 shrink-0 text-forest" /> : <Trees className="size-5 shrink-0 text-amber-ink" />}
              <span className="min-w-0 flex-1 text-[16px] font-semibold">Tree work</span>
              <span className={cx("num text-[14px]", ready ? "text-muted" : "font-semibold text-amber-ink")}>{worked} of {work.length} complete</span>
            </button>
          </li>
          <li className="py-3.5" data-testid="review-notes">
            <div className="flex items-center gap-3">
              <FileText className="size-5 shrink-0 text-rail" />
              <span className="min-w-0 flex-1 text-[16px] font-semibold">Crew notes</span>
              {!noting && <button type="button" onClick={() => setNoting(true)} data-testid="add-note" className="flex items-center gap-1 text-[14px] font-semibold text-forest">{field.note ? "Edit note" : "Add note"}<Plus className="size-4" /></button>}
            </div>
            {noting ? (
              <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); saveNote(); }}>
                <input aria-label="Crew note" data-testid="note-input" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={160} autoFocus placeholder="Wood stacked by the garage, gate latched" autoComplete="off" className={C_INPUT} />
                <button type="submit" data-testid="note-save" className="h-12 shrink-0 rounded-xl bg-rail px-4 text-[15px] font-semibold text-white">Save</button>
              </form>
            ) : (
              field.note && <p className="mt-2 pl-8 text-[14px] leading-snug text-muted" data-testid="note-text">{field.note}</p>
            )}
          </li>
        </ul>

        <div className="mt-3 flex items-center gap-3.5 rounded-2xl bg-tint px-4 py-3.5" data-testid="after-required">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#D3EBDD] text-rail"><Camera className="size-5" /></span>
          <span className="min-w-0 leading-tight"><span className="block text-[16px] font-semibold text-rail">After photo required</span><span className="mt-1 block text-[14px] text-muted">Match the angle of the before photo.</span></span>
        </div>
      </div>
      <footer className="shrink-0 bg-white px-5 pb-3 pt-2">
        {!ready && <p className="mb-2 text-center text-[13px] font-medium text-amber-ink" role="status">Check off the tree work before the after photo.</p>}
        <button type="button" disabled={!ready} onClick={() => setCamera(true)} data-testid="take-after-photo" className={cx(C_PINE, "w-full")}><Camera className="size-5" />Take after photo</button>
      </footer>

      <InFrame>
        {zoom && <PhotoZoom key="zoom" photo={photo} title={`Before · ${job.customer.address}`} onClose={() => setZoom(false)} />}
        {camera && <CameraView key="camera" job={job} before={photo.src} onClose={() => setCamera(false)} onUse={finish} />}
      </InFrame>
    </div>
  );
}

/** A camera over the whole phone: the before photo ghosted on the viewfinder so the angle matches. */
function CameraView({ job, before, onClose, onUse }: { job: Job; before: string; onClose: () => void; onUse: (photo: string) => void }) {
  const { toast } = useStore();
  const [ghost, setGhost] = useState(true);
  const [shot, setShot] = useState<string | null>(null);
  const view = shot && shot !== "sample" ? shot : DEMO_PHOTO;
  return (
    <motion.div className="absolute inset-0 z-50 flex flex-col bg-black text-white" role="dialog" aria-modal="true" aria-label="After photo camera" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.2 }} data-testid="camera">
      <div className="flex shrink-0 items-center gap-3 px-4 pb-3 pt-[calc(12px+env(safe-area-inset-top))]">
        <button type="button" onClick={onClose} aria-label="Close camera" data-testid="camera-close" className="grid size-11 place-items-center rounded-full bg-white/10 hover:bg-white/15"><X className="size-5" /></button>
        <p className="num min-w-0 flex-1 truncate text-center text-[15px] font-semibold">After photo · {job.id}</p>
        <button type="button" onClick={() => setGhost((g) => !g)} aria-pressed={ghost} aria-label="Show the before photo over the viewfinder" disabled={!!shot} data-testid="camera-ghost" className={cx("grid size-11 place-items-center rounded-full", ghost && !shot ? "bg-lime text-rail" : "bg-white/10 text-white")}><Layers className="size-5" /></button>
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden bg-[#111]">
        <div role="img" aria-label={shot ? "The photo you took" : "Viewfinder"} className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${view})` }} />
        {!shot && ghost && <div aria-hidden className="absolute inset-0 bg-cover bg-center opacity-30 mix-blend-screen" style={{ backgroundImage: `url(${before})` }} />}
        {!shot && (
          <>
            <div aria-hidden className="absolute inset-0" style={{ backgroundImage: "linear-gradient(to right, transparent 33.2%, rgb(255 255 255 / 0.28) 33.2%, rgb(255 255 255 / 0.28) 33.5%, transparent 33.5%, transparent 66.5%, rgb(255 255 255 / 0.28) 66.5%, rgb(255 255 255 / 0.28) 66.8%, transparent 66.8%), linear-gradient(to bottom, transparent 33.2%, rgb(255 255 255 / 0.28) 33.2%, rgb(255 255 255 / 0.28) 33.5%, transparent 33.5%, transparent 66.5%, rgb(255 255 255 / 0.28) 66.5%, rgb(255 255 255 / 0.28) 66.8%, transparent 66.8%)" }} />
            <p className="absolute inset-x-0 top-4 mx-auto w-fit rounded-full bg-black/55 px-3.5 py-1.5 text-[13px] font-semibold backdrop-blur-sm">{ghost ? "Line up with the before photo" : "Stand where the estimator stood"}</p>
          </>
        )}
        {shot && <motion.div aria-hidden className="absolute inset-0 bg-white" initial={{ opacity: 0.9 }} animate={{ opacity: 0 }} transition={{ duration: 0.35 }} />}
      </div>

      {shot ? (
        <div className="flex shrink-0 gap-2.5 px-5 pb-[calc(20px+env(safe-area-inset-bottom))] pt-4">
          <button type="button" onClick={() => setShot(null)} data-testid="camera-retake" className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-white/10 text-[16px] font-semibold hover:bg-white/15"><RotateCcw className="size-5" />Retake</button>
          <button type="button" onClick={() => onUse(shot)} data-testid="camera-use" className={cx(C_LIME, "flex-[1.6]")}><ShieldCheck className="size-5" />Use photo · finish</button>
        </div>
      ) : (
        <div className="grid shrink-0 grid-cols-3 items-center px-8 pb-[calc(20px+env(safe-area-inset-bottom))] pt-4">
          <label className="grid size-12 cursor-pointer place-items-center justify-self-start rounded-xl bg-white/10 hover:bg-white/15 focus-within:outline focus-within:outline-2 focus-within:outline-lime" title="Phone camera or library">
            <ImageIcon className="size-5" />
            <input
              type="file"
              accept="image/*"
              capture="environment"
              aria-label="Use the phone camera or photo library"
              className="sr-only"
              data-testid="after-photo-input"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) shrinkImage(file).then(setShot).catch(() => toast("That file could not be read as a photo", "info"));
              }}
            />
          </label>
          <button type="button" onClick={() => setShot("sample")} aria-label="Take the photo" data-testid="camera-shutter" className="grid size-[72px] place-items-center justify-self-center rounded-full border-4 border-white transition-transform active:scale-95"><span className="size-14 rounded-full bg-white" /></button>
          <span className="justify-self-end text-[12px] font-medium text-white/60">Demo camera</span>
        </div>
      )}
    </motion.div>
  );
}
