"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { BellRing, ExternalLink, Mail, MessageSquareText, NotebookPen, Phone, Plus, ShieldCheck } from "lucide-react";
import { COMPANY, CREWS, PROPERTIES, hrs, pct, usd, type HazardTag, type Job } from "@/lib/data";
import { HUB_HOST, HUB_ORIGIN, hubPath } from "@/lib/hub";
import { crewPins } from "@/lib/crew";
import { NUDGE_CAP, useOnsiteMinutes, useOverruns, useStore, useWork } from "@/lib/store";
import { nextUp, smsTemplate, treeInventory, type PillTone, type WorkItem } from "@/lib/work";
import { PinBadge, PinInstruction, YardPlan } from "./YardPlan";
import { Avatar, Btn, DrawerHead, DrawerSection, EASE, Eyebrow, HazardPill, HazardIcon, Pill, cx, marginText } from "./ui";

export function LiveHours({ job }: { job: Job }) {
  const min = useOnsiteMinutes(job);
  return <>{(min / 60).toFixed(1)}h</>;
}

export function StagePill({ item }: { item: WorkItem }) {
  return <Pill tone={item.pill.tone} dot={item.pill.live}>{item.pill.label}</Pill>;
}

/** Drawer content fades in, so switching from a client to one of their jobs reads as one panel. */
function Body({ children }: { children: React.ReactNode }) {
  return (
    <motion.div className="flex min-h-0 flex-1 flex-col" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.22, ease: EASE }}>
      {children}
    </motion.div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <Eyebrow>{label}</Eyebrow>
      <div className="num mt-1 text-[13px] font-medium text-ink">{children}</div>
    </div>
  );
}

function HazardList({ tags }: { tags: WorkItem["tags"] }) {
  if (!tags.length) return <p className="text-[13px] text-muted">Open access · nothing flagged.</p>;
  return (
    <ul className="space-y-2">
      {tags.map((t) => (
        <li key={t.label} className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="shrink-0 md:w-[136px]"><HazardPill label={t.label} level={t.level} /></span>
          <span className="text-[13px] text-muted">{t.detail}</span>
        </li>
      ))}
    </ul>
  );
}

// ── Quick text ───────────────────────────────────────────────

/** Inline SMS composer: opens prefilled for where the work stands, logs the sent text to the client's timeline. */
export interface TextProps {
  clientId: string;
  client: string;
  phone: string;
  template: string;
  onClose: () => void;
  className?: string;
  /** Heading and button wording when this is something other than a plain text, e.g. a quote nudge. */
  title?: string;
  sendLabel?: string;
  /** Replaces the default log-and-toast when the text is sent. */
  onSend?: (body: string) => void;
}

function TextComposer({ open, ...form }: TextProps & { open: boolean }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: EASE }} className="shrink-0 overflow-hidden">
          <TextForm key={form.title ?? "text"} {...form} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function TextForm({ clientId, client, phone, template, onClose, className, title, sendLabel, onSend }: TextProps) {
  const { addNote, toast } = useStore();
  const [text, setText] = useState(template);
  const send = () => {
    const body = text.trim();
    if (!body) return;
    if (onSend) onSend(body);
    else {
      addNote(clientId, body, "text");
      toast(`Text sent · ${client}`);
    }
    onClose();
  };
  return (
    <div className={cx("rounded-lg bg-canvas/70 p-2.5 ring-1 ring-rail/[0.06]", className)}>
      <p className="num flex items-center gap-1.5 px-1.5 pb-1 text-[11px] font-medium text-muted">
        <MessageSquareText className="size-3 text-faint" />{title ?? "Text"} to {client} · {phone}
      </p>
      <textarea
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send();
          if (e.key === "Escape") {
            e.stopPropagation();
            e.currentTarget.blur();
            onClose();
          }
        }}
        rows={4}
        aria-label={`Text message to ${client}`}
        className="w-full resize-none rounded-lg bg-white px-2.5 py-2 text-[13px] leading-relaxed text-ink outline-none ring-1 ring-rail/[0.08] transition focus:ring-2 focus:ring-forest/40"
      />
      <div className="mt-1.5 flex items-center justify-between gap-1.5">
        <span className="num px-1.5 text-[11px] text-faint">{text.length} characters · sends from 865-555-0100</span>
        <span className="flex gap-1.5">
          <Btn size="xs" variant="ghost" onClick={onClose}>Cancel</Btn>
          <Btn size="xs" variant="dark" disabled={!text.trim()} onClick={send}>{sendLabel ?? "Send text"}</Btn>
        </span>
      </div>
    </div>
  );
}

