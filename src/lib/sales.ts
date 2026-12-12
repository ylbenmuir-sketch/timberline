// The estimator's own numbers and the helpers behind the walk-and-talk quoter. Nothing in here
// reads company financials: it works from quotes, the schedule board and what was said in the yard.

import { DAYS, EQUIPMENT, TODAY, type CrewId, type EquipId, type IronBlock, type Job } from "./data";
import { boardJobs, findConflicts } from "./insights";
import { calcQuote, type QuoteState } from "./quote";
import type { Walkthrough } from "./voice";

/** Decided quotes from earlier in the 30-day window, before the ones still on this phone. */
export const SALES_HISTORY = { won: 7, wonTotal: 30150, lost: 5 };

const isWon = (q: QuoteState) => !!q.approved || !!q.convertedJobId;
export const isOpenQuote = (q: QuoteState) => !!q.sent && !isWon(q);

/** Days since a quote went out, read from its `Sent Dec 10 · …` stamp. */
const ageDays = (q: QuoteState) => {
  const m = /Sent Dec (\d+)/.exec(q.sent ?? "");
  return m ? Number(/Dec (\d+)/.exec(TODAY.date)![1]) - Number(m[1]) : 0;
};

/** Viewed, flagged, or three days quiet, and not nudged yet. */
export const followUpDue = (q: QuoteState, nudges: Record<string, number>) =>
  isOpenQuote(q) && !(nudges[q.id] ?? 0) && (/viewed|follow-up due/i.test(q.sent ?? "") || ageDays(q) >= 3);

export function salesStats(quotes: QuoteState[], nudges: Record<string, number>) {
  const total = (qs: QuoteState[]) => qs.reduce((s, q) => s + calcQuote(q).total, 0);
  const wonQ = quotes.filter(isWon);
  const openQ = quotes.filter(isOpenQuote);
  const won = SALES_HISTORY.won + wonQ.length;
  return {
    won,
    wonTotal: SALES_HISTORY.wonTotal + total(wonQ),
    closeRate: won / (won + SALES_HISTORY.lost),
    open: openQ.length,
    pipeline: total(openQ),
    due: openQ.filter((q) => followUpDue(q, nudges)).length,
  };
}

/** `$38.4k`, or plain dollars under a thousand. */
export const kUsd = (n: number) => (n >= 1000 ? `$${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : `$${Math.round(n)}`);

// ── Crew work order from the walk-through ────────────────────

/** Site alerts and iron pulled from what the estimator said, in the crew's words. */
export function workOrderFrom(raw: string, w: Walkthrough): { alerts: string[]; equipment: EquipId[] } {
  const t = raw.toLowerCase();
  const alerts: string[] = [];
  if (w.risks.includes("gate")) {
    const size = /(\d+)[\s-]?(?:inch|in\b|")/.exec(t);
    const label = `${size ? `${size[1]}" ` : ""}${/\btight\b/.test(t) ? "tight " : ""}gate`;
    alerts.push(label.charAt(0).toUpperCase() + label.slice(1));
  }
  const near = /\b(?:near|by|next to|beside|along) the ((?:back |front |side )?(?:fence|shed|garage|pool|house|driveway|road))\b/.exec(t);
  if (near) alerts.push(`Near ${near[1]}`);
  const over = /\bover the (house|roof|patio|garage|deck|porch|shed)\b/.exec(t);
  if (over) alerts.push(`Work is over the ${over[1]} · rig it down`);
  if (w.risks.includes("power")) alerts.push("Power lines close · keep clear");
  if (/bucket won'?t reach/.test(t)) alerts.push("Bucket truck won't reach");
  if (w.risks.includes("crane")) alerts.push("Crane pick · set up in the drive");
  if (w.pin.wood === "leave") alerts.push("Leave firewood stacked on site");

  const equipment = new Set<EquipId>(["chipper"]);
  if (/\bspider\b/.test(t)) equipment.add("spider");
  else if (/\bbucket\b/.test(t)) equipment.add("bucket");
  if (w.risks.includes("gate") || w.rows.some((r) => r.dump)) equipment.add("skid");
  if (w.rows.some((r) => r.grinder) || w.offer.includes("stump")) equipment.add("grinder");
  return { alerts, equipment: EQUIPMENT.map((e) => e.id).filter((id) => equipment.has(id)) };
}

// ── Next open slot ───────────────────────────────────────────

const DAY_HOURS = 8;
const KEY_IRON: EquipId[] = ["spider", "bucket", "grinder", "skid", "chipper"];

/** The first crew-day from tomorrow on with room for the job and no machine double-booked. */
export function nextOpenSlot(jobs: Job[], blocks: IronBlock[], equipment: EquipId[], hours: number): { crew: CrewId; day: number } | null {
  const board = boardJobs(jobs);
  const baseline = findConflicts(board, blocks).length;
  for (let day = TODAY.dayIndex + 1; day < DAYS.length; day++) {
    const open = (["A", "B"] as CrewId[])
      .map((crew) => ({ crew, day, load: board.filter((j) => j.crew === crew && j.day === day).reduce((s, j) => s + j.hours, 0) }))
      .filter((s) => s.load + Math.min(hours, DAY_HOURS) <= DAY_HOURS)
      .filter((s) => findConflicts([...board, { crew: s.crew, day, equipment } as Job], blocks).length <= baseline)
      .sort((a, b) => a.load - b.load)[0];
    if (open) return { crew: open.crew, day };
  }
  return null;
}

/** `Crew A + Spider Lift`: the crew and the one machine most likely to be the bottleneck. */
export function slotWho(crew: CrewId, equipment: EquipId[]) {
  const key = KEY_IRON.find((id) => equipment.includes(id));
  const iron = key ? EQUIPMENT.find((e) => e.id === key)!.short.replace(/\b[a-z]/g, (c) => c.toUpperCase()) : "";
  return `Crew ${crew}${iron ? ` + ${iron}` : ""}`;
}
export const slotDay = (day: number) => `${DAYS[day].short} ${DAYS[day].date}`;
