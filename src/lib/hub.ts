// The homeowner's side of a piece of work: one link (`/c/<id>`) that follows the job from
// proposal to review. Everything here is client-safe by construction: a HubData carries
// prices and dates, never crew hours, costs or margin.

import {
  ADDONS, CLIENT_BOOK, COMPANY, CREWS, DAYS, PAST_INVOICES, TODAY, mkCustomer, slug,
  type CrewId, type Job, type Lead, type LineItem, type PhotoKind, type PinAction, type PinWood,
} from "./data";
import { calcQuote, quoteFromLead, type QuoteState } from "./quote";

export type HubStage = "proposal" | "scheduled" | "enroute" | "invoice" | "review";

export const HUB_STAGES: { key: HubStage; label: string }[] = [
  { key: "proposal", label: "Proposal" },
  { key: "scheduled", label: "Scheduled" },
  { key: "enroute", label: "On My Way" },
  { key: "invoice", label: "Invoice" },
  { key: "review", label: "Review" },
];

export interface HubOffer {
  label: string;
  price: number;
  hint?: string;
}

/** What the homeowner has done on their link so far. */
export interface HubState {
  signedBy?: string;
  /** Add-ons ticked when they signed. */
  addons?: HubOffer[];
  replies?: string[];
  paid?: boolean;
  rating?: number;
  posted?: boolean;
  /** How they chose to pay when they signed. */
  plan?: "full" | "finance";
}

export interface HubLine {
  text: string;
  detail?: string;
  /** null when the work order has no price for the line on its own. */
  price: number | null;
}

export interface HubPin {
  n: number;
  x: number;
  y: number;
  label: string;
  action: PinAction;
  wood?: PinWood;
}

export interface HubData {
  /** Where this link's HubState is kept. Stable as a lead becomes a quote and then a job. */
  key: string;
  clientId: string;
  client: string;
  first: string;
  address: string;
  city: string;
  title: string;
  lines: HubLine[];
  total: number;
  tiers?: { name: string; scope: string; price: number; selected: boolean }[];
  offers: HubOffer[];
  pins: HubPin[];
  propertyId: string | null;
  crew: CrewId;
  date: string;
  /** False until the work is on the board; the date shown is then only a sample. */
  dateConfirmed: boolean;
  natural: HubStage;
  onsite: boolean;
  /** Approved, scheduled or already done. */
  sold: boolean;
  paid: boolean;
  /** The work order or invoice a payment is recorded against, once there is one. */
  payId: string | null;
  quoteId?: string;
  jobId?: string;
  lead?: Lead;
  completedOn?: string;
  photo: PhotoKind;
  /** The crew's real after photo, when one was taken in the field app. */
  afterPhotoUrl?: string;
  state: HubState;
}

export interface HubContext {
  jobs: Job[];
  quotes: QuoteState[];
  leads: Lead[];
  paidIds: string[];
  hub: Record<string, HubState>;
  crewField?: Record<string, { afterPhoto?: string }>;
}

export const leadWorkId = (leadId: string) => leadId.replace("lead-", "LD-10");
/** The path a homeowner is texted. */
export const hubPath = (id: string) => `/c/${id.toLowerCase()}`;
/** The short link domain shown in texts and previews. Links in the app itself are relative. */
export const HUB_HOST = "arborfleet.app";
export const HUB_ORIGIN = `https://${HUB_HOST}`;

const isOrg = (name: string) => /\b(HOA|LLC|Inc|Church|Association)\b/i.test(name);
const firstOf = (name: string) => (isOrg(name) ? name : name.split(/[\s&]+/)[0]);
const pruneLike = (s: string) => /prun|deadwood|crown|raise|reduc|trim|clearance|hedge/i.test(s);

