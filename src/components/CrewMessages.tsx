"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Camera, Check, ChevronRight, Clock, Flag, Lock, Mic, Phone, Plus, Truck, WifiOff, Wrench, X } from "lucide-react";
import { shrinkImage } from "@/lib/address";
import { EMPTY_FIELD, fmtH, homeText, omwText } from "@/lib/crew";
import { COMPANY, TODAY, type Job } from "@/lib/data";
import { DEMO_PHOTO, HOME_PRESETS, OFFICE_CHIPS, type CrewMsg, type HomePresetKey } from "@/lib/messages";
import { useStore } from "@/lib/store";
import { jobPhotoSrc } from "./CrewHome";
import { C_CARD, C_GHOST, JobBar, ICON_BTN, nowClock, tel } from "./CrewUI";
import { cx } from "./ui";

// Dispatch: two threads and nothing else. Office is a real back-and-forth that also collects
// every equipment flag and add-on step. Homeowner is presets only, for the job in hand, sent
// from the company number so nobody's personal cell ends up in a customer's phone.

export type Thread = "office" | "home";

const photoUrl = (p: string) => (p === "sample" ? DEMO_PHOTO : p);
const CHIP_ICON = { late: Clock, dump: Truck, issue: Wrench, early: Check } as const;
/** What the mic hears when there is no real dictation to hand. */
const DICTATED = "Wood's loaded. Heading to the dump, back in 30.";

function Bubble({ m, jobs, openJob, online }: { m: CrewMsg; jobs: Job[]; openJob: (id: string) => void; online: boolean }) {
  if (m.card) {
    const warn = m.card.tone === "warn";
    return (
      <li className={cx(C_CARD, "px-3.5 py-3", m.card.tone === "ok" && "border-forest/30")} data-testid="msg-card" data-kind={m.card.kind}>
        <p className={cx("flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.05em]", warn ? "text-amber-ink" : "text-forest")}>
          {m.card.kind === "equip" ? <Flag className="size-3.5 shrink-0" /> : m.card.tone === "ok" ? <Check className="size-3.5 shrink-0" strokeWidth={3} /> : <Plus className="size-3.5 shrink-0" strokeWidth={3} />}
          <span className="min-w-0 flex-1 truncate">{m.card.title}</span>
          <span className="num shrink-0 font-medium normal-case tracking-normal text-faint">{m.at}</span>
        </p>
        <div className="mt-2 flex items-start gap-3">
          {m.photo && <span role="img" aria-label="Attached photo" className="size-12 shrink-0 rounded-xl bg-pill bg-cover bg-center" style={{ backgroundImage: `url(${photoUrl(m.photo)})` }} />}
          <p className="num min-w-0 flex-1 break-words text-[14px] font-medium leading-snug">{m.text}</p>
        </div>
      </li>
    );
  }
  const mine = m.from === "crew";
  const attached = m.job ? jobs.find((j) => j.id === m.job) : undefined;
  return (
    <li className={cx("flex flex-col", mine ? "items-end" : "items-start")} data-testid="msg" data-from={m.from}>
      <div className={cx("max-w-[84%] overflow-hidden rounded-2xl text-[15px] leading-snug", mine ? "rounded-br-md bg-rail text-white" : "rounded-bl-md bg-[#EEF1EF] text-ink")}>
        {m.photo && <span role="img" aria-label="Photo" className="block aspect-[4/3] w-full min-w-56 bg-pill bg-cover bg-center" style={{ backgroundImage: `url(${photoUrl(m.photo)})` }} data-testid="msg-photo" />}
        {m.text && <p className="break-words px-3.5 py-2.5">{m.text}</p>}
        {attached && (
          <div className="px-2.5 pb-2.5">
            <button type="button" onClick={() => openJob(attached.id)} data-testid="msg-job" data-job={attached.id} className="flex w-full items-center gap-3 rounded-xl border border-line bg-white p-2 text-left transition-colors hover:bg-canvas">
              <span className="size-12 shrink-0 rounded-lg bg-pill bg-cover bg-center" style={{ backgroundImage: `url(${jobPhotoSrc(attached)})` }} />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-[15px] font-semibold text-ink">{attached.customer.name}</span>
                <span className="num mt-1 block truncate text-[12px] text-muted">{attached.id} · {fmtH(attached.hours)}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-faint" />
            </button>
          </div>
        )}
      </div>
      <p className="num mt-1 px-1 text-[11px] text-faint">{m.at}{mine && ` · ${online ? "Delivered" : "Queued"}`}</p>
    </li>
  );
}