// ── Job detail ───────────────────────────────────────────────

/** Pruning comes back around: these jobs get a repeat reminder three years out. */
const isPruneWork = (scope: string) => /prun|deadwood|crown|trim|clearance/i.test(scope);

const usdPlain = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/** The follow-up on an unsigned quote. The office can edit it before it goes. */
export function nudgeTemplate(w: WorkItem): string {
  const org = /\b(HOA|LLC|Inc|Church|Association)\b/i.test(w.client);
  const hi = org ? "Hi" : `Hi ${w.client.split(/[\s&]+/)[0]}`;
  return `${hi}, checking in on your ${COMPANY.name} estimate (${usdPlain(w.value)}) — you can review or approve anytime here: ${HUB_ORIGIN}${hubPath(w.id)}`;
}

const COST_FILL = ["bg-forest", "bg-bark", "bg-line-strong"];

export function JobDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const { drawer, openClient, openJob, go, markPaid, sendReminder, sendInvoice, remindedIds, approveQuote, scheduleQuote, estimateFromLead, finishJob, toast, addNote, nudges, sendNudge, pruneReminderOff, togglePruneReminder, crewField } = useStore();
  const { work } = useWork();
  const overrun = useOverruns().find((o) => o.job.id === id);
  /** One composer at a time: a plain text, or a quote nudge when the drawer was opened from a Nudge button. */
  const [panel, setPanel] = useState<"text" | "nudge" | null>(drawer?.type === "job" && drawer.nudge ? "nudge" : null);
  const w = work.find((x) => x.id === id);
  if (!w) return null;

  const yard = w.job?.yard ?? w.quote?.yard;
  /** What the crew has logged against this work order from the field app. */
  const field = w.job ? crewField[w.job.id] : undefined;
  const fieldTrees = w.job ? crewPins(w.job).filter((p) => p.action !== "keep").length : 0;
  const unsigned = !!w.quote?.sent && !w.quote.approved;
  const nudged = nudges[w.id] ?? 0;
  const capped = nudged >= NUDGE_CAP;
  const pruneDone = w.stage === "completed" && isPruneWork(w.scope);
  const reminderOn = !pruneReminderOff.includes(w.id);
  const first = /\b(HOA|LLC|Inc|Church|Association)\b/i.test(w.client) ? "the client" : w.client.split(/[\s&]+/)[0];

  const e = w.econ;
  const reminded = remindedIds.includes(w.id);
  const kindLabel = w.kind === "lead" ? "Lead" : w.kind === "quote" ? "Estimate" : w.kind === "invoice" ? "Invoice" : "Work order";

  const schedule = () => {
    const job = scheduleQuote(w.id);
    if (!job) return;
    toast(`${job.id} scheduled · Crew ${job.crew}, ${["Mon", "Tue", "Wed", "Thu", "Fri"][job.day]}`);
    openJob(job.id);
  };

  return (
    <Body>
      <DrawerHead
        onClose={onClose}
        eyebrow={<><span className="num">{kindLabel} · {w.id}</span><StagePill item={w} /></>}
        title={w.scope}
        sub={
          <>
            <button onClick={() => openClient(w.clientId)} className="font-medium text-ink underline decoration-line-strong underline-offset-4 transition hover:decoration-ink">{w.client}</button>
            <span className="text-faint"> · </span>{w.address}
          </>
        }
      />

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto pb-2">
        <section className="mx-4 grid grid-cols-2 gap-x-4 gap-y-4 rounded-lg bg-canvas/70 px-4 py-3.5 ring-1 ring-rail/[0.04] sm:grid-cols-3 md:mx-6">
          <Fact label="Value">{usd(w.value)}</Fact>
          <Fact label="Crew">{w.crew ? `Crew ${w.crew} · ${CREWS[w.crew].foreman.split(" ")[0]}` : "Unassigned"}</Fact>
          <Fact label={w.stage === "lead" ? "Received" : w.stage === "quoted" ? "Status" : "Date"}>{w.when}</Fact>
          <Fact label="Hours est / act">
            {w.estHrs === null ? "—" : hrs(w.estHrs)} / {w.actHrs !== null ? hrs(w.actHrs) : w.job?.status === "onsite" ? <span className="text-leaf"><LiveHours job={w.job} /></span> : "—"}
          </Fact>
          <Fact label="Phone">{w.phone}</Fact>
          <Fact label={w.payment ? "Invoice" : "Note"}>{w.note ?? "—"}{reminded && w.payment === "unpaid" ? " · reminded" : ""}</Fact>
        </section>

        <div className="mx-4 mt-3 flex items-center justify-between gap-3 rounded-lg px-4 py-2.5 ring-1 ring-line md:mx-6" data-testid="client-link">
          <p className="min-w-0 text-[13px] leading-tight">
            <span className="block font-medium">Homeowner client link</span>
            <span className="num block truncate text-xs text-muted">{HUB_HOST}{hubPath(w.id)} · no login</span>
          </p>
          <Link href={hubPath(w.id)} className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-3 text-[13px] font-medium text-ink ring-1 ring-line-strong transition duration-150 hover:bg-canvas active:scale-[0.97]">
            <ExternalLink className="size-3.5" />Open Client Link
          </Link>
        </div>

        <DrawerSection title="Scope">
          <ul className="divide-y divide-line/70 rounded-lg ring-1 ring-rail/[0.07]">
            {w.lines.map((l, i) => (
              <li key={i} className="flex items-start justify-between gap-4 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium">{l.text}</p>
                  {l.detail && <p className="mt-0.5 text-xs leading-relaxed text-muted">{l.detail}</p>}
                </div>
                {l.price !== undefined && <span className="num shrink-0 text-[13px]">{l.price ? usd(l.price) : "Included"}</span>}
              </li>
            ))}
            <li className="flex items-center justify-between gap-4 rounded-b-xl bg-canvas/70 px-3.5 py-2.5 text-[13px] font-semibold">
              <span>{w.stage === "lead" ? "Estimated value" : "Total"}</span>
              <span className="num">{usd(w.value)}</span>
            </li>
          </ul>
        </DrawerSection>

        {yard && yard.length > 0 && (
          <DrawerSection title="Work order · yard pins" right={<span className="num text-[11px] text-faint">{yard.length} {yard.length === 1 ? "pin" : "pins"} · from the quote</span>}>
            <div className="overflow-hidden rounded-lg border border-line" data-testid="work-order-pins">
              <YardPlan property={PROPERTIES[w.job?.propertyId ?? w.quote?.propertyId ?? "p2"]} pins={yard.map((p) => ({ ...p, key: p.n }))} label={`Yard map for the crew, ${w.address}`} />
              <ul className="divide-y divide-line/70 border-t border-line">
                {yard.map((p) => (
                  <li key={p.n} className="flex items-start gap-2.5 px-3.5 py-2.5">
                    <PinBadge n={p.n} action={p.action} className="mt-px" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">{p.label}</p>
                      {p.line && <p className="truncate text-xs text-muted">{p.line}</p>}
                    </div>
                    <PinInstruction action={p.action} wood={p.wood} className="text-xs" />
                  </li>
                ))}
              </ul>
            </div>
          </DrawerSection>
        )}

        <DrawerSection title="Site access">
          <HazardList tags={w.tags} />
        </DrawerSection>

        {(field || overrun) && (
          <DrawerSection title="Field updates" right={<span className="num text-[11px] text-faint">From the crew app · Crew {w.crew}</span>}>
            <ul className="divide-y divide-line/70 rounded-lg ring-1 ring-rail/[0.07]" data-testid="field-updates">
              {overrun && (
                <li className="num flex items-center gap-2.5 bg-danger-tint px-3.5 py-2.5 text-[13px] font-semibold text-over" data-testid="drawer-overrun">
                  <span className="size-2 shrink-0 rounded-[2px] bg-conflict" />
                  Overrun flag · {overrun.hours.toFixed(1)}h of {hrs(overrun.job.hours)} quoted · {Math.round(overrun.ratio * 100)}%
                </li>
              )}
              {field?.tailgateAt && (
                <li className="px-3.5 py-2.5" data-testid="drawer-tailgate">
                  <p className="num flex items-center gap-2 text-[13px] font-semibold text-forest"><ShieldCheck className="size-4 shrink-0" />Tailgate Cleared · {field.tailgateAt}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{(field.tailgateItems ?? []).join(" · ")}</p>
                </li>
              )}
              {field?.omw && <li className="num px-3.5 py-2.5 text-[13px]"><span className="font-medium">On My Way texted</span><span className="text-muted"> · arrival window and client link sent to {w.client.split(/[\s&]+/)[0]}</span></li>}
              {field && field.pinsDone.length > 0 && <li className="num px-3.5 py-2.5 text-[13px]"><span className="font-medium">{field.pinsDone.length} of {fieldTrees} trees done</span><span className="text-muted"> · pins {[...field.pinsDone].sort((a, b) => a - b).join(", ")}</span></li>}
              {field?.afterPhoto && (
                <li className="flex items-center gap-3 px-3.5 py-2.5 text-[13px]">
                  {field.afterPhoto.startsWith("data:") && <span role="img" aria-label="After photo" className="h-10 w-14 shrink-0 rounded-md border border-line bg-cover bg-center" style={{ backgroundImage: `url(${field.afterPhoto})` }} />}
                  <span className="num min-w-0"><span className="font-medium">After photo attached</span><span className="text-muted"> · finished {field.finishedAt}</span></span>
                </li>
              )}
            </ul>
          </DrawerSection>
        )}

        <DrawerSection title="Margin" right={<span className="text-[11px] text-faint">{e.projected ? "Projected · after overhead" : "Actual hours · after overhead"}</span>}>
          <div className="flex items-baseline justify-between">
            <p className="num text-[22px] font-semibold leading-none tracking-tight">{usd(e.net)} <span className="text-[13px] font-medium text-muted">net</span></p>
            <p className={cx("num text-sm font-semibold", marginText(e.margin))}>{pct(e.margin)}</p>
          </div>
          <div className="mt-3 flex h-2 gap-[3px]" aria-hidden>
            {e.costs.map((c, i) => (
              <motion.span key={c.label} className={cx("h-full min-w-1 basis-0 rounded-full", COST_FILL[i % COST_FILL.length])} initial={{ flexGrow: 0 }} animate={{ flexGrow: Math.max(1, c.amount) }} transition={{ duration: 0.5, ease: EASE, delay: 0.1 + i * 0.05 }} />
            ))}
            <motion.span className="h-full min-w-1 basis-0 rounded-full bg-mint" initial={{ flexGrow: 0 }} animate={{ flexGrow: Math.max(1, e.net) }} transition={{ duration: 0.5, ease: EASE, delay: 0.25 }} />
          </div>
          <dl className="num mt-3 space-y-1.5 text-[13px]">
            {e.costs.map((c, i) => (
              <div key={c.label} className="flex items-baseline justify-between gap-4">
                <dt className="flex min-w-0 items-baseline gap-2 text-muted">
                  <span className={cx("size-2 shrink-0 translate-y-[-1px] rounded-full", COST_FILL[i % COST_FILL.length])} />
                  {c.label}
                  {c.note && <span className="truncate text-xs text-faint">{c.note}</span>}
                </dt>
                <dd className="shrink-0 text-muted">−{usd(c.amount)}</dd>
              </div>
            ))}
          </dl>
        </DrawerSection>
      </div>

      <TextComposer
        open={panel !== null}
        clientId={w.clientId}
        client={w.client}
        phone={w.phone}
        template={panel === "nudge" ? nudgeTemplate(w) : smsTemplate(w, w.client)}
        title={panel === "nudge" ? `Nudge ${Math.min(nudged + 1, NUDGE_CAP)} of ${NUDGE_CAP}` : undefined}
        sendLabel={panel === "nudge" ? "Send Nudge" : undefined}
        onSend={
          panel === "nudge"
            ? (body) => {
                const n = sendNudge(w.id);
                if (!n) return;
                addNote(w.clientId, body, "text", `Quote nudge ${n}/${NUDGE_CAP}`);
                toast(`Nudge ${n}/${NUDGE_CAP} sent · ${w.client}`);
              }
            : undefined
        }
        onClose={() => setPanel(null)}
        className="mx-6 my-3"
      />

      {unsigned && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line/80 px-6 py-2.5">
          <p className="min-w-0 truncate text-[13px]">
            <span className="font-medium">Quote follow-up</span>
            <span className="num text-muted"> · {capped ? "both nudges used" : `${w.when}, not signed`}</span>
          </p>
          <span className="flex shrink-0 items-center gap-2.5">
            <span className="num text-xs text-faint" data-testid="nudge-count">{capped ? `${NUDGE_CAP}/${NUDGE_CAP} max` : `${nudged}/${NUDGE_CAP} sent`}</span>
            <Btn size="xs" disabled={capped} aria-expanded={panel === "nudge"} onClick={() => setPanel((p) => (p === "nudge" ? null : "nudge"))}><BellRing className="size-3.5" />Nudge</Btn>
          </span>
        </div>
      )}
      {pruneDone && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line/80 px-6 py-2.5">
          <p className="min-w-0 truncate text-[13px]">
            <span className={cx("font-medium", !reminderOn && "text-muted")}>{reminderOn ? "3-yr prune reminder scheduled" : "3-yr prune reminder off"}</span>
            <span className="num text-muted"> · {reminderOn ? `texts ${first} in Dec 2029` : "no repeat reminder"}</span>
          </p>
          <button
            type="button"
            role="switch"
            aria-checked={reminderOn}
            aria-label="3-year prune reminder"
            onClick={() => { togglePruneReminder(w.id); toast(reminderOn ? `3-yr prune reminder off · ${w.client}` : `3-yr prune reminder scheduled · ${w.client}`, reminderOn ? "info" : "ok"); }}
            className={cx("relative h-5 w-9 shrink-0 rounded-full transition-colors", reminderOn ? "bg-forest" : "bg-line-strong")}
          >
            <span className={cx("absolute left-0.5 top-0.5 size-4 rounded-full bg-white transition-transform", reminderOn && "translate-x-4")} />
          </button>
        </div>
      )}

      <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line/80 bg-white px-4 py-3 md:px-6 md:py-3.5">
        <Btn size="md" variant="ghost" className="-ml-2 mr-auto" aria-expanded={panel === "text"} onClick={() => setPanel((p) => (p === "text" ? null : "text"))}><MessageSquareText className="size-3.5" />Text client</Btn>
        {w.lead && (
          <Btn variant="primary" size="md" onClick={() => { const q = estimateFromLead(w.lead!); toast(`Estimate ${q} created · ${w.client}`); openJob(q); }}>Create estimate</Btn>
        )}
        {w.quote && (
          <>
            <Btn size="md" onClick={schedule}>Mark scheduled</Btn>
            {!w.quote.approved && <Btn variant="primary" size="md" onClick={() => { approveQuote(w.id); toast(`${w.id} approved · ${w.client}`); }}>Approve quote</Btn>}
          </>
        )}
        {w.job && w.stage === "scheduled" && (
          <>
            <Btn size="md" onClick={() => go("schedule")}>View on schedule</Btn>
            {w.job.status === "onsite" && <Btn variant="primary" size="md" onClick={() => { finishJob(w.id); toast(`${w.id} complete · ready to invoice`); }}>Mark complete</Btn>}
          </>
        )}
        {w.toInvoice && <Btn variant="primary" size="md" onClick={() => { sendInvoice(w.id); toast(`Invoice ${w.id} sent · ${w.client}`); }}>Send invoice</Btn>}
        {w.payment === "unpaid" && (
          <>
            <Btn size="md" disabled={reminded} onClick={() => { sendReminder(w.id); toast(`Reminder texted · ${w.client}`); }}>{reminded ? "Reminder sent" : "Send reminder"}</Btn>
            <Btn variant="primary" size="md" onClick={() => { markPaid(w.id); toast(`${w.id} paid · ${usd(w.value)}`); }}>Mark paid</Btn>
          </>
        )}
        {w.payment === "paid" && <p className="text-[13px] font-medium text-leaf">Paid in full</p>}
      </footer>
    </Body>
  );
}

