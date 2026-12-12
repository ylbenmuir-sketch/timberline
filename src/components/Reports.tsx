"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CalendarDays, ChevronDown, ChevronRight, Download, ListFilter, Sparkles } from "lucide-react";
import { ADDONS, COST_SPLIT, CREWS, EQUIPMENT, EQUIP_ROI, FUEL_COST, OVERHEAD_RATE, SCORE_ROWS, SCORE_WEEK, TODAY, WEEKLY_TREND, hrs, pct, usd, type CrewId, type ScoreRow } from "@/lib/data";
import { WEEK, byJobType, crewRows, marginOf, openYardRows, perHr, scoreRowWorkId, sum, tightGateRows } from "@/lib/insights";
import { useStore, useWork, type ReportKey } from "@/lib/store";
import { bookkeeperCsv } from "@/lib/work";
import { Grow, Tip, TipRow } from "./charts";
import { Btn, CREW_BG, CREW_TEXT, Callout, Card, CardHead, Chip, CrewAvatar, CrewChip, EASE, KpiStrip, Meter, PageHeader, ROW, ROWS, Tabs, TextAction, Th, Toggle, UTabs, cx, marginText } from "./ui";

type Filter = "all" | "high" | "over";

const REPORTS: { key: ReportKey; label: string; count?: number }[] = [
  { key: "pnl", label: "Weekly summary" },
  { key: "costing", label: "Job costing", count: SCORE_ROWS.length },
  { key: "crews", label: "Crews" },
  { key: "type", label: "Job types" },
  { key: "iron", label: "Equipment ROI" },
  { key: "gate", label: "Pricing rules" },
];

/** `7.5`, `62`: hours without the unit, for `62 / 69.5 h`. */
const hNum = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const money = (n: number) => (n < 0 ? `−${usd(-n)}` : usd(n));
const AVG_RATE = (CREWS.A.rate + CREWS.B.rate) / 2;

const isHigh = (r: ScoreRow) => r.net / r.revenue >= 0.25;
const isOver = (r: ScoreRow) => (r.actualHrs - r.quotedHrs) / r.quotedHrs > 0.1;