/** Split a work order's price across its scope lines when it was never itemized: even, to the nearest $50. */
function spread(texts: { text: string; detail?: string }[], total: number): HubLine[] {
  if (texts.length <= 1) return texts.map((t) => ({ ...t, price: total }));
  const each = Math.round(total / texts.length / 50) * 50;
  return texts.map((t, i) => ({ ...t, price: i === texts.length - 1 ? total - each * (texts.length - 1) : each }));
}

const quoteLines = (q: QuoteState): HubLine[] => [
  ...q.lines.map((l) => ({ text: l.desc, detail: l.detail || undefined, price: l.price })),
  ...ADDONS.filter((a) => q.addons[a.key]).map((a) => ({ text: a.label, detail: a.hint, price: a.price })),
];

function quoteOffers(q: QuoteState): HubOffer[] {
  if (q.build) {
    const picked = q.build.tiers?.find((t) => t.selected);
    // An option that already covers the stump or the haul does not offer it a second time.
    return q.build.offered.filter((o) => !picked || !new RegExp(o.label.split(" ")[0], "i").test(picked.scope));
  }
  return ADDONS.filter((a) => a.price > 0 && !q.addons[a.key]).map((a) => ({ label: a.label, price: a.price, hint: a.hint }));
}

const SAMPLE_DATE = `${DAYS[3].short}, ${DAYS[3].date}`;

