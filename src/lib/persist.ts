// The demo's data lives in one object outside React, mirrored to localStorage. Every tab reads
// the same key and listens for `storage`, so a lead submitted on /lead, a signature on /c/<id>
// or a field update from /crew shows up in the office tab without a reload.

import { ESTIMATE_VISITS, INITIAL_BLOCKS, INITIAL_JOBS, LEADS, PAST_INVOICES, STORM_CALLS, type CrewId, type EstimateVisit, type IronBlock, type Job, type Lead, type StormCall } from "./data";
import { DEFAULT_ADDON_SETTINGS, type AddonSettings, type ChangeOrder } from "./addons";
import type { CrewAction, CrewField } from "./crew";
import { MISSED_CALL_TEMPLATE, type Feedback, type HubState } from "./hub";
import { SEED_MSGS, SEED_SEEN, type CrewMsg, type EquipFlag, type HomeMsg } from "./messages";
import { seedQuotes, type QuoteState } from "./quote";

export interface ClientNote {
  id: number;
  text: string;
  /** An office note, a text message sent to the client, or a message the homeowner sent from their client link. */
  kind: "note" | "text" | "reply";
  /** Overrides the timeline heading, e.g. "Quote nudge 1/2". */
  label?: string;
}

export interface ResolvedFix {
  crew: CrewId;
  from: number;
  to: number;
  text: string;
}

/** The last open crew-day that was filled from the board. */
export interface SlotFill {
  crew: CrewId;
  day: number;
  jobId: string;
  client: string;
}

/** What the front desk has done with an inbound lead. */
export interface LeadContact {
  status: "contacted" | "booked";
  /** The text-back that went out. */
  text?: string;
  /** `Tue 10:30a`, once a walkthrough is on Wade's row. */
  visit?: string;
}

export interface Persist {
  notes: Record<string, ClientNote[]>;
  nudges: Record<string, number>;
  pruneReminderOff: string[];
  quotes: QuoteState[];
  jobs: Job[];
  resolvedFix: ResolvedFix | null;
  paidIds: string[];
  remindedIds: string[];
  invoicedIds: string[];
  slotFill: SlotFill | null;
  rules: string[];
  reviewsQueued: number;
  blocks: IronBlock[];
  visits: EstimateVisit[];
  routeTightened: boolean;
  stormMode: boolean;
  stormCalls: StormCall[];
  leads: Lead[];
  leadContact: Record<string, LeadContact>;
  hub: Record<string, HubState>;
  feedback: Feedback[];
  missedCall: { on: boolean; template: string };
  /** What the crews have logged from the field app, keyed by work order. */
  crewField: Record<string, CrewField>;
  crewOnline: boolean;
  /** Field updates made with no signal, waiting to be pushed to the office. */
  crewQueue: CrewAction[];
  /** One-way push to the books: paid invoices already sent, and when. */
  qbo: { lastSync: string; syncedIds: string[] };
  /** Who may price an on-site add-on, and when the office has to sign off. Set in Settings. */
  addonSettings: AddonSettings;
  /** Add-ons crews have raised on jobs in progress, newest first. */
  changeOrders: ChangeOrder[];
  /** The crew ↔ office thread, oldest first. */
  crewMsgs: CrewMsg[];
  /** The highest office-thread message the foreman has seen. */
  crewSeen: number;
  /** Preset texts sent to each job's homeowner, keyed by work order. */
  homeMsgs: Record<string, HomeMsg[]>;
  /** Iron the crew flagged from the morning load-out, newest first. */
  equipFlags: EquipFlag[];
  counter: { wo: number; quote: number; note: number; storm: number; lead: number; co: number; msg: number; flag: number };
}

const KEY = "arborfleet:demo:v5";

export const seedState = (): Persist => ({
  notes: {},
  nudges: {},
  pruneReminderOff: [],
  quotes: seedQuotes(),
  jobs: INITIAL_JOBS,
  resolvedFix: null,
  paidIds: [],
  remindedIds: [],
  invoicedIds: [],
  slotFill: null,
  // The tight-gate buffer and the high-margin lead flag ship switched on.
  rules: ["gate", "best"],
  reviewsQueued: 0,
  blocks: INITIAL_BLOCKS,
  visits: ESTIMATE_VISITS,
  routeTightened: false,
  stormMode: false,
  stormCalls: STORM_CALLS,
  leads: LEADS,
  leadContact: {},
  hub: {},
  feedback: [],
  missedCall: { on: true, template: MISSED_CALL_TEMPLATE },
  // The morning is already under way: Marcus has walked the first two site checks at Hollis.
  crewField: { "WO-2286": { pinsDone: [], checks: ["power", "gate"] } },
  crewOnline: true,
  crewQueue: [],
  qbo: { lastSync: "today 6:00 AM", syncedIds: PAST_INVOICES.filter((p) => p.paid).map((p) => p.id) },
  addonSettings: DEFAULT_ADDON_SETTINGS,
  changeOrders: [],
  crewMsgs: SEED_MSGS,
  crewSeen: SEED_SEEN,
  homeMsgs: {},
  equipFlags: [],
  counter: { wo: 2290, quote: 0, note: 0, storm: STORM_CALLS.length, lead: LEADS.length, co: 0, msg: SEED_MSGS.length, flag: 0 },
});

/** What the server renders and the browser hydrates against: always the clean seed. */
const SERVER = seedState();
let current: Persist = SERVER;
let loaded = false;
const listeners = new Set<() => void>();

function read(): Persist {
  const seed = seedState();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return seed;
    const saved = JSON.parse(raw) as Partial<Persist>;
    return { ...seed, ...saved, counter: { ...seed.counter, ...saved.counter }, qbo: { ...seed.qbo, ...saved.qbo }, addonSettings: { ...seed.addonSettings, ...saved.addonSettings } };
  } catch {
    return seed;
  }
}

const notify = () => listeners.forEach((l) => l());

const onStorage = (e: StorageEvent) => {
  // `key` is null when another tab cleared storage outright.
  if (e.key !== null && e.key !== KEY) return;
  current = read();
  notify();
};

export function subscribePersist(cb: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

export function getPersist(): Persist {
  if (!loaded) {
    loaded = true;
    current = read();
  }
  return current;
}

export const getServerPersist = () => SERVER;

export function updatePersist(fn: (p: Persist) => Persist) {
  current = fn(getPersist());
  try {
    window.localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Storage full or blocked: the tab keeps working from memory.
  }
  notify();
}

/** Back to the seed, in this tab and (through the storage event) every other one. */
export function resetPersist() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing stored to clear.
  }
  loaded = true;
  current = seedState();
  notify();
}

type Up<T> = T | ((prev: T) => T);

/** A `useState`-style setter for one field of the persisted state. Stable for the life of the page. */
export const setter =
  <K extends keyof Persist>(k: K) =>
  (v: Up<Persist[K]>) =>
    updatePersist((p) => ({ ...p, [k]: typeof v === "function" ? (v as (prev: Persist[K]) => Persist[K])(p[k]) : v }));

/** Take the next number from a persisted sequence (work orders, quotes, notes…). */
export function nextCount(k: keyof Persist["counter"]) {
  const n = getPersist().counter[k] + 1;
  updatePersist((p) => ({ ...p, counter: { ...p.counter, [k]: n } }));
  return n;
}