export function Reports() {
  const { intent, toast } = useStore();
  const { work } = useWork();
  const [report, setReport] = useState<ReportKey>(intent?.scoreRow ? "costing" : (intent?.report ?? "pnl"));

  const exportCsv = () => {
    const { csv, rows } = bookkeeperCsv(work);
    const name = `ridgeway-bookkeeper-${TODAY.date.toLowerCase().replace(" ", "-")}.csv`;
    // The BOM keeps Excel from mangling the en dash in "Dec 7 – 11".
    const url = URL.createObjectURL(new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Exported ${rows} finished jobs · ${name}`);
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Reports">
        <span className="num inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg border border-line-strong bg-white px-3 text-[13px] font-semibold text-ink">
          <CalendarDays className="size-4 text-muted" strokeWidth={1.75} />{SCORE_WEEK}, 2026<ChevronDown className="ml-3 size-4 text-muted" />
        </span>
        <Btn size="md" onClick={exportCsv}><Download className="size-4" strokeWidth={1.9} />Export</Btn>
      </PageHeader>

      <UTabs<ReportKey> label="Reports" value={report} onChange={setReport} items={REPORTS} />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={report} className="space-y-4" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.22, ease: EASE } }} exit={{ opacity: 0, transition: { duration: 0.08 } }}>
          {report === "pnl" && <WeeklySummary onReport={setReport} />}
          {report === "costing" && <JobCosting focusRow={intent?.scoreRow ?? null} />}
          {report === "crews" && <ReportCard title="Crew A vs. Crew B" meta={`Week of ${SCORE_WEEK}`}><CrewReport /></ReportCard>}
          {report === "type" && <ReportCard title="Net margin by job type" meta={`${WEEK.jobs} jobs · after ${OVERHEAD_RATE * 100}% overhead`}><TypeReport /></ReportCard>}
          {report === "iron" && <ReportCard title="Equipment ROI" meta="Revenue worked per dollar of machine cost"><IronReport /></ReportCard>}
          {report === "gate" && <PricingRules />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function ReportCard({ title, meta, children }: { title: string; meta?: string; children: ReactNode }) {
  return (
    <Card label={title}>
      <CardHead title={title} meta={meta} className="border-b border-line" />
      <div className="px-5 pb-6 pt-6">{children}</div>
    </Card>
  );
}

// ── Weekly summary ───────────────────────────────────────────

const OVER_TREND = [4, 5.5, 3.5, 6, 4.5, 6.5, 5, 6, 5.5, 7, 6, WEEK.actual - WEEK.quoted];

function WeeklySummary({ onReport }: { onReport: (r: ReportKey) => void }) {
  const { revenue, gross, net, quoted, actual } = WEEK;
  const over = actual - quoted;
  return (
    <>
      <KpiStrip
        label="Week at a glance"
        items={[
          { label: "Revenue", value: usd(revenue), sub: `${WEEK.jobs} jobs completed`, spark: { data: WEEKLY_TREND.map((w) => w.revenue) } },
          { label: "Gross profit", value: usd(gross), sub: `${pct(gross / revenue)} gross margin`, spark: { data: WEEKLY_TREND.map((w) => w.net + w.revenue * OVERHEAD_RATE), tone: "sky" } },
          { label: "Net profit", value: usd(net), sub: `${pct(net / revenue)} net margin`, spark: { data: WEEKLY_TREND.map((w) => w.net) } },
          { label: "Hours over estimate", value: `+${hNum(over)} h`, sub: `${usd(over * AVG_RATE)} in extra labor`, spark: { data: OVER_TREND, tone: "orange" } },
        ]}
      />

      <div className="grid grid-cols-[minmax(0,65fr)_minmax(0,35fr)] items-stretch gap-4">
        <Card label="Where the money went">
          <CardHead title="Where the money went" right={<span className="num text-[13px] text-muted">{WEEK.jobs} jobs · 2 crews</span>} />
          <Waterfall />
        </Card>

        <Card label="Net profit by crew" className="flex flex-col">
          <CardHead title="Net profit by crew" className="border-b border-line" right={<TextAction onClick={() => onReport("crews")}>Compare</TextAction>} />
          <ul className="flex flex-1 flex-col divide-y divide-line px-5">
            {(["A", "B"] as CrewId[]).map((c) => {
              const rs = crewRows(c);
              return (
                <li key={c} className="flex flex-1 flex-col justify-center py-5">
                  <div className="flex items-center gap-3">
                    <CrewAvatar crew={c} />
                    <div className="min-w-0 flex-1 leading-tight">
                      <p className="text-sm font-semibold">Crew {c}</p>
                      <p className="mt-0.5 truncate text-[13px] text-muted">{CREWS[c].foreman}</p>
                    </div>
                    <p className="num text-2xl font-semibold tracking-[-0.02em]">{usd(sum(rs, "net"))}</p>
                  </div>
                  <Meter frac={sum(rs, "net") / (sum(crewRows("A"), "net") * 1.4)} tone={CREW_BG[c]} className="mt-4 !h-1.5" />
                  <p className="num mt-3 flex items-baseline justify-between text-[13px]">
                    <span className="text-muted">{usd(sum(rs, "revenue"))} revenue</span>
                    <span className={cx("font-semibold", CREW_TEXT[c])}>{pct(marginOf(rs))} margin</span>
                  </p>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <Insights onReview={() => onReport("costing")} />
    </>
  );
}

const COST_LABELS = ["Labor", "Equipment", "Disposal"];
const TAN = "#E8A971";
const AXIS_MAX = 20000;
const PLOT_H = 236;

/** Revenue walks down through job costs to gross profit, then through overhead to what is really kept. */
function Waterfall() {
  const { revenue, gross, overhead, net } = WEEK;
  const [hot, setHot] = useState<string | null>(null);
  const steps: { label: string; amount: number; start: number; fill: string; kind: "total" | "cost" | "net" }[] = [
    { label: "Revenue", amount: revenue, start: 0, fill: "#0C2B1E", kind: "total" },
    ...COST_SPLIT.map((c, i) => ({ label: COST_LABELS[i], amount: -c.amount, start: revenue - COST_SPLIT.slice(0, i + 1).reduce((s, x) => s + x.amount, 0), fill: TAN, kind: "cost" as const })),
    { label: "Gross profit", amount: gross, start: 0, fill: "#6FA088", kind: "total" },
    { label: "Overhead", amount: -overhead, start: net, fill: TAN, kind: "cost" },
    { label: "Net profit", amount: net, start: 0, fill: "#146C43", kind: "net" },
  ];
  const ticks = [0, 5000, 10000, 15000, 20000];
  return (
    <div className="px-5 pb-5 pt-5" role="img" aria-label={`Waterfall: ${usd(revenue)} revenue, ${usd(gross)} gross profit, ${usd(net)} net profit`}>
      <div className="flex">
        <div className="relative w-11 shrink-0" style={{ height: PLOT_H }} aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="num absolute left-0 translate-y-1/2 text-xs leading-none text-muted" style={{ bottom: `${(t / AXIS_MAX) * 100}%` }}>{t ? `$${t / 1000}k` : "$0"}</span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1" style={{ height: PLOT_H }} onPointerLeave={() => setHot(null)}>
          {ticks.map((t) => (
            <span key={t} className={cx("pointer-events-none absolute inset-x-0 border-t", t ? "border-dashed border-line" : "border-line-strong")} style={{ bottom: `${(t / AXIS_MAX) * 100}%` }} />
          ))}
          <div className="absolute inset-0 flex">
            {steps.map((s, i) => {
              const h = Math.abs(s.amount) / AXIS_MAX;
              const b = s.start / AXIS_MAX;
              const cost = s.kind === "cost";
              // The level this step hands to the next one: the bottom of a cost, the top of a total.
              const level = cost ? b : b + h;
              return (
                <div key={s.label} className="relative h-full min-w-0 flex-1" onPointerEnter={() => setHot(s.label)}>
                  {i < steps.length - 1 && <span className="pointer-events-none absolute left-[88%] w-[24%] border-t border-dashed border-faint/70" style={{ bottom: `${level * 100}%` }} />}
                  <div className={cx("absolute inset-x-[12%] transition-opacity duration-150", hot && hot !== s.label && "opacity-50")} style={{ bottom: `${b * 100}%`, height: `${h * 100}%` }}>
                    <motion.div className="size-full rounded-[3px]" style={{ background: s.fill, originY: cost ? 0 : 1 }} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.45, ease: EASE, delay: i * 0.06 }} />
                    <motion.p className={cx("num absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-[13px] font-semibold", s.kind === "net" ? "text-emerald" : "text-ink")} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 + i * 0.06 }}>
                      {money(s.amount)}
                    </motion.p>
                    <Tip show={hot === s.label} className={cx("top-0 space-y-0.5", i < steps.length - 2 ? "left-full ml-2" : "right-full mr-2")}>
                      <p className="font-semibold text-white">{s.label}</p>
                      <TipRow label="Amount" value={money(s.amount)} />
                      <TipRow label="Of revenue" value={pct(Math.abs(s.amount) / revenue)} tone={cost ? "text-gold" : "text-mint"} />
                    </Tip>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="mt-3 flex pl-11">
        {steps.map((s) => (
          <p key={s.label} className={cx("min-w-0 flex-1 whitespace-nowrap text-center text-xs", s.kind === "net" || hot === s.label ? "font-semibold text-ink" : "text-muted")}>{s.label}</p>
        ))}
      </div>
    </div>
  );
}

const WORDS = ["No", "One", "Two", "Three", "Four", "Five"];
const hoursWord = (n: number) => `${hNum(n)} ${n === 1 ? "hour" : "hours"}`;

function Insights({ onReview }: { onReview: () => void }) {
  const [open, setOpen] = useState(true);
  const over = WEEK.actual - WEEK.quoted;
  const worst = [...SCORE_ROWS].map((r) => ({ r, d: r.actualHrs - r.quotedHrs })).sort((a, b) => b.d - a.d).slice(0, 2);
  const top = worst.reduce((s, w) => s + w.d, 0);
  const [a, b] = worst;
  return (
    <Callout label="Timberline insights">
      <div className="flex items-center gap-8 px-6 pb-5 pt-5">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-sm font-medium text-mist"><Sparkles className="size-[18px] text-mint" strokeWidth={1.75} />Timberline insights</p>
          <h2 className="num mt-3 text-[22px] font-semibold leading-7 tracking-[-0.01em]">{WORDS[worst.length]} jobs accounted for {hNum(top)} of your {hNum(over)} extra hours.</h2>
          <p className="num mt-2 text-sm text-mist">
            {a.d === b.d ? `${a.r.customer} and ${b.r.customer} each ran ${hoursWord(a.d)} over.` : `${a.r.customer} ran ${hoursWord(a.d)} over and ${b.r.customer} ran ${hoursWord(b.d)} over.`} Review labor and hauling before the next removal estimate.
          </p>
        </div>
        <Btn variant="lime" size="md" className="!h-10 !px-4" onClick={onReview}><ArrowRight className="size-4" />Review job costs</Btn>
      </div>
      <div className="border-t border-white/10 px-6">
        <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex h-11 w-full items-center gap-2 text-left text-[13px] font-semibold text-white">
          <ChevronDown className={cx("size-4 text-sage transition-transform duration-200", !open && "-rotate-90")} />
          Where to improve this week
          <span className="num font-normal text-sage">· from the {SCORE_WEEK} jobs</span>
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: EASE }} className="overflow-hidden">
              <WhereToImprove />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Callout>
  );
}

/** Three plain sentences off the week's own numbers: the weakest work, where the hours went, and the one pricing move. */
function WhereToImprove() {
  const types = [...byJobType()].sort((a, b) => a.perHr - b.perHr);
  const worst = types[0];
  const worstRow = SCORE_ROWS.filter((r) => r.type === worst.type).sort((a, b) => a.net - b.net)[0];
  const tight = tightGateRows();
  const tightOver = sum(tight, "actualHrs") - sum(tight, "quotedHrs");
  const tightCrew = tight[0]?.crew ?? "A";
  const haul = SCORE_ROWS.filter((r) => r.tag === "Wood haul");
  const haulOver = sum(haul, "actualHrs") - sum(haul, "quotedHrs");
  const weekOver = WEEK.actual - WEEK.quoted;
  const buffer = sum(tight, "revenue") * 0.25;
  const haulPrice = ADDONS.find((a) => a.key === "haul")!.price;
  const strong = "font-semibold text-white";
  const items = [
    { head: "Least per crew-hour", body: <><span className={strong}>{worst.type}</span> netted {usd(worst.perHr)} a crew-hour against a week average of {usd(perHr(SCORE_ROWS))}. The {worstRow.customer} job kept {usd(worstRow.net)} of {usd(worstRow.revenue)}.</> },
    { head: `What drove the +${hrs(weekOver)} overrun`, body: <><span className={strong}>Crew {tightCrew} behind gates under 48″</span> ran +{hrs(tightOver)} on {tight.length} removals, and the unpriced wood haul at {haul[0]?.customer} added +{hrs(haulOver)} for Crew {haul[0]?.crew}.</> },
    { head: "The pricing move for next week", body: <><span className={strong}>Add 25% to every tight-gate removal and price hauling as its own {usd(haulPrice)} line.</span> On last week&apos;s jobs that is about +{usd(buffer + haulPrice * haul.length)} of net.</> },
  ];
  return (
    <ol className="grid grid-cols-3 gap-8 pb-5 pt-1" data-testid="where-to-improve">
      {items.map((it, i) => (
        <li key={it.head}>
          <p className="flex items-center gap-2 text-xs font-medium text-sage">
            <span className="num grid size-[18px] shrink-0 place-items-center rounded-[5px] bg-white/[0.12] text-[11px] font-semibold text-white">{i + 1}</span>
            {it.head}
          </p>
          <p className="num mt-2 text-[13px] leading-relaxed text-mist">{it.body}</p>
        </li>
      ))}
    </ol>
  );
}

// ── Job costing ──────────────────────────────────────────────

const TD = "px-3 py-2.5 first:pl-5 last:pr-5";

function JobCosting({ focusRow }: { focusRow: string | null }) {
  const { openJob, toast } = useStore();
  const [filter, setFilter] = useState<Filter>(focusRow ? "over" : "all");
  const focusRef = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    if (focusRow) focusRef.current?.scrollIntoView({ block: "center" });
  }, [focusRow]);
  const rows = SCORE_ROWS.filter((r) => (filter === "high" ? isHigh(r) : filter === "over" ? isOver(r) : true));

  return (
    <Card className="overflow-hidden" label="Job profitability">
      <CardHead
        title="Job profitability"
        meta={<span className="text-[13px] text-muted">After {OVERHEAD_RATE * 100}% overhead</span>}
        className="!min-h-[64px]"
        right={
          <div className="flex items-center gap-3">
            <Tabs<Filter>
              label="Filter jobs"
              value={filter}
              onChange={setFilter}
              items={[
                { key: "all", label: "All", count: SCORE_ROWS.length },
                { key: "high", label: "High margin", count: SCORE_ROWS.filter(isHigh).length },
                { key: "over", label: "Over hours", count: SCORE_ROWS.filter(isOver).length },
              ]}
            />
            <Btn size="md" onClick={() => toast("Use All, High margin or Over hours to filter this week", "info")}><ListFilter className="size-4" strokeWidth={1.9} />Filter</Btn>
          </div>
        }
      />
      <table className="w-full text-[13px]">
        <thead>
          <tr className="border-y border-line bg-canvas/70">
            <Th className="!px-3 first:!pl-5">Job</Th>
            <Th className="!px-3">Crew</Th>
            <Th className="!px-3">Quoted / actual</Th>
            <Th className="!px-3" right>Revenue</Th>
            <Th className="!px-3" right>Gross</Th>
            <Th className="!px-3" right>Net profit</Th>
            <Th className="!px-3 !pl-8">Net margin</Th>
            <Th className="!px-3" right>Net / hr</Th>
            <Th className="w-10 !px-3 last:!pr-5" />
          </tr>
        </thead>
        <motion.tbody key={filter} variants={ROWS} initial="hidden" animate="show">
          {rows.map((r) => {
            const diff = r.actualHrs - r.quotedHrs;
            const hot = r.id === focusRow;
            const m = r.net / r.revenue;
            return (
              <motion.tr
                key={r.id}
                variants={ROW}
                ref={hot ? focusRef : undefined}
                onClick={() => openJob(scoreRowWorkId(r.id))}
                tabIndex={0}
                onKeyDown={(e) => e.key === "Enter" && openJob(scoreRowWorkId(r.id))}
                className={cx("group cursor-pointer border-b border-line transition-colors duration-150 hover:bg-canvas/70", hot && "animate-flash shadow-[inset_3px_0_0_0_var(--color-emerald)]")}
              >
                <td className={TD}>
                  <p className="whitespace-nowrap font-semibold leading-tight">{r.customer}</p>
                  <p className="mt-1 whitespace-nowrap text-xs leading-tight text-muted">{r.job}</p>
                </td>
                <td className={TD}><CrewChip crew={r.crew} className="!font-normal" /></td>
                <td className={cx(TD, "num whitespace-nowrap")}>
                  <span className="inline-block w-[84px]">{hNum(r.quotedHrs)} / {hNum(r.actualHrs)} h</span>
                  {diff > 0 && <span className={cx("inline-flex h-[22px] items-center rounded-full px-2 text-xs font-semibold", isOver(r) ? "bg-danger-tint text-over" : "bg-warn-tint text-[#B4530A]")}>+{hNum(diff)} h</span>}
                </td>
                <td className={cx(TD, "num whitespace-nowrap text-right")}>{usd(r.revenue)}</td>
                <td className={cx(TD, "num whitespace-nowrap text-right text-muted")}>{usd(r.gross)}</td>
                <td className={cx(TD, "num whitespace-nowrap text-right font-semibold")}>{usd(r.net)}</td>
                <td className={cx(TD, "whitespace-nowrap !pl-8")}>
                  <span className="flex items-center gap-4">
                    <span className="h-1 w-[60px] shrink-0 overflow-hidden rounded-full bg-pill" aria-hidden>
                      <Grow frac={Math.max(0.04, m / 0.45)} delay={0.1} className={cx("rounded-full", m >= 0.2 ? "bg-emerald" : m >= 0.1 ? "bg-[#C8611A]" : "bg-conflict")} />
                    </span>
                    <span className={cx("num font-semibold", marginText(m))}>{pct(m)}</span>
                  </span>
                </td>
                <td className={cx(TD, "num whitespace-nowrap text-right")}>{usd(r.net / r.actualHrs)}</td>
                <td className={cx(TD, "text-right")}><ChevronRight className="ml-auto size-4 text-faint transition group-hover:translate-x-0.5 group-hover:text-ink" /></td>
              </motion.tr>
            );
          })}
        </motion.tbody>
        <tfoot>
          <tr className="num text-sm font-semibold">
            <td className={cx(TD, "whitespace-nowrap !py-4")} colSpan={2}>{filter === "all" ? "Week total" : `${rows.length} jobs`}</td>
            <td className={cx(TD, "whitespace-nowrap")}>{hNum(sum(rows, "quotedHrs"))} / {hNum(sum(rows, "actualHrs"))} h</td>
            <td className={cx(TD, "text-right")}>{usd(sum(rows, "revenue"))}</td>
            <td className={cx(TD, "text-right")}>{usd(sum(rows, "gross"))}</td>
            <td className={cx(TD, "text-right text-emerald")}>{usd(sum(rows, "net"))}</td>
            <td className={cx(TD, "!pl-8")}><span className="inline-block w-[76px]" />{pct(marginOf(rows))}</td>
            <td className={cx(TD, "text-right")}>{usd(perHr(rows))}</td>
            <td />
          </tr>
        </tfoot>
      </table>
    </Card>
  );
}

// ── Pricing rules ────────────────────────────────────────────

function PricingRules() {
  const { rules, toggleRule, toast } = useStore();
  const tight = tightGateRows();
  const open = openYardRows();
  const oak = SCORE_ROWS.find((r) => r.id === "s5")!;
  const storm = SCORE_ROWS.filter((r) => r.type === "Storm cleanup");
  const insights = [
    { id: "gate", title: `Tight gates net ${usd(perHr(tight))}/hr`, chip: `vs ${usd(perHr(open))} open yard`, action: "Add a 25% tight-gate buffer", done: "25% tight-gate buffer", live: "25% tight-gate buffer on new quotes" },
    { id: "haul", title: `Vance oak ran ${hrs(oak.actualHrs - oak.quotedHrs)} over`, chip: "Hauling unpriced", action: "Price hauling as its own line", done: "Hauling as its own line", live: "Hauling priced as its own line" },
    { id: "best", title: `Storm cleanup nets ${usd(perHr(storm))}/hr`, chip: "Best on the board", action: "Flag high-margin storm and crane leads", done: "High-margin lead flag", live: "Flagging high-margin storm and crane leads" },
  ];
  return (
    <>
      <div className="grid grid-cols-3 gap-4" role="group" aria-label="Pricing rules">
        {insights.map((ins, i) => {
          const on = rules.includes(ins.id);
          return (
            <Card key={ins.id} className={cx("flex flex-col px-5 py-4 transition-colors duration-150", on && "!border-emerald/40")}>
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-xs font-medium text-muted">
                  Rule {i + 1}
                  <span className={cx("inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold", on ? "bg-tint text-emerald" : "bg-pill/80 text-muted")}>{on ? "Active" : "Off"}</span>
                </span>
                <Toggle on={on} label={ins.done} onChange={() => { toggleRule(ins.id); toast(on ? `Rule off · ${ins.done}` : `Rule on · ${ins.done}`, on ? "info" : "ok"); }} />
              </div>
              <p className="num mt-3 text-[15px] font-semibold leading-snug">{ins.title}</p>
              <span className="mt-2 flex"><Chip tone={on ? "good" : "neutral"}>{ins.chip}</Chip></span>
              <p className={cx("mt-3 text-[13px] font-medium", on ? "text-emerald" : "text-muted")}>{on ? ins.live : ins.action}</p>
            </Card>
          );
        })}
      </div>
      <ReportCard title="Tight-gate impact" meta="Removals behind gates under 48″ vs. open yards"><GateReport ruleOn={rules.includes("gate")} /></ReportCard>
    </>
  );
}

// ── Report building blocks ───────────────────────────────────

const SPLIT = "grid grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-8";

function Takeaway({ children }: { children: ReactNode }) {
  return (
    <div className="flex gap-2.5 rounded-lg bg-tint/60 px-4 py-3 text-[13px] leading-relaxed text-ink">
      <Sparkles className="mt-1 size-3.5 shrink-0 text-emerald" strokeWidth={1.9} />
      <p className="num">{children}</p>
    </div>
  );
}

function Tile({ label, value, sub, tone }: { label: ReactNode; value: ReactNode; sub?: ReactNode; tone?: string }) {
  return (
    <div className="rounded-lg border border-line bg-white px-3.5 py-2.5">
      <div className="text-[11px] font-medium text-muted">{label}</div>
      <p className={cx("num mt-0.5 text-base font-semibold leading-tight", tone)}>{value}</p>
      {sub && <p className="num mt-0.5 whitespace-nowrap text-[11px] text-muted">{sub}</p>}
    </div>
  );
}

interface BarRow {
  key: string;
  label: string;
  note?: ReactNode;
  frac: number;
  fill: string;
  value: string;
  sub?: string;
  tip: ReactNode;
}

/** Horizontal bar comparison: bars grow in, the hovered row lifts and shows its numbers. */
function HBars({ rows, marker }: { rows: BarRow[]; marker?: { frac: number; label: string } }) {
  const [hot, setHot] = useState<string | null>(null);
  return (
    <div className="space-y-1" onPointerLeave={() => setHot(null)}>
      {rows.map((r, i) => (
        <div
          key={r.key}
          onPointerEnter={() => setHot(r.key)}
          className={cx("grid grid-cols-[176px_minmax(0,1fr)_88px] items-center gap-3 rounded-lg px-2 py-1.5 transition duration-150", hot === r.key && "bg-canvas/80", hot && hot !== r.key && "opacity-50")}
        >
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium leading-tight">{r.label}</p>
            {r.note && <div className="num mt-0.5 whitespace-nowrap text-[11px] leading-tight text-muted">{r.note}</div>}
          </div>
          <div className="relative h-5">
            <div className="absolute inset-0 overflow-hidden rounded-md bg-pill/50">
              <Grow frac={Math.max(0.02, r.frac)} delay={i * 0.05} className={cx("rounded-md", r.fill)} />
            </div>
            {marker && (
              <span className="absolute -inset-y-1.5 w-px bg-ink/50" style={{ left: `${marker.frac * 100}%` }}>
                {i === 0 && <span className="num absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-medium text-muted">{marker.label}</span>}
              </span>
            )}
            <Tip
              show={hot === r.key}
              className="top-1/2 -translate-y-1/2 space-y-0.5"
              style={r.frac > 0.55 ? { right: `calc(${(1 - Math.min(1, r.frac)) * 100}% + 8px)` } : { left: `calc(${Math.max(0.02, r.frac) * 100}% + 8px)` }}
            >
              {r.tip}
            </Tip>
          </div>
          <p className="num text-right text-[13px] font-semibold leading-tight">
            {r.value}
            {r.sub && <span className="block text-[11px] font-normal text-muted">{r.sub}</span>}
          </p>
        </div>
      ))}
    </div>
  );
}

// ── Reports ──────────────────────────────────────────────────

function TypeReport() {
  const types = byJobType();
  const avg = WEEK.net / WEEK.revenue;
  const scale = 0.5;
  const last = types[types.length - 1];
  return (
    <div className={SPLIT}>
      <div className="pt-4">
        <HBars
          marker={{ frac: avg / scale, label: `avg ${pct(avg)}` }}
          rows={types.map((t) => ({
            key: t.type,
            label: t.type,
            note: `${t.jobs} ${t.jobs === 1 ? "job" : "jobs"} · ${usd(t.revenue)}`,
            frac: t.margin / scale,
            fill: t.margin >= 0.25 ? "bg-emerald" : t.margin >= 0.1 ? "bg-[#6FA088]" : "bg-conflict/80",
            value: pct(t.margin),
            sub: `${usd(t.perHr)}/hr`,
            tip: (
              <>
                <p className="font-semibold text-white">{t.type}</p>
                <TipRow label="Revenue" value={usd(t.revenue)} />
                <TipRow label="Real net" value={usd(t.net)} />
                <TipRow label="Net / crew-hr" value={usd(t.perHr)} tone={t.margin >= avg ? "text-mint" : "text-gold"} />
              </>
            ),
          }))}
        />
      </div>
      <div className="space-y-2.5">
        <Takeaway>{types[0].type} leads at {pct(types[0].margin)}. {last.type} trails at {pct(last.margin)}.</Takeaway>
        <div className="grid grid-cols-2 gap-2.5">
          <Tile label="Best $/hr" value={`${usd(types[0].perHr)}/hr`} sub={types[0].type} tone="text-leaf" />
          <Tile label="Weakest $/hr" value={`${usd(last.perHr)}/hr`} sub={last.type} tone="text-over" />
        </div>
      </div>
    </div>
  );
}

function CrewReport() {
  const [hot, setHot] = useState<string | null>(null);
  const stat = (c: CrewId) => {
    const rs = crewRows(c);
    return { rev: sum(rs, "revenue"), net: sum(rs, "net"), margin: marginOf(rs), hr: perHr(rs), over: sum(rs, "actualHrs") - sum(rs, "quotedHrs"), q: sum(rs, "quotedHrs"), a: sum(rs, "actualHrs") };
  };
  const A = stat("A");
  const B = stat("B");
  const metrics: { label: string; a: number; b: number; fmt: (n: number) => string; lowerWins?: boolean }[] = [
    { label: "Revenue", a: A.rev, b: B.rev, fmt: usd },
    { label: "Real net", a: A.net, b: B.net, fmt: usd },
    { label: "Net margin", a: A.margin, b: B.margin, fmt: pct },
    { label: "Net / crew-hr", a: A.hr, b: B.hr, fmt: usd },
    { label: "Hours over", a: A.over, b: B.over, fmt: (n) => `+${hrs(n)}`, lowerWins: true },
  ];
  return (
    <div className={SPLIT}>
      <div onPointerLeave={() => setHot(null)}>
        <div className="mb-2 grid grid-cols-[1fr_112px_1fr] items-center text-xs">
          <div className="flex justify-end pr-2"><CrewChip crew="A" /></div>
          <span />
          <div className="pl-2"><CrewChip crew="B" /></div>
        </div>
        <div className="space-y-0.5">
          {metrics.map((m, i) => {
            const max = Math.max(m.a, m.b) || 1;
            const aWins = m.lowerWins ? m.a < m.b : m.a > m.b;
            const gap = Math.abs(m.a - m.b);
            return (
              <div key={m.label} onPointerEnter={() => setHot(m.label)} className={cx("relative grid grid-cols-[1fr_112px_1fr] items-center gap-2 rounded-lg px-2 py-1.5 transition duration-150", hot === m.label && "bg-canvas/80", hot && hot !== m.label && "opacity-50")}>
                <div className="flex items-center justify-end gap-2.5">
                  <span className={cx("num text-[13px]", aWins ? "font-semibold" : "text-muted")}>{m.fmt(m.a)}</span>
                  <div className="flex h-5 w-full max-w-[220px] justify-end overflow-hidden rounded-md bg-pill/50"><Grow frac={m.a / max} delay={i * 0.05} className="rounded-md bg-emerald" /></div>
                </div>
                <p className="text-center text-xs font-medium text-muted">{m.label}</p>
                <div className="flex items-center gap-2.5">
                  <div className="h-5 w-full max-w-[220px] overflow-hidden rounded-md bg-pill/50"><Grow frac={m.b / max} delay={i * 0.05} className="rounded-md bg-sky" /></div>
                  <span className={cx("num text-[13px]", !aWins ? "font-semibold" : "text-muted")}>{m.fmt(m.b)}</span>
                </div>
                <Tip show={hot === m.label} className={cx("left-1/2 -translate-x-1/2", i === metrics.length - 1 ? "bottom-full mb-0.5" : "top-full mt-0.5")}>
                  <span className="font-semibold text-white">Crew {aWins ? "A" : "B"}</span> {m.lowerWins ? "tighter" : "ahead"} by <span className="font-semibold text-mint">{m.fmt(gap).replace("+", "")}</span>
                </Tip>
              </div>
            );
          })}
        </div>
      </div>
      <div className="space-y-2.5">
        <Takeaway>Crew A nets {usd(A.hr)}/hr vs {usd(B.hr)}. Vance and Fairbanks are all of B&apos;s overrun.</Takeaway>
        <div className="grid grid-cols-2 gap-2.5">
          {([["A", A], ["B", B]] as const).map(([c, s]) => (
            <Tile key={c} label={CREWS[c].foreman} value={<>{hrs(s.q)} → {hrs(s.a)}</>} sub={`+${hrs(s.over)} over quote`} tone={s.over > 3 ? "text-over" : "text-ink"} />
          ))}
        </div>
      </div>
    </div>
  );
}

function GateReport({ ruleOn }: { ruleOn: boolean }) {
  const tight = tightGateRows();
  const open = openYardRows();
  const over = sum(tight, "actualHrs") - sum(tight, "quotedHrs");
  const lost = over * CREWS.A.rate;
  const buffer = sum(tight, "revenue") * 0.25;
  const max = Math.max(perHr(tight), perHr(open));
  const row = (key: string, label: string, rs: ScoreRow[], fill: string): BarRow => ({
    key,
    label,
    note: `${rs.length} jobs · ${pct(marginOf(rs))} net margin`,
    frac: perHr(rs) / max,
    fill,
    value: `${usd(perHr(rs))}/hr`,
    tip: (
      <>
        <p className="font-semibold text-white">{label}</p>
        <TipRow label="Revenue" value={usd(sum(rs, "revenue"))} />
        <TipRow label="Real net" value={usd(sum(rs, "net"))} />
        <TipRow label="Hours" value={`${hrs(sum(rs, "quotedHrs"))} → ${hrs(sum(rs, "actualHrs"))}`} />
      </>
    ),
  });
  return (
    <div className={SPLIT}>
      <div>
        <HBars rows={[row("open", "Open-yard removals", open, "bg-emerald"), row("tight", "Tight-gate removals", tight, "bg-conflict/80")]} />
        <div className="mt-3 grid grid-cols-3 gap-2.5 px-2">
          <Tile label="Hours over quote" value={`+${hrs(over)}`} sub={`${hrs(sum(tight, "quotedHrs"))} → ${hrs(sum(tight, "actualHrs"))}`} tone="text-over" />
          <Tile label="Labor given away" value={usd(lost)} sub={`at ${usd(CREWS.A.rate)}/hr`} tone="text-over" />
          <Tile label="25% buffer adds" value={`+${usd(buffer)}`} sub="on these 2 jobs" tone="text-leaf" />
        </div>
      </div>
      <div className="space-y-2.5">
        <Takeaway>Gates under 48″ cost {usd(perHr(open) - perHr(tight))} per crew-hour.</Takeaway>
        <p className={cx("flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-xs font-medium ring-1", ruleOn ? "bg-tint/60 text-leaf ring-leaf/25" : "text-muted ring-rail/[0.08]")}>
          <span className={cx("size-2 rounded-full", ruleOn ? "bg-emerald" : "bg-line-strong")} />
          {ruleOn ? "25% tight-gate buffer active" : "Buffer rule off · Rule 1 above"}
        </p>
      </div>
    </div>
  );
}

function IronReport() {
  const rows = EQUIP_ROI.map((r) => {
    const e = EQUIPMENT.find((x) => x.id === r.id)!;
    const cost = r.hours * e.rate;
    return { ...r, name: e.name, rate: e.rate, cost, per: r.revenue / cost };
  }).sort((a, b) => b.per - a.per);
  const max = Math.max(...rows.map((r) => r.per));
  const idle = [...rows].sort((a, b) => a.days - b.days)[0];
  const total = rows.reduce((s, r) => s + r.cost, 0) + FUEL_COST;
  return (
    <div className={SPLIT}>
      <HBars
        rows={rows.map((r) => ({
          key: r.id,
          label: r.name,
          note: (
            <span className="flex items-center gap-1.5">
              <span className="flex gap-0.5" aria-hidden>
                {[0, 1, 2, 3, 4].map((d) => <span key={d} className={cx("h-1.5 w-2.5 rounded-full", d < r.days ? (r.days >= 3 ? "bg-emerald" : "bg-gold") : "bg-pill")} />)}
              </span>
              {r.days}/5 days · ${r.rate}/hr
            </span>
          ),
          frac: r.per / max,
          fill: r.days >= 3 ? "bg-emerald" : "bg-gold",
          value: `${r.per.toFixed(1)}×`,
          sub: `${usd(r.revenue)} worked`,
          tip: (
            <>
              <p className="font-semibold text-white">{r.name}</p>
              <TipRow label={`${hrs(r.hours)} run × $${r.rate}/hr`} value={usd(r.cost)} />
              <TipRow label="Revenue worked" value={usd(r.revenue)} />
              <TipRow label="Return" value={`${r.per.toFixed(1)}×`} tone="text-mint" />
            </>
          ),
        }))}
      />
      <div className="space-y-2.5">
        <Takeaway>Iron cost {usd(total)} incl. {usd(FUEL_COST)} fuel. The {rows[0].name} returned {rows[0].per.toFixed(1)}×.</Takeaway>
        <div className="grid grid-cols-2 gap-2.5">
          <Tile label="Top return" value={`${rows[0].per.toFixed(1)}×`} sub={rows[0].name} tone="text-leaf" />
          <Tile label="Most idle" value={`${5 - idle.days}/5 days`} sub={idle.name} tone="text-amber-ink" />
        </div>
      </div>
    </div>
  );
}