export function resolveHub(rawId: string, { jobs, quotes, leads, paidIds, hub, crewField }: HubContext): HubData | null {
  const id = decodeURIComponent(rawId).toUpperCase();

  const lead = id.startsWith("LD-") ? leads.find((l) => leadWorkId(l.id) === id) : undefined;
  let quote = lead ? quotes.find((q) => q.leadId === lead.id) : quotes.find((q) => q.id.toUpperCase() === id);
  const job = quote?.convertedJobId ? jobs.find((j) => j.id === quote!.convertedJobId) : jobs.find((j) => j.id.toUpperCase() === id);
  if (job && !quote) quote = quotes.find((q) => q.convertedJobId === job.id);
  const quoteLead = quote?.leadId ? leads.find((l) => l.id === quote!.leadId) : undefined;
  const key = lead ? id : quoteLead ? leadWorkId(quoteLead.id) : (quote?.id ?? job?.id ?? id);
  const state = hub[key] ?? {};

  if (job) {
    const done = job.status === "complete";
    const paid = paidIds.includes(job.id);
    const yard = job.yard ?? quote?.yard;
    // Approved change orders are itemized on their own; the original scope keeps its original price.
    const extras = job.addons ?? [];
    const base = job.price - extras.reduce((s, a) => s + a.price, 0);
    return {
      key,
      clientId: slug(job.customer.name),
      client: job.customer.name,
      first: firstOf(job.customer.name),
      address: job.customer.address,
      city: job.customer.city,
      title: job.title,
      lines: [
        ...(quote && calcQuote(quote).total === base ? quoteLines(quote) : spread(job.scope.map((s) => ({ text: s.text, detail: s.detail })), base)),
        ...extras.map((a) => ({ text: `Add-on: ${a.text}`, detail: `Approved on site · change order ${a.id}`, price: a.price })),
      ],
      total: job.price,
      offers: [],
      pins: yard?.length
        ? yard.map((p) => ({ n: p.n, x: p.x, y: p.y, label: p.label, action: p.action, wood: p.wood }))
        : job.pins.map((p) => ({ n: p.n, x: p.x, y: p.y, label: p.title, action: pruneLike(`${p.title} ${job.title}`) ? "prune" : "remove" })),
      propertyId: job.propertyId,
      crew: job.crew,
      date: job.week === "current" ? `${DAYS[job.day].short}, ${DAYS[job.day].date}` : (job.completedOn ?? "Last week"),
      dateConfirmed: true,
      natural: state.rating || (done && paid) ? "review" : done ? "invoice" : job.status === "scheduled" ? "scheduled" : "enroute",
      onsite: job.status === "onsite",
      sold: true,
      paid,
      payId: job.id,
      quoteId: quote?.id,
      jobId: job.id,
      completedOn: job.completedOn === "Today" ? TODAY.date : job.completedOn,
      photo: job.pins[0]?.kind ?? "generic",
      afterPhotoUrl: crewField?.[job.id]?.afterPhoto?.startsWith("data:") ? crewField[job.id].afterPhoto : undefined,
      state,
    };
  }

  if (quote) {
    const total = calcQuote(quote).total;
    return {
      key,
      clientId: slug(quote.customer.name),
      client: quote.customer.name,
      first: isOrg(quote.customer.name) ? quote.customer.name : quote.customer.first,
      address: quote.customer.address,
      city: quote.customer.city,
      title: quote.lines.length ? `${quote.lines[0].desc}${quote.lines.length > 1 ? ` + ${quote.lines.length - 1} more` : ""}` : "Tree work",
      lines: quoteLines(quote),
      total,
      tiers: quote.approved ? undefined : quote.build?.tiers,
      offers: quote.approved ? [] : quoteOffers(quote),
      pins: quote.yard?.length
        ? quote.yard.map((p) => ({ n: p.n, x: p.x, y: p.y, label: p.label, action: p.action, wood: p.wood }))
        : quote.pins.map((p) => ({ n: p.n, x: p.x, y: p.y, label: p.title, action: pruneLike(p.title) ? "prune" : "remove" })),
      propertyId: quote.propertyId,
      crew: "A",
      date: SAMPLE_DATE,
      dateConfirmed: false,
      natural: state.rating ? "review" : quote.approved ? "scheduled" : "proposal",
      onsite: false,
      sold: !!quote.approved,
      paid: !!state.paid,
      payId: null,
      quoteId: quote.id,
      lead: quoteLead,
      photo: quote.pins[0]?.kind ?? "generic",
      state,
    };
  }

  if (lead) {
    const v = lead.pin.voice;
    return {
      key,
      clientId: slug(lead.customer.name),
      client: lead.customer.name,
      first: lead.customer.first,
      address: lead.customer.address,
      city: lead.customer.city,
      title: lead.pin.title,
      lines: [{ text: v?.desc ?? lead.pin.title, detail: v?.detail, price: lead.estValue }],
      total: lead.estValue,
      offers: ADDONS.filter((a) => a.price > 0).map((a) => ({ label: a.label, price: a.price, hint: a.hint })),
      pins: [{ n: 1, x: lead.pin.x, y: lead.pin.y, label: lead.pin.title, action: pruneLike(lead.pin.title) ? "prune" : "remove" }],
      propertyId: lead.propertyId,
      crew: "A",
      date: SAMPLE_DATE,
      dateConfirmed: false,
      natural: state.rating ? "review" : "proposal",
      onsite: false,
      sold: false,
      paid: !!state.paid,
      payId: null,
      lead,
      photo: lead.pin.kind,
      state,
    };
  }

  const past = PAST_INVOICES.find((p) => p.id === id);
  if (past) {
    const book = CLIENT_BOOK[past.customer];
    const paid = past.paid || paidIds.includes(past.id);
    return {
      key,
      clientId: slug(book.name),
      client: book.name,
      first: firstOf(book.name),
      address: book.address,
      city: "Maryville, TN",
      title: past.job,
      lines: [{ text: past.job, price: past.total }],
      total: past.total,
      offers: [],
      pins: [],
      propertyId: null,
      crew: past.crew,
      date: past.completedOn,
      dateConfirmed: true,
      natural: state.rating || paid ? "review" : "invoice",
      onsite: false,
      sold: true,
      paid,
      payId: past.id,
      completedOn: past.completedOn,
      photo: /pine/i.test(past.job) ? "pine" : /ash/i.test(past.job) ? "ash" : /limb|prun|crown/i.test(past.job) ? "limb" : "oak",
      state,
    };
  }

  return null;
}

