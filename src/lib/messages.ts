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

export const OFFICE_CHIPS = ["Running 20 min behind", "Need dump run", "Equipment issue", "Finished early"] as const;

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
  { id: 1, from: "office", at: "6:48 AM", inbound: true, text: "Morning Marcus. Hollis first: gate is 48 in., so the mini skid goes in, not the truck. Service drop runs the rear lot line." },
  { id: 2, from: "office", at: "7:05 AM", inbound: true, text: "Chipper knives were swapped last night. Bucket truck is fueled, DEF topped off." },
  { id: 3, from: "office", at: "7:36 AM", inbound: true, text: "Added a second stop: Whitlock on Morganton Rd, dead oak limb over the porch. About 1.5 hrs after Hollis. Photo is on the work order." },
];
/** The first two dispatch messages are already read when the day starts; the third is waiting. */
export const SEED_SEEN = 2;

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
  if (/equipment|chipper|truck|skid|leak|start/.test(t)) return "What's it doing? Flag it from Home → Load-Out so the shop sees the photo.";
  if (/early|finished|done/.test(t)) return "Nice work. Roll to the next stop when you're loaded. I'll text the homeowner you're ahead of schedule.";
  if (hasPhoto) return "Got the photo. Thanks, that helps.";
  return "Got it, thanks.";
}
