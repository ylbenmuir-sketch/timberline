// One operational record per lead, quote, work order and invoice, plus the
// client directory built from them. Clients, Jobs & Billing, the drawers and
// the ⌘K search all read these same rows, so nothing can disagree.

import {
  ADDONS, BACKLOG_BEYOND, CLIENT_BOOK, COST_SPLIT, CREWS, CREW_DAY_VALUE, DAYS, EQUIPMENT, LEADS, PAST_INVOICES, TODAY, emailFor, ironCost, siteTagsFor, slug,
  type CrewId, type EquipId, type HazardTag, type Job, type Lead, type PinAction,
} from "./data";
import { leadWorkId } from "./hub";
import { DUMP_FEE, OVERHEAD_RATE, calcQuote, projectLead, type QuoteState } from "./quote";

export type Stage = "lead" | "quoted" | "scheduled" | "completed";
export type WorkFilter = "all" | "leads" | "quoted" | "scheduled" | "completed" | "unpaid";
export type PillTone = "neutral" | "good" | "warn" | "bad" | "info" | "orange";

export interface Econ {
  costs: { label: string; amount: number; note?: string }[];
  net: number;
  margin: number;
  /** True until real geofence hours exist. */
  projected: boolean;
}

export interface WorkItem {
  id: string;
  kind: "lead" | "quote" | "job" | "invoice";
  stage: Stage;
  pill: { label: string; tone: PillTone; live?: boolean };
  clientId: string;
  client: string;
  address: string;
  city: string;
  phone: string;
  tags: HazardTag[];
  scope: string;
  lines: { text: string; detail?: string; price?: number }[];
  crew: CrewId | null;
  /** Date half of the Crew & Date column. */
  when: string;
  /** Small second line under the date: lead source, quote status, invoice age. */
  note?: string;
  estHrs: number | null;
  actHrs: number | null;
  value: number;
  econ: Econ;
  payment: "paid" | "unpaid" | null;
  overdue: boolean;
  /** Work is finished and the invoice has not gone out. */
  toInvoice: boolean;
  equipment: EquipId[];
  activity: string;
  /** Higher = more recent. Drives "Last Activity" and default ordering. */
  rank: number;
  job?: Job;
  quote?: QuoteState;
  lead?: Lead;
}

// ── Economics ────────────────────────────────────────────────

const ironNames = (ids: EquipId[]) => ids.map((e) => EQUIPMENT.find((x) => x.id === e)!.short).join(", ");

/** Net on a work order, using the same cost model as the quote margin bar. */
export function jobNet(job: Job, hours = job.actualHrs ?? job.hours) {
  const labor = hours * CREWS[job.crew].rate;
  const iron = job.equipment.reduce((s, e) => s + ironCost(e, hours), 0);
  // Small prune jobs ride out in the chip truck; only real wood hauls pay a dump fee.
  const dump = job.price >= 2000 && job.tasks.some((t) => t.key === "wood" && t.action === "Haul") ? DUMP_FEE : 0;
  const sub = job.sub?.amount ?? 0;
  const overhead = job.price * OVERHEAD_RATE;
  const net = job.price - labor - iron - dump - sub - overhead;
  return { labor, iron, dump, sub, overhead, hours, net, margin: job.price > 0 ? net / job.price : 0 };
}

const OVERHEAD_NOTE = `${OVERHEAD_RATE * 100}% · WC, insurance, notes`;

function jobEcon(job: Job): Econ {
  const n = jobNet(job);
  return {
    costs: [
      { label: "Crew labor", amount: n.labor, note: `${n.hours}h × $${CREWS[job.crew].rate}` },
      { label: n.sub ? "Iron, dump & subs" : "Iron & dump", amount: n.iron + n.dump + n.sub, note: [ironNames(job.equipment) || "Hand tools", n.dump ? "dump fee" : "", job.sub?.label ?? ""].filter(Boolean).join(" · ") },
      { label: "Overhead", amount: n.overhead, note: OVERHEAD_NOTE },
    ],
    net: n.net,
    margin: n.margin,
    projected: job.status !== "complete",
  };
}

