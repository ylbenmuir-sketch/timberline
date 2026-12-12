// Change orders: extra work a crew lead spots on site and adds to the job in progress.
// One pure reducer per step, so the crew phone, the office tab and the homeowner's link all
// move the same record through the same lifecycle:
//   Waiting on Office OK → Pending Customer OK → Approved
// An approved add-on raises the work order's price and its quoted hours together, so the
// crew is never flagged as running over for time the customer agreed to pay for.

import { COMPANY, CREWS, slug, usd, type CrewId, type Job } from "./data";
import { HUB_ORIGIN, hubPath } from "./hub";
import { withMsg } from "./messages";
import type { Persist } from "./persist";

export interface AddonSettings {
  /** Crew leads may price an add-on themselves, up to the approval threshold. */
  crewCanQuote: boolean;
  /** Add-ons priced above this always go to the office first. */
  approvalAbove: number;
  /** Text the owner the moment an add-on needs approval. */
  textOwner: boolean;
}

export const DEFAULT_ADDON_SETTINGS: AddonSettings = { crewCanQuote: true, approvalAbove: 750, textOwner: true };

/** What an hour of a crew on site bills at for add-on work. Never shown as a cost. */
export const ADDON_BILL_RATE = 435;

export const ADDON_TIMES = [
  { hours: 0.5, label: "+30 min" },
  { hours: 1, label: "+1 hr" },
  { hours: 1.5, label: "+1.5 hrs" },
  { hours: 2, label: "+2 hrs" },
  { hours: 4, label: "+Half day" },
] as const;

/** Extra time × the billable crew rate, to the nearest $25. `1.5 hrs → $650`. */
export const suggestedAddonPrice = (hours: number) => Math.round((hours * ADDON_BILL_RATE) / 25) * 25;

/** `+30 min`, `+1.5 hrs`: how the extra time reads on a badge or in a text. */
export const addonTime = (hours: number) => (hours < 1 ? `+${Math.round(hours * 60)} min` : `+${Number.isInteger(hours) ? hours : hours.toFixed(1)} ${hours === 1 ? "hr" : "hrs"}`);

/** Photos the demo picker offers when there is no camera to hand. */
export const ADDON_PHOTOS = [
  { src: "/photos/maple.jpg", label: "Small tree by fence" },
  { src: "/photos/hackberry.jpg", label: "Limb over roof" },
  { src: "/photos/deadpines.jpg", label: "Dead tree, back lot" },
] as const;

export type AddonStatus = "office" | "customer" | "approved" | "declined";

export interface ChangeOrder {
  id: string;
  jobId: string;
  crew: CrewId;
  client: string;
  desc: string;
  /** Extra crew time on site. */
  hours: number;
  /** A site photo path, or a downscaled data URL from the foreman's camera. */
  photo: string;
  /** Extra time × the billable rate. */
  suggested: number;
  /** What the customer is asked to approve. */
  price: number;
  status: AddonStatus;
  /** Why it stopped at the office, when it did. */
  reason?: "quoting-off" | "over-cap";
  /** The foreman set or confirmed the price himself. */
  crewQuoted: boolean;
  /** The owner got the approval request by text. */
  textedOwner: boolean;
  /** Wall-clock time the foreman sent it, e.g. "9:14 AM". */
  at: string;
  /** How the customer said yes. */
  approvedVia?: "link" | "driveway";
  signedBy?: string;
}

export const STATUS_LABEL: Record<AddonStatus, string> = {
  office: "Waiting on Office OK",
  customer: "Pending Customer OK",
  approved: "Approved",
  declined: "Declined",
};

/** `Approved (+$650 · +1.5 hrs)` once the customer has said yes; the plain status before that. */
export const addonBadge = (co: ChangeOrder) => (co.status === "approved" ? `Approved (+${usd(co.price)} · ${addonTime(co.hours)})` : STATUS_LABEL[co.status]);
/** The same badge on the crew's phone, where it reads in time, not dollars. */
export const crewAddonBadge = (co: ChangeOrder) => (co.status === "approved" ? `Approved · ${addonTime(co.hours)}` : STATUS_LABEL[co.status]);

/** Whether a price can go straight to the customer under the current settings. */
export const crewMaySend = (s: AddonSettings, price: number) => s.crewCanQuote && price <= s.approvalAbove;

// ── The messages each step sends ─────────────────────────────

const shortDesc = (desc: string) => desc.replace(/\s+(by|near|behind|beside|next to|along|at|in|on|over)\s.*$/i, "");
const foremanOf = (crew: CrewId) => CREWS[crew].foreman.split(" ")[0];
const firstOf = (client: string) => (/\b(HOA|LLC|Inc|Church|Association)\b/i.test(client) ? "there" : client.split(/[\s&]+/)[0]);

/** The instant approval request the office and owner get. */
export const officeRequestText = (co: ChangeOrder) =>
  `Crew ${co.crew} add-on: ${shortDesc(co.desc)} · ${addonTime(co.hours)} · Suggested price: ${usd(co.suggested)}. Add to work order & send for customer approval?`;

/** The approval text the homeowner gets, with their link. */
export const customerSmsText = (co: ChangeOrder) =>
  `Hi ${firstOf(co.client)}, ${foremanOf(co.crew)} with ${COMPANY.name} here. While we're on site we can also: ${co.desc} for ${usd(co.price)}. Approve in one tap: ${HUB_ORIGIN}${hubPath(co.jobId)}`;

export const customerEmail = (co: ChangeOrder) => ({
  subject: `Add-on for your approval · ${usd(co.price)} · ${co.jobId}`,
  body: `${foremanOf(co.crew)} and Crew ${co.crew} spotted something while on site: ${co.desc}. It adds ${usd(co.price)} to today's work order. Nothing extra is done until you approve.`,
});

