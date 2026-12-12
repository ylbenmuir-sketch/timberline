// The crew field app's model: what a foreman can log from the truck, and how each update lands
// in the office. `reduceCrew` is the single place a field update is applied, whether it goes
// straight through (online) or is replayed from the offline queue.

import { COMPANY, CREWS, EQUIPMENT, TODAY, siteTagsFor, slug, type CrewId, type EquipId, type HazardTag, type Job, type YardPin } from "./data";
import { customerApproveAddon, submitAddon } from "./addons";
import { HUB_ORIGIN, hubPath } from "./hub";
import { withHomeMsg, withMsg, type HomePresetKey } from "./messages";
import type { Persist } from "./persist";

export interface CrewField {
  /** Tree pins the crew has marked done. */
  pinsDone: number[];
  /** Tailgate items tapped so far. */
  checks: string[];
  /** Stamped once every tailgate item is tapped, e.g. "7:34 AM". */
  tailgateAt?: string;
  /** What the checks were, kept for the office record. */
  tailgateItems?: string[];
  /** The On My Way text that went to the homeowner. */
  omw?: string;
  /** A downscaled data URL, or "sample" for the stand-in after photo. */
  afterPhoto?: string;
  finishedAt?: string;
}

export type CrewAction =
  | { type: "pin"; jobId: string; n: number }
  | { type: "tailgate"; jobId: string; key: string; items: string[]; at: string }
  /** The one-tap morning sign-off from Home: every check at once. */
  | { type: "tailgateAll"; jobId: string; keys: string[]; items: string[]; at: string }
  /** `Flag Issue` on a piece of iron in the load-out. */
  | { type: "flag"; jobId?: undefined; equip: EquipId; crew: CrewId; issue: string; note?: string; photo?: string; at: string }
  /** A message typed or quick-sent to the office thread. */
  | { type: "msg"; jobId?: undefined; text: string; photo?: string; at: string }
  /** A preset text to the homeowner of this job, from the company number. */
  | { type: "homeMsg"; jobId: string; preset: Exclude<HomePresetKey, "omw" | "complete">; text: string; at: string }
  | { type: "hours"; jobId: string; add: number }
  | { type: "omw"; jobId: string; text: string; at?: string }
  | { type: "finish"; jobId: string; hours: number; photo: string; at: string }
  /** `+ Add to Job`: extra work spotted on site, with a photo, the extra time and (when quoting is on) a price. */
  | { type: "addon"; jobId: string; desc: string; hours: number; photo: string; price?: number; at: string }
  /** The homeowner approved an add-on on the foreman's phone, in the driveway. */
  | { type: "addonSign"; jobId: string; id: string; signedBy: string };

export const EMPTY_FIELD: CrewField = { pinsDone: [], checks: [] };

/** Actual hours past this share of the quote raise a flag in the office. */
export const OVERRUN_AT = 1.2;
export const isOverrun = (actual: number, quoted: number) => quoted > 0 && actual > quoted * OVERRUN_AT + 1e-9;

// ── The demo morning: trucks cross the geofence at 7:32 ──────

const ARRIVED_MIN = 7 * 60 + 32;
export const ARRIVED = "7:32 AM";
export const TAILGATE_AT = "7:34 AM";
export const ARRIVAL_WINDOW = "7:30 – 8:30 AM";