function quoteEcon(q: QuoteState, value?: number): { econ: Econ; total: number; hours: number; equipment: EquipId[] } {
  const m = calcQuote(q);
  const total = value ?? m.total;
  const overhead = total * OVERHEAD_RATE;
  const net = total - m.crewCost - m.equipmentCost - m.dumpFee - m.subCost - overhead;
  return {
    total,
    hours: m.hours,
    equipment: m.equipment.map((e) => e.id),
    econ: {
      costs: [
        { label: "Crew labor", amount: m.crewCost, note: `${m.hours}h × $${m.crewRate}` },
        { label: m.subCost ? "Iron, dump & subs" : "Iron & dump", amount: m.equipmentCost + m.dumpFee + m.subCost, note: [m.equipment.map((e) => e.name).join(", "), m.dumpFee ? "dump fee" : "", m.subCost ? "crane sub" : ""].filter(Boolean).join(" · ") },
        { label: "Overhead", amount: overhead, note: OVERHEAD_NOTE },
      ],
      net,
      margin: total > 0 ? net / total : 0,
      projected: true,
    },
  };
}

const COST_TOTAL = COST_SPLIT.reduce((s, c) => s + c.amount, 0);

// ── Builder ──────────────────────────────────────────────────

export interface WorkContext {
  jobs: Job[];
  quotes: QuoteState[];
  paidIds: string[];
  quotedLeadIds: string[];
  /** Invoices sent this session. */
  invoicedIds?: string[];
  /** Every lead on file, newest first. Defaults to the seeded ones. */
  leads?: Lead[];
}

const dayLabel = (d: number) => `${DAYS[d].short} ${DAYS[d].date}`;