/** A lead priced as the office estimated it, ready to be signed from the proposal link. */
export function quoteForLead(lead: Lead, n: number): QuoteState {
  const q = quoteFromLead(lead, n);
  const v = lead.pin.voice;
  q.lines = [{ id: "line-1", pinId: "pin-1", pinN: 1, desc: v?.desc ?? lead.pin.title, detail: v?.detail ?? "", price: lead.estValue, hours: v?.hours ?? 4 }];
  q.addons = { stump: false, haul: false, mulch: false };
  q.created = "Today";
  return q;
}

/** The quote as the homeowner signed it: their option, their add-ons, marked approved. */
export function signQuote(q: QuoteState, pick: { addons: HubOffer[]; tier?: string }): QuoteState {
  const next: QuoteState = { ...q, approved: true, addons: { ...q.addons }, lines: [...q.lines], sent: q.sent ?? `Sent ${TODAY.date} · signed today` };
  let build = q.build ? { ...q.build } : undefined;

  const tiers = build?.tiers;
  const current = tiers?.find((t) => t.selected);
  const chosen = tiers?.find((t) => t.name === pick.tier);
  if (build && tiers && current && chosen && chosen !== current && next.lines[0]) {
    // The work scales with the option, so the hours behind it do too.
    const ratio = current.price > 0 ? chosen.price / current.price : 1;
    const [grade, name] = chosen.name.split(": ");
    next.lines[0] = { ...next.lines[0], desc: name ?? chosen.name, detail: `${grade} option · ${chosen.scope}`, price: chosen.price, hours: next.lines[0].hours * ratio };
    build = { ...build, hours: build.hours * ratio, tiers: tiers.map((t) => ({ ...t, selected: t === chosen })) };
  }

  for (const a of pick.addons) {
    const std = ADDONS.find((x) => x.label === a.label);
    if (std && !build) next.addons[std.key] = true;
    else {
      const line: LineItem = { id: `addon-${slug(a.label)}`, pinId: null, pinN: null, desc: a.label, detail: "Added by the homeowner on the proposal", price: a.price, hours: 0.5 };
      next.lines.push(line);
      if (build) build = { ...build, hours: build.hours + 0.5, offered: build.offered.filter((o) => o.label !== a.label) };
    }
  }
  next.build = build;
  return next;
}

/** A ready-to-post review the homeowner can edit. */
export const reviewStarter = (d: HubData) =>
  `${COMPANY.name} took care of our tree work (${d.title.toLowerCase()}). ${CREWS[d.crew].foreman.split(" ")[0]} and Crew ${d.crew} showed up on time, were careful with the yard and left it cleaner than they found it. Highly recommend.`;

// ── Photo lead form ──────────────────────────────────────────

export const LEAD_NEEDS = [
  { key: "removal", label: "Tree Removal", price: 2400, hours: 5 },
  { key: "prune", label: "Trimming / Pruning", price: 950, hours: 2.5 },
  { key: "storm", label: "Storm Damage", price: 1800, hours: 3.5 },
  { key: "stump", label: "Stump Grinding", price: 450, hours: 1 },
] as const;
export type LeadNeed = (typeof LEAD_NEEDS)[number]["key"];

export const LEAD_URGENCY = [
  { key: "emergency", label: "Emergency", note: "On a structure or blocking access" },
  { key: "week", label: "This Week", note: "Soon, but nothing is in danger" },
  { key: "flexible", label: "Flexible", note: "Whenever you're in the area" },
] as const;
export type LeadUrgency = (typeof LEAD_URGENCY)[number]["key"];

export const LEAD_PHOTOS: { key: PhotoKind; label: string }[] = [
  { key: "oak", label: "By house" },
  { key: "limb", label: "Limb down" },
  { key: "pine", label: "Leaning / dead" },
];