/** Wall-clock time this many hours after the crew arrived. */
export function clockAfter(hours: number) {
  const m = ARRIVED_MIN + Math.round(hours * 60);
  const h = Math.floor(m / 60) % 24;
  return `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

// ── Site alerts and the tailgate check built from them ───────

export interface CrewAlert {
  key: string;
  label: string;
  detail: string;
  level: HazardTag["level"];
}

const first = (s: string) => s.split(" · ")[0];
const rest = (s: string, fallback: string) => s.split(" · ").slice(1).join(" · ") || fallback;

function alertOf(t: HazardTag): CrewAlert {
  if (t.key === "gate") return { key: t.key, label: t.label, detail: t.detail, level: t.level };
  if (t.key === "power") return { key: t.key, label: t.label === "Service Drop" ? "Overhead service drop" : "Primary power overhead", detail: rest(t.detail, t.detail), level: t.level };
  if (t.key === "septic") return { key: t.key, label: `Septic ${first(t.detail).toLowerCase()}`, detail: rest(t.detail, "Keep trucks off"), level: t.level };
  if (t.key === "pool") return { key: t.key, label: "Pool / fence", detail: t.detail, level: t.level };
  return { key: t.key, label: `Drop zone: ${first(t.detail).toLowerCase()}`, detail: rest(t.detail, "Chip truck parks here"), level: t.level };
}

/** The pinned strip at the top of a work order: this property's access and hazards. */
export const crewAlerts = (job: Job): CrewAlert[] => (job.siteTags ?? siteTagsFor(job.customer.name, job.propertyId)).map(alertOf);

const STANDING_CHECKS: CrewAlert[] = [
  { key: "ppe", label: "PPE on", detail: "Helmets, chaps, eyes and ears", level: "info" },
  { key: "zone", label: "Work zone coned", detail: "Nobody walks under the cut", level: "info" },
  { key: "lines", label: "Looked up for lines", detail: "Every wire spotted and called out", level: "info" },
  { key: "rescue", label: "Rescue kit at the truck", detail: "Second climber knows the plan", level: "info" },
];

/** Four taps, built from this job's own site alerts and topped up with the standing checks. */
export const tailgateChecks = (job: Job): CrewAlert[] => [...crewAlerts(job), ...STANDING_CHECKS].slice(0, 4);

// ── The work order ───────────────────────────────────────────

const pruneLike = (s: string) => /prun|deadwood|crown|raise|reduc|trim|clearance|hedge/i.test(s);

/** Tree pins for the crew: the quote's yard pins, or the work order's own pins read the same way. */
export function crewPins(job: Job): YardPin[] {
  if (job.yard?.length) return job.yard;
  const haul = job.tasks.some((t) => t.key === "wood" && t.action === "Haul");
  return job.pins.map((p) => ({ n: p.n, x: p.x, y: p.y, label: p.title, action: pruneLike(`${p.title} ${job.title}`) ? "prune" : "remove", wood: haul ? "haul" : "leave" }));
}

const STATUS_ORDER: Record<Job["status"], number> = { complete: 0, onsite: 1, enroute: 2, scheduled: 3 };

/** A crew's stops today in the order they run: finished, the one in progress, then what is still ahead. */
export const crewRoute = (jobs: Job[], crew: CrewId): Job[] =>
  jobs
    .filter((j) => j.week === "current" && j.crew === crew && j.day === TODAY.dayIndex)
    .map((j, i) => ({ j, i }))
    .sort((a, b) => STATUS_ORDER[a.j.status] - STATUS_ORDER[b.j.status] || a.i - b.i)
    .map((x) => x.j);

/** Work signed in the driveway on /sales that is on the board but not on this crew's route today. */
export const salesBooked = (jobs: Job[], crew: CrewId): Job[] =>
  jobs.filter((j) => j.week === "current" && j.fromQuote && j.status !== "complete" && !(j.crew === crew && j.day === TODAY.dayIndex) && j.day >= TODAY.dayIndex).sort((a, b) => a.day - b.day);

/** The work order a crew opens today: what they are on, else what is next, else what they just finished. */
export function crewJob(jobs: Job[], crew: CrewId): Job | undefined {
  const today = crewRoute(jobs, crew);
  return today.find((j) => j.status === "onsite" || j.status === "enroute") ?? today.find((j) => j.status === "scheduled") ?? today[today.length - 1];
}

/** The iron a crew rolls out with this morning: every machine on any of today's stops, in fleet order. */
export const crewLoadOut = (jobs: Job[], crew: CrewId) => {
  const need = new Set(crewRoute(jobs, crew).flatMap((j) => j.equipment));
  return EQUIPMENT.filter((e) => need.has(e.id));
};

/** The safe, job-scoped texts a foreman can send a homeowner. */
export function homeText(job: Job, preset: "arrived" | "behind" | "complete") {
  const lead = CREWS[job.crew].foreman.split(" ")[0];
  const hi = `Hi ${job.customer.first}, ${lead} with ${COMPANY.name}.`;
  if (preset === "arrived") return `${hi} Crew ${job.crew} has arrived and is getting set up. We'll knock before any saws start.`;
  if (preset === "behind") return `${hi} We're running about 15 minutes behind. Thanks for your patience, see you shortly.`;
  return `${hi} Your tree work is complete and the yard is raked and blown clean. An after photo is attached. Thank you!`;
}

export function omwText(job: Job) {
  const lead = CREWS[job.crew].foreman.split(" ")[0];
  return `Hi ${job.customer.first}, this is ${lead} with Ridgeway Tree & Land. Crew ${job.crew} is on the way and will arrive ${ARRIVAL_WINDOW}. Follow your job here: ${HUB_ORIGIN}${hubPath(job.id)}`;
}

// ── Applying a field update ──────────────────────────────────

function note(p: Persist, clientId: string, text: string, kind: "note" | "text", label: string): Pick<Persist, "notes" | "counter"> {
  const id = p.counter.note + 1;
  return { notes: { ...p.notes, [clientId]: [{ id, text, kind, label }, ...(p.notes[clientId] ?? [])] }, counter: { ...p.counter, note: id } };
}