export function buildWork({ jobs, quotes, paidIds, quotedLeadIds, invoicedIds = [], leads: allLeads = LEADS }: WorkContext): WorkItem[] {
  const leads: WorkItem[] = allLeads.filter((l) => !quotedLeadIds.includes(l.id)).map((l, i) => {
    const m = projectLead(l);
    const overhead = l.estValue * OVERHEAD_RATE;
    const net = l.estValue - m.crewCost - m.equipmentCost - m.dumpFee - overhead;
    return {
      id: leadWorkId(l.id),
      kind: "lead",
      stage: "lead",
      pill: { label: "New lead", tone: "orange" },
      clientId: slug(l.customer.name),
      client: l.customer.name,
      address: l.customer.address,
      city: l.customer.city,
      phone: l.customer.phone,
      tags: siteTagsFor(l.customer.name, l.propertyId),
      scope: l.pin.title,
      lines: [{ text: l.pin.title, detail: `“${l.request}”` }],
      crew: null,
      when: l.received,
      note: l.source,
      estHrs: m.hours,
      actHrs: null,
      value: l.estValue,
      econ: {
        costs: [
          { label: "Crew labor", amount: m.crewCost, note: `${m.hours}h × $${m.crewRate}` },
          { label: "Iron & dump", amount: m.equipmentCost + m.dumpFee, note: m.equipment.map((e) => e.name).join(", ") },
          { label: "Overhead", amount: overhead, note: OVERHEAD_NOTE },
        ],
        net,
        margin: net / l.estValue,
        projected: true,
      },
      payment: null,
      overdue: false,
      toInvoice: false,
      equipment: m.equipment.map((e) => e.id),
      activity: `Lead in · ${l.received.toLowerCase()}`,
      rank: l.received === "Just now" ? 120 - i : 96 - i * 2,
      lead: l,
    };
  });

  const quoted: WorkItem[] = quotes
    .filter((q) => !q.convertedJobId)
    .map((q, i) => {
      const { econ, total, hours, equipment } = quoteEcon(q);
      const [sentOn, sentNote] = (q.sent ?? "").split(" · ");
      const sentDay = Number(/Dec (\d+)/.exec(q.sent ?? "")?.[1] ?? 0);
      const addons = ADDONS.filter((a) => q.addons[a.key]).map((a) => ({ text: a.label, detail: a.hint, price: a.price }));
      return {
        id: q.id,
        kind: "quote",
        stage: "quoted",
        pill: q.approved ? { label: "Approved", tone: "good" } : q.sent ? { label: "Quoted", tone: "neutral" } : { label: "Draft", tone: "neutral" },
        clientId: slug(q.customer.name),
        client: q.customer.name,
        address: q.customer.address,
        city: q.customer.city,
        phone: q.customer.phone,
        tags: q.siteTags ?? siteTagsFor(q.customer.name, q.propertyId),
        scope: q.lines.length ? `${q.lines[0].desc}${q.lines.length > 1 ? ` + ${q.lines.length - 1} more` : ""}` : "Not scoped yet",
        lines: [...q.lines.map((l) => ({ text: l.desc, detail: l.detail, price: l.price })), ...addons],
        crew: null,
        when: q.approved ? `Approved${q.approvedOn ? ` ${q.approvedOn}` : ""}` : sentOn || (q.created ? `Logged ${q.created.toLowerCase()}` : "Draft"),
        note: q.approved ? "Needs a slot" : sentNote || q.leadSource || "Not sent yet",
        estHrs: hours,
        actHrs: null,
        value: total,
        econ,
        payment: null,
        overdue: false,
        toInvoice: false,
        equipment,
        activity: q.approved ? `Quote approved · ${q.approvedOn ?? "today"}` : q.created && q.sent ? "Quote sent · today" : q.created ? `Estimate logged · ${q.created.toLowerCase()}` : q.sent ? `Quote ${q.sent.split(" · ")[0].replace("Sent", "sent")}` : "Quote drafted",
        rank: q.approvedOn ? 84 + i : q.approved || q.created ? 110 + i : sentDay ? 70 + sentDay : 82,
        quote: q,
      };
    });

  const live: WorkItem[] = jobs.map((j) => {
    const done = j.status === "complete";
    const paid = paidIds.includes(j.id);
    const today = j.completedOn === "Today";
    // A job finished today waits for the office to send its invoice.
    const toInvoice = done && today && !paid && !invoicedIds.includes(j.id);
    return {
      id: j.id,
      kind: "job",
      stage: done ? "completed" : "scheduled",
      pill: done
        ? paid ? { label: "Paid", tone: "good" } : toInvoice ? { label: "To invoice", tone: "warn" } : today ? { label: "Invoiced", tone: "warn" } : { label: "Overdue", tone: "bad" }
        : j.status === "onsite" ? { label: "On site", tone: "good", live: true }
        : j.status === "enroute" ? { label: "En route", tone: "warn" }
        : { label: "Scheduled", tone: "info" },
      clientId: slug(j.customer.name),
      client: j.customer.name,
      address: j.customer.address,
      city: j.customer.city,
      phone: j.customer.phone,
      tags: j.siteTags ?? siteTagsFor(j.customer.name, j.propertyId),
      scope: j.title,
      lines: [...j.scope.map((s) => ({ text: s.text, detail: s.detail })), ...(j.addons ?? []).map((a) => ({ text: `Add-on: ${a.text}`, detail: `Change order ${a.id} · approved on site · +${a.hours}h quoted`, price: a.price }))],
      crew: j.crew,
      when: done ? (j.completedOn ?? "Done") : j.week === "current" ? dayLabel(j.day) : "—",
      note: done ? (paid ? "Paid" : toInvoice ? "Not billed yet" : today ? "Invoice sent today" : "Net 7 · 3 days over") : undefined,
      estHrs: j.hours,
      actHrs: done ? (j.actualHrs ?? j.hours) : null,
      value: j.price,
      econ: jobEcon(j),
      payment: done ? (paid ? "paid" : toInvoice ? null : "unpaid") : null,
      overdue: done && !paid && !today,
      toInvoice,
      equipment: j.equipment,
      activity: done
        ? `Completed · ${(j.completedOn ?? "").replace("Today", "today")}`
        : j.status === "scheduled" ? `Scheduled · ${dayLabel(j.day)}` : "Crew on-site · today",
      rank: done ? (today ? 104 : 60) : j.status !== "scheduled" ? 100 : j.fromQuote ? 108 : 89 - j.day,
      job: j,
    };
  });

  const past: WorkItem[] = PAST_INVOICES.map((p) => {
    const book = CLIENT_BOOK[p.customer];
    const paid = p.paid || paidIds.includes(p.id);
    const toInvoice = !!p.toInvoice && !paid && !invoicedIds.includes(p.id);
    const cost = p.total - p.gross;
    const overhead = p.total * OVERHEAD_RATE;
    const net = p.gross - overhead;
    return {
      id: p.id,
      kind: "invoice",
      stage: "completed",
      pill: paid ? { label: "Paid", tone: "good" } : toInvoice ? { label: "To invoice", tone: "warn" } : p.toInvoice ? { label: "Invoiced", tone: "warn" } : { label: "Overdue", tone: "bad" },
      clientId: slug(book.name),
      client: book.name,
      address: book.address,
      city: "Maryville, TN",
      phone: book.phone,
      tags: book.tags,
      scope: p.job,
      lines: [{ text: p.job }],
      crew: p.crew,
      when: p.completedOn,
      note: paid ? "Paid" : p.toInvoice && !toInvoice ? "Invoice sent today" : p.age,
      estHrs: p.quotedHrs,
      actHrs: p.actualHrs,
      value: p.total,
      econ: {
        costs: [
          { label: "Crew labor", amount: (cost * COST_SPLIT[0].amount) / COST_TOTAL, note: `${p.actualHrs}h on the clock` },
          { label: "Iron & dump", amount: (cost * (COST_SPLIT[1].amount + COST_SPLIT[2].amount)) / COST_TOTAL },
          { label: "Overhead", amount: overhead, note: OVERHEAD_NOTE },
        ],
        net,
        margin: net / p.total,
        projected: false,
      },
      payment: paid ? "paid" : toInvoice ? null : "unpaid",
      overdue: !paid && !p.toInvoice,
      toInvoice,
      equipment: [],
      activity: `Completed · ${p.completedOn}`,
      rank: p.completedOn === "Dec 3" ? 59 : 70,
    };
  });

  const order = (w: WorkItem) =>
    w.pill.live ? 0 : w.stage === "scheduled" ? 1 : w.stage === "lead" ? 2 : w.stage === "quoted" ? 3 : w.toInvoice || w.payment === "unpaid" ? 4 : 5;
  return [...live, ...leads, ...quoted, ...past].sort(
    (a, b) => order(a) - order(b) || (a.job && b.job && a.stage === "scheduled" ? a.job.day - b.job.day : 0) || b.rank - a.rank,
  );
}

