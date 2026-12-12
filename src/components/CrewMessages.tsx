"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Check, Flag, ImagePlus, Lock, Plus, Send, WifiOff, X } from "lucide-react";
import { shrinkImage } from "@/lib/address";
import { EMPTY_FIELD, homeText, omwText } from "@/lib/crew";
import { COMPANY, type Job } from "@/lib/data";
import { DEMO_PHOTO, HOME_PRESETS, OFFICE_CHIPS, type CrewMsg, type HomePresetKey } from "@/lib/messages";
import { useStore } from "@/lib/store";
import { CARD, EYEBROW, QUIET } from "./SalesQuote";
import { cx } from "./ui";

// Two threads and nothing else. Office / Dispatch is a real back-and-forth that also collects
// every equipment flag and add-on step. Homeowner is presets only, for the job in hand, sent
// from the company number so nobody's personal cell ends up in a customer's phone.

export type Thread = "office" | "home";

const nowClock = () => new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const photoUrl = (p: string) => (p === "sample" ? DEMO_PHOTO : p);

function Bubble({ m }: { m: CrewMsg }) {
  if (m.card) {
    const warn = m.card.tone === "warn";
    return (
      <li className={cx(CARD, "px-3.5 py-3", m.card.tone === "ok" && "border-forest/30")} data-testid="msg-card" data-kind={m.card.kind}>
        <p className={cx("flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.05em]", warn ? "text-amber-ink" : "text-forest")}>
          {m.card.kind === "equip" ? <Flag className="size-3.5 shrink-0" /> : m.card.tone === "ok" ? <Check className="size-3.5 shrink-0" strokeWidth={3} /> : <Plus className="size-3.5 shrink-0" strokeWidth={3} />}
          <span className="min-w-0 flex-1 truncate">{m.card.title}</span>
          <span className="num shrink-0 font-medium normal-case tracking-normal text-faint">{m.at}</span>
        </p>
        <div className="mt-2 flex items-start gap-3">
          {m.photo && <span role="img" aria-label="Attached photo" className="size-12 shrink-0 rounded-lg bg-pill bg-cover bg-center" style={{ backgroundImage: `url(${photoUrl(m.photo)})` }} />}
          <p className="num min-w-0 flex-1 break-words text-[14px] font-medium leading-snug">{m.text}</p>
        </div>
      </li>
    );
  }
  const mine = m.from === "crew";
  return (
    <li className={cx("flex flex-col", mine ? "items-end" : "items-start")} data-testid="msg" data-from={m.from}>
      <div className={cx("max-w-[84%] overflow-hidden rounded-2xl text-[15px] leading-snug", mine ? "rounded-br-md bg-rail text-white" : "rounded-bl-md border border-line bg-white text-ink")}>
        {m.photo && <span role="img" aria-label="Photo" className="block aspect-[4/3] w-full min-w-56 bg-pill bg-cover bg-center" style={{ backgroundImage: `url(${photoUrl(m.photo)})` }} data-testid="msg-photo" />}
        {m.text && <p className="break-words px-3.5 py-2.5">{m.text}</p>}
      </div>
      <p className="num mt-1 px-1 text-[11px] text-faint">{mine ? "You" : "Office · Dispatch"} · {m.at}</p>
    </li>
  );
}