function OfficeThread({ online, openJob }: { online: boolean; openJob: (id: string) => void }) {
  const { crewView, crewSay, markCrewSeen, toast } = useStore();
  const msgs = crewView.crewMsgs;
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState("");
  const [tray, setTray] = useState(false);
  const [listening, setListening] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const heard = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Opening the thread reads it, and new messages pull the view down to them.
  useEffect(() => {
    markCrewSeen();
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs.length, markCrewSeen]);
  useEffect(() => () => { if (heard.current) clearTimeout(heard.current); }, []);

  const send = (body: string, shot = "") => {
    if (!body.trim() && !shot) return;
    crewSay(body.trim(), shot || undefined);
    if (!online) toast("No signal · message sends when you're back online", "info");
  };
  const submit = () => {
    send(text, photo);
    setText("");
    setPhoto("");
    setTray(false);
  };
  const dictate = () => {
    if (listening) return;
    setListening(true);
    heard.current = setTimeout(() => { setListening(false); setText(DICTATED); }, 1300);
  };
  const pick = (file: File | undefined) => {
    if (file) shrinkImage(file).then(setPhoto).catch(() => toast("That file could not be read as a photo", "info"));
  };
  const empty = !text.trim() && !photo;

  return (
    <>
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-3 pt-3" data-testid="office-thread">
        <p className="num mb-3 text-center text-[12px] font-medium text-faint">Today, {TODAY.full.split(", ")[1]}</p>
        <ul className="space-y-3">{msgs.map((m) => <Bubble key={m.id} m={m} jobs={crewView.jobs} openJob={openJob} online={online} />)}</ul>
        <div ref={end} />
      </div>

      <div className="shrink-0 bg-white px-4 pb-3 pt-2">
        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4" aria-label="Quick messages">
          {OFFICE_CHIPS.map((c) => {
            const Icon = CHIP_ICON[c.key];
            return <button key={c.key} type="button" onClick={() => send(c.text)} data-chip={c.key} className="num flex h-10 flex-auto shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-line-strong bg-white px-2 text-[13px] font-semibold text-ink transition-colors hover:bg-canvas active:scale-[0.98]"><Icon className="size-3.5" strokeWidth={c.key === "early" ? 2.75 : 2} />{c.label}</button>;
          })}
        </div>

        {(tray || photo) && (
          <div className="mt-2.5 flex items-center gap-2" data-testid="attach-tray">
            {photo ? (
              <>
                <span role="img" aria-label="Photo to send" className="size-12 shrink-0 rounded-xl bg-pill bg-cover bg-center ring-2 ring-forest" style={{ backgroundImage: `url(${photo})` }} data-testid="attach-preview" />
                <p className="min-w-0 flex-1 text-[13px] font-medium text-muted">Photo attached</p>
                <button type="button" onClick={() => setPhoto("")} aria-label="Remove photo" className={ICON_BTN}><X className="size-5" /></button>
              </>
            ) : (
              <>
                <label className={cx(C_GHOST, "!h-11 flex-1 cursor-pointer !text-[14px] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald")}>
                  <Camera className="size-4" />Camera
                  <input type="file" accept="image/*" capture="environment" aria-label="Take a photo to send" className="sr-only" data-testid="msg-photo-input" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
                </label>
                <button type="button" onClick={() => setPhoto(DEMO_PHOTO)} data-testid="msg-demo-photo" className={cx(C_GHOST, "!h-11 flex-1 !text-[14px]")}>Demo yard photo</button>
              </>
            )}
          </div>
        )}

        <form className="mt-2.5 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <button type="button" onClick={() => setTray((t) => !t)} aria-label="Attach" aria-expanded={tray} data-testid="msg-attach" className={cx("grid size-11 shrink-0 place-items-center rounded-full border transition-colors", tray || photo ? "border-forest/30 bg-tint text-forest" : "border-line-strong bg-white text-ink hover:bg-canvas")}><Plus className={cx("size-5 transition-transform", tray && "rotate-45")} /></button>
          <span className="relative min-w-0 flex-1">
            <input aria-label="Message dispatch" data-testid="msg-input" value={text} onChange={(e) => setText(e.target.value)} maxLength={240} placeholder={listening ? "Listening…" : "Message dispatch"} autoComplete="off" enterKeyHint="send" className="h-11 w-full rounded-full border border-line-strong bg-white pl-4 pr-11 text-[16px] text-ink placeholder:text-faint focus:border-forest focus:outline-none" />
            <label className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted hover:text-ink focus-within:outline focus-within:outline-2 focus-within:outline-emerald" title="Send a photo">
              <Camera className="size-5" />
              <input type="file" accept="image/*" capture="environment" aria-label="Send a photo" className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          </span>
          {empty ? (
            <button type="button" onClick={dictate} aria-label="Dictate a message" aria-pressed={listening} data-testid="msg-mic" className={cx("grid size-11 shrink-0 place-items-center rounded-full transition duration-150 active:scale-[0.97]", listening ? "bg-lime text-rail" : "bg-rail text-white hover:bg-pine")}><Mic className={cx("size-5", listening && "animate-pulse")} /></button>
          ) : (
            <button type="submit" aria-label="Send" data-testid="msg-send" className="grid size-11 shrink-0 place-items-center rounded-full bg-rail text-white transition duration-150 hover:bg-pine active:scale-[0.97]"><ArrowUp className="size-5" strokeWidth={2.5} /></button>
          )}
        </form>
        {!online && <p className="num mt-2 flex items-center gap-1.5 text-xs font-medium text-amber-ink"><WifiOff className="size-3.5" />No signal · messages queue on this phone</p>}
      </div>
    </>
  );
}