export const matchesFilter = (w: WorkItem, f: WorkFilter) =>
  f === "all" ? true
  : f === "leads" ? w.stage === "lead"
  : f === "quoted" ? w.stage === "quoted"
  : f === "scheduled" ? w.stage === "scheduled"
  : f === "completed" ? w.stage === "completed"
  : w.payment === "unpaid";

export const unpaidWork = (work: WorkItem[]) => work.filter((w) => w.payment === "unpaid");
export const total = (work: WorkItem[]) => work.reduce((s, w) => s + w.value, 0);

export const searchWork = (w: WorkItem, q: string) =>
  `${w.id} ${w.client} ${w.address} ${w.phone} ${w.scope} ${w.pill.label}`.toLowerCase().includes(q);

// ── Clients ──────────────────────────────────────────────────

export interface Client {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  tags: HazardTag[];
  items: WorkItem[];
  /** Work orders and invoices (booked or billed), not leads or open quotes. */
  jobs: number;
  open: number;
  lifetime: number;
  balance: number;
  lastActivity: string;
  rank: number;
}

export function buildClients(work: WorkItem[]): Client[] {
  const map = new Map<string, Client>();
  for (const w of work) {
    let c = map.get(w.clientId);
    if (!c) {
      c = {
        id: w.clientId, name: w.client, address: w.address, city: w.city, phone: w.phone, email: emailFor(w.client),
        tags: w.tags, items: [], jobs: 0, open: 0, lifetime: 0, balance: 0, lastActivity: w.activity, rank: w.rank,
      };
      map.set(w.clientId, c);
    }
    c.items.push(w);
    const booked = w.kind === "job" || w.kind === "invoice";
    if (booked) {
      c.jobs += 1;
      c.lifetime += w.value;
    } else c.open += 1;
    if (w.payment === "unpaid") c.balance += w.value;
    if (w.rank > c.rank) {
      c.rank = w.rank;
      c.lastActivity = w.activity;
    }
  }
  const out = [...map.values()];
  out.forEach((c) => c.items.sort((a, b) => b.rank - a.rank));
  return out.sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name));
}

