"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, MessageSquareText, Plus, Truck } from "lucide-react";
import { COMPANY, CREWS, EQUIPMENT, STORM_PRIORITY, TODAY, hrs, lastName, slug, stormQueue, usd, type CrewId, type EquipId, type StormCall, type StormPriority } from "@/lib/data";
import { boardJobs } from "@/lib/insights";
import { useStore } from "@/lib/store";
import { TextForm } from "./Drawers";
import { AddressAutocomplete, PhoneInput } from "./inputs";
import { Btn, CARD, CrewChip, EASE, Eyebrow, cx } from "./ui";

const CREW_IDS: CrewId[] = ["A", "B"];
const FIELD = "h-9 w-full rounded-md bg-white px-2.5 text-[13px] text-ink outline-none ring-1 ring-line-strong transition placeholder:text-faint focus:ring-2 focus:ring-forest/45";

/** `2:00p` from hours past midnight. */
const clockText = (h: number) => {
  const mins = Math.round(h * 60);
  const hh = Math.floor(mins / 60);
  return `${((hh + 11) % 12) + 1}:${String(mins % 60).padStart(2, "0")}${hh >= 12 ? "p" : "a"}`;
};

/** The text that tells a caller exactly where they stand. Editable before it goes. */
const etaTemplate = (c: StormCall, place: number) =>
  `Hi ${c.caller.split(" ")[0]}, ${COMPANY.name} has you logged as Priority #${place} (${STORM_PRIORITY[c.priority].short}). Our crew is wrapping ${8 + place * 4} min away and will text when On My Way.`;

function Reveal({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: EASE }} className="overflow-hidden">
      {children}
    </motion.div>
  );
}

