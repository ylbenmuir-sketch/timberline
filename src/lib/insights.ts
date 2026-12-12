// Everything the Command Center, the reports and the AI bar say is derived here
// from the same mock rows the tables show, so the numbers always agree.

import {
  CREWS, DAYS, EQUIPMENT, LEADS, SCORE_ROWS, equipName, hrs, lastName, pct, usd,
  type CrewId, type EquipId, type IronBlock, type Job, type Lead, type ScoreRow,
} from "./data";
import { calcQuote, type QuoteState } from "./quote";
import type { Intent, View } from "./store";
import { buildWork, unpaidWork } from "./work";

/** Work-order id of a scorecard row's invoice (see PAST_INVOICES). */
export const scoreRowWorkId = (rowId: string) => `WO-${2270 + SCORE_ROWS.findIndex((r) => r.id === rowId)}`;

// ── Schedule conflicts ───────────────────────────────────────

export interface Conflict {
  equip: EquipId;
  day: number;
  jobs: Job[];
  /** Set when the clash is with the shop, not another crew: why the machine is out. */
  maintenance?: string;
}

export const boardJobs = (jobs: Job[]) => jobs.filter((j) => j.week === "current");

/** A machine is in conflict when two crews need it the same day, or a job needs it while it is in the shop. */
export function findConflicts(jobs: Job[], blocks: IronBlock[] = []): Conflict[] {
  const out: Conflict[] = [];
  for (const e of EQUIPMENT) {
    for (let d = 0; d < 5; d++) {
      const using = jobs.filter((j) => j.day === d && j.equipment.includes(e.id));
      const shop = blocks.find((b) => b.equip === e.id && b.day === d);
      if (shop && using.length) out.push({ equip: e.id, day: d, jobs: using, maintenance: shop.reason });
      else if (new Set(using.map((j) => j.crew)).size > 1) out.push({ equip: e.id, day: d, jobs: using });
    }
  }
  return out;
}

const swap = (jobs: Job[], crew: CrewId, a: number, b: number) =>
  jobs.map((j) => (j.crew !== crew ? j : j.day === a ? { ...j, day: b } : j.day === b ? { ...j, day: a } : j));

/** Find the simplest day swap that clears every equipment conflict without moving a job already under way. */
export function suggestFix(jobs: Job[], c: Conflict, blocks: IronBlock[] = []): { crew: CrewId; from: number; to: number } | null {
  for (const crew of ["B", "A"] as CrewId[]) {
    const order = [0, 1, 2, 3, 4].filter((d) => d !== c.day).sort((x, y) => Math.abs(x - c.day) - Math.abs(y - c.day) || y - x);
    for (const to of order) {
      const locked = jobs.some((j) => j.crew === crew && (j.day === to || j.day === c.day) && j.status !== "scheduled");
      if (locked) continue;
      if (!jobs.some((j) => j.crew === crew && j.day === c.day)) continue;
      if (findConflicts(swap(jobs, crew, c.day, to), blocks).length === 0) return { crew, from: c.day, to };
    }
  }
  return null;
}

export function describeFix(jobs: Job[], f: { crew: CrewId; from: number; to: number }) {
  const names = (d: number) => jobs.filter((j) => j.crew === f.crew && j.day === d).map((j) => lastName(j.customer.name));
  const moving = names(f.from);
  const back = names(f.to);
  return `${moving.join(" + ")} moves to ${DAYS[f.to].short}${back.length ? `, ${back.join(" + ")} moves to ${DAYS[f.from].short}` : ""}`;
}

// ── Pipeline ─────────────────────────────────────────────────

export const openLeads = (quotedLeadIds: string[], leads: Lead[] = LEADS): Lead[] => leads.filter((l) => !quotedLeadIds.includes(l.id));

export type QuoteStatus = "draft" | "sent" | "approved";
export const quoteStatus = (q: QuoteState): QuoteStatus => (q.convertedJobId ? "approved" : q.sent ? "sent" : "draft");
export const quoteScope = (q: QuoteState) =>
  q.lines.length ? `${q.lines[0].desc}${q.lines.length > 1 ? ` + ${q.lines.length - 1} more` : ""}` : "Not scoped yet";

// ── Scorecard math ───────────────────────────────────────────