// ── Lifecycle ────────────────────────────────────────────────

const clock = () => new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
/** How an add-on reads in the crew's office thread: the work and the time, never a price. */
const threadLine = (co: ChangeOrder) => `${co.jobId} · ${co.desc} · ${addonTime(co.hours)}`;

function note(p: Persist, client: string, text: string, kind: "note" | "text", label: string): Pick<Persist, "notes" | "counter"> {
  const id = p.counter.note + 1;
  const clientId = slug(client);
  return { notes: { ...p.notes, [clientId]: [{ id, text, kind, label }, ...(p.notes[clientId] ?? [])] }, counter: { ...p.counter, note: id } };
}

export interface AddonDraft {
  jobId: string;
  desc: string;
  hours: number;
  photo: string;
  /** The foreman's price, when quoting is on. */
  price?: number;
  at: string;
}

/** The foreman sends an add-on from the job: straight to the customer under the cap, to the office otherwise. */
export function submitAddon(p: Persist, d: AddonDraft): Persist {
  const job = p.jobs.find((j) => j.id === d.jobId);
  if (!job) return p;
  const s = p.addonSettings;
  const suggested = suggestedAddonPrice(d.hours);
  const price = s.crewCanQuote ? Math.max(0, Math.round(d.price ?? suggested)) : suggested;
  const direct = crewMaySend(s, price);
  const n = p.counter.co + 1;
  const co: ChangeOrder = {
    id: `CO-${n}`,
    jobId: job.id,
    crew: job.crew,
    client: job.customer.name,
    desc: d.desc.trim(),
    hours: d.hours,
    photo: d.photo,
    suggested,
    price,
    status: direct ? "customer" : "office",
    reason: direct ? undefined : s.crewCanQuote ? "over-cap" : "quoting-off",
    crewQuoted: s.crewCanQuote,
    textedOwner: !direct && s.textOwner,
    at: d.at,
  };
  const withCo: Persist = { ...p, changeOrders: [co, ...p.changeOrders], counter: { ...p.counter, co: n } };
  const sent: Persist = direct ? { ...withCo, ...note(withCo, co.client, customerSmsText(co), "text", `Add-on sent for approval · Crew ${co.crew}`) } : withCo;
  return withMsg(sent, { from: "system", at: d.at, photo: co.photo, text: threadLine(co), card: { kind: "addon", title: direct ? `Add-on sent to ${firstOf(co.client)} for approval` : "Add-on sent to office for OK", tone: "info" } });
}

/** The office signs off on an add-on (at the suggested price or its own) and it goes to the customer. */
export function officeApproveAddon(p: Persist, id: string, price: number): Persist {
  const co = p.changeOrders.find((c) => c.id === id);
  if (!co || co.status !== "office") return p;
  const next: ChangeOrder = { ...co, price: Math.max(0, Math.round(price)), status: "customer" };
  const withCo: Persist = { ...p, changeOrders: p.changeOrders.map((c) => (c.id === id ? next : c)) };
  return withMsg({ ...withCo, ...note(withCo, co.client, customerSmsText(next), "text", "Add-on sent for approval · office OK") }, { from: "system", inbound: true, at: clock(), text: threadLine(next), card: { kind: "addon", title: `Office OK'd · sent to ${firstOf(co.client)} for approval`, tone: "ok" } });
}

/** The customer says yes: the line, the price and the extra hours all land on the work order. */
export function customerApproveAddon(p: Persist, id: string, via: "link" | "driveway", signedBy?: string): Persist {
  const co = p.changeOrders.find((c) => c.id === id);
  if (!co || co.status === "approved" || co.status === "declined") return p;
  const next: ChangeOrder = { ...co, status: "approved", approvedVia: via, signedBy };
  const jobs = p.jobs.map((j): Job =>
    j.id === co.jobId
      ? { ...j, price: j.price + co.price, hours: j.hours + co.hours, addons: [...(j.addons ?? []), { id: co.id, text: co.desc, price: co.price, hours: co.hours }] }
      : j,
  );
  const withCo: Persist = { ...p, jobs, changeOrders: p.changeOrders.map((c) => (c.id === id ? next : c)) };
  const how = via === "driveway" ? `signed on site by ${signedBy || co.client}` : "approved from the client link";
  return withMsg(
    { ...withCo, ...note(withCo, co.client, `Add-on approved · ${co.desc} · +${usd(co.price)} · ${addonTime(co.hours)} · ${how} · receipt emailed`, "note", `Change order ${co.id}`) },
    // A driveway signature happens on the foreman's own phone, so it is not news to him.
    { from: "system", inbound: via === "link", at: clock(), text: `${threadLine(co)} · added to ${co.jobId}`, card: { kind: "addon", title: via === "driveway" ? "Add-on signed on site" : `${firstOf(co.client)} approved the add-on`, tone: "ok" } },
  );
}

export function declineAddon(p: Persist, id: string): Persist {
  const co = p.changeOrders.find((c) => c.id === id);
  if (!co || co.status === "approved") return p;
  return withMsg({ ...p, changeOrders: p.changeOrders.map((c) => (c.id === id ? { ...c, status: "declined" } : c)) }, { from: "system", inbound: true, at: clock(), text: `${threadLine(co)} · do not start it`, card: { kind: "addon", title: "Add-on declined", tone: "warn" } });
}

/** Add-ons on a job, oldest first, without the ones that were turned down. */
export const jobAddons = (orders: ChangeOrder[], jobId: string) => orders.filter((c) => c.jobId === jobId && c.status !== "declined").reverse();