function OfficeThread({ online }: { online: boolean }) {
  const { crewView, crewSay, markCrewSeen, toast } = useStore();
  const msgs = crewView.crewMsgs;
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState("");
  const [tray, setTray] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  // Opening the thread reads it, and new messages pull the view down to them.
  useEffect(() => {
    markCrewSeen();
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs.length, markCrewSeen]);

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

  return (
    <>
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-3 pt-3" data-testid="office-thread">
        <p className="num mb-3 text-center text-[11px] font-medium uppercase tracking-[0.07em] text-faint">Today · {COMPANY.name} dispatch</p>
        <ul className="space-y-3">{msgs.map((m) => <Bubble key={m.id} m={m} />)}</ul>
        <div ref={end} />
      </div>

      <div className="shrink-0 border-t border-line bg-white px-3 pb-2.5 pt-2.5">
        <div className="grid grid-cols-2 gap-2" aria-label="Quick messages">
          {OFFICE_CHIPS.map((c) => (
            <button key={c} type="button" onClick={() => send(c)} data-chip={c} className="flex h-11 items-center justify-center rounded-full bg-white px-2 text-[13px] font-semibold text-ink ring-1 ring-inset ring-line-strong transition-colors hover:bg-canvas active:scale-[0.98]">{c}</button>
          ))}
        </div>

        {(tray || photo) && (
          <div className="mt-2.5 flex items-center gap-2" data-testid="attach-tray">
            {photo ? (
              <>
                <span role="img" aria-label="Photo to send" className="size-12 shrink-0 rounded-lg bg-pill bg-cover bg-center ring-2 ring-forest" style={{ backgroundImage: `url(${photo})` }} data-testid="attach-preview" />
                <p className="min-w-0 flex-1 text-[13px] font-medium text-muted">Photo attached</p>
                <button type="button" onClick={() => setPhoto("")} aria-label="Remove photo" className="grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-canvas hover:text-ink"><X className="size-5" /></button>
              </>
            ) : (
              <>
                <label className={cx(QUIET, "!h-12 flex-1 cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald")}>
                  <Camera className="size-4" />Camera
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    aria-label="Take a photo to send"
                    className="sr-only"
                    data-testid="msg-photo-input"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) shrinkImage(file).then(setPhoto).catch(() => toast("That file could not be read as a photo", "info"));
                    }}
                  />
                </label>
                <button type="button" onClick={() => setPhoto(DEMO_PHOTO)} data-testid="msg-demo-photo" className={cx(QUIET, "!h-12 flex-1")}>Demo Yard Photo</button>
              </>
            )}
          </div>
        )}

        <form className="mt-2.5 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <button type="button" onClick={() => setTray((t) => !t)} aria-label="Attach a photo" aria-expanded={tray} data-testid="msg-attach" className={cx("grid size-12 shrink-0 place-items-center rounded-xl ring-1 ring-inset transition-colors", tray || photo ? "bg-tint text-forest ring-forest/30" : "bg-white text-muted ring-line-strong hover:text-ink")}><ImagePlus className="size-5" /></button>
          <input aria-label="Message the office" data-testid="msg-input" value={text} onChange={(e) => setText(e.target.value)} maxLength={240} placeholder="Message the office" autoComplete="off" enterKeyHint="send" className="h-12 min-w-0 flex-1 rounded-xl bg-white px-3.5 text-[16px] text-ink ring-1 ring-inset ring-line-strong placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-forest" />
          <button type="submit" disabled={!text.trim() && !photo} aria-label="Send" data-testid="msg-send" className="grid size-12 shrink-0 place-items-center rounded-xl bg-emerald text-white transition duration-150 hover:bg-emerald-hover active:scale-[0.97] disabled:opacity-40"><Send className="size-5" /></button>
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
    <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-3" data-testid="homeowner-thread">
      <div className={cx(CARD, "px-4 py-3.5")}>
        <p className={EYEBROW}>Active job · {job.id}</p>
        <p className="mt-1 text-[17px] font-semibold leading-tight tracking-tight">{job.customer.name}</p>
        <p className="num mt-0.5 truncate text-[13px] text-muted">{job.customer.address}</p>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2" aria-label="Preset texts">
        {HOME_PRESETS.map((p) => {
          const was = sent(p.key);
          const once = p.key !== "behind";
          return (
            <button key={p.key} type="button" disabled={was && once} onClick={() => tap(p.key)} data-preset={p.key} data-sent={was || undefined} className={cx("flex min-h-16 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-center text-[14px] font-semibold leading-tight ring-1 ring-inset transition duration-150 active:scale-[0.98]", was ? "bg-tint text-forest ring-forest/25" : "bg-white text-ink ring-line-strong hover:bg-canvas")}>
              {was && <Check className="size-4 shrink-0" strokeWidth={3} />}
              <span>{p.label}{p.key === "complete" && !was && <span className="mt-0.5 block text-[11px] font-medium text-muted">Opens the after photo</span>}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-3 flex items-start gap-2 rounded-xl bg-white px-3.5 py-3 text-[13px] leading-snug text-muted ring-1 ring-line" data-testid="private-note">
        <Lock className="mt-0.5 size-3.5 shrink-0 text-forest" />
        <span>Sent from ArborFleet company number — your personal cell stays private.</span>
      </p>

      <h2 className="mt-5 text-[15px] font-semibold tracking-tight">Sent to {first}</h2>
      <ul className="mt-2.5 space-y-3" data-testid="home-log">
        {log.map((m) => (
          <li key={m.id} className="flex flex-col items-end" data-testid="home-msg" data-preset={m.preset}>
            <div className="max-w-[88%] overflow-hidden rounded-2xl rounded-br-md bg-rail text-[14px] leading-snug text-white">
              {m.photo && <span role="img" aria-label="After photo" className="block aspect-[4/3] w-full min-w-56 bg-pill bg-cover bg-center" style={{ backgroundImage: `url(${photoUrl(m.photo)})` }} />}
              <p className="break-words px-3.5 py-2.5">{m.text}</p>
            </div>
            <p className="num mt-1 px-1 text-[11px] text-faint">{online ? "Delivered" : "Queued"} · {m.at}</p>
          </li>
        ))}
        {log.length === 0 && <li className="rounded-xl bg-white px-4 py-6 text-center text-[13px] text-muted ring-1 ring-line">Nothing sent yet. Tap a preset above to text {first}.</li>}
      </ul>
    </div>
  );
}

export function CrewMessages({ thread, setThread, job, online, unread, onFinish }: { thread: Thread; setThread: (t: Thread) => void; job: Job | undefined; online: boolean; unread: number; onFinish: () => void }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="crew-messages">
      <div className="shrink-0 px-4 pt-3">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-pill p-1" role="tablist" aria-label="Thread">
          {([{ key: "office", label: "Office / Dispatch" }, { key: "home", label: "Homeowner" }] as { key: Thread; label: string }[]).map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={thread === t.key} data-thread={t.key} onClick={() => setThread(t.key)} className={cx("flex h-11 items-center justify-center gap-2 rounded-lg text-[14px] font-semibold transition-colors", thread === t.key ? "bg-white text-ink shadow-card" : "text-muted hover:text-ink")}>
              {t.label}
              {t.key === "office" && unread > 0 && thread !== "office" && <span className="num grid h-5 min-w-5 place-items-center rounded-full bg-rail px-1 text-[11px] font-bold text-lime">{unread}</span>}
            </button>
          ))}
        </div>
      </div>
      {thread === "office" ? <OfficeThread online={online} /> : <HomeownerThread job={job} online={online} onFinish={onFinish} />}
    </div>
  );
}