export const searchClient = (c: Client, q: string) =>
  `${c.name} ${c.address} ${c.phone} ${c.phone.replace(/\D/g, "")} ${c.email} ${c.tags.map((t) => t.label).join(" ")}`.toLowerCase().includes(q);

// ── Status / Next Up: the one line the office reads when the phone rings ──

export interface NextUp {
  item: WorkItem | null;
  label: string;
  tone: PillTone;
  live?: boolean;
  detail: string;
}

export function nextUp(c: Client): NextUp {
  const find = (f: (w: WorkItem) => boolean) => c.items.find(f);
  const live = find((w) => !!w.pill.live || w.job?.status === "enroute");
  if (live) return { item: live, label: live.pill.label, tone: live.pill.tone, live: live.pill.live, detail: `Crew ${live.crew} · today` };
  const booked = c.items.filter((w) => w.stage === "scheduled").sort((a, b) => (a.job?.day ?? 0) - (b.job?.day ?? 0))[0];
  if (booked) return { item: booked, label: "Scheduled", tone: "info", detail: `${booked.when} · Crew ${booked.crew}` };
  const bill = find((w) => w.toInvoice);
  if (bill) return { item: bill, label: "To invoice", tone: "warn", detail: `${bill.id} · send the invoice` };
  const owed = find((w) => w.payment === "unpaid");
  if (owed) return { item: owed, label: owed.overdue ? "Overdue" : "Invoiced", tone: owed.overdue ? "bad" : "warn", detail: owed.overdue ? "Call about the balance" : "Waiting on payment" };
  const yes = find((w) => !!w.quote?.approved);
  if (yes) return { item: yes, label: "Approved", tone: "good", detail: "Needs a slot" };
  const out = find((w) => w.stage === "quoted");
  if (out) return { item: out, label: out.pill.label, tone: "neutral", detail: out.quote?.sent ? (out.note ?? "Awaiting a yes") : "Finish and send the quote" };
  const lead = find((w) => w.stage === "lead");
  if (lead) return { item: lead, label: "New lead", tone: "orange", detail: "Walk the yard · quote" };
  return { item: null, label: "", tone: "neutral", detail: "No open work" };
}

// ── Backlog & open days ──────────────────────────────────────

const CREW_IDS: CrewId[] = ["A", "B"];