/** Storm Mode: the hazard-ranked call queue beside today's live board. */
export function StormBoard() {
  const { stormCalls, jobs, blocks, markEtaSent, dispatchStorm, logStormCall, addNote, toast, openJob } = useStore();
  const [panel, setPanel] = useState<{ id: string; kind: "eta" | "dispatch" } | null>(null);
  const [iron, setIron] = useState<EquipId[]>([]);
  const [logging, setLogging] = useState(false);
  const [draft, setDraft] = useState<{ caller: string; phone: string; address: string; title: string; priority: StormPriority }>({ caller: "", phone: "", address: "", title: "", priority: 1 });

  const queue = stormQueue(stormCalls);
  const sent = stormCalls.filter((c) => c.dispatched);
  const today = boardJobs(jobs).filter((j) => j.day === TODAY.dayIndex);
  const live = today.filter((j) => j.status !== "complete");
  // Crews roll at 7:30. Each is free once today's hours are worked, plus cleanup and the drive.
  const freeAt = (crew: CrewId) => 7.5 + live.filter((j) => j.crew === crew).reduce((s, j) => s + j.hours, 0) + 1.5;
  const soonest = [...CREW_IDS].sort((a, b) => freeAt(a) - freeAt(b))[0];
  const p1 = queue.filter((c) => c.priority === 1).length;

  const toggle = (c: StormCall, kind: "eta" | "dispatch") => {
    const open = panel?.id === c.id && panel.kind === kind;
    setPanel(open ? null : { id: c.id, kind });
    if (!open && kind === "dispatch") setIron(c.iron);
  };
  /** Why a chosen machine is a problem for this crew right now, if it is. */
  const ironNote = (crew: CrewId) =>
    iron
      .map((e) => {
        const name = EQUIPMENT.find((x) => x.id === e)!.short;
        if (blocks.some((b) => b.equip === e && b.day === TODAY.dayIndex)) return `${name} is in the shop`;
        const other = live.find((j) => j.crew !== crew && j.equipment.includes(e));
        return other ? `${name} is out with Crew ${other.crew}` : "";
      })
      .filter(Boolean)[0];

  const send = (c: StormCall, crew: CrewId) => {
    const job = dispatchStorm(c.id, crew, iron);
    if (!job) return;
    setPanel(null);
    toast(`${job.id} dispatched · Crew ${crew} to ${c.address}`);
  };
  const saveCall = () => {
    if (!draft.caller.trim() || !draft.address.trim() || !draft.title.trim()) return;
    logStormCall({ ...draft, caller: draft.caller.trim(), address: draft.address.trim(), title: draft.title.trim(), phone: draft.phone.trim() || "No phone on file" });
    toast(`Storm call logged · P${draft.priority} · ${draft.address.trim()}`);
    setDraft({ caller: "", phone: "", address: "", title: "", priority: 1 });
    setLogging(false);
  };

  return (
    <div className="space-y-3" data-testid="storm-board">
      {/* Summary strip */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 rounded-xl bg-rail py-2.5 pl-4 pr-3 text-white md:flex-nowrap md:pl-5">
        <p className="num flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] md:flex-nowrap md:truncate" data-testid="storm-summary">
          <span className="size-2 shrink-0 rounded-[2px] bg-gold" />
          <span className="font-semibold">{queue.length} storm {queue.length === 1 ? "call" : "calls"}</span>
          <span className="text-white/40">·</span>
          <span><span className="font-semibold">{p1} P1</span> on structures</span>
          <span className="text-white/40">·</span>
          <span>Crew {soonest} free at <span className="font-semibold">{clockText(freeAt(soonest))}</span></span>
          {sent.length > 0 && <><span className="text-white/40">·</span><span className="text-sage">{sent.length} dispatched</span></>}
        </p>
        <Btn size="md" className="!border-transparent !bg-white !text-rail font-semibold !ring-0 hover:!bg-white" aria-expanded={logging} onClick={() => setLogging((v) => !v)}><Plus className="size-4" strokeWidth={2.5} />Log storm call</Btn>
      </div>

      <AnimatePresence initial={false}>
        {logging && (
          <Reveal key="log">
            <div className={cx(CARD, "grid grid-cols-1 gap-2 p-3 md:grid-cols-[1fr_1fr_1.4fr]")} role="group" aria-label="Log a storm call">
              <input aria-label="Caller name" autoFocus value={draft.caller} onChange={(e) => setDraft((d) => ({ ...d, caller: e.target.value }))} placeholder="Caller name" className={FIELD} />
              <PhoneInput aria-label="Caller phone" value={draft.phone} onChange={(phone) => setDraft((d) => ({ ...d, phone }))} className={FIELD} />
              <AddressAutocomplete aria-label="Address" value={draft.address} onChange={(address) => setDraft((d) => ({ ...d, address }))} placeholder="Street address" className={FIELD} />
              <input aria-label="What is down" value={draft.title} onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} onKeyDown={(e) => e.key === "Enter" && saveCall()} placeholder="What's down, and on what" className={cx(FIELD, "md:col-span-2")} />
              <div className="flex flex-wrap items-center gap-2">
                <div className="grid flex-1 grid-cols-3 gap-1" role="radiogroup" aria-label="Hazard priority">
                  {([1, 2, 3] as StormPriority[]).map((p) => (
                    <button key={p} type="button" role="radio" aria-checked={draft.priority === p} title={STORM_PRIORITY[p].label} onClick={() => setDraft((d) => ({ ...d, priority: p }))} className={cx("num h-9 rounded-md text-xs font-semibold ring-1 transition-colors", draft.priority === p ? "bg-rail text-white ring-rail" : "bg-white text-ink ring-line-strong hover:bg-canvas")}>
                      P{p}
                    </button>
                  ))}
                </div>
                <Btn size="md" variant="ghost" onClick={() => setLogging(false)}>Cancel</Btn>
                <Btn size="md" variant="dark" disabled={!draft.caller.trim() || !draft.address.trim() || !draft.title.trim()} onClick={saveCall}>Add to queue</Btn>
              </div>
            </div>
          </Reveal>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-[minmax(0,1fr)_300px]">
        {/* Hazard-ranked queue */}
        <section className={cx(CARD, "overflow-hidden")} aria-label="Hazard-ranked queue">
          <div className="flex h-11 items-center justify-between gap-3 px-4 md:px-5">
            <h2 className="whitespace-nowrap text-sm font-semibold tracking-tight">Hazard-ranked queue</h2>
            <span className="num truncate text-xs text-faint">P1 first, then first come first served</span>
          </div>
          {([1, 2, 3] as StormPriority[]).map((p) => {
            const calls = queue.filter((c) => c.priority === p);
            if (!calls.length) return null;
            return (
              <div key={p} className="border-t border-line">
                <div className="flex items-center gap-2 bg-canvas/60 px-5 py-1.5">
                  <span className={cx("size-2 rounded-[2px]", STORM_PRIORITY[p].marker)} />
                  <Eyebrow className={p === 1 ? "!text-over" : p === 2 ? "!text-amber-ink" : undefined}>P{p} · {STORM_PRIORITY[p].label}</Eyebrow>
                  <span className="num ml-auto text-[11px] text-faint">{calls.length}</span>
                </div>
                <ul>
                  {calls.map((c) => {
                    const place = queue.indexOf(c) + 1;
                    const open = panel?.id === c.id ? panel.kind : null;
                    return (
                      <li key={c.id} className="border-t border-line/70 px-4 py-3 md:px-5" data-call={c.id}>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 md:flex-nowrap">
                          <span className="num w-7 shrink-0 text-[15px] font-semibold tracking-tight">#{place}</span>
                          <div className="min-w-0 flex-1 max-md:basis-[calc(100%-40px)]">
                            <p className="text-[13px] font-semibold leading-tight md:truncate">{c.title}<span className="font-normal text-muted"> · {c.address}</span></p>
                            <p className="num mt-1 truncate text-xs leading-tight text-muted">
                              {c.caller} · {c.phone} · called {c.called.toLowerCase()}
                              {c.etaSent && <span className="font-medium text-leaf" data-testid="eta-sent"> · ETA Sent</span>}
                            </p>
                          </div>
                          <Btn size="md" className="max-md:flex-1" aria-expanded={open === "eta"} onClick={() => toggle(c, "eta")}><MessageSquareText className="size-3.5" />Text ETA</Btn>
                          <Btn size="md" variant="dark" className="max-md:flex-1" aria-expanded={open === "dispatch"} onClick={() => toggle(c, "dispatch")}><Truck className="size-3.5" />Dispatch crew</Btn>
                        </div>
                        <AnimatePresence initial={false}>
                          {open === "eta" && (
                            <Reveal key="eta">
                              <TextForm
                                clientId={slug(c.caller)}
                                client={c.caller}
                                phone={c.phone}
                                template={etaTemplate(c, place)}
                                title="Storm ETA"
                                sendLabel="Send ETA"
                                onSend={(body) => {
                                  markEtaSent(c.id);
                                  addNote(slug(c.caller), body, "text", `Storm ETA · Priority #${place}`);
                                  toast(`ETA texted · ${c.caller} · #${place} in line`);
                                }}
                                onClose={() => setPanel(null)}
                                className="mt-3"
                              />
                            </Reveal>
                          )}
                          {open === "dispatch" && (
                            <Reveal key="dispatch">
                              <div className="mt-3 rounded-lg bg-canvas/70 p-3 ring-1 ring-rail/[0.06]" role="group" aria-label={`Dispatch a crew to ${c.address}`}>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="shrink-0 text-xs font-medium text-muted">Iron</span>
                                  {EQUIPMENT.map((e) => {
                                    const on = iron.includes(e.id);
                                    return (
                                      <button key={e.id} type="button" aria-pressed={on} onClick={() => setIron((s) => (on ? s.filter((x) => x !== e.id) : [...s, e.id]))} className={cx("h-7 whitespace-nowrap rounded-md px-2 text-xs font-medium ring-1 transition-colors", on ? "bg-rail text-white ring-rail" : "bg-white text-muted ring-line-strong hover:text-ink")}>
                                        {e.short}
                                      </button>
                                    );
                                  })}
                                  <span className="num ml-auto shrink-0 text-xs text-faint">est. {hrs(c.hours)} · {usd(c.price)}</span>
                                </div>
                                <div className="mt-2.5 grid grid-cols-2 gap-2">
                                  {CREW_IDS.map((crew) => {
                                    const note = ironNote(crew);
                                    return (
                                      <button key={crew} type="button" onClick={() => send(c, crew)} className="rounded-md bg-white px-3 py-2 text-left ring-1 ring-line-strong transition-colors hover:bg-rail hover:text-white hover:ring-rail [&:hover_.q]:text-sage">
                                        <span className="block text-[13px] font-semibold leading-tight">Send Crew {crew}</span>
                                        <span className={cx("q num mt-1 block truncate text-xs leading-tight", note ? "font-medium text-amber-ink" : "text-muted")}>
                                          {note ?? `${CREWS[crew].foreman.split(" ")[0]} · free at ${clockText(freeAt(crew))}`}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            </Reveal>
                          )}
                        </AnimatePresence>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {queue.length === 0 && <p className="border-t border-line px-5 py-8 text-center text-[13px] text-muted">Queue is clear. Every storm call has a crew.</p>}
          {sent.length > 0 && (
            <div className="border-t border-line" data-testid="storm-dispatched">
              <div className="bg-canvas/60 px-5 py-1.5"><Eyebrow>Dispatched today</Eyebrow></div>
              <ul>
                {sent.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 border-t border-line/70 px-4 py-2.5 md:px-5">
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-leaf text-white"><Check className="size-3" strokeWidth={3} /></span>
                    <p className="min-w-0 flex-1 truncate text-[13px]"><span className="font-medium">{c.title}</span><span className="text-muted"> · {c.address}</span></p>
                    <span className="num shrink-0 text-xs text-muted">Crew {c.dispatched!.crew} · {c.dispatched!.jobId}</span>
                    <Btn size="xs" variant="ghost" onClick={() => openJob(c.dispatched!.jobId)}>View</Btn>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Today's live board */}
        <section className={cx(CARD, "overflow-hidden")} aria-label="Today's active schedule">
          <div className="flex h-11 items-center justify-between gap-3 px-5">
            <h2 className="text-sm font-semibold tracking-tight">Today&apos;s board</h2>
            <span className="num text-xs text-faint">{TODAY.short} {TODAY.date}</span>
          </div>
          {CREW_IDS.map((crew) => {
            const mine = today.filter((j) => j.crew === crew);
            return (
              <div key={crew} className="border-t border-line px-3 py-2.5">
                <p className="flex items-center justify-between gap-2 px-2">
                  <CrewChip crew={crew} className="!font-semibold" />
                  <span className="num text-xs text-muted">free at {clockText(freeAt(crew))}</span>
                </p>
                <ul className="mt-1.5">
                  {mine.map((j) => (
                    <li key={j.id}>
                      <button onClick={() => openJob(j.id)} className="flex w-full items-baseline gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-canvas">
                        <span className="min-w-0 flex-1 truncate text-[13px]"><span className="font-semibold">{lastName(j.customer.name)}</span><span className="text-muted"> · {j.title}</span></span>
                        <span className={cx("num shrink-0 text-xs font-medium", j.storm ? "text-amber-ink" : j.status === "onsite" ? "text-leaf" : "text-muted")}>{j.storm ? "Storm" : j.status === "onsite" ? "On-site" : j.status === "complete" ? "Done" : "Queued"} · {hrs(j.hours)}</span>
                      </button>
                    </li>
                  ))}
                  {mine.length === 0 && <li className="px-2 py-1.5 text-[13px] text-muted">Nothing booked.</li>}
                </ul>
              </div>
            );
          })}
          <div className="border-t border-line px-5 py-2.5">
            <Eyebrow>Equipment today</Eyebrow>
            <ul className="num mt-1.5 space-y-1 text-xs">
              {EQUIPMENT.map((e) => {
                const shop = blocks.find((b) => b.equip === e.id && b.day === TODAY.dayIndex);
                const crews = [...new Set(live.filter((j) => j.equipment.includes(e.id)).map((j) => j.crew))];
                return (
                  <li key={e.id} className="flex items-baseline justify-between gap-3">
                    <span className="text-ink">{e.short}</span>
                    <span className={cx(shop || crews.length > 1 ? "font-medium text-over" : crews.length ? "text-muted" : "text-faint")}>{shop ? `In shop · ${shop.reason}` : crews.length ? `Crew ${crews.join(" + ")}` : "In the yard"}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