export function reduceCrew(p: Persist, a: CrewAction): Persist {
  if (a.type === "msg") return withMsg(p, { from: "crew", text: a.text, photo: a.photo, at: a.at });
  if (a.type === "flag") {
    const n = p.counter.flag + 1;
    const e = EQUIPMENT.find((x) => x.id === a.equip)!;
    const flagged: Persist = { ...p, equipFlags: [{ id: `EF-${n}`, equip: a.equip, crew: a.crew, issue: a.issue, note: a.note, photo: a.photo, at: a.at }, ...p.equipFlags], counter: { ...p.counter, flag: n } };
    return withMsg(flagged, { from: "system", at: a.at, photo: a.photo, text: `${e.short} ${e.code} · ${a.issue}${a.note ? ` · ${a.note}` : ""}`, card: { kind: "equip", title: "Equipment flagged · office alerted", tone: "warn" } });
  }
  const job = p.jobs.find((j) => j.id === a.jobId);
  if (!job) return p;
  const f = p.crewField[a.jobId] ?? EMPTY_FIELD;
  const field = (patch: Partial<CrewField>) => ({ ...p.crewField, [a.jobId]: { ...f, ...patch } });
  const jobs = (patch: Partial<Job>) => p.jobs.map((j) => (j.id === a.jobId ? { ...j, ...patch } : j));
  const clientId = slug(job.customer.name);
  const crew = `Crew ${job.crew}`;

  switch (a.type) {
    case "pin":
      return { ...p, crewField: field({ pinsDone: f.pinsDone.includes(a.n) ? f.pinsDone.filter((n) => n !== a.n) : [...f.pinsDone, a.n] }) };
    case "tailgate": {
      const checks = f.checks.includes(a.key) ? f.checks.filter((k) => k !== a.key) : [...f.checks, a.key];
      const cleared = checks.length >= a.items.length;
      return { ...p, crewField: field({ checks, tailgateAt: cleared ? (f.tailgateAt ?? a.at) : undefined, tailgateItems: a.items }) };
    }
    case "tailgateAll":
      if (f.tailgateAt) return p;
      return { ...p, crewField: field({ checks: a.keys, tailgateAt: a.at, tailgateItems: a.items }) };
    case "homeMsg":
      return withHomeMsg({ ...p, ...note(p, clientId, a.text, "text", `${a.preset === "arrived" ? "Arrived on site" : "Running behind"} · ${crew}`) }, job.id, { preset: a.preset, text: a.text, at: a.at });
    case "hours":
      // The geofence clock has no start button: time on site just moves forward.
      return { ...p, jobs: jobs(job.onsiteAt ? { onsiteAt: job.onsiteAt - a.add * 3_600_000 } : { onsiteBaseMin: (job.onsiteBaseMin ?? 0) + a.add * 60 }) };
    case "omw":
      if (f.omw) return p;
      return withHomeMsg({ ...p, ...note(p, clientId, a.text, "text", `On My Way · ${crew}`), jobs: jobs(job.status === "scheduled" ? { status: "enroute" } : {}), crewField: field({ omw: a.text }) }, job.id, { preset: "omw", text: a.text.split(" Follow your job here")[0], at: a.at ?? ARRIVED });
    case "addon":
      return submitAddon(p, a);
    case "addonSign":
      return customerApproveAddon(p, a.id, "driveway", a.signedBy);
    case "finish":
      if (job.status === "complete") return p;
      return withHomeMsg(
        {
          ...p,
          ...note(p, clientId, `${crew} finished at ${a.at} · ${a.hours.toFixed(1)}h on site · after photo attached`, "note", "Job finished · field app"),
          jobs: jobs({ status: "complete", tasksDone: job.tasks.map((t) => t.key), completedOn: "Today", actualHrs: Math.round(a.hours * 10) / 10 }),
          crewField: field({ afterPhoto: a.photo, finishedAt: a.at }),
          reviewsQueued: p.reviewsQueued + 1,
        },
        job.id,
        { preset: "complete", text: homeText(job, "complete"), at: a.at, photo: a.photo },
      );
  }
}

/** A short line for the queue list: what is waiting to sync. */
export function describeAction(a: CrewAction): string {
  if (a.type === "pin") return `Tree ${a.n} marked`;
  if (a.type === "tailgate" || a.type === "tailgateAll") return "Tailgate check";
  if (a.type === "flag") return "Equipment flag";
  if (a.type === "msg") return "Office message";
  if (a.type === "homeMsg") return "Homeowner text";
  if (a.type === "hours") return "Geofence hours";
  if (a.type === "omw") return "On My Way text";
  if (a.type === "addon") return "Add-on request";
  if (a.type === "addonSign") return "Add-on approval";
  return "After photo & finish";
}