type K = "revenue" | "gross" | "overhead" | "net" | "quotedHrs" | "actualHrs";
export const sum = (rows: ScoreRow[], k: K) => rows.reduce((s, r) => s + r[k], 0);
export const perHr = (rows: ScoreRow[]) => sum(rows, "net") / Math.max(1, sum(rows, "actualHrs"));
export const marginOf = (rows: ScoreRow[]) => sum(rows, "net") / Math.max(1, sum(rows, "revenue"));

export const WEEK = {
  revenue: sum(SCORE_ROWS, "revenue"),
  gross: sum(SCORE_ROWS, "gross"),
  overhead: sum(SCORE_ROWS, "overhead"),
  net: sum(SCORE_ROWS, "net"),
  quoted: sum(SCORE_ROWS, "quotedHrs"),
  actual: sum(SCORE_ROWS, "actualHrs"),
  jobs: SCORE_ROWS.length,
};

export const crewRows = (c: CrewId) => SCORE_ROWS.filter((r) => r.crew === c);

export function byJobType() {
  const types = [...new Set(SCORE_ROWS.map((r) => r.type))];
  return types
    .map((type) => {
      const rows = SCORE_ROWS.filter((r) => r.type === type);
      return { type, jobs: rows.length, revenue: sum(rows, "revenue"), net: sum(rows, "net"), margin: marginOf(rows), perHr: perHr(rows) };
    })
    .sort((a, b) => b.margin - a.margin);
}

/** Finished jobs of the same kind as a scope being priced, for the quote builder's coaching line. */
const HISTORY: { test: RegExp; noun: string; rows: (r: ScoreRow) => boolean }[] = [
  { test: /storm|downed|emergency/i, noun: "storm cleanups", rows: (r) => r.type === "Storm cleanup" },
  { test: /stump|grind/i, noun: "stump jobs", rows: (r) => r.type === "Stump grinding" },
  { test: /prun|crown|deadwood|trim|clearance|hedge|raise/i, noun: "pruning jobs", rows: (r) => r.type === "Pruning" },
  { test: /remov|takedown|take down|fell|crane/i, noun: "removals", rows: (r) => /removal/i.test(r.type) },
];

export function historyFor(scope: string) {
  const kind = HISTORY.find((h) => h.test.test(scope));
  if (!kind) return null;
  const rows = SCORE_ROWS.filter(kind.rows);
  if (!rows.length) return null;
  return { noun: rows.length === 1 ? kind.noun.replace(/s$/, "") : kind.noun, jobs: rows.length, margin: marginOf(rows), perHr: perHr(rows) };
}

export const tightGateRows = () => SCORE_ROWS.filter((r) => r.tag.includes("gate"));
export const openYardRows = () => SCORE_ROWS.filter((r) => r.tag === "Open yard");

// ── Ask ArborFleet ───────────────────────────────────────────

export interface Answer {
  id: string;
  question: string;
  keywords: string[];
  headline: string;
  stats: { label: string; value: string; tone?: "good" | "bad" }[];
  /** `open` is a work-item id: the row becomes a link to its Job Detail drawer. */
  rows: { label: string; value: string; note?: string; tone?: "good" | "bad"; open?: string }[];
  link: { label: string; view: View; intent?: Intent };
}

export interface AnswerContext {
  jobs: Job[];
  quotes: QuoteState[];
  paidIds: string[];
  quotedLeadIds: string[];
  leads?: Lead[];
  invoicedIds?: string[];
}