/** Sold work still to be done: the rest of this week's board plus what is booked beyond it. */
export function backlogOf(jobs: Job[]) {
  const open = jobs.filter((j) => j.week === "current" && j.status !== "complete");
  const days = Object.fromEntries(
    CREW_IDS.map((c) => [c, BACKLOG_BEYOND.days[c] + new Set(open.filter((j) => j.crew === c).map((j) => j.day)).size]),
  ) as Record<CrewId, number>;
  return { value: BACKLOG_BEYOND.value + open.reduce((s, j) => s + j.price, 0), days };
}

export interface OpenDay {
  crew: CrewId;
  day: number;
  gap: number;
}

/** Crew-days left this week with nothing on them, soonest first. */
export function openDays(jobs: Job[]): OpenDay[] {
  const board = jobs.filter((j) => j.week === "current");
  const out: OpenDay[] = [];
  for (let day = TODAY.dayIndex + 1; day < DAYS.length; day++)
    for (const crew of CREW_IDS) if (!board.some((j) => j.crew === crew && j.day === day)) out.push({ crew, day, gap: CREW_DAY_VALUE[crew] });
  return out;
}

/** Quotes out with a homeowner and not signed. */
export const unsignedQuotes = (work: WorkItem[]) => work.filter((w) => !!w.quote?.sent && !w.quote.approved);
/** Signed quotes waiting for a day on the board. */
export const readyToSchedule = (work: WorkItem[]) => work.filter((w) => !!w.quote?.approved);

/** The estimate pipeline: leads waiting on a quote plus every quote not yet signed. */
export const pipelineOf = (work: WorkItem[]) => work.filter((w) => w.stage === "lead" || (w.stage === "quoted" && !w.quote?.approved));

/** `$48.2k`: one decimal, never rounded up past what is really there. */
export const kUsd = (n: number) => `$${(Math.floor(n / 100) / 10).toFixed(1)}k`;

// ── Quick texts ──────────────────────────────────────────────

/** A ready-to-send SMS for where this piece of work stands. The office can edit before sending. */
export function smsTemplate(w: WorkItem | null, clientName: string): string {
  const org = /\b(HOA|LLC|Inc|Church|Association)\b/i.test(clientName);
  const first = clientName.split(/[\s&]+/)[0];
  const hi = org ? "Hi," : `Hi ${first},`;
  if (!w) return `${hi} Ridgeway Tree here — just checking in. Anything on the property you'd like us to look at this winter?`;
  const j = w.job;
  if (j && w.stage === "scheduled") {
    const lead = CREWS[j.crew].foreman.split(" ")[0];
    if (j.status === "onsite") return `${hi} Ridgeway Tree here — Crew ${j.crew} is on-site now at ${w.address}. ${lead} is running the job and will walk it with you before they pack up.`;
    if (j.status === "enroute") return `${hi} Ridgeway Tree here — Crew ${j.crew} is on the way to ${w.address}. ${lead} will knock before they start.`;
    return `${hi} Ridgeway Tree here — you're on the schedule for ${w.when}. Crew ${j.crew} arrives around 7:30 AM. Please keep the driveway clear for the trucks.`;
  }
  if (w.toInvoice) return `${hi} Ridgeway Tree here — the crew has wrapped up at ${w.address}. Your invoice for ${usdText(w.value)} is on its way. Thanks for the work!`;
  if (w.payment === "unpaid") return `${hi} friendly reminder your invoice ${w.id} for ${usdText(w.value)} is ready. You can pay by card from the link or mail a check. Thanks for choosing Ridgeway Tree!`;
  if (w.payment === "paid") return `${hi} thanks again for choosing Ridgeway Tree. If the crew did right by you, a quick Google review means a lot to a local outfit.`;
  if (w.quote?.approved) return `${hi} Ridgeway Tree here — thanks for signing off. We're locking in your day now and will text the date shortly.`;
  if (w.stage === "quoted") return `${hi} Ridgeway Tree here — checking in on the ${usdText(w.value)} quote we sent over. Happy to answer questions or hold a spot on the schedule.`;
  return `${hi} Ridgeway Tree here — thanks for reaching out about the ${w.scope.toLowerCase()}. Wade can walk the yard this week. What day works best?`;
}

