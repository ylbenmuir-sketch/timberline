// The crew phone's two message threads and the iron flags raised from the morning load-out.
// Everything here is plain data in the shared demo state, so a flag raised on /crew shows on the
// owner's Equipment tab and an office reply lights the Messages badge on the foreman's phone.

import type { CrewId, EquipId } from "./data";
import type { Persist } from "./persist";

/** One entry in the crew ↔ office thread. */
export interface CrewMsg {
  id: number;
  from: "office" | "crew" | "system";
  text: string;
  /** Wall-clock stamp, e.g. "7:05 AM". */
  at: string;
  /** A site photo path, a downscaled data URL, or nothing. */
  photo?: string;
  /** Status cards dropped in automatically: an iron flag or a step in an add-on's approval. */
  card?: { kind: "equip" | "addon"; title: string; tone: "warn" | "ok" | "info" };
  /** A work order attached to the message: renders as a tappable job card. */
  job?: string;
  /** Arrived from the office or the customer, so it counts toward the unread badge. */
  inbound?: boolean;
}

/** A preset text that went to the homeowner from the company number. */
export interface HomeMsg {
  id: number;
  preset: HomePresetKey;
  text: string;
  at: string;
  photo?: string;
}

export interface EquipFlag {
  id: string;
  equip: EquipId;
  crew: CrewId;
  issue: string;
  note?: string;
  photo?: string;
  at: string;
  /** The shop has it handled. */
  cleared?: boolean;
}

export const FLAG_ISSUES = ["Dull knives", "Hydraulic leak", "Flat tire", "Won't start"] as const;

/** One-tap updates above the composer: a short label on the chip, a full sentence in the thread. */
export const OFFICE_CHIPS = [
  { key: "late", label: "20m late", text: "Running 20 min behind" },
  { key: "dump", label: "Dump run", text: "Need a dump run" },
  { key: "issue", label: "Issue", text: "Equipment issue" },
  { key: "early", label: "Early", text: "Finished early" },
] as const;

export type HomePresetKey = "omw" | "arrived" | "behind" | "complete";
export const HOME_PRESETS: { key: HomePresetKey; label: string }[] = [
  { key: "omw", label: "On My Way" },
  { key: "arrived", label: "Arrived on site" },
  { key: "behind", label: "Running 15 min behind" },
  { key: "complete", label: "Job Complete + After Photo" },
];

/** The demo photo offered when there is no camera to hand. */
export const DEMO_PHOTO = "/photos/removal.jpg";

export const SEED_MSGS: CrewMsg[] = [
  { id: 1, from: "office", at: "6:48 AM", inbound: true, text: "Morning Marcus. Hollis first. The gate is 48\", so only the mini skid goes in. The service drop runs along the rear lot line." },
  { id: 2, from: "office", at: "7:05 AM", inbound: true, text: "Chipper knives were swapped last night. Bucket truck is fueled and DEF is full." },
  { id: 3, from: "crew", at: "7:33 AM", text: "At Hollis. Walking the site now." },
  { id: 4, from: "office", at: "7:36 AM", inbound: true, text: "Added Whitlock next. Dead oak limb over the porch. Photo's attached.", job: "WO-2279" },
];
/** Everything up to the foreman's own 7:33 message is read when the day starts; the Whitlock add is waiting. */
export const SEED_SEEN = 3;

/** Append one message to the office thread. */
export function withMsg(p: Persist, m: Omit<CrewMsg, "id">): Persist {
  const id = p.counter.msg + 1;
  return { ...p, crewMsgs: [...p.crewMsgs, { ...m, id }], counter: { ...p.counter, msg: id } };
}

/** Append one preset text to a job's homeowner log. */
export function withHomeMsg(p: Persist, jobId: string, m: Omit<HomeMsg, "id">): Persist {
  const id = p.counter.msg + 1;
  return { ...p, homeMsgs: { ...p.homeMsgs, [jobId]: [...(p.homeMsgs[jobId] ?? []), { ...m, id }] }, counter: { ...p.counter, msg: id } };
}

export const unreadCount = (msgs: CrewMsg[], seen: number) => msgs.filter((m) => m.inbound && m.id > seen).length;

/** What dispatch answers a moment later, so the thread feels like a conversation. */
export function officeReplyTo(text: string, hasPhoto: boolean): string {
  const t = text.toLowerCase();
  if (/behind|late/.test(t)) return "Copy. I'll let the next homeowner know you're running about 20 behind.";
  if (/dump/.test(t)) return "Copy. Green-waste yard on Sevierville Rd is open till 4:30. Go after this stop and keep the ticket.";
  if (/equipment|chipper|truck|skid|leak|start/.test(t)) return "What's it doing? Flag it from the Equipment tab so the shop sees the photo.";
  if (/early|finished|done/.test(t)) return "Nice work. Roll to the next stop when you're loaded. I'll text the homeowner you're ahead of schedule.";
  if (hasPhoto) return "Got the photo. Thanks, that helps.";
  return "Got it, thanks.";
}