export function buildAnswers({ jobs, quotes, paidIds, quotedLeadIds, invoicedIds, leads: allLeads }: AnswerContext): Answer[] {
  const a = crewRows("A");
  const b = crewRows("B");
  const bOver = [...b].filter((r) => r.actualHrs > r.quotedHrs).sort((x, y) => x.net / x.revenue - y.net / y.revenue);
  const types = byJobType();
  const unpaid = unpaidWork(buildWork({ jobs, quotes, paidIds, quotedLeadIds, invoicedIds, leads: allLeads }));
  const board = boardJobs(jobs);
  const thu = 3;
  const conflicts = findConflicts(board);
  const leads = openLeads(quotedLeadIds, allLeads);
  const sent = quotes.filter((q) => quoteStatus(q) === "sent" && !q.approved);

  return [
    {
      id: "crew-b",
      question: "Why was Crew B's margin down this week?",
      keywords: ["crew b", "margin", "down", "why", "danny", "over"],
      headline: `Crew B netted ${pct(marginOf(b))} against Crew A's ${pct(marginOf(a))}. Two jobs ran long and ate the difference.`,
      stats: [
        { label: "Crew B margin", value: pct(marginOf(b)), tone: "bad" },
        { label: "Hours over quote", value: `+${hrs(sum(b, "actualHrs") - sum(b, "quotedHrs"))}`, tone: "bad" },
        { label: "Net / crew-hr", value: usd(perHr(b)) },
      ],
      rows: bOver.map((r) => ({
        label: `${r.customer} · ${r.job}`,
        value: pct(r.net / r.revenue),
        note: `${hrs(r.quotedHrs)} quoted → ${hrs(r.actualHrs)} actual`,
        tone: "bad" as const,
        open: scoreRowWorkId(r.id),
      })),
      link: { label: "Inspect Vance in Reports", view: "reports", intent: { scoreRow: "s5" } },
    },
    {
      id: "best-type",
      question: "What's our highest-margin job type?",
      keywords: ["highest", "best", "margin", "job type", "type", "profitable", "most"],
      headline: `${types[0].type} leads at ${pct(types[0].margin)} net, ${usd(types[0].perHr)} per crew-hour. ${types[types.length - 1].type} is last at ${pct(types[types.length - 1].margin)}.`,
      stats: [
        { label: "Top type", value: types[0].type, tone: "good" },
        { label: "Net / crew-hr", value: usd(types[0].perHr), tone: "good" },
        { label: "Week average", value: pct(WEEK.net / WEEK.revenue) },
      ],
      rows: types.map((t) => ({ label: t.type, value: pct(t.margin), note: `${t.jobs} ${t.jobs === 1 ? "job" : "jobs"} · ${usd(t.perHr)}/hr`, tone: t.margin >= 0.25 ? ("good" as const) : t.margin < 0.1 ? ("bad" as const) : undefined })),
      link: { label: "Open Margin by Job Type", view: "reports", intent: { report: "type" } },
    },
    {
      id: "unpaid",
      question: "Show unpaid invoices",
      keywords: ["unpaid", "invoice", "invoices", "owed", "outstanding", "receivable", "paid"],
      headline: unpaid.length
        ? `${unpaid.length} ${unpaid.length === 1 ? "invoice is" : "invoices are"} open for ${usd(unpaid.reduce((s, r) => s + r.value, 0))}.`
        : "Every invoice is paid. Nothing outstanding.",
      stats: [
        { label: "Outstanding", value: usd(unpaid.reduce((s, r) => s + r.value, 0)), tone: unpaid.length ? "bad" : "good" },
        { label: "Open invoices", value: String(unpaid.length) },
      ],
      rows: unpaid.map((r) => ({ label: `${r.client} · ${r.scope}`, value: usd(r.value), note: `${r.id} · ${r.note ?? "Unpaid"}`, open: r.id })),
      link: { label: "Open unpaid in Jobs & Billing", view: "jobs", intent: { jobsFilter: "unpaid" } },
    },
    {
      id: "thursday",
      question: "Who is open Thursday?",
      keywords: ["open", "thursday", "thu", "available", "free", "capacity", "who"],
      headline: (() => {
        const free = (["A", "B"] as CrewId[]).filter((c) => !board.some((j) => j.crew === c && j.day === thu));
        return free.length
          ? `Crew ${free.join(" and Crew ")} ${free.length === 1 ? "has" : "have"} nothing booked Thu ${DAYS[thu].date}.`
          : `Both crews are booked Thu ${DAYS[thu].date}.`;
      })(),
      stats: (["A", "B"] as CrewId[]).map((c) => {
        const h = board.filter((j) => j.crew === c && j.day === thu).reduce((s, j) => s + j.hours, 0);
        return { label: `Crew ${c} · Thu`, value: h ? `${hrs(h)} booked` : "Open", tone: h ? undefined : ("good" as const) };
      }),
      rows: [
        ...board.filter((j) => j.day === thu).map((j) => ({ label: `Crew ${j.crew} · ${lastName(j.customer.name)}`, value: hrs(j.hours), note: j.title, open: j.id })),
        {
          label: "Iron in the yard Thursday",
          value: String(EQUIPMENT.filter((e) => !board.some((j) => j.day === thu && j.equipment.includes(e.id))).length),
          note: EQUIPMENT.filter((e) => !board.some((j) => j.day === thu && j.equipment.includes(e.id))).map((e) => e.short).join(", ") || "All out",
        },
      ],
      link: { label: "Open Schedule & Iron", view: "schedule" },
    },
    {
      id: "conflicts",
      question: "Any equipment conflicts this week?",
      keywords: ["conflict", "spider", "lift", "double", "booked", "equipment", "iron"],
      headline: conflicts.length
        ? `${equipName(conflicts[0].equip)} is double-booked ${DAYS[conflicts[0].day].short} ${DAYS[conflicts[0].day].date}.`
        : "No conflicts. Every piece of iron is in one place per day.",
      stats: [{ label: "Conflicts", value: String(conflicts.length), tone: conflicts.length ? "bad" : "good" }],
      rows: conflicts.flatMap((c) => c.jobs.map((j) => ({ label: `Crew ${j.crew} · ${lastName(j.customer.name)}`, value: usd(j.price), note: j.title, tone: "bad" as const, open: j.id }))),
      link: { label: conflicts.length ? "Resolve on Schedule & Iron" : "Open Schedule & Iron", view: "schedule", intent: { conflict: true } },
    },
    {
      id: "pnl",
      question: "How did we do last week?",
      keywords: ["p&l", "pnl", "profit", "revenue", "week", "how did we do", "net", "last week"],
      headline: `${usd(WEEK.revenue)} billed across ${WEEK.jobs} jobs. ${usd(WEEK.gross)} gross (${pct(WEEK.gross / WEEK.revenue)}), ${usd(WEEK.net)} real net after overhead (${pct(WEEK.net / WEEK.revenue)}).`,
      stats: [
        { label: "Revenue", value: usd(WEEK.revenue) },
        { label: "Gross profit", value: usd(WEEK.gross) },
        { label: "Real net profit", value: usd(WEEK.net), tone: "good" },
      ],
      rows: (["A", "B"] as CrewId[]).map((c) => ({ label: `Crew ${c} · ${CREWS[c].focus}`, value: usd(sum(crewRows(c), "net")), note: `${pct(marginOf(crewRows(c)))} margin on ${usd(sum(crewRows(c), "revenue"))}` })),
      link: { label: "Open Weekly P&L", view: "reports", intent: { report: "pnl" } },
    },
    {
      id: "pipeline",
      question: "Which leads and quotes are waiting?",
      keywords: ["pipeline", "leads", "lead", "quotes", "waiting", "sent", "follow"],
      headline: `${leads.length} ${leads.length === 1 ? "lead needs" : "leads need"} a quote (${usd(leads.reduce((s, l) => s + l.estValue, 0))}) and ${sent.length} sent quotes are out for ${usd(sent.reduce((s, q) => s + calcQuote(q).total, 0))}.`,
      stats: [
        { label: "Needs quote", value: String(leads.length), tone: leads.length ? "bad" : "good" },
        { label: "Sent, awaiting yes", value: String(sent.length) },
      ],
      rows: [
        ...leads.map((l) => ({ label: `${l.customer.name} · ${l.pin.title}`, value: usd(l.estValue), note: `Lead · ${l.received} · ${l.source}`, open: l.id.replace("lead-", "LD-10") })),
        ...sent.map((q) => ({ label: `${q.customer.name} · ${q.id}`, value: usd(calcQuote(q).total), note: q.sent, open: q.id })),
      ],
      link: { label: "Open leads in Jobs & Billing", view: "jobs", intent: { jobsFilter: "leads" } },
    },
  ];
}

/** Rank the canned answers against free text. Empty query returns them all in order. */
export function matchAnswers(answers: Answer[], query: string): Answer[] {
  const q = query.toLowerCase().trim();
  if (!q) return answers;
  const words = q.split(/\s+/).filter((w) => w.length > 1);
  return answers
    .map((a) => {
      const hay = `${a.question} ${a.keywords.join(" ")}`.toLowerCase();
      const score = (hay.includes(q) ? 4 : 0) + words.filter((w) => hay.includes(w)).length;
      return { a, score };
    })
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score)
    .map((x) => x.a);
}