const usdText = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

// ── Property tree inventory ──────────────────────────────────

export interface TreeRecord {
  key: string;
  n: number;
  label: string;
  action: PinAction;
  /** `Removed`, `Pruned`, `Protected`, or `To remove` / `To prune` while the work is still ahead. */
  work: string;
  date: string;
  done: boolean;
  workId: string;
  /** Pruned trees come due again three years on. */
  reprune?: string;
}

const pruneWork = (s: string) => /prun|deadwood|crown|raise|reduc|trim|clearance|hedge/i.test(s);
const REPRUNE_DUE = "Dec 2029";

/**
 * Every tree the company has touched or agreed to touch on a client's property, read off the pins
 * on their approved quotes and work orders. Nobody types this in.
 */
export function treeInventory(c: Client): TreeRecord[] {
  const out: TreeRecord[] = [];
  for (const w of c.items) {
    if (!w.job && !w.quote?.approved && w.kind !== "invoice") continue;
    const done = w.stage === "completed";
    const date = done ? w.when.replace("Today", TODAY.date) : w.job ? (w.job.status === "scheduled" ? `Scheduled ${w.when}` : "Crew on site today") : w.when;
    const yard = w.job?.yard ?? w.quote?.yard;
    const pins: { n: number; label: string; action: PinAction }[] = yard?.length
      ? yard.map((p) => ({ n: p.n, label: p.label, action: p.action }))
      : (w.job?.pins ?? w.quote?.pins ?? []).map((p) => ({ n: p.n, label: p.title, action: pruneWork(`${p.title} ${w.scope}`) ? "prune" : "remove" }));
    // Older invoices carry no pins: the job itself is the record.
    if (!pins.length) pins.push({ n: 1, label: w.scope, action: pruneWork(w.scope) ? "prune" : "remove" });
    for (const p of pins) {
      const work = p.action === "keep" ? "Protected" : p.action === "prune" ? (done ? "Pruned" : "To prune") : done ? "Removed" : "To remove";
      out.push({ key: `${w.id}-${p.n}`, n: p.n, label: p.label, action: p.action, work, date, done, workId: w.id, reprune: p.action === "prune" && done ? REPRUNE_DUE : undefined });
    }
  }
  return out;
}

// ── Bookkeeper export ────────────────────────────────────────

const csvCell = (v: string | number) => {
  const s = typeof v === "number" ? String(Math.round(v * 100) / 100) : v;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Finished and paid jobs as a flat file a bookkeeper can open: revenue, direct costs, overhead and real net per job. */
export function bookkeeperCsv(work: WorkItem[]): { csv: string; rows: number } {
  const done = work.filter((w) => w.stage === "completed");
  const head = ["Invoice", "Client", "Job", "Completed", "Status", "Crew", "Quoted hrs", "Actual hrs", "Revenue", "Crew labor", "Iron, dump & subs", "Direct costs", "Overhead", "Real net", "Net margin %"];
  const lines = done.map((w) => {
    const overhead = w.econ.costs.find((c) => c.label === "Overhead")?.amount ?? 0;
    const labor = w.econ.costs.find((c) => c.label === "Crew labor")?.amount ?? 0;
    const direct = w.econ.costs.reduce((s, c) => s + c.amount, 0) - overhead;
    return [
      w.id, w.client, w.scope, w.when.replace("Today", TODAY.date), w.payment === "paid" ? "Paid" : w.toInvoice ? "Not invoiced" : "Unpaid", w.crew ? `Crew ${w.crew}` : "",
      w.estHrs ?? "", w.actHrs ?? "", w.value, labor, direct - labor, direct, overhead, w.econ.net, Math.round(w.econ.margin * 1000) / 10,
    ].map(csvCell).join(",");
  });
  return { csv: [head.map(csvCell).join(","), ...lines].join("\r\n"), rows: done.length };
}