function HomeownerThread({ job, online, onFinish }: { job: Job | undefined; online: boolean; onFinish: () => void }) {
  const { crewView, crewAct, toast } = useStore();
  if (!job) return <p className="px-5 py-12 text-center text-sm text-muted">No active job. Homeowner texts open when a job is on your route.</p>;

  const log = crewView.homeMsgs[job.id] ?? [];
  const field = crewView.crewField[job.id] ?? EMPTY_FIELD;
  const done = job.status === "complete";
  const sent = (k: HomePresetKey) => (k === "omw" ? !!field.omw : k === "complete" ? done : log.some((m) => m.preset === k));
  const first = job.customer.first;

  const tap = (k: HomePresetKey) => {
    if (k === "complete") return onFinish();
    if (k === "omw") crewAct({ type: "omw", jobId: job.id, text: omwText(job), at: nowClock() });
    else crewAct({ type: "homeMsg", jobId: job.id, preset: k, text: homeText(job, k), at: nowClock() });
    toast(online ? `Texted ${first} from the company number` : "Saved offline · text sends when you have signal", online ? "ok" : "info");
  };

  return (
    <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-3" data-testid="homeowner-thread">
      <div className={cx(C_CARD, "flex items-center gap-3 p-3")}>
        <span className="size-14 shrink-0 rounded-xl bg-pill bg-cover bg-center" style={{ backgroundImage: `url(${jobPhotoSrc(job)})` }} />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[17px] font-semibold tracking-tight">{job.customer.name}</span>
          <span className="num mt-1 block truncate text-[13px] text-muted">{job.id} · {job.customer.address}</span>
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2" aria-label="Preset texts">
        {HOME_PRESETS.map((p) => {
          const was = sent(p.key);
          const once = p.key !== "behind";
          return (
            <button key={p.key} type="button" disabled={was && once} onClick={() => tap(p.key)} data-preset={p.key} data-sent={was || undefined} className={cx("flex min-h-16 items-center justify-center gap-1.5 rounded-2xl px-3 py-2 text-center text-[14px] font-semibold leading-tight ring-1 ring-inset transition duration-150 active:scale-[0.98]", was ? "bg-tint text-forest ring-forest/25" : "bg-white text-ink ring-line-strong hover:bg-canvas")}>
              {was && <Check className="size-4 shrink-0" strokeWidth={3} />}
              <span>{p.label}{p.key === "complete" && !was && <span className="mt-0.5 block text-[11px] font-medium text-muted">Opens Finish job</span>}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-3 flex items-start gap-2 rounded-2xl bg-tint px-3.5 py-3 text-[13px] leading-snug text-rail" data-testid="private-note">
        <Lock className="mt-0.5 size-3.5 shrink-0 text-forest" />
        <span>Sent from the {COMPANY.name} company number. Your personal cell stays private.</span>
      </p>

      <h2 className="mt-5 text-[15px] font-semibold tracking-tight">Sent to {first}</h2>
      <ul className="mt-2.5 space-y-3" data-testid="home-log">
        {log.map((m) => (
          <li key={m.id} className="flex flex-col items-end" data-testid="home-msg" data-preset={m.preset}>
            <div className="max-w-[88%] overflow-hidden rounded-2xl rounded-br-md bg-rail text-[14px] leading-snug text-white">
              {m.photo && <span role="img" aria-label="After photo" className="block aspect-[4/3] w-full min-w-56 bg-pill bg-cover bg-center" style={{ backgroundImage: `url(${photoUrl(m.photo)})` }} />}
              <p className="break-words px-3.5 py-2.5">{m.text}</p>
            </div>
            <p className="num mt-1 px-1 text-[11px] text-faint">{m.at} · {online ? "Delivered" : "Queued"}</p>
          </li>
        ))}
        {log.length === 0 && <li className="rounded-2xl border border-dashed border-line-strong px-4 py-6 text-center text-[13px] text-muted">Nothing sent yet. Tap a preset above to text {first}.</li>}
      </ul>
    </div>
  );
}

interface Props {
  thread: Thread;
  setThread: (t: Thread) => void;
  job: Job | undefined;
  unread: number;
  onBack: () => void;
  onFinish: () => void;
  openJob: (id: string) => void;
}

export function CrewMessages({ thread, setThread, job, unread, onBack, onFinish, openJob }: Props) {
  const { crewOnline: online } = useStore();
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white" data-testid="crew-messages">
      <JobBar title="Dispatch" sub={COMPANY.name} onBack={onBack} right={<a href={tel(COMPANY.phone)} aria-label="Call the office" data-testid="call-office" className={ICON_BTN}><Phone className="size-5" /></a>} />
      <div className="shrink-0 px-5 pb-1 pt-2">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-warm p-1" role="tablist" aria-label="Thread">
          {([{ key: "office", label: "Office" }, { key: "home", label: "Homeowner" }] as { key: Thread; label: string }[]).map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={thread === t.key} data-thread={t.key} onClick={() => setThread(t.key)} className={cx("flex h-10 items-center justify-center gap-2 rounded-lg text-[14px] font-semibold transition-colors", thread === t.key ? "bg-white text-ink shadow-card" : "text-muted hover:text-ink")}>
              {t.label}
              {t.key === "office" && unread > 0 && thread !== "office" && <span className="num grid h-5 min-w-5 place-items-center rounded-full bg-rail px-1 text-[11px] font-bold text-lime">{unread}</span>}
            </button>
          ))}
        </div>
      </div>
      {thread === "office" ? <OfficeThread online={online} openJob={openJob} /> : <HomeownerThread job={job} online={online} onFinish={onFinish} />}
    </div>
  );
}