export interface LeadInput {
  name: string;
  phone: string;
  address: string;
  need: LeadNeed;
  urgency: LeadUrgency;
  photo: PhotoKind | null;
  /** The homeowner's own upload, already downscaled. */
  photoUrl?: string;
  /** Where it came from when it was not the website form, e.g. a neighbor walking over mid-quote. */
  source?: string;
  /** What the estimator jotted down on the spot. */
  note?: string;
}

/** A homeowner's form submission as an office lead, sized like the usual job of that kind until someone sees the tree. */
export function leadFromForm(input: LeadInput, n: number): Lead {
  const need = LEAD_NEEDS.find((x) => x.key === input.need)!;
  const urgency = LEAD_URGENCY.find((x) => x.key === input.urgency)!;
  const photo = LEAD_PHOTOS.find((p) => p.key === input.photo);
  const name = input.name.trim();
  const said = input.note?.trim();
  const request = `${said ? `${said} · ` : ""}${need.label} · ${urgency.label.toLowerCase()}${input.photoUrl ? " · homeowner photo attached" : photo ? ` · photo attached: ${photo.label.toLowerCase()}` : " · no photo yet"}.`;
  return {
    id: `lead-${n}`,
    customer: mkCustomer(name, name.split(/\s+/)[0], input.address.trim(), input.phone.trim() || "No phone on file"),
    source: input.source ?? "Website quote form",
    received: "Just now",
    request,
    estValue: need.price,
    urgency: input.urgency,
    photoUrl: input.photoUrl,
    propertyId: "p2",
    pin: {
      x: 400,
      y: 130,
      title: need.label,
      species: input.photoUrl ? "Homeowner photo · uploaded" : photo ? `Homeowner photo · ${photo.label.toLowerCase()}` : "No photo · confirm on site",
      note: request,
      kind: input.photo ?? "generic",
      voice: { transcript: "", desc: need.label, detail: `${urgency.label} · from ${input.source ? input.source.toLowerCase() : "the website quote form"}`, price: need.price, hours: need.hours },
    },
  };
}

// ── Growth: review engine + missed-call text-back ────────────

export interface Feedback {
  key: string;
  clientId: string;
  client: string;
  job: string;
  crew: CrewId;
  rating: number;
  text: string;
  /** A 4–5★ review the homeowner sent on to Google. */
  posted: boolean;
  photo: PhotoKind;
}

/** Intercepted before this session: already handled by the owner. */
export const PRIVATE_FEEDBACK_SEED = { client: "Walt Vance", clientId: "walt-vance", job: "Large White Oak takedown + haul", rating: 3, text: "Good work on the tree but the skid left ruts by the shop.", when: "Dec 11", status: "Called · ruts raked out Dec 12" };

export const REVIEW_BASE = { count: 14, avg: 4.9, photoShare: 0.92 };

export const MISSED_CALL_TEMPLATE = "Sorry we missed your call — we're likely running a saw! Text us a quick photo of the tree and your address and we'll get right back to you.";

export const MISSED_CALLS: { who: string; when: string; outcome: string; value: number | null; replied: boolean }[] = [
  { who: "Hal Jennings", when: "Fri 2:14p", outcome: "Replied with photo · leaning Pine over shed", value: 3400, replied: true },
  { who: "Dana Cruz", when: "Thu 10:40a", outcome: "Replied with photo · split Maple, front yard", value: 2800, replied: true },
  { who: "865-555-0147", when: "Wed 4:52p", outcome: "Auto-text sent · no reply yet", value: null, replied: false },
];

// ── Pay over time ────────────────────────────────────────────

/** Proposals above this offer monthly payments beside the total. */
export const FINANCE_MIN = 2500;
export const FINANCE_MONTHS = 24;
export const FINANCE_APR = 0.0999;

/** The fixed monthly payment on a 24-month plan at the stated APR. */
export function monthlyPayment(total: number) {
  const r = FINANCE_APR / 12;
  return Math.ceil((total * r) / (1 - (1 + r) ** -FINANCE_MONTHS));
}