// ── Client & property ────────────────────────────────────────

const SPECS: { key: HazardTag["key"]; label: string; none: string }[] = [
  { key: "gate", label: "Gate", none: "Open access" },
  { key: "power", label: "Power", none: "Clear" },
  { key: "septic", label: "Septic", none: "None on file" },
  { key: "drop", label: "Drop zone", none: "Confirm on site" },
  { key: "pool", label: "Pool / fence", none: "None" },
];

const SPEC_TONE = { danger: "text-over", warn: "text-amber-ink", info: "text-ink" } as const;
const DOT: Record<PillTone, string> = { good: "bg-leaf", warn: "bg-gold", bad: "bg-conflict", neutral: "bg-line-strong", info: "bg-sky", orange: "bg-orange" };

export function ClientDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const { openJob, openEstimate, markPaid, notes, addNote, toast, pruneReminderOff } = useStore();
  const { clients } = useWork();
  const [panel, setPanel] = useState<"note" | "text" | null>(null);
  const composing = panel === "note";
  const setComposing = (open: boolean) => setPanel(open ? "note" : null);
  const [draft, setDraft] = useState("");
  const c = clients.find((x) => x.id === id);
  if (!c) return null;
  const logged = notes[c.id] ?? [];
  const trees = treeInventory(c);

  const saveNote = () => {
    const text = draft.trim();
    if (!text) return;
    addNote(c.id, text);
    setDraft("");
    setComposing(false);
    toast(`Note logged · ${c.name}`);
  };

  return (
    <Body>
      <DrawerHead
        onClose={onClose}
        lead={<Avatar name={c.name} size="lg" />}
        eyebrow="Client"
        title={c.name}
        sub={
          <>
            {c.address} · {c.city}
            <span className="num mt-1 flex items-center gap-1.5 whitespace-nowrap font-medium text-ink"><Phone className="size-3.5 text-faint" />{c.phone}</span>
          </>
        }
      />

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto pb-3">
        <div className="flex flex-wrap items-center gap-2 px-6">
          <Btn size="md" variant="dark" aria-expanded={panel === "text"} onClick={() => setPanel((p) => (p === "text" ? null : "text"))}><MessageSquareText className="size-3.5" />Text client</Btn>
          <Btn size="md" aria-expanded={composing} onClick={() => setComposing(!composing)}><NotebookPen className="size-3.5" />Log note</Btn>
          <Btn size="md" onClick={() => openEstimate({ client: c.name, address: c.address, phone: c.phone })}><Plus className="size-3.5" strokeWidth={2.25} />New estimate</Btn>
        </div>

        <TextComposer open={panel === "text"} clientId={c.id} client={c.name} phone={c.phone} template={smsTemplate(nextUp(c).item ?? c.items[0] ?? null, c.name)} onClose={() => setPanel(null)} className="mx-6 mt-3" />

        <AnimatePresence initial={false}>
          {composing && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: EASE }} className="overflow-hidden">
              <div className="mx-6 mt-3 rounded-lg bg-canvas/70 p-2.5 ring-1 ring-rail/[0.06]">
                <textarea
                  autoFocus
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) saveNote();
                    if (e.key === "Escape") {
                      e.stopPropagation();
                      e.currentTarget.blur();
                      setComposing(false);
                    }
                  }}
                  rows={2}
                  placeholder="Called about the back fence line…"
                  aria-label="Note"
                  className="w-full resize-none bg-transparent px-1.5 py-1 text-[13px] leading-relaxed text-ink outline-none placeholder:text-faint"
                />
                <div className="flex justify-end gap-1.5">
                  <Btn size="xs" variant="ghost" onClick={() => setComposing(false)}>Cancel</Btn>
                  <Btn size="xs" variant="dark" disabled={!draft.trim()} onClick={saveNote}>Save note</Btn>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <section className="mx-6 mt-4 grid grid-cols-3 gap-2">
          {[
            { l: "Lifetime", v: c.lifetime ? usd(c.lifetime) : "—" },
            { l: "Jobs", v: `${c.jobs}${c.open ? ` +${c.open} open` : ""}` },
            { l: "Balance", v: usd(c.balance), bad: c.balance > 0 },
          ].map((k) => (
            <div key={k.l} className="rounded-lg bg-canvas/70 px-3.5 py-3 ring-1 ring-rail/[0.04]">
              <Eyebrow>{k.l}</Eyebrow>
              <p className={cx("num mt-1 whitespace-nowrap text-lg font-semibold leading-tight tracking-tight", k.bad && "text-over")}>{k.v}</p>
            </div>
          ))}
        </section>

        <DrawerSection title="Property summary" right={<span className="flex items-center gap-1.5 text-xs text-muted"><Mail className="size-3 text-faint" />{c.email}</span>}>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-line/80 ring-1 ring-rail/[0.07]">
            {SPECS.filter((s) => s.key !== "pool" || c.tags.some((t) => t.key === "pool")).map((s) => {
              const tag = c.tags.find((t) => t.key === s.key);
              return (
                <div key={s.key} className={cx("flex items-start gap-2.5 bg-white px-3.5 py-3", s.key === "pool" && "col-span-2")}>
                  <span className={cx("mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg", tag?.level === "danger" ? "bg-danger-tint text-over" : tag?.level === "warn" ? "bg-warn-tint text-amber-ink" : "bg-warm text-muted")}>
                    <HazardIcon label={s.key === "drop" ? "zone" : s.key} className="size-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-[0.07em] text-faint">{s.label}</p>
                    <p className={cx("num text-[13px] font-semibold leading-snug", tag ? SPEC_TONE[tag.level] : "text-muted")}>{tag ? (s.key === "drop" || s.key === "pool" ? tag.detail.split(" · ")[0] : tag.label) : s.none}</p>
                    {tag && <p className="num text-xs leading-snug text-muted">{s.key === "drop" || s.key === "pool" ? (tag.detail.split(" · ")[1] ?? "Chip truck") : tag.detail}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </DrawerSection>

        <DrawerSection title="Property Tree Inventory" right={<span className="num text-[11px] text-faint">{trees.length ? `${trees.length} ${trees.length === 1 ? "tree" : "trees"} · filled from approved quotes` : "Fills itself from approved quotes"}</span>}>
          {trees.length === 0 ? (
            <p className="rounded-lg bg-canvas/70 px-3.5 py-3 text-[13px] leading-relaxed text-muted ring-1 ring-rail/[0.04]">No trees on file yet. The pins on this client&apos;s first approved quote land here on their own.</p>
          ) : (
            <ul className="divide-y divide-line/70 rounded-lg ring-1 ring-rail/[0.07]" data-testid="tree-inventory">
              {trees.map((t) => {
                const reminder = t.reprune && !pruneReminderOff.includes(t.workId);
                return (
                  <li key={t.key} className="flex flex-wrap items-center gap-2.5 px-3.5 py-2.5">
                    <PinBadge n={t.n} action={t.action} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium leading-tight">{t.label}</p>
                      <p className="num mt-1 flex items-center gap-1.5 text-xs leading-tight text-muted">
                        <span className="shrink-0 font-semibold" style={{ color: t.action === "keep" ? "#B42318" : t.action === "prune" ? "#146C43" : "#B45309" }}>{t.work}</span>
                        <span className="min-w-0 truncate">· {t.date}</span>
                        {t.reprune && <span className={cx("shrink-0 rounded-[4px] px-1.5 py-px text-[11px] font-medium", reminder ? "bg-forest/10 text-forest" : "bg-pill/70 text-faint")} data-testid="reprune-badge">{reminder ? `Re-prune due ${t.reprune}` : "Reminder off"}</span>}
                      </p>
                    </div>
                    {t.action !== "remove" && (
                      <Btn size="xs" onClick={() => openEstimate({ client: c.name, address: c.address, phone: c.phone, line: { desc: `${t.action === "keep" ? "Prune" : "Re-prune"} ${t.label}`, hours: 2.5, price: 950 } })}>Re-quote this tree</Btn>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </DrawerSection>

        <DrawerSection title="Activity" right={<span className="num text-[11px] text-faint">{c.items.length + logged.length} {c.items.length + logged.length === 1 ? "event" : "events"}</span>}>
          <ol className="relative">
            <span className="absolute bottom-3 left-[5px] top-3 w-px bg-line" aria-hidden />
            <AnimatePresence initial={false}>
              {logged.map((n) => (
                <motion.li key={`note-${n.id}`} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} transition={{ duration: 0.24, ease: EASE }} className="relative overflow-hidden pl-6">
                  <span className={cx("absolute left-0 top-[13px] size-[11px] rounded-full ring-[3px] ring-white", n.kind === "text" ? "bg-forest" : n.kind === "reply" ? "bg-bark" : "bg-orange")} />
                  <div className="py-1.5">
                    <p className="flex items-center gap-1 text-xs text-faint">
                      {n.kind === "text" ? <><MessageSquareText className="size-3" />{n.label ?? "Text sent"} · just now</> : n.kind === "reply" ? <><MessageSquareText className="size-3" />Client reply · from their link · just now</> : `${n.label ?? "Note"} · just now`}
                    </p>
                    <p className={cx("text-[13px] leading-snug", n.kind !== "note" && "mt-1 rounded-lg rounded-tl-sm px-3 py-2 ring-1", n.kind === "text" && "bg-canvas ring-rail/[0.05]", n.kind === "reply" && "bg-white ring-line-strong")}>{n.text}</p>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
            {c.items.map((w) => (
              <li key={w.id} className="relative flex items-center gap-2 pl-6">
                <span className={cx("absolute left-0 top-[15px] size-[11px] rounded-full ring-[3px] ring-white", DOT[w.pill.tone])} />
                <button onClick={() => openJob(w.id)} className="-ml-2 min-w-0 flex-1 rounded-lg px-2 py-1.5 text-left transition-colors duration-150 hover:bg-canvas">
                  <p className="num truncate text-xs text-faint">{w.activity}</p>
                  <p className="truncate text-[13px] font-medium leading-snug">{w.scope}</p>
                  <p className="num text-xs text-muted">{w.id} · {usd(w.value)}</p>
                </button>
                {w.payment === "unpaid" ? (
                  <Btn size="xs" onClick={() => { markPaid(w.id); toast(`${w.id} paid · ${usd(w.value)}`); }}>Mark paid</Btn>
                ) : (
                  <StagePill item={w} />
                )}
              </li>
            ))}
          </ol>
        </DrawerSection>
      </div>
    </Body>
  );
}
